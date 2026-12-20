using System.Globalization;
using OpenCaveMap.Api.ProjectMaps;

namespace OpenCaveMap.Api.Tests;

// Where each segment lies within its group, by calling the calculation with segments given here. Each segment is a
// letter, A being segment 1, B segment 2 and so on, with its stations' positions along it as "east,north" pairs, and
// "B1" is segment B's second station. Groups are written apart by "|".
public class GroupPositionsTests
{
    [Theory]
    // One segment stays where it is.
    [InlineData("A:0,0 5,0", "", "A:0,0 5,0")]
    // Segments with no connection are groups of one, ordered by number.
    [InlineData("B:0,0 0,3; A:0,0 5,0", "", "A:0,0 5,0 | B:0,0 0,3")]
    // Connected at an end: B's first station on A's last.
    [InlineData("A:0,0 5,0; B:0,0 0,3", "A1-B0", "A:0,0 5,0; B:5,0 5,3")]
    // Connected mid-segment: B's second station on A's second.
    [InlineData("A:0,0 5,0 5,5; B:0,0 2,0 4,0", "A1-B1", "A:0,0 5,0 5,5; B:3,0 5,0 7,0")]
    // The lowest-numbered segment stays put, whichever way round the connection is and whatever order the segments
    // come in.
    [InlineData("B:0,0 0,3; A:0,0 5,0", "B0-A1", "A:0,0 5,0; B:5,0 5,3")]
    // Three at one point.
    [InlineData("A:0,0 5,0; B:0,0 0,3; C:0,0 -2,0", "A1-B0, C1-A1", "A:0,0 5,0; B:5,0 5,3; C:7,0 5,0")]
    // A chain, its connections in any order: C is placed from B once B is placed from A.
    [InlineData("A:0,0 5,0; B:0,0 0,3; C:0,0 4,0", "B1-C0, A1-B0", "A:0,0 5,0; B:5,0 5,3; C:5,3 9,3")]
    // A group and a segment apart, the group ordered by its lowest number.
    [InlineData("A:0,0 5,0; B:0,0 0,3; C:0,0 1,1", "A1-C0", "A:0,0 5,0; C:5,0 6,1 | B:0,0 0,3")]
    // A connection to a station that isn't given is ignored.
    [InlineData("A:0,0 5,0; B:0,0 0,3", "A1-Z0", "A:0,0 5,0 | B:0,0 0,3")]
    public void Of_PlacesEachSegmentSoConnectedStationsShareAPosition(string segments, string connections, string expected)
    {
        var groups = GroupPositions.Of(
            [.. segments.Split("; ").Select(ToPlace)],
            [.. connections.Split(", ", StringSplitOptions.RemoveEmptyEntries).Select(pair =>
            {
                var ends = pair.Split('-');
                return (Station(ends[0]), Station(ends[1]));
            })]);

        Assert.Equal(
            expected,
            string.Join(" | ", groups.Select(group => string.Join("; ", group.Select(segment =>
                $"{(char)('A' + segment.Id - 1)}:" + string.Join(" ", segment.Stations.Select(station =>
                    string.Create(CultureInfo.InvariantCulture, $"{station.Position.East},{station.Position.North}"))))))));
    }

    private static SegmentToPlace ToPlace(string text)
    {
        var id = text[0] - 'A' + 1;
        return new SegmentToPlace(id, id, [.. text[2..].Split(' ').Select((pair, index) =>
        {
            var parts = pair.Split(',');
            return new PlacedStation(
                (id * 10) + index,
                new StationPosition(
                    double.Parse(parts[0], CultureInfo.InvariantCulture),
                    double.Parse(parts[1], CultureInfo.InvariantCulture)));
        })]);
    }

    // "B1" is station 21.
    private static int Station(string name)
    {
        return ((name[0] - 'A' + 1) * 10) + int.Parse(name[1..], CultureInfo.InvariantCulture);
    }
}
