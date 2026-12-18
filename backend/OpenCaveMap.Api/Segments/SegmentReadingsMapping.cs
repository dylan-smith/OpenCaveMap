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
        IEnumerable<StationInMetres> stations,
        IEnumerable<(decimal Distance, decimal Azimuth, ShotType Type)> shots,
        UnitSystem unitSystem)
    {
        return new SegmentReadings(
            [.. stations.Select(station => new StationReadings(
                LengthUnits.FromMetres(station.Depth, unitSystem), station.OpenWater, station.StationType))],
            [.. shots.Select(shot => new ShotReadings(LengthUnits.FromMetres(shot.Distance, unitSystem), shot.Azimuth, shot.Type))]);
    }
}
