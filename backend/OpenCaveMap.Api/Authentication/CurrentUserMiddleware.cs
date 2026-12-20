using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Projects;

namespace OpenCaveMap.Api.Authentication;

/// <summary>
/// Finds the signed-in user's row, creating it with their sample project on their first request, and makes it the request's
/// <see cref="CurrentUser"/>.
/// </summary>
public class CurrentUserMiddleware(RequestDelegate next)
{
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

    private static async Task<int> GetOrCreateUserIdAsync(
        OpenCaveMapDbContext dbContext,
        string subject,
        string? name,
        string? email,
        CancellationToken cancellationToken)
    {
        var user = await dbContext.Users.FirstOrDefaultAsync(item => item.Subject == subject, cancellationToken);

        if (user is null)
        {
            try
            {
                return await CreateUserAsync(dbContext, subject, name, email, cancellationToken);
            }
            catch (DbUpdateException)
            {
                // The transaction rolled back. If another request from the same user created the row first, which fails
                // the unique Subject index, that request gave them their sample, so this one's is dropped with the
                // user. If there is no such row, the save failed for another reason, and that error is what is seen.
                dbContext.ChangeTracker.Clear();
                var userIds = await dbContext.Users
                    .AsNoTracking()
                    .Where(item => item.Subject == subject)
                    .Select(item => item.Id)
                    .ToListAsync(cancellationToken);

                if (userIds is not [var userId])
                {
                    throw;
                }

                return userId;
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

    // Creates the user's row with their sample project, in one transaction, so a user row always means the whole sample
    // was given. The database's retries rerun the transaction from the start.
    private static async Task<int> CreateUserAsync(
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

            var user = new User { Subject = subject, DisplayName = name, Email = email, CreatedAt = DateTimeOffset.UtcNow };
            dbContext.Users.Add(user);
            await SampleProject.AddAsync(dbContext, user, cancellationToken);

            await transaction.CommitAsync(cancellationToken);
            return user.Id;
        }, cancellationToken);
    }
}
