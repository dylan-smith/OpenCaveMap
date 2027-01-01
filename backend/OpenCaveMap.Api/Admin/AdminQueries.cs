using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Authentication;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Admin;

/// <summary>
/// What the Admin page shows, read across every user except the service user.
/// </summary>
public static class AdminQueries
{
    public static async Task<AdminResponse> GetAdminResponseAsync(
        this OpenCaveMapDbContext dbContext,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var users = await dbContext.Users
            .ExceptServiceUser()
            .Select(user => new AdminUser(user.DisplayName, user.Email, user.CreatedAt))
            .ToListAsync(cancellationToken);

        return new AdminResponse(
            new AdminTotals(
                Users: users.Count,
                UsersJoinedLast7Days: CountJoinedSince(users, RecentDays.FirstDay(now, 7)),
                UsersJoinedLast30Days: CountJoinedSince(users, RecentDays.FirstDay(now, 30))),
            users);
    }

    private static IQueryable<User> ExceptServiceUser(this IQueryable<User> users)
    {
        return users.Where(user => user.Subject != LocalTokenHandler.ServiceSubject);
    }

    private static int CountJoinedSince(List<AdminUser> users, DateOnly firstDay)
    {
        return users.Count(user => RecentDays.UtcDay(user.JoinedAt) >= firstDay);
    }
}
