using Microsoft.AspNetCore.Mvc.ModelBinding;
using OpenCaveMap.Api.Connections;
using OpenCaveMap.Api.Contracts;

namespace OpenCaveMap.Api.Tests;

// The rules a connection must meet in its project, by calling the validator. SegmentGroups is covered through it.
public class ConnectionValidatorTests
{
    // Segments 1, 2, 3 and 4 of a project, each with stations n0, n1 and n2 (station 21 is segment 2's second station).
    private static readonly Dictionary<int, int> StationSegments = new[] { 1, 2, 3, 4 }
        .SelectMany(segment => new[] { 0, 1, 2 }.Select(position => (Station: (segment * 10) + position, Segment: segment)))
        .ToDictionary(item => item.Station, item => item.Segment);

    // Each row: the connections already made, as "station-station" pairs, the connection asked for, and whether it is
    // made.
    [Theory]
    // Two segments not yet connected.
    [InlineData("", 11, 20, true)]
    // Two stations of one segment, or one station twice, are already in one group.
    [InlineData("", 10, 12, false)]
    [InlineData("", 11, 11, false)]
    // A second connection between two segments, at other stations or the same ones, either way round.
    [InlineData("11-20", 12, 21, false)]
    [InlineData("11-20", 20, 11, false)]
    // A chain closed: 1 to 2 and 2 to 3 already, then 3 to 1.
    [InlineData("11-20,22-30", 31, 10, false)]
    // A chain carried on: 3 to 4 when 1 to 2 and 2 to 3 exist.
    [InlineData("11-20,22-30", 32, 40, true)]
    // A third segment at a point that already has a connection.
    [InlineData("11-20", 30, 11, true)]
    // The two others at that point: segment 2's and segment 3's stations are already at one point through segment 1's.
    [InlineData("11-20,11-30", 20, 30, false)]
    // Two separate groups connected.
    [InlineData("10-20,30-40", 21, 31, true)]
    public void Validate_RefusesAConnectionBetweenStationsAlreadyInOneGroup(
        string connections, int stationId, int otherStationId, bool made)
    {
        var (connection, errors) = Validate(stationId, otherStationId, connections);

        if (made)
        {
            Assert.Empty(errors);
            Assert.Equal(new ValidConnection(Math.Min(stationId, otherStationId), Math.Max(stationId, otherStationId)), connection);
        }
        else
        {
            Assert.Null(connection);
            Assert.Equal([("otherStationId", ConnectionValidator.LoopMessage)], errors);
        }
    }

    [Theory]
    [InlineData(99, 20, "stationId")]
    [InlineData(11, 99, "otherStationId")]
    public void Validate_RefusesAStationNotInTheProject(int stationId, int otherStationId, string key)
    {
        var (connection, errors) = Validate(stationId, otherStationId, "");

        Assert.Null(connection);
        Assert.Equal([(key, "That station isn't in this project.")], errors);
    }

    [Fact]
    public void Validate_RefusesBothStations_WhenNeitherIsInTheProject()
    {
        var (connection, errors) = Validate(98, 99, "");

        Assert.Null(connection);
        Assert.Equal(["otherStationId", "stationId"], errors.Select(error => error.Key).Order());
    }

    private static (ValidConnection? Connection, List<(string Key, string Message)> Errors) Validate(
        int stationId, int otherStationId, string connections)
    {
        var errors = new ModelStateDictionary();
        var connection = ConnectionValidator.Validate(
            new ConnectionRequest { StationId = stationId, OtherStationId = otherStationId },
            StationSegments,
            connections
                .Split(',', StringSplitOptions.RemoveEmptyEntries)
                .Select(pair => pair.Split('-'))
                .Select(pair => (int.Parse(pair[0], System.Globalization.CultureInfo.InvariantCulture), int.Parse(pair[1], System.Globalization.CultureInfo.InvariantCulture))),
            errors);
        return (connection, [.. errors.SelectMany(entry => entry.Value!.Errors.Select(error => (entry.Key, error.ErrorMessage)))]);
    }
}
