using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Segments;

/// <summary>
/// Builds the <see cref="SegmentReadings"/> a segment map is drawn from, converted from metres to a unit system.
/// </summary>
public static class SegmentReadingsMapping
{
    /// <summary>
    /// A saved segment's readings, in order along the line. Its stations and shots must be loaded.
    /// </summary>
    public static SegmentReadings Of(Segment segment, UnitSystem unitSystem)
    {
        return FromMetres(
            segment.Stations.OrderBy(station => station.Position).Select(station => station.Depth),
            segment.Shots.OrderBy(shot => shot.Position).Select(shot => (shot.Distance, shot.Azimuth)),
            unitSystem);
    }

    /// <summary>
    /// Readings given in metres and in order, as a segment's or a converted recording's are.
    /// </summary>
    public static SegmentReadings FromMetres(
        IEnumerable<decimal> depths, IEnumerable<(decimal Distance, decimal Azimuth)> shots, UnitSystem unitSystem)
    {
        return new SegmentReadings(
            [.. depths.Select(depth => LengthUnits.FromMetres(depth, unitSystem))],
            [.. shots.Select(shot => new ShotReadings(LengthUnits.FromMetres(shot.Distance, unitSystem), shot.Azimuth))]);
    }
}
