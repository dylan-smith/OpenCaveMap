using System.Globalization;
using OpenCaveMap.Api.Activity;

namespace OpenCaveMap.Api.Tests;

// Which UTC day a time is in.
public class UtcDaysTests
{
    [Theory]
    [InlineData("2026-12-25T00:00:00+00:00", "2026-12-25")]
    [InlineData("2026-12-24T23:59:59+00:00", "2026-12-24")]
    [InlineData("2026-12-25T01:00:00+02:00", "2026-12-24")]
    [InlineData("2026-12-24T23:00:00-02:00", "2026-12-25")]
    public void UtcDay_IsTheDayInUtc_WhateverTheOffset(string time, string day)
    {
        var expected = DateOnly.Parse(day, CultureInfo.InvariantCulture);

        Assert.Equal(expected, UtcDays.UtcDay(DateTimeOffset.Parse(time, CultureInfo.InvariantCulture)));
    }
}
