using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Segments;

namespace OpenCaveMap.Api.Projects;

/// <summary>
/// The project with example survey data that every new user is given, so they can see how the app works. Once added
/// it is the user's own, like any other project.
/// </summary>
/// <remarks>
/// Script 0005 gave the same project to the users who already had an account. It is a snapshot: a change here needn't
/// reach it.
/// </remarks>
public static class SampleProject
{
    public const string Name = "Sample: Crystal Cave";

    /// <summary>
    /// The sample's segments, in the order they were added, as the segment validator would have passed them: in
    /// metres, with tidy readings.
    /// </summary>
    public static IReadOnlyList<ValidSegment> Segments { get; } =
    [
        new(
            new DateOnly(2026, 3, 14),
            "Main line upstream",
            "Visibility about 12 m, light flow against us. Started at the T where the main line meets the upstream tunnel.",
            [Station(16, "Tie-off at the T"), Station(16.5m), Station(17.5m), Station(18.5m, "line arrow"), Station(19),
                Station(18.5m, "jump left"), Station(19)],
            [Shot(12, 45, arrows: [Arrow(0.4, LineMarkerDirection.TowardsFrom, LineMarkerColor.Red, "Exit via the T")]),
                Shot(9, 62),
                Shot(15, 78, arrows: [Arrow(0.75, LineMarkerDirection.TowardsFrom, LineMarkerColor.Yellow)],
                    unsurveyedLines: [UnsurveyedLine(0.72, 3, 345, 338, "Gold line, tight")]),
                Shot(11.5m, 110, "restriction"),
                Shot(12, 95, arrows: [Arrow(0.5, LineMarkerDirection.TowardsTo, LineMarkerColor.Blue)],
                    unsurveyedLines: [UnsurveyedLine(0.55, 2.5, 188, 197)]),
                Shot(6, 70)]),
        new(
            new DateOnly(2026, 3, 14),
            null,
            null,
            [Station(18.5m, "Jump from the main line"), Station(19.5m), Station(20),
                Station(20, "line ends, passage continues")],
            [JumpShot(6, 350), Shot(9, 5, "low bedding plane"), Shot(7.5m, 330)]),
        new(
            new DateOnly(2026, 4, 2),
            "Downstream to the sump",
            "Second dive of the resurvey. Silted out on the way back, so the last shot was checked on the next dive.",
            [Station(16), Station(14.5m), Station(13.5m, "cookie"), Station(12.5m),
                Station(11.5m, "Sump pool, surface above", openWater: true)],
            [Shot(15, 225),
                Shot(12, 210, arrows: [Arrow(0.6, LineMarkerDirection.TowardsFrom, LineMarkerColor.Red)],
                    unsurveyedLines: [UnsurveyedLine(0.63, 4, 122, 114, "Drops down a slope")]),
                Shot(18, 238), Shot(10, 190, "restriction")]),
    ];

    /// <summary>
    /// Adds the sample project to <paramref name="owner"/>'s account, to be saved with the next save. Its segments are
    /// numbered in order from 1, as if the user had added them.
    /// </summary>
    public static void Add(OpenCaveMapDbContext dbContext, User owner)
    {
        var project = new Project { Name = Name, User = owner, UnitSystem = UnitSystem.Metric };
        dbContext.Projects.Add(project);

        foreach (var segment in Segments.Select(SegmentFactory.Create))
        {
            segment.Project = project;
            SegmentFactory.IssueNextNumber(project, segment);
            dbContext.Segments.Add(segment);
        }
    }

    private static ValidStation Station(decimal depth, string? note = null, bool openWater = false)
    {
        return new ValidStation(Id: null, depth, note, openWater);
    }

    private static ValidShot Shot(
        decimal distance,
        decimal azimuth,
        string? note = null,
        IReadOnlyList<ValidLineMarker>? arrows = null,
        IReadOnlyList<ValidUnsurveyedLine>? unsurveyedLines = null)
    {
        return new ValidShot(
            Id: null, distance, azimuth, ShotType.Permanent, note, LineMarkers: arrows ?? [],
            UnsurveyedLines: unsurveyedLines ?? []);
    }

    // An unsurveyed line seen beside an arrow, offsetDistance metres off the shot.
    private static ValidUnsurveyedLine UnsurveyedLine(
        double position, double offsetDistance, double offsetDirection, double direction, string? note = null)
    {
        return new ValidUnsurveyedLine(Id: null, position, offsetDistance, offsetDirection, direction, note);
    }

    private static ValidLineMarker Arrow(
        double position, LineMarkerDirection direction, LineMarkerColor color, string? note = null)
    {
        return new ValidLineMarker(Id: null, position, direction, color, note);
    }

    private static ValidShot JumpShot(decimal distance, decimal azimuth)
    {
        return new ValidShot(Id: null, distance, azimuth, ShotType.Jump, Note: null, LineMarkers: [], UnsurveyedLines: []);
    }
}
