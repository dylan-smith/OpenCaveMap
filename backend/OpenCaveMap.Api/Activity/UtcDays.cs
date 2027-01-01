namespace OpenCaveMap.Api.Activity;

/// <summary>
/// The days activity is recorded and counted by.
/// </summary>
public static class UtcDays
{
    public static DateOnly UtcDay(DateTimeOffset time)
    {
        return DateOnly.FromDateTime(time.UtcDateTime);
    }
}
