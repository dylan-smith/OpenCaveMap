using Microsoft.AspNetCore.Mvc.ModelBinding;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Segments;

namespace OpenCaveMap.Api.Mnemo;

/// <summary>
/// Turns a recording into a segment's readings (ADR 0002): one depth for each station and one distance and azimuth for
/// each shot, in recorded order. Everything else the device measured is dropped.
/// </summary>
public static class RecordingConversion
{
    /// <summary>
    /// The segment, checked by <see cref="SegmentValidator"/> as a hand-entered one is, or null after its messages are
    /// added to <paramref name="errors"/>, keyed as the validator keys them (shots[0].distance).
    /// </summary>
    /// <remarks>
    /// The request is built here, not sent, so <see cref="SegmentRequest"/>'s attributes don't run on it. It meets
    /// them by construction instead: the unit system and every reading are set, a recording has at least
    /// one shot (<see cref="MnemoFile"/> leaves out those without), so at least two stations, and each azimuth is a
    /// mean heading, from 0 up to but not including 360.
    /// </remarks>
    public static ValidSegment? ToSegment(Recording recording, DateOnly? surveyDate, ModelStateDictionary errors)
    {
        var request = new SegmentRequest
        {
            SurveyDate = surveyDate,
            Name = recording.Name,
            UnitSystem = UnitSystem.Metric,
            Stations = [.. StationsInMetres(recording).Select(station => new StationRequest
            {
                Depth = station.Depth,
                OpenWater = station.OpenWater,
                StationType = station.StationType,
            })],
            Shots = [.. ShotsInMetres(recording).Select(shot => new ShotRequest
            {
                Distance = shot.Distance,
                Azimuth = shot.Azimuth,
                Type = shot.Type,
            })],
        };

        return SegmentValidator.Validate(request, errors);
    }

    /// <summary>
    /// The readings <see cref="ToSegment"/> sends to the validator, converted to <paramref name="unitSystem"/>: not
    /// checked, rounded or normalised as the validator would, so they are given for every recording, including one
    /// it would refuse.
    /// </summary>
    public static SegmentReadings Readings(Recording recording, UnitSystem unitSystem)
    {
        return SegmentReadingsMapping.FromMetres(StationsInMetres(recording), ShotsInMetres(recording), unitSystem);
    }

    // Each station's depth in metres. A recording doesn't say which stations are in open water, and one started above
    // water says nothing about it either, so no station is until the surveyor marks it. Nor does a recording say where
    // the line ends, and where the surveyor stopped recording is no sign of it, so every station is neither an end of line nor a T.
    private static IEnumerable<StationInMetres> StationsInMetres(Recording recording)
    {
        return StationDepths(recording).Select(depth => new StationInMetres(Depth: depth, OpenWater: false, StationType: StationType.None));
    }

    // Each shot's distance in metres and its azimuth, the mean of the headings the device read at its two ends. A
    // recording doesn't say which shots were along a jump line, so every shot is a permanent shot until the surveyor
    // marks it.
    private static IEnumerable<(decimal Distance, decimal Azimuth, ShotType Type)> ShotsInMetres(Recording recording)
    {
        return recording.Shots.Select(
            shot => (shot.Length, MeanHeading(shot.HeadingIn, shot.HeadingOut), ShotType.Permanent));
    }

    // The circular mean of two headings is halfway along the shorter arc between them, so 359 and 1 give 0, not 180.
    // Worked in decimals rather than through sines and cosines, so it is exact. Headings 180 apart have no mean, and
    // are given the one 90 clockwise of the first.
    private static decimal MeanHeading(decimal first, decimal second)
    {
        var turn = (second - first) % 360;

        if (turn > 180)
        {
            turn -= 360;
        }
        else if (turn <= -180)
        {
            turn += 360;
        }

        var mean = (first + (turn / 2)) % 360;

        return mean < 0 ? mean + 360 : mean;
    }

    /// <summary>
    /// The depth of each station in metres, in recorded order: one more than the shots. Each shot reads a depth at the
    /// station before it (depth in) and the one after it (depth out), so a middle station has two readings and takes
    /// their mean. A recording started above water reads a little below zero, which is stored as the surface.
    /// </summary>
    public static IEnumerable<decimal> StationDepths(Recording recording)
    {
        return Enumerable.Range(0, recording.Shots.Count + 1).Select(index => StationDepth(recording.Shots, index));
    }

    private static decimal StationDepth(IReadOnlyList<RecordingShot> shots, int index)
    {
        var depth = index == 0 ? shots[0].DepthIn
            : index == shots.Count ? shots[^1].DepthOut
            : (shots[index - 1].DepthOut + shots[index].DepthIn) / 2;

        return Math.Max(depth, 0);
    }
}
