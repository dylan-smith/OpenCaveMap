using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Projects;

namespace OpenCaveMap.Api.Authentication;

/// <summary>
/// Finds the signed-in user's row, creating it with their sample project on their first request, and makes it the request's
/// <see cref="CurrentUser"/>.
/// </summary>
public class CurrentUserMiddleware(RequestDelegate next, TimeProvider timeProvider)
{
    // A page's first requests arrive together, so a new user's are let create the row one at a time. Another instance of
    // the API could still be doing the same, which the unique Subject index stops.
    private static readonly SemaphoreSlim Creating = new(1, 1);

    public async Task InvokeAsync(HttpContext context, OpenCaveMapDbContext dbContext, CurrentUser currentUser)
    {
        if (context.User.FindFirst(AuthenticationSetup.SubjectClaim)?.Value is { } subject)
        {
            var name = context.User.FindFirst(AuthenticationSetup.NameClaim)?.Value;
            var email = context.User.FindFirst(AuthenticationSetup.EmailClaim)?.Value;
            currentUser.UserId = await GetOrCreateUserIdAsync(dbContext, subject, name, email, context.RequestAborted);
        }

        await next(context);
    }

    private async Task<int> GetOrCreateUserIdAsync(
        OpenCaveMapDbContext dbContext,
        string subject,
        string? name,
        string? email,
        CancellationToken cancellationToken)
    {
        var user = await dbContext.Users.FirstOrDefaultAsync(item => item.Subject == subject, cancellationToken);

        if (user is null)
        {
            await Creating.WaitAsync(cancellationToken);
            try
            {
                return await FindUserIdAsync(dbContext, subject, cancellationToken)
                    ?? await CreateUserAsync(dbContext, subject, name, email, cancellationToken);
            }
            catch (DbUpdateException)
            {
                // The transaction rolled back. If another request from the same user created the row first, which fails
                // the unique Subject index, that request gave them their sample, so this one's is dropped with the
                // user. If there is no such row, the save failed for another reason, and that error is what is seen.
                dbContext.ChangeTracker.Clear();

                if (await FindUserIdAsync(dbContext, subject, cancellationToken) is not { } userId)
                {
                    throw;
                }

                return userId;
            }
            finally
            {
                Creating.Release();
            }
        }

        // Keep the name and email in step with the account, without writing on every request.
        if ((name is not null && user.DisplayName != name) || (email is not null && user.Email != email))
        {
            user.DisplayName = name ?? user.DisplayName;
            user.Email = email ?? user.Email;
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return user.Id;
    }

    private static Task<int?> FindUserIdAsync(
        OpenCaveMapDbContext dbContext,
        string subject,
        CancellationToken cancellationToken)
    {
        return dbContext.Users
            .Where(item => item.Subject == subject)
            .Select(item => (int?)item.Id)
            .FirstOrDefaultAsync(cancellationToken);
    }

    // Creates the user's row with their sample project, in one transaction, so a user row always means the whole sample
    // was given. The database's retries rerun the transaction from the start.
    private async Task<int> CreateUserAsync(
        OpenCaveMapDbContext dbContext,
        string subject,
        string? name,
        string? email,
        CancellationToken cancellationToken)
    {
        return await dbContext.Database.CreateExecutionStrategy().ExecuteAsync(async cancellationToken =>
        {
            dbContext.ChangeTracker.Clear();
            await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);

            var user = new User
            {
                Subject = subject,
                DisplayName = name,
                Email = email,
                CreatedAt = timeProvider.GetUtcNow(),
            };
            dbContext.Users.Add(user);
            await SampleProject.AddAsync(dbContext, user, cancellationToken);

            await transaction.CommitAsync(cancellationToken);
            return user.Id;
        }, cancellationToken);
    }
}
