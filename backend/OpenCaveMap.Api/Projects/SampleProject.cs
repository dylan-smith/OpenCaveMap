using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Models;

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
    /// The sample's segments, in the order they were added, as a user would have entered them: in metres, with tidy
    /// readings.
    /// </summary>
    public static IReadOnlyList<SegmentRequest> Segments =>
    [
        Segment(
            "2026-03-14",
            "Main line upstream",
            "Visibility about 12 m, light flow against us. Started at the T where the main line meets the upstream tunnel.",
            [Station(16, "Tie-off at the T"), Station(16.5m), Station(17.5m), Station(18.5m, "line arrow"), Station(19),
                Station(18.5m, "jump left"), Station(19)],
            [Shot(12, 45), Shot(9, 62), Shot(15, 78), Shot(11.5m, 110, "restriction"), Shot(12, 95), Shot(6, 70)]),
        Segment(
            "2026-03-14",
            null,
            null,
            [Station(18.5m, "Jump from the main line"), Station(19.5m), Station(20),
                Station(20, "line ends, passage continues")],
            [Shot(6, 350), Shot(9, 5, "low bedding plane"), Shot(7.5m, 330)]),
        Segment(
            "2026-04-02",
            "Downstream to the sump",
            "Second dive of the resurvey. Silted out on the way back, so the last shot was checked on the next dive.",
            [Station(16), Station(14.5m), Station(13.5m, "cookie"), Station(12.5m), Station(11.5m, "Sump pool, surface above")],
            [Shot(15, 225), Shot(12, 210), Shot(18, 238), Shot(10, 190, "restriction")]),
    ];

    /// <summary>
    /// Adds the sample project to <paramref name="owner"/>'s account, to be saved with the next save. Its segments are
    /// numbered in order from 1, as if the user had added them.
    /// </summary>
    public static void Add(OpenCaveMapDbContext dbContext, User owner)
    {
        var segments = Segments;
        var project = new Project
        {
            Name = Name,
            User = owner,
            UnitSystem = UnitSystem.Metric,
            LastSegmentNumber = segments.Count,
        };

        dbContext.Projects.Add(project);
        dbContext.Segments.AddRange(segments.Select((segment, index) => new Segment
        {
            Project = project,
            Number = index + 1,
            SurveyDate = segment.SurveyDate!.Value,
            Name = segment.Name,
            Note = segment.Note,
            Stations = [.. segment.Stations!.Select((station, position) => new Station
            {
                Position = position,
                Depth = station!.Depth!.Value,
                Note = station.Note,
            })],
            Shots = [.. segment.Shots!.Select((shot, index) => new Shot
            {
                Position = index + 1,
                Distance = shot!.Distance!.Value,
                Azimuth = shot.Azimuth!.Value,
                Note = shot.Note,
            })],
        }));
    }

    private static SegmentRequest Segment(
        string surveyDate, string? name, string? note, List<StationRequest?> stations, List<ShotRequest?> shots)
    {
        return new SegmentRequest
        {
            SurveyDate = DateOnly.Parse(surveyDate, System.Globalization.CultureInfo.InvariantCulture),
            Name = name,
            Note = note,
            UnitSystem = UnitSystem.Metric,
            Stations = stations,
            Shots = shots,
        };
    }

    private static StationRequest Station(decimal depth, string? note = null)
    {
        return new StationRequest { Depth = depth, Note = note };
    }

    private static ShotRequest Shot(decimal distance, decimal azimuth, string? note = null)
    {
        return new ShotRequest { Distance = distance, Azimuth = azimuth, Note = note };
    }
}
