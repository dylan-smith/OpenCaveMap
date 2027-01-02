using static OpenCaveMap.Api.Activity.UtcDays;

namespace OpenCaveMap.Api.Admin;

/// <summary>
/// "The last N days" on the Admin page: today and the UTC days before it, N in all.
/// </summary>
public static class RecentDays
{
    public static DateOnly FirstDay(DateTimeOffset now, int days)
    {
        return UtcDay(now).AddDays(1 - days);
    }

    /// <summary>
    /// The midnight the first of those days starts at.
    /// </summary>
    public static DateTimeOffset StartOfFirstDay(DateTimeOffset now, int days)
    {
        return new DateTimeOffset(FirstDay(now, days), TimeOnly.MinValue, TimeSpan.Zero);
    }
}
