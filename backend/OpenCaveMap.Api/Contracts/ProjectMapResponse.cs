using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// A project's project map: every segment of the project, in groups. A group is the segments that are placed relative
/// to each other, and each station's position is within its group. Where the groups lie relative to each other is the
/// frontend's to lay out. Every length the project map is drawn from is in metres (ADR 0001), whatever the project's
/// unit system. A station's depth and a shot's distance also come as readings in the project's unit system, for listing
/// a segment beside the drawing. Every value is unrounded.
/// </summary>
/// <param name="UnitSystem">The project's unit system, which the readings are expressed in.</param>
/// <param name="Groups">Ordered by the lowest segment number in each.</param>
/// <param name="Connections">Every connection of the project, in the order they were made.</param>
public record ProjectMapResponse(
    UnitSystem UnitSystem, IReadOnlyList<ProjectMapGroup> Groups, IReadOnlyList<ConnectionResponse> Connections);

/// <summary>
/// Segments placed relative to each other: those connected to each other, directly or through other segments.
/// A segment with no connection is a group of one. The group's origin is the first station of its lowest-numbered
/// segment, and two connected stations have the same position.
/// </summary>
/// <param name="Segments">Ordered by segment number.</param>
public record ProjectMapGroup(IReadOnlyList<ProjectMapSegment> Segments);

/// <summary>
/// A segment as the project map draws and lists it. Stations and shots are in order along the line: shot n runs from station n-1
/// to station n, so there is one more station than shots.
/// </summary>
public record ProjectMapSegment(
    int Id,
    int Number,
    DateOnly? SurveyDate,
    string? Name,
    string? Note,
    IReadOnlyList<ProjectMapStation> Stations,
    IReadOnlyList<ProjectMapShot> Shots);

/// <param name="Depth">In metres.</param>
/// <param name="DepthReading">The depth in the project's unit system.</param>
/// <param name="East">Where the station lies seen from above: metres east of its group's origin.</param>
/// <param name="North">Where the station lies seen from above: metres north of its group's origin.</param>
/// <param name="OpenWater">The station's own mark, as stored with its segment.</param>
/// <param name="StationType">The station's own type, as stored with its segment.</param>
/// <param name="CombinedMarks">
/// The marks its point is drawn with, combined from every station connected to it, directly or through other stations.
/// Every station at a point has the same ones, and a station with no connection has its own.
/// </param>
public record ProjectMapStation(
    int Id,
    decimal Depth,
    decimal DepthReading,
    string? Note,
    bool OpenWater,
    StationType StationType,
    ProjectMapMarks CombinedMarks,
    double East,
    double North);

/// <summary>
/// The marks a point is drawn with.
/// </summary>
public record ProjectMapMarks(bool OpenWater, StationType StationType);

/// <param name="Distance">In metres.</param>
/// <param name="DistanceReading">The distance in the project's unit system.</param>
/// <param name="Azimuth">In degrees.</param>
/// <param name="LineMarkers">What is fixed to the line along the shot, in the order they were added.</param>
/// <param name="UnsurveyedLines">The lines seen off to the side of the shot and not surveyed, in the order they were added.</param>
public record ProjectMapShot(
    int Id,
    decimal Distance,
    decimal DistanceReading,
    decimal Azimuth,
    ShotType Type,
    string? Note,
    IReadOnlyList<LineMarkerResponse> LineMarkers,
    IReadOnlyList<ProjectMapUnsurveyedLine> UnsurveyedLines);

/// <summary>
/// An unsurveyed line placed relative to a point on its shot with compass directions (ADR 0005), as
/// <see cref="UnsurveyedLineResponse"/> is, but with its offset distance in metres, as the project map's are.
/// </summary>
/// <param name="OffsetDistance">How far its start is from the point on the shot, in metres.</param>
public record ProjectMapUnsurveyedLine(
    int Id, double Position, double OffsetDistance, double OffsetDirection, double Direction, string? Note);
