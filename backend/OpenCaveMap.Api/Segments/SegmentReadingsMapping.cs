using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Segments;

/// <summary>
/// Builds the <see cref="SegmentReadings"/> a segment map is drawn from, converted from metres to a unit system.
/// </summary>
public static class SegmentReadingsMapping
{
    /// <summary>
    /// Readings given in metres and in order, as a segment's or a converted recording's are.
    /// </summary>
    public static SegmentReadings FromMetres(
        IEnumerable<decimal> depths, IEnumerable<(decimal Distance, decimal Azimuth, ShotType Type)> shots, UnitSystem unitSystem)
    {
        return new SegmentReadings(
            [.. depths.Select(depth => LengthUnits.FromMetres(depth, unitSystem))],
            [.. shots.Select(shot => new ShotReadings(LengthUnits.FromMetres(shot.Distance, unitSystem), shot.Azimuth, shot.Type))]);
    }
}
