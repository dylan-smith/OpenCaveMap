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

    public static DateOnly UtcDay(DateTimeOffset time)
    {
        return DateOnly.FromDateTime(time.UtcDateTime);
    }
}
