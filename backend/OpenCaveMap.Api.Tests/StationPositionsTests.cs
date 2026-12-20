using OpenCaveMap.Api.ProjectMaps;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// Where a segment's stations lie seen from above, by calling the calculation with readings given here.
public class StationPositionsTests
{
    private const double Tolerance = 1e-9;

    // One shot from a first station at 10 m, in metres east and north of the first station.
    [Theory]
    [InlineData("5", "0", "10", 0, 5)]
    [InlineData("5", "90", "10", 5, 0)]
    [InlineData("5", "180", "10", 0, -5)]
    [InlineData("5", "270", "10", -5, 0)]
    [InlineData("10", "45", "10", 7.0710678118654755, 7.0710678118654755)]
    // A depth change shortens the shot seen from above: a 5 m shot down 3 m is 4 m long.
    [InlineData("5", "90", "13", 4, 0)]
    [InlineData("5", "90", "7", 4, 0)]
    // A depth change of the whole distance leaves no length, and one more than it, which no real shot has, none either.
    [InlineData("5", "90", "15", 0, 0)]
    [InlineData("5", "90", "16", 0, 0)]
    [InlineData("0", "90", "10", 0, 0)]
    public void OneShot_IsItsHorizontalLengthAlongItsAzimuth(
        string distance, string azimuth, string depthTo, double east, double north)
    {
        var positions = StationPositions.Of([10m, Number(depthTo)], [(Number(distance), Number(azimuth))]);

        Assert.Equal(2, positions.Count);
        Assert.Equal(new StationPosition(0, 0), positions[0]);
        Assert.Equal(east, positions[1].East, Tolerance);
        Assert.Equal(north, positions[1].North, Tolerance);
    }

    [Fact]
    public void EachStation_FollowsOnFromTheOneBefore()
    {
        var positions = StationPositions.Of([3m, 3m, 6m, 6m], [(10m, 0m), (5m, 90m), (2.5m, 180m)]);

        Assert.Equal(4, positions.Count);
        Assert.Equal(new StationPosition(0, 0), positions[0]);
        Assert.Equal(0, positions[1].East, Tolerance);
        Assert.Equal(10, positions[1].North, Tolerance);
        Assert.Equal(4, positions[2].East, Tolerance);
        Assert.Equal(10, positions[2].North, Tolerance);
        Assert.Equal(4, positions[3].East, Tolerance);
        Assert.Equal(7.5, positions[3].North, Tolerance);
    }

    [Fact]
    public void NoStations_HaveNoPositions()
    {
        Assert.Empty(StationPositions.Of([], []));
    }
}
