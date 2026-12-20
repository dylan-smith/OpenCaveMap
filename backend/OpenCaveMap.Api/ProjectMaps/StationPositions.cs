namespace OpenCaveMap.Api.ProjectMaps;

/// <summary>
/// A station's position seen from above, in metres east and north of its group's origin, unrounded.
/// </summary>
public readonly record struct StationPosition(double East, double North);

/// <summary>
/// Where a segment's stations lie seen from above (ADR 0003): the first at the origin, and each one after it a shot's
/// horizontal length from the one before, in the shot's azimuth. A shot's horizontal length is its distance shortened
/// by the depth change between its stations, and is zero when that change is more than the distance, which no real
/// shot can have. Azimuths are taken as recorded, with no correction for declination. The segment map works out the
/// same positions in the frontend, from readings as they are typed.
/// </summary>
public static class StationPositions
{
    /// <summary>
    /// The positions of a segment's stations, given each station's depth and each shot's distance in metres and its
    /// azimuth in degrees, in order along the line, where shot n runs from station n to station n + 1.
    /// </summary>
    public static IReadOnlyList<StationPosition> Of(
        IReadOnlyList<decimal> depths, IReadOnlyList<(decimal Distance, decimal Azimuth)> shots)
    {
        if (depths.Count == 0)
        {
            return [];
        }

        var positions = new List<StationPosition>(depths.Count) { new(0, 0) };

        for (var index = 0; index < shots.Count && index + 1 < depths.Count; index++)
        {
            var distance = (double)shots[index].Distance;
            var drop = (double)(depths[index + 1] - depths[index]);
            var length = Math.Sqrt(Math.Max(0, (distance * distance) - (drop * drop)));
            var radians = (double)shots[index].Azimuth * Math.PI / 180;
            var last = positions[index];
            positions.Add(new(last.East + (length * Math.Sin(radians)), last.North + (length * Math.Cos(radians))));
        }

        return positions;
    }
}
