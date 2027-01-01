namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// What the Admin page shows. The service user is in neither the totals nor the users, and the users are in no
/// particular order.
/// </summary>
public record AdminResponse(AdminTotals Totals, IReadOnlyList<AdminUser> Users);

/// <summary>
/// "The last 7 days" is today and the six UTC days before it, and "the last 30 days" is today and the 29 before it.
/// </summary>
public record AdminTotals(
    int Users,
    int UsersJoinedLast7Days,
    int UsersJoinedLast30Days,
    int UsersActiveLast7Days,
    int UsersActiveLast30Days);

/// <summary>
/// LastActiveAt is kept to about the hour, and is null when no activity is recorded. An active day is a UTC day on
/// which the API got a signed-in request from the user.
/// </summary>
public record AdminUser(
    string? Name,
    string? Email,
    DateTimeOffset JoinedAt,
    DateTimeOffset? LastActiveAt,
    int ActiveDaysLast7Days,
    int ActiveDaysLast30Days,
    int ActiveDaysTotal);
