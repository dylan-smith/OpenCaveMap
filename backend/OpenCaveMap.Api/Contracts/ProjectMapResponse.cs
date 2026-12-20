using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// A project's project map: every segment of the project, in groups. A group is the segments that are placed relative
/// to each other, and each station's position is within its group. Where the groups lie relative to each other is the
/// frontend's to lay out. Every length on the project map is in metres (ADR 0001), whatever the project's unit system,
/// since it is a drawing, and every value is unrounded.
/// </summary>
/// <param name="Groups">Ordered by the lowest segment number in each.</param>
/// <param name="Connections">Every connection of the project, in the order they were made.</param>
public record ProjectMapResponse(IReadOnlyList<ProjectMapGroup> Groups, IReadOnlyList<ConnectionResponse> Connections);

/// <summary>
/// Segments placed relative to each other: those that connections join together, directly or through other segments.
/// A segment with no connection is a group of one. The group's origin is the first station of its lowest-numbered
/// segment, and two connected stations have the same position.
/// </summary>
/// <param name="Segments">Ordered by segment number.</param>
public record ProjectMapGroup(IReadOnlyList<ProjectMapSegment> Segments);

/// <summary>
/// A segment as the project map draws it. Stations and shots are in order along the line: shot n runs from station n-1
/// to station n, so there is one more station than shots.
/// </summary>
public record ProjectMapSegment(
    int Id, int Number, string? Name, IReadOnlyList<ProjectMapStation> Stations, IReadOnlyList<ProjectMapShot> Shots);

/// <param name="Depth">In metres.</param>
/// <param name="East">Where the station lies seen from above: metres east of its group's origin.</param>
/// <param name="North">Where the station lies seen from above: metres north of its group's origin.</param>
public record ProjectMapStation(int Id, decimal Depth, bool OpenWater, StationType StationType, double East, double North);

/// <param name="Distance">In metres.</param>
/// <param name="Azimuth">In degrees.</param>
/// <param name="LineMarkers">What is fixed to the line along the shot, in the order they were added.</param>
/// <param name="UnsurveyedLines">The lines seen off to the side of the shot and not surveyed, in the order they were added.</param>
public record ProjectMapShot(
    int Id,
    decimal Distance,
    decimal Azimuth,
    ShotType Type,
    IReadOnlyList<LineMarkerResponse> LineMarkers,
    IReadOnlyList<ProjectMapUnsurveyedLine> UnsurveyedLines);

/// <summary>
/// An unsurveyed line placed relative to a point on its shot with compass directions (ADR 0005), as
/// <see cref="UnsurveyedLineResponse"/> is, but with its offset distance in metres, as the project map's are.
/// </summary>
/// <param name="OffsetDistance">How far its start is from the point on the shot, in metres.</param>
public record ProjectMapUnsurveyedLine(
    int Id, double Position, double OffsetDistance, double OffsetDirection, double Direction);
