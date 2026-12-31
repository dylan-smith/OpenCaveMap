using OpenCaveMap.Api.Connections;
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
    /// their readings converted to the unit system and each station's own marks beside its point's combined ones (see
    /// <see cref="CombinedMarks"/>).
    /// </summary>
    public static ProjectMapResponse Of(
        IEnumerable<Segment> segments, IEnumerable<Connection> connections, UnitSystem unitSystem)
    {
        var byId = segments.ToDictionary(segment => segment.Id);
        var connectionList = connections.OrderBy(connection => connection.Id).ToList();
        var connectedStations = connectionList
            .Select(connection => (connection.StationId, connection.OtherStationId))
            .ToList();
        var groups = GroupPositions.Of([.. byId.Values.Select(ToPlace)], connectedStations);
        var marks = MarksByStation(byId.Values, connectedStations);

        return new ProjectMapResponse(
            unitSystem,
            [.. groups.Select(group => new ProjectMapGroup(
                [.. group.Select(placed => ToSegment(byId[placed.Id], placed.Stations, marks, unitSystem))]))],
            [.. connectionList.Select(connection =>
                new ConnectionResponse(connection.Id, connection.StationId, connection.OtherStationId))]);
    }

    // The combined marks of the point each station is at, by the station's id.
    private static Dictionary<int, ProjectMapMarks> MarksByStation(
        IEnumerable<Segment> segments, IEnumerable<(int StationId, int OtherStationId)> connectedStations)
    {
        var stations = segments.SelectMany(segment => segment.Stations).ToDictionary(station => station.Id);
        return StationPoints.Of(stations.Keys, connectedStations)
            .Select(point => (Point: point, Marks: CombinedMarks.Of([.. point.Select(id => stations[id])])))
            .SelectMany(item => item.Point.Select(id => (Id: id, item.Marks)))
            .ToDictionary(item => item.Id, item => item.Marks);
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
        Segment segment,
        IReadOnlyList<PlacedStation> placed,
        Dictionary<int, ProjectMapMarks> marks,
        UnitSystem unitSystem)
    {
        var byStation = segment.Stations.ToDictionary(station => station.Id);
        return new ProjectMapSegment(
            segment.Id,
            segment.Number,
            segment.SurveyDate,
            segment.Name,
            segment.Note,
            [.. placed.Select(item => ToStation(byStation[item.Id], marks[item.Id], item.Position, unitSystem))],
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
                        .Select(UnsurveyedLineOf)]))]);
    }

    public static ProjectMapUnsurveyedLine UnsurveyedLineOf(UnsurveyedLine unsurveyedLine)
    {
        return new ProjectMapUnsurveyedLine(
            unsurveyedLine.Id,
            unsurveyedLine.Position,
            unsurveyedLine.OffsetDistance,
            unsurveyedLine.OffsetDirection,
            unsurveyedLine.Direction,
            unsurveyedLine.Note);
    }

    private static ProjectMapStation ToStation(
        Station station, ProjectMapMarks combinedMarks, StationPosition position, UnitSystem unitSystem)
    {
        return new ProjectMapStation(
            station.Id,
            station.Depth,
            LengthUnits.FromMetres(station.Depth, unitSystem),
            station.Note,
            station.OpenWater,
            station.StationType,
            combinedMarks,
            position.East,
            position.North);
    }
}
