using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// The readings a segment map is drawn from: each station's depth and whether it is in open water, and each shot's
/// distance, azimuth and type, in order along the line, unrounded. Shot n runs from station n-1 to station n, so there
/// is one more depth than shots.
/// </summary>
/// <param name="Depths">Each station's depth, in the unit system of the response that carries the readings.</param>
/// <param name="OpenWater">Whether each station is in open water, which a segment map draws with a disc behind it.</param>
public record SegmentReadings(IReadOnlyList<decimal> Depths, IReadOnlyList<bool> OpenWater, IReadOnlyList<ShotReadings> Shots);

/// <param name="Distance">In the unit system of the response that carries the readings.</param>
/// <param name="Azimuth">In degrees.</param>
/// <param name="Type">Whether the shot is a permanent shot or a jump shot, which a segment map draws dashed.</param>
public record ShotReadings(decimal Distance, decimal Azimuth, ShotType Type);
