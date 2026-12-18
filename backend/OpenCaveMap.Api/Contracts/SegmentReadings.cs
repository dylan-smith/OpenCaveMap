using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// The readings a segment map is drawn from: each station's depth and its marks, and each shot's
/// distance, azimuth and type, in order along the line, unrounded. Shot n runs from station n-1 to station n, so there
/// is one more station than shots.
/// </summary>
public record SegmentReadings(IReadOnlyList<StationReadings> Stations, IReadOnlyList<ShotReadings> Shots);

/// <param name="Depth">In the unit system of the response that carries the readings.</param>
/// <param name="OpenWater">Whether the station is in open water, which a segment map draws with a disc behind it.</param>
/// <param name="EndOfLine">Whether the station is an end of line, where the permanent line stops.</param>
public record StationReadings(decimal Depth, bool OpenWater, bool EndOfLine);

/// <param name="Distance">In the unit system of the response that carries the readings.</param>
/// <param name="Azimuth">In degrees.</param>
/// <param name="Type">Whether the shot is a permanent shot or a jump shot, which a segment map draws dashed.</param>
public record ShotReadings(decimal Distance, decimal Azimuth, ShotType Type);
