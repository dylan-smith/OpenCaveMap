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
        var startOfFirstOfLast30Days = RecentDays.StartOfFirstDay(now, 30);

        // Sample projects count for nothing but being there.
        var projects = dbContext.Projects.Where(project => !project.IsSample);
        var segments = dbContext.Segments.Where(segment => !segment.Project.IsSample);
        var connections = dbContext.Connections.Where(connection => !connection.Project.IsSample);
        var shots = segments.SelectMany(segment => segment.Shots);

        // The query filters leave only the current user's projects, and what is under them. Only the queries made from
        // this get past them, and they only count.
        var everyUser = dbContext.Users.IgnoreQueryFilters().ExceptServiceUser();

        var users = await everyUser
            .Select(user => new AdminUser
            {
                Name = user.DisplayName,
                Email = user.Email,
                JoinedAt = user.CreatedAt,
                LastActiveAt = user.LastActiveAt,
                ActiveDaysLast7Days = user.ActiveDays.Count(day => day.Date >= firstOfLast7Days),
                ActiveDaysLast30Days = user.ActiveDays.Count(day => day.Date >= firstOfLast30Days),
                ActiveDaysTotal = user.ActiveDays.Count,
                Projects = projects.Count(project => project.UserId == user.Id),
                Segments = segments.Count(segment => segment.Project.UserId == user.Id),
                ImportedSegments = segments.Count(
                    segment => segment.Project.UserId == user.Id && segment.RecordingFingerprint != null),
                TypedSegments = segments.Count(
                    segment => segment.Project.UserId == user.Id && segment.RecordingFingerprint == null),
                Stations = segments.Where(segment => segment.Project.UserId == user.Id)
                    .SelectMany(segment => segment.Stations).Count(),
                Connections = connections.Count(connection => connection.Project.UserId == user.Id),
                LineMarkers = shots.Where(shot => shot.Segment.Project.UserId == user.Id)
                    .SelectMany(shot => shot.LineMarkers).Count(),
                UnsurveyedLines = shots.Where(shot => shot.Segment.Project.UserId == user.Id)
                    .SelectMany(shot => shot.UnsurveyedLines).Count(),
                UnitSystems = projects.Where(project => project.UserId == user.Id)
                    .Select(project => project.UnitSystem).Distinct().ToList(),
                HasSampleProject = dbContext.Projects.Any(project => project.UserId == user.Id && project.IsSample),
            })
            .ToListAsync(cancellationToken);

        var projectsAdded = await everyUser.CountAddedSinceAsync(
            projects.Select(project => new Addition { UserId = project.UserId, CreatedAt = project.CreatedAt }),
            startOfFirstOfLast30Days,
            cancellationToken);
        var segmentsAdded = await everyUser.CountAddedSinceAsync(
            segments.Select(segment => new Addition { UserId = segment.Project.UserId, CreatedAt = segment.CreatedAt }),
            startOfFirstOfLast30Days,
            cancellationToken);

        return new AdminResponse(
            new AdminTotals(
                Users: users.Count,
                UsersJoinedLast7Days: CountJoinedSince(users, firstOfLast7Days),
                UsersJoinedLast30Days: CountJoinedSince(users, firstOfLast30Days),
                UsersActiveLast7Days: users.Count(user => user.ActiveDaysLast7Days > 0),
                UsersActiveLast30Days: users.Count(user => user.ActiveDaysLast30Days > 0),
                Projects: users.Sum(user => user.Projects),
                Segments: users.Sum(user => user.Segments),
                ProjectsAddedLast30Days: projectsAdded,
                SegmentsAddedLast30Days: segmentsAdded),
            users);
    }

    private static IQueryable<User> ExceptServiceUser(this IQueryable<User> users)
    {
        return users.Where(user => user.Subject != LocalTokenHandler.ServiceSubject);
    }

    // How many of the additions are the users' and were made at the start time or later. One with no created time was
    // added before that was recorded, and is not counted.
    private static Task<int> CountAddedSinceAsync(
        this IQueryable<User> users,
        IQueryable<Addition> additions,
        DateTimeOffset start,
        CancellationToken cancellationToken)
    {
        return users
            .SelectMany(user => additions.Where(addition => addition.UserId == user.Id && addition.CreatedAt >= start))
            .CountAsync(cancellationToken);
    }

    private static int CountJoinedSince(List<AdminUser> users, DateOnly firstDay)
    {
        return users.Count(user => UtcDay(user.JoinedAt) >= firstDay);
    }

    // A project or a segment, as its owner and when it was added.
    private sealed class Addition
    {
        public required int UserId { get; init; }

        public required DateTimeOffset? CreatedAt { get; init; }
    }
}
