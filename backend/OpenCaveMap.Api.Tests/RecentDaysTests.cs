using System.Globalization;
using OpenCaveMap.Api.Admin;

namespace OpenCaveMap.Api.Tests;

// Which UTC days "the last N days" are, and when they start.
public class RecentDaysTests
{
    [Theory]
    [InlineData("2026-12-31T00:00:00+00:00", 1, "2026-12-31")]
    [InlineData("2026-12-31T00:00:00+00:00", 7, "2026-12-25")]
    [InlineData("2026-12-31T23:59:59+00:00", 7, "2026-12-25")]
    [InlineData("2026-12-31T23:59:59+00:00", 30, "2026-12-02")]
    [InlineData("2027-01-01T01:00:00+02:00", 7, "2026-12-25")]
    public void FirstDay_IsTodayForOneDay_AndADayEarlierForEachMore(string now, int days, string firstDay)
    {
        Assert.Equal(Day(firstDay), RecentDays.FirstDay(Time(now), days));
    }

    [Theory]
    [InlineData("2026-12-31T00:00:00+00:00", 1, "2026-12-31T00:00:00+00:00")]
    [InlineData("2026-12-31T23:59:59+00:00", 30, "2026-12-02T00:00:00+00:00")]
    [InlineData("2027-01-01T01:00:00+02:00", 30, "2026-12-02T00:00:00+00:00")]
    public void StartOfFirstDay_IsItsMidnightInUtc(string now, int days, string start)
    {
        Assert.Equal(Time(start), RecentDays.StartOfFirstDay(Time(now), days));
    }

    private static DateTimeOffset Time(string value)
    {
        return DateTimeOffset.Parse(value, CultureInfo.InvariantCulture);
    }

    private static DateOnly Day(string value)
    {
        return DateOnly.Parse(value, CultureInfo.InvariantCulture);
    }
}
