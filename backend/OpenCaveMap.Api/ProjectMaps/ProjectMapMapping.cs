using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.ProjectMaps;

/// <summary>
/// Builds a project's <see cref="ProjectMapResponse"/> from its segments.
/// </summary>
public static class ProjectMapMapping
{
    /// <summary>
    /// The project map of a project's segments, each with its stations, shots, line markers and unsurveyed lines
    /// loaded. Nothing places one segment relative to another yet, so each segment is a group of one, with its first
    /// station at the group's origin.
    /// </summary>
    public static ProjectMapResponse Of(IEnumerable<Segment> segments)
    {
        return new ProjectMapResponse(
            [.. segments
                .OrderBy(segment => segment.Number)
                .Select(segment => new ProjectMapGroup([ToSegment(segment)]))]);
    }

    private static ProjectMapSegment ToSegment(Segment segment)
    {
        var stations = segment.Stations.OrderBy(station => station.Position).ToList();
        var shots = segment.Shots.OrderBy(shot => shot.Position).ToList();
        var positions = StationPositions.Of(
            [.. stations.Select(station => station.Depth)],
            [.. shots.Select(shot => (shot.Distance, shot.Azimuth))]);

        return new ProjectMapSegment(
            segment.Id,
            segment.Number,
            segment.Name,
            [.. stations.Select((station, index) => new ProjectMapStation(
                station.Id,
                station.Depth,
                station.OpenWater,
                station.StationType,
                positions[index].East,
                positions[index].North))],
            [.. shots.Select(shot => new ProjectMapShot(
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
