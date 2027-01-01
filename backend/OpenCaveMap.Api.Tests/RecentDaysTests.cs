using System.Globalization;
using OpenCaveMap.Api.Admin;

namespace OpenCaveMap.Api.Tests;

// Which UTC days "the last N days" are.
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
    [InlineData("2026-12-25T00:00:00+00:00", "2026-12-25")]
    [InlineData("2026-12-24T23:59:59+00:00", "2026-12-24")]
    [InlineData("2026-12-25T01:00:00+02:00", "2026-12-24")]
    [InlineData("2026-12-24T23:00:00-02:00", "2026-12-25")]
    public void UtcDay_IsTheDayInUtc_WhateverTheOffset(string time, string day)
    {
        Assert.Equal(Day(day), RecentDays.UtcDay(Time(time)));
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
