using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// A segment ready to show in the entry screen, either saved or a blank new one (no ids or readings yet). Stations
/// and shots are in order along the line, and readings are unrounded.
/// </summary>
/// <param name="UnitSystem">The project's unit system, which the depths and distances are expressed in.</param>
public record SegmentResponse(
    int? Id,
    int Number,
    DateOnly? SurveyDate,
    string? Name,
    string? Note,
    UnitSystem UnitSystem,
    IReadOnlyList<StationResponse> Stations,
    IReadOnlyList<ShotResponse> Shots);

/// <param name="Depth">In the segment's unit system, or null when it hasn't been entered.</param>
/// <param name="OpenWater">Whether the surveyor marked the station as in open water. A new station isn't.</param>
/// <param name="StationType">Whether the surveyor marked the station as an end of line or a T. A new station is neither.</param>
/// <param name="Connections">
/// The station's connections, each naming the station at its other end, in another segment of the project. Only in
/// the response: a save neither takes nor needs them. A new station has none.
/// </param>
public record StationResponse(
    int? Id,
    decimal? Depth,
    string? Note,
    bool OpenWater,
    StationType StationType,
    IReadOnlyList<StationConnectionResponse> Connections);

/// <summary>
/// The station at the other end of one of a station's connections, with what its label is made from.
/// </summary>
/// <param name="StationId">The other station's identity.</param>
/// <param name="SegmentNumber">The number of the other station's segment.</param>
/// <param name="Position">The other station's position along its segment, counting from 0.</param>
public record StationConnectionResponse(int StationId, int SegmentNumber, int Position);

/// <param name="Distance">In the segment's unit system, or null when it hasn't been entered.</param>
/// <param name="Azimuth">In degrees, or null when it hasn't been entered.</param>
/// <param name="Type">A new shot is a permanent shot until the surveyor marks it as another type.</param>
/// <param name="LineMarkers">
/// What is fixed to the line along the shot, in the order they were added. A new shot has none.
/// </param>
/// <param name="UnsurveyedLines">
/// The lines seen off to the side of the shot and not surveyed, in the order they were added. A new shot has none.
/// </param>
public record ShotResponse(
    int? Id,
    decimal? Distance,
    decimal? Azimuth,
    ShotType Type,
    string? Note,
    IReadOnlyList<LineMarkerResponse> LineMarkers,
    IReadOnlyList<UnsurveyedLineResponse> UnsurveyedLines);

/// <param name="Position">
/// A fraction along the shot, from 0 at the station it runs from to 1 at the one it runs to, unrounded.
/// </param>
/// <param name="Direction">Which way an arrow points, or null for a cookie or a REM.</param>
public record LineMarkerResponse(
    int Id, double Position, LineMarkerType Type, LineMarkerDirection? Direction, LineMarkerColor Color, string? Note);

/// <summary>
/// A line seen off to the side of a shot and not surveyed, placed relative to a point on the shot with compass
/// directions (ADR 0005). Every value is unrounded.
/// </summary>
/// <param name="Position">
/// The point on the shot it is placed against: a fraction along it, from 0 at the station it runs from to 1 at the one
/// it runs to.
/// </param>
/// <param name="OffsetDistance">How far its start is from that point, in the segment's unit system.</param>
/// <param name="OffsetDirection">The compass direction its start lies in from that point, in degrees.</param>
/// <param name="Direction">The compass direction it heads from its start, in degrees.</param>
public record UnsurveyedLineResponse(
    int Id, double Position, double OffsetDistance, double OffsetDirection, double Direction, string? Note);
