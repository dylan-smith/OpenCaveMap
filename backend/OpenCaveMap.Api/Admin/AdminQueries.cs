using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Authentication;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Models;
using static OpenCaveMap.Api.Activity.UtcDays;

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
        var firstOfLast7Days = RecentDays.FirstDay(now, 7);
        var firstOfLast30Days = RecentDays.FirstDay(now, 30);

        var users = await dbContext.Users
            .ExceptServiceUser()
            .Select(user => new AdminUser(
                user.DisplayName,
                user.Email,
                user.CreatedAt,
                user.LastActiveAt,
                user.ActiveDays.Count(day => day.Date >= firstOfLast7Days),
                user.ActiveDays.Count(day => day.Date >= firstOfLast30Days),
                user.ActiveDays.Count))
            .ToListAsync(cancellationToken);

        return new AdminResponse(
            new AdminTotals(
                Users: users.Count,
                UsersJoinedLast7Days: CountJoinedSince(users, firstOfLast7Days),
                UsersJoinedLast30Days: CountJoinedSince(users, firstOfLast30Days),
                UsersActiveLast7Days: users.Count(user => user.ActiveDaysLast7Days > 0),
                UsersActiveLast30Days: users.Count(user => user.ActiveDaysLast30Days > 0)),
            users);
    }

    private static IQueryable<User> ExceptServiceUser(this IQueryable<User> users)
    {
        return users.Where(user => user.Subject != LocalTokenHandler.ServiceSubject);
    }

    private static int CountJoinedSince(List<AdminUser> users, DateOnly firstDay)
    {
        return users.Count(user => UtcDay(user.JoinedAt) >= firstDay);
    }
}
