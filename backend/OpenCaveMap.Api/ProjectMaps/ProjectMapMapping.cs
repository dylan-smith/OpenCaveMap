using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.ProjectMaps;

/// <summary>
/// Builds a project's <see cref="ProjectMapResponse"/> from its segments and connections.
/// </summary>
public static class ProjectMapMapping
{
    /// <summary>
    /// The project map of a project's segments, each with its stations, shots, line markers and unsurveyed lines
    /// loaded, and its connections: the segments in groups, placed within them (see <see cref="GroupPositions"/>).
    /// </summary>
    public static ProjectMapResponse Of(IEnumerable<Segment> segments, IEnumerable<Connection> connections)
    {
        var byId = segments.ToDictionary(segment => segment.Id);
        var connectionList = connections.OrderBy(connection => connection.Id).ToList();
        var groups = GroupPositions.Of(
            [.. byId.Values.Select(ToPlace)],
            [.. connectionList.Select(connection => (connection.StationId, connection.OtherStationId))]);

        return new ProjectMapResponse(
            [.. groups.Select(group => new ProjectMapGroup(
                [.. group.Select(placed => ToSegment(byId[placed.Id], placed.Positions))]))],
            [.. connectionList.Select(connection =>
                new ConnectionResponse(connection.Id, connection.StationId, connection.OtherStationId))]);
    }

    private static SegmentToPlace ToPlace(Segment segment)
    {
        var stations = segment.Stations.OrderBy(station => station.Position).ToList();
        var shots = segment.Shots.OrderBy(shot => shot.Position).ToList();
        return new SegmentToPlace(
            segment.Id,
            segment.Number,
            [.. stations.Select(station => station.Id)],
            StationPositions.Of(
                [.. stations.Select(station => station.Depth)],
                [.. shots.Select(shot => (shot.Distance, shot.Azimuth))]));
    }

    private static ProjectMapSegment ToSegment(Segment segment, IReadOnlyList<StationPosition> positions)
    {
        return new ProjectMapSegment(
            segment.Id,
            segment.Number,
            segment.Name,
            [.. segment.Stations
                .OrderBy(station => station.Position)
                .Select((station, index) => new ProjectMapStation(
                    station.Id,
                    station.Depth,
                    station.OpenWater,
                    station.StationType,
                    positions[index].East,
                    positions[index].North))],
            [.. segment.Shots
                .OrderBy(shot => shot.Position)
                .Select(shot => new ProjectMapShot(
                    shot.Id,
                    shot.Distance,
                    shot.Azimuth,
                    shot.Type,
                    [.. shot.LineMarkers
                        .OrderBy(lineMarker => lineMarker.Id)
                        .Select(lineMarker => new LineMarkerResponse(
                            lineMarker.Id,
                            lineMarker.Position,
                            lineMarker.Type,
                            lineMarker.Direction,
                            lineMarker.Color,
                            lineMarker.Note))],
                    [.. shot.UnsurveyedLines
                        .OrderBy(unsurveyedLine => unsurveyedLine.Id)
                        .Select(unsurveyedLine => new ProjectMapUnsurveyedLine(
                            unsurveyedLine.Id,
                            unsurveyedLine.Position,
                            unsurveyedLine.OffsetDistance,
                            unsurveyedLine.OffsetDirection,
                            unsurveyedLine.Direction))]))]);
    }
}
