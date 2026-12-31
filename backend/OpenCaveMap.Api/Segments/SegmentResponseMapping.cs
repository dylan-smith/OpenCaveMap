using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Segments;

/// <summary>
/// Builds the <see cref="SegmentResponse"/> of a saved segment, converted from metres to a unit system.
/// </summary>
public static class SegmentResponseMapping
{
    /// <summary>
    /// The segment, with its stations, shots, line markers and unsurveyed lines loaded. Depths and distances, and
    /// unsurveyed lines' offset distances, are converted to the unit system. Each station has its connections from the
    /// lookup, keyed by station.
    /// </summary>
    public static SegmentResponse Of(
        Segment segment, UnitSystem unitSystem, ILookup<int, StationConnectionResponse> connections)
    {
        return new SegmentResponse(
            segment.Id,
            segment.Number,
            segment.SurveyDate,
            segment.Name,
            segment.Note,
            unitSystem,
            [.. segment.Stations
                .OrderBy(station => station.Position)
                .Select(station => new StationResponse(
                    station.Id,
                    LengthUnits.FromMetres(station.Depth, unitSystem),
                    station.Note,
                    station.OpenWater,
                    station.StationType,
                    [.. connections[station.Id]]))],
            [.. segment.Shots
                .OrderBy(shot => shot.Position)
                .Select(shot => new ShotResponse(
                    shot.Id,
                    LengthUnits.FromMetres(shot.Distance, unitSystem),
                    shot.Azimuth,
                    shot.Type,
                    shot.Note,
                    LineMarkersOf(shot),
                    [.. shot.UnsurveyedLines
                        .OrderBy(unsurveyedLine => unsurveyedLine.Id)
                        .Select(unsurveyedLine => new UnsurveyedLineResponse(
                            unsurveyedLine.Id,
                            unsurveyedLine.Position,
                            LengthUnits.FromMetres(unsurveyedLine.OffsetDistance, unitSystem),
                            unsurveyedLine.OffsetDirection,
                            unsurveyedLine.Direction,
                            unsurveyedLine.Note))]))]);
    }

    /// <summary>
    /// The shot's line markers, in the order they were added. They hold no length, so every unit system has them alike.
    /// </summary>
    public static IReadOnlyList<LineMarkerResponse> LineMarkersOf(Shot shot)
    {
        return [.. shot.LineMarkers
            .OrderBy(lineMarker => lineMarker.Id)
            .Select(LineMarkerOf)];
    }

    public static LineMarkerResponse LineMarkerOf(LineMarker lineMarker)
    {
        return new LineMarkerResponse(
            lineMarker.Id,
            lineMarker.Position,
            lineMarker.Type,
            lineMarker.Direction,
            lineMarker.Color,
            lineMarker.Note);
    }
}
