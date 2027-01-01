using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Activity;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Projects;
using static OpenCaveMap.Api.Activity.UtcDays;

namespace OpenCaveMap.Api.Authentication;

/// <summary>
/// Finds the signed-in user's row, creating it with their sample project on their first request, and makes it the request's
/// <see cref="CurrentUser"/>. Every signed-in request passes here, so this is also where their activity is recorded.
/// </summary>
public class CurrentUserMiddleware(RequestDelegate next, TimeProvider timeProvider, ActivityRecorder activityRecorder)
{
    private static readonly CreateOnce CreatingUser = new();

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
        var now = timeProvider.GetUtcNow();
        var today = UtcDay(now);
        var found = await dbContext.Users
            .Where(item => item.Subject == subject)
            .Select(item => new { User = item, ActiveToday = item.ActiveDays.Any(day => day.Date == today) })
            .FirstOrDefaultAsync(cancellationToken);

        if (found is null)
        {
            // If another instance creates the user first, it gives them their sample too, so this one's is dropped with
            // the user.
            return await CreatingUser.FindOrCreateAsync(
                dbContext,
                find: () => FindUserIdAsync(dbContext, subject, cancellationToken),
                create: () => CreateUserAsync(dbContext, subject, name, email, now, cancellationToken),
                cancellationToken);
        }

        var user = found.User;

        // Keep the name and email in step with the account, without writing on every request.
        if ((name is not null && user.DisplayName != name) || (email is not null && user.Email != email))
        {
            user.DisplayName = name ?? user.DisplayName;
            user.Email = email ?? user.Email;
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        await activityRecorder.RecordRequestAsync(dbContext, user, found.ActiveToday, now, cancellationToken);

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
    private static async Task<int> CreateUserAsync(
        OpenCaveMapDbContext dbContext,
        string subject,
        string? name,
        string? email,
        DateTimeOffset now,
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
                CreatedAt = now,
            };
            ActivityRecorder.RecordFirstRequest(user, now);
            dbContext.Users.Add(user);
            await SampleProject.AddAsync(dbContext, user, cancellationToken);

            await transaction.CommitAsync(cancellationToken);
            return user.Id;
        }, cancellationToken);
    }
}
