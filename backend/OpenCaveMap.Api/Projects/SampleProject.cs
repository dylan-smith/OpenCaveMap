using OpenCaveMap.Api.Connections;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Segments;

namespace OpenCaveMap.Api.Projects;

/// <summary>
/// The project with example survey data that every new user is given, so they can see how the app works. Once added
/// it is the user's own, like any other project.
/// </summary>
/// <remarks>
/// Script 0005 gave the users who already had an account the project as it was then. It is a snapshot, and a change
/// here doesn't reach it: those sample projects have no connections, and nothing adds them.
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
            [Station(16, "Tie-off at the T", stationType: StationType.T), Station(16.5m), Station(17.5m),
                Station(18.5m, "tie-off on a boulder"), Station(19), Station(18.5m, "jump left"), Station(19)],
            [Shot(12, 45, lineMarkers: [
                    Arrow(0.4, LineMarkerDirection.TowardsFrom, LineMarkerColor.Red, "Exit via the T"),
                    Cookie(0.2, LineMarkerColor.White, "KR")]),
                Shot(9, 62),
                Shot(15, 78, lineMarkers: [Arrow(0.75, LineMarkerDirection.TowardsFrom, LineMarkerColor.Yellow)],
                    unsurveyedLines: [UnsurveyedLine(0.72, 3, 345, 338, "Gold line, tight")]),
                Shot(11.5m, 110, "restriction"),
                Shot(12, 95, lineMarkers: [Arrow(0.5, LineMarkerDirection.TowardsTo, LineMarkerColor.Blue),
                    Cookie(0.82, LineMarkerColor.Orange, "Team Kraken, in the jump")],
                    unsurveyedLines: [UnsurveyedLine(0.55, 2.5, 188, 197)]),
                Shot(6, 70, lineMarkers: [
                    Rem(0.3, LineMarkerColor.Yellow, "Exit downstream, past the jump to the T")])]),
        new(
            new DateOnly(2026, 3, 14),
            null,
            null,
            [Station(18.5m, "Jump from the main line"), Station(19.5m, stationType: StationType.EndOfLine), Station(20),
                Station(20, "line ends, passage continues", stationType: StationType.EndOfLine)],
            [JumpShot(6, 350), Shot(9, 5, "low bedding plane"), Shot(7.5m, 330)]),
        new(
            new DateOnly(2026, 4, 2),
            "Downstream to the sump",
            "Second dive of the resurvey. Silted out on the way back, so the last shot was checked on the next dive.",
            [Station(16), Station(14.5m), Station(13.5m, "cookie"), Station(12.5m),
                Station(11.5m, "Sump pool, surface above", openWater: true, stationType: StationType.EndOfLine)],
            [Shot(15, 225, lineMarkers: [Rem(0.15, LineMarkerColor.Red, "Exit via the T")]),
                Shot(12, 210, lineMarkers: [Arrow(0.6, LineMarkerDirection.TowardsFrom, LineMarkerColor.Red),
                    Cookie(0.85, LineMarkerColor.Green, "AL")],
                    unsurveyedLines: [UnsurveyedLine(0.63, 4, 122, 114, "Drops down a slope")]),
                Shot(18, 238),
                Shot(10, 190, "restriction")]),
    ];

    /// <summary>
    /// The sample's connections, each its two stations as a segment's number and the station's position along it. The
    /// downstream segment starts at the T where the main line starts, at the same depth. The jump is left unconnected,
    /// so a new user sees a segment not yet placed and has one to connect: its first station meets the main line's
    /// "jump left", at the same depth. No two connect segments already connected, so they close no loop.
    /// </summary>
    private static IReadOnlyList<(SampleStation Station, SampleStation OtherStation)> Connections { get; } =
    [
        (new SampleStation(Segment: 1, Position: 0), new SampleStation(Segment: 3, Position: 0)),
    ];

    /// <summary>
    /// Adds the sample project to <paramref name="owner"/>'s account and saves it with whatever else is waiting to be
    /// saved. Its segments are numbered in order from 1, as if the user had added them. It takes two saves, as a
    /// connection needs its stations' ids, so the caller wraps the call in a transaction to keep the sample whole. It
    /// is given to the owner as they join, so it is created when they are.
    /// </summary>
    public static async Task AddAsync(OpenCaveMapDbContext dbContext, User owner, CancellationToken cancellationToken)
    {
        var project = new Project
        {
            Name = Name,
            User = owner,
            UnitSystem = UnitSystem.Metric,
            IsSample = true,
            CreatedAt = owner.CreatedAt,
        };
        dbContext.Projects.Add(project);

        var segments = Segments.Select(segment => SegmentFactory.Create(segment, owner.CreatedAt)).ToList();
        foreach (var segment in segments)
        {
            segment.Project = project;
            SegmentFactory.IssueNextNumber(project, segment);
            dbContext.Segments.Add(segment);
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        int StationId(SampleStation station)
        {
            return segments.Single(segment => segment.Number == station.Segment).Stations
                .Single(row => row.Position == station.Position).Id;
        }

        foreach (var (station, otherStation) in Connections)
        {
            dbContext.Connections.Add(ConnectionFactory.Create(project.Id, StationId(station), StationId(otherStation)));
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private static ValidStation Station(
        decimal depth, string? note = null, bool openWater = false, StationType stationType = StationType.None)
    {
        return new ValidStation(Id: null, depth, note, openWater, stationType);
    }

    private static ValidShot Shot(
        decimal distance,
        decimal azimuth,
        string? note = null,
        IReadOnlyList<ValidLineMarker>? lineMarkers = null,
        IReadOnlyList<ValidUnsurveyedLine>? unsurveyedLines = null)
    {
        return new ValidShot(
            Id: null, distance, azimuth, ShotType.Permanent, note, LineMarkers: lineMarkers ?? [],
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
        return new ValidLineMarker(Id: null, position, LineMarkerType.Arrow, direction, color, note);
    }

    private static ValidLineMarker Cookie(double position, LineMarkerColor color, string? note = null)
    {
        return WithoutDirection(LineMarkerType.Cookie, position, color, note);
    }

    private static ValidLineMarker Rem(double position, LineMarkerColor color, string? note = null)
    {
        return WithoutDirection(LineMarkerType.Rem, position, color, note);
    }

    // A cookie or a REM, which points neither way.
    private static ValidLineMarker WithoutDirection(
        LineMarkerType type, double position, LineMarkerColor color, string? note)
    {
        return new ValidLineMarker(Id: null, position, type, Direction: null, color, note);
    }

    private static ValidShot JumpShot(decimal distance, decimal azimuth)
    {
        return new ValidShot(Id: null, distance, azimuth, ShotType.Jump, Note: null, LineMarkers: [], UnsurveyedLines: []);
    }

    // A station of the sample, named before it has an id: its segment's number and its position along it.
    private sealed record SampleStation(int Segment, int Position);
}
