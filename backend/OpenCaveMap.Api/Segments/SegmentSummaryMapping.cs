using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Segments;

/// <summary>
/// What a segment's row in a list needs: the segment's identity, name and date, and its readings in metres, in order
/// along the line. Small enough for the segment list to load for every segment without the notes.
/// </summary>
public sealed record SegmentInMetres(
    int Id,
    int Number,
    string? Name,
    DateOnly? SurveyDate,
    IReadOnlyList<StationInMetres> Stations,
    IReadOnlyList<ShotInMetres> Shots);

public sealed record StationInMetres(decimal Depth, bool OpenWater, StationType StationType);

public sealed record ShotInMetres(decimal Distance, decimal Azimuth, ShotType Type);

/// <summary>
/// Builds a segment's row in a list of segments, as the segment list and a Mnemo import return it.
/// </summary>
public static class SegmentSummaryMapping
{
    /// <summary>
    /// A loaded segment's row, with lengths and readings in the project's unit system. Its stations and shots must be
    /// loaded.
    /// </summary>
    public static SegmentSummary Of(Segment segment, UnitSystem unitSystem)
    {
        return Of(
            new SegmentInMetres(
                segment.Id,
                segment.Number,
                segment.Name,
                segment.SurveyDate,
                [.. segment.Stations
                    .OrderBy(station => station.Position)
                    .Select(station => new StationInMetres(station.Depth, station.OpenWater, station.StationType))],
                [.. segment.Shots
                    .OrderBy(shot => shot.Position)
                    .Select(shot => new ShotInMetres(shot.Distance, shot.Azimuth, shot.Type))]),
            unitSystem);
    }

    /// <summary>
    /// The row, with lengths and readings in the project's unit system. The total is summed in metres, then converted.
    /// </summary>
    public static SegmentSummary Of(SegmentInMetres segment, UnitSystem unitSystem)
    {
        return new SegmentSummary(
            segment.Id,
            segment.Number,
            segment.Name,
            segment.SurveyDate,
            segment.Stations.Count,
            LengthUnits.FromMetres(segment.Shots.Sum(shot => shot.Distance), unitSystem),
            unitSystem,
            SegmentReadingsMapping.FromMetres(
                segment.Stations, segment.Shots.Select(shot => (shot.Distance, shot.Azimuth, shot.Type)), unitSystem));
    }
}
