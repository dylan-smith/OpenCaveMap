using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.ProjectMaps;

namespace OpenCaveMap.Api.Tests;

// The marks a point is drawn with, by calling the rule with the stations at it.
public class CombinedMarksTests
{
    // Each pairing is checked with neither station in open water, either one, and both.
    [Theory]
    [InlineData(StationType.None, StationType.None, StationType.None)]
    [InlineData(StationType.None, StationType.EndOfLine, StationType.EndOfLine)]
    [InlineData(StationType.None, StationType.T, StationType.T)]
    [InlineData(StationType.EndOfLine, StationType.None, StationType.EndOfLine)]
    [InlineData(StationType.EndOfLine, StationType.EndOfLine, StationType.EndOfLine)]
    [InlineData(StationType.EndOfLine, StationType.T, StationType.T)]
    [InlineData(StationType.T, StationType.None, StationType.T)]
    [InlineData(StationType.T, StationType.EndOfLine, StationType.T)]
    [InlineData(StationType.T, StationType.T, StationType.T)]
    public void Of_CombinesTwoStations(StationType one, StationType other, StationType expected)
    {
        Assert.Equal(new ProjectMapMarks(false, expected), CombinedMarks.Of([Station(false, one), Station(false, other)]));
        Assert.Equal(new ProjectMapMarks(true, expected), CombinedMarks.Of([Station(true, one), Station(false, other)]));
        Assert.Equal(new ProjectMapMarks(true, expected), CombinedMarks.Of([Station(false, one), Station(true, other)]));
        Assert.Equal(new ProjectMapMarks(true, expected), CombinedMarks.Of([Station(true, one), Station(true, other)]));
    }

    [Fact]
    public void Of_CombinesThreeStations_EachMarkFromWhicheverHasIt()
    {
        Assert.Equal(
            new ProjectMapMarks(true, StationType.T),
            CombinedMarks.Of(
                [Station(true, StationType.None), Station(false, StationType.EndOfLine), Station(false, StationType.T)]));
    }

    private static Station Station(bool openWater, StationType type)
    {
        return new Station { OpenWater = openWater, StationType = type };
    }
}
