using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Segments;

namespace OpenCaveMap.Api.ProjectMaps;

/// <summary>
/// Builds a project's <see cref="ProjectMapResponse"/> from its segments and connections.
/// </summary>
public static class ProjectMapMapping
{
    /// <summary>
    /// The project map of a project's segments, each with its stations, shots, line markers and unsurveyed lines
    /// loaded, and its connections: the segments in groups, placed within them (see <see cref="GroupPositions"/>), with
    /// their readings converted to the unit system.
    /// </summary>
    public static ProjectMapResponse Of(
        IEnumerable<Segment> segments, IEnumerable<Connection> connections, UnitSystem unitSystem)
    {
        var byId = segments.ToDictionary(segment => segment.Id);
        var connectionList = connections.OrderBy(connection => connection.Id).ToList();
        var groups = GroupPositions.Of(
            [.. byId.Values.Select(ToPlace)],
            [.. connectionList.Select(connection => (connection.StationId, connection.OtherStationId))]);

        return new ProjectMapResponse(
            unitSystem,
            [.. groups.Select(group => new ProjectMapGroup(
                [.. group.Select(placed => ToSegment(byId[placed.Id], placed.Stations, unitSystem))]))],
            [.. connectionList.Select(connection =>
                new ConnectionResponse(connection.Id, connection.StationId, connection.OtherStationId))]);
    }

    private static SegmentToPlace ToPlace(Segment segment)
    {
        var stations = segment.Stations.OrderBy(station => station.Position).ToList();
        var shots = segment.Shots.OrderBy(shot => shot.Position).ToList();
        var positions = StationPositions.Of(
            [.. stations.Select(station => station.Depth)],
            [.. shots.Select(shot => (shot.Distance, shot.Azimuth))]);
        return new SegmentToPlace(
            segment.Id,
            segment.Number,
            [.. stations.Zip(positions, (station, position) => new PlacedStation(station.Id, position))]);
    }

    private static ProjectMapSegment ToSegment(
        Segment segment, IReadOnlyList<PlacedStation> placed, UnitSystem unitSystem)
    {
        var byStation = segment.Stations.ToDictionary(station => station.Id);
        return new ProjectMapSegment(
            segment.Id,
            segment.Number,
            segment.SurveyDate,
            segment.Name,
            segment.Note,
            [.. placed.Select(item => ToStation(byStation[item.Id], item.Position, unitSystem))],
            [.. segment.Shots
                .OrderBy(shot => shot.Position)
                .Select(shot => new ProjectMapShot(
                    shot.Id,
                    shot.Distance,
                    LengthUnits.FromMetres(shot.Distance, unitSystem),
                    shot.Azimuth,
                    shot.Type,
                    shot.Note,
                    SegmentResponseMapping.LineMarkersOf(shot),
                    [.. shot.UnsurveyedLines
                        .OrderBy(unsurveyedLine => unsurveyedLine.Id)
                        .Select(unsurveyedLine => new ProjectMapUnsurveyedLine(
                            unsurveyedLine.Id,
                            unsurveyedLine.Position,
                            unsurveyedLine.OffsetDistance,
                            unsurveyedLine.OffsetDirection,
                            unsurveyedLine.Direction,
                            unsurveyedLine.Note))]))]);
    }

    private static ProjectMapStation ToStation(Station station, StationPosition position, UnitSystem unitSystem)
    {
        return new ProjectMapStation(
            station.Id,
            station.Depth,
            LengthUnits.FromMetres(station.Depth, unitSystem),
            station.Note,
            station.OpenWater,
            station.StationType,
            position.East,
            position.North);
    }
}
