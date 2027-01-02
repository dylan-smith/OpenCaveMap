using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// What the Admin page shows. The service user is in neither the totals nor the users, and the users are in no
/// particular order.
/// </summary>
public record AdminResponse(AdminTotals Totals, IReadOnlyList<AdminUser> Users);

/// <summary>
/// "The last 7 days" is today and the six UTC days before it, and "the last 30 days" is today and the 29 before it.
/// Sample projects, and everything under them, are left out of the projects and segments. Those added before the app
/// recorded when are in Projects and Segments only.
/// </summary>
public record AdminTotals(
    int Users,
    int UsersJoinedLast7Days,
    int UsersJoinedLast30Days,
    int UsersActiveLast7Days,
    int UsersActiveLast30Days,
    int Projects,
    int Segments,
    int ProjectsAddedLast30Days,
    int SegmentsAddedLast30Days);

/// <summary>
/// One user. Their sample project, and everything under it, is in none of the counts nor in UnitSystems.
/// </summary>
public record AdminUser
{
    public required string? Name { get; init; }

    public required string? Email { get; init; }

    public required DateTimeOffset JoinedAt { get; init; }

    /// <summary>
    /// Kept to about the hour. Null when no activity is recorded.
    /// </summary>
    public required DateTimeOffset? LastActiveAt { get; init; }

    /// <summary>
    /// An active day is a UTC day on which the API got a signed-in request from the user.
    /// </summary>
    public required int ActiveDaysLast7Days { get; init; }

    public required int ActiveDaysLast30Days { get; init; }

    public required int ActiveDaysTotal { get; init; }

    public required int Projects { get; init; }

    public required int Segments { get; init; }

    /// <summary>
    /// The segments an import made from a recording. The rest are typed.
    /// </summary>
    public required int ImportedSegments { get; init; }

    public required int TypedSegments { get; init; }

    public required int Stations { get; init; }

    public required int Connections { get; init; }

    public required int LineMarkers { get; init; }

    public required int UnsurveyedLines { get; init; }

    /// <summary>
    /// Each unit system that any of their projects uses, once, in no particular order.
    /// </summary>
    public required IReadOnlyList<UnitSystem> UnitSystems { get; init; }

    /// <summary>
    /// Whether they still have the sample project they were given.
    /// </summary>
    public required bool HasSampleProject { get; init; }
}
