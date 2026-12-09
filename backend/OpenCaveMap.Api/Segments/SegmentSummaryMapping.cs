using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Segments;

/// <summary>
/// Builds a segment's row in a list of segments, as the segment list and a Mnemo import return it.
/// </summary>
public static class SegmentSummaryMapping
{
    /// <summary>
    /// The segment's row, with lengths and readings in the project's unit system. Its stations and shots must be loaded.
    /// </summary>
    public static SegmentSummary Of(Segment segment, UnitSystem unitSystem)
    {
        return new SegmentSummary(
            segment.Id,
            segment.Number,
            segment.Name,
            segment.SurveyDate,
            segment.Stations.Count,
            LengthUnits.FromMetres(segment.Shots.Sum(shot => shot.Distance), unitSystem),
            unitSystem,
            SegmentReadingsMapping.Of(segment, unitSystem));
    }
}
