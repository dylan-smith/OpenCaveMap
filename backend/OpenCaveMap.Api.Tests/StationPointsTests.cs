using System.Globalization;
using OpenCaveMap.Api.Connections;

namespace OpenCaveMap.Api.Tests;

// Which stations are at one point, by calling the calculation with stations 1 to 5 and connections written as
// "station-station" pairs. Points are written apart by "|".
public class StationPointsTests
{
    [Theory]
    [InlineData("", "1 | 2 | 3 | 4 | 5")]
    [InlineData("4-2", "1 | 2 4 | 3 | 5")]
    // Two stations connected to a third.
    [InlineData("1-2,1-3", "1 2 3 | 4 | 5")]
    // A chain, its connections in any order.
    [InlineData("3-4,1-2,2-3", "1 2 3 4 | 5")]
    // Two points.
    [InlineData("1-5,2-3", "1 5 | 2 3 | 4")]
    // A connection to a station that isn't given is ignored.
    [InlineData("1-9,9-2", "1 | 2 | 3 | 4 | 5")]
    public void Of_PutsStationsConnectedDirectlyOrThroughOthersAtOnePoint(string connections, string expected)
    {
        var points = StationPoints.Of(
            [1, 2, 3, 4, 5],
            connections
                .Split(',', StringSplitOptions.RemoveEmptyEntries)
                .Select(pair => pair.Split('-'))
                .Select(pair => (
                    int.Parse(pair[0], CultureInfo.InvariantCulture), int.Parse(pair[1], CultureInfo.InvariantCulture))));

        Assert.Equal(expected, string.Join(" | ", points.Select(point => string.Join(" ", point.Order()))));
    }
}
