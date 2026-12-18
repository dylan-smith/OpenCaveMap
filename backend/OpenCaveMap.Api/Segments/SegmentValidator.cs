using Microsoft.AspNetCore.Mvc.ModelBinding;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Validation;

namespace OpenCaveMap.Api.Segments;

/// <summary>
/// A segment request that has passed every rule, ready to store. Readings are converted to metres and rounded to what
/// the database keeps, and names and notes are trimmed, with blank ones absent.
/// </summary>
public sealed record ValidSegment(
    DateOnly? SurveyDate,
    string? Name,
    string? Note,
    IReadOnlyList<ValidStation> Stations,
    IReadOnlyList<ValidShot> Shots);

public sealed record ValidStation(int? Id, decimal Depth, string? Note, bool OpenWater, StationType StationType);

public sealed record ValidShot(
    int? Id,
    decimal Distance,
    decimal Azimuth,
    ShotType Type,
    string? Note,
    IReadOnlyList<ValidLineMarker> LineMarkers,
    IReadOnlyList<ValidUnsurveyedLine> UnsurveyedLines);

/// <param name="Id">
/// One of the saved segment's line markers, on this shot or another of its shots, or null for a new one.
/// </param>
/// <param name="Direction">An arrow's direction, or null for a cookie or a REM.</param>
public sealed record ValidLineMarker(
    int? Id, double Position, LineMarkerType Type, LineMarkerDirection? Direction, LineMarkerColor Color, string? Note);

/// <param name="Id">
/// One of the saved segment's unsurveyed lines, off this shot or another of its shots, or null for a new one.
/// </param>
/// <param name="OffsetDistance">In metres, unrounded.</param>
public sealed record ValidUnsurveyedLine(
    int? Id, double Position, double OffsetDistance, double OffsetDirection, double Direction, string? Note);

/// <summary>
/// Validates a segment request and turns it into a <see cref="ValidSegment"/>: the rules the contract can't express,
/// which span fields, apply to a converted value or need the saved segment. The request is one that has met the
/// contract's rules (<see cref="SegmentRequest"/>), so its unit system, every station and shot and their
/// readings are present, and there are at least two stations. Each message is keyed by the camelCase path of the field
/// it belongs to (shots, stations[1].depth, stations[2].id), so the entry screen can put it beside that field.
/// </summary>
public static class SegmentValidator
{
    public const int NameMaxLength = 200;
    public const int SegmentNoteMaxLength = 2000;
    public const int RowNoteMaxLength = 500;

    // Depths and distances are stored with six decimal places, azimuths with three.
    private const int LengthDecimals = 6;
    private const int AzimuthDecimals = 3;

    // Kept below this so they fit their storage.
    private const decimal LengthLimit = 100_000m;

    /// <summary>
    /// Returns the segment, or null after adding a message to <paramref name="errors"/> for every problem found.
    /// </summary>
    /// <param name="replacing">
    /// The saved segment the request replaces, whose stations and shots the request's identities must belong to.
    /// Null for a new segment, whose identities are ignored.
    /// </param>
    public static ValidSegment? Validate(SegmentRequest request, ModelStateDictionary errors, Segment? replacing = null)
    {
        var unitSystem = request.UnitSystem!.Value;
        var name = FieldRules.OptionalText(request.Name, "name", "Name", NameMaxLength, errors);
        var note = FieldRules.OptionalText(request.Note, "note", "Note", SegmentNoteMaxLength, errors);

        var stationRequests = request.Stations!;
        var shotRequests = request.Shots ?? [];

        if (shotRequests.Count != stationRequests.Count - 1)
        {
            errors.AddModelError("shots", "A segment needs exactly one fewer shot than it has stations.");
        }

        var stations = stationRequests
            .Select((station, index) =>
                ValidateStation(station, FieldRules.ItemKey("stations", index), unitSystem, errors))
            .ToList();

        var shots = shotRequests
            .Select((shot, index) =>
                ValidateShot(shot, FieldRules.ItemKey("shots", index), unitSystem, errors))
            .ToList();

        CheckShotsReachTheirStations(stations, shots, errors);

        if (replacing is not null)
        {
            CheckIdentities(
                stationRequests.Select((station, index) => (station.Id, FieldRules.ItemKey("stations", index))),
                replacing.Stations.Select(station => station.Id),
                "station",
                errors);
            CheckIdentities(
                shotRequests.Select((shot, index) => (shot.Id, FieldRules.ItemKey("shots", index))),
                replacing.Shots.Select(shot => shot.Id),
                "shot",
                errors);
            // A line marker may be sent under any shot of the segment, which is how one moves to another shot.
            CheckIdentities(
                shotRequests.SelectMany((shot, shotIndex) => (shot.LineMarkers ?? []).Select((lineMarker, index) =>
                    (lineMarker.Id, FieldRules.ItemKey($"{FieldRules.ItemKey("shots", shotIndex)}.lineMarkers", index)))),
                replacing.Shots.SelectMany(shot => shot.LineMarkers).Select(lineMarker => lineMarker.Id),
                "line marker",
                errors);
            // So may an unsurveyed line.
            CheckIdentities(
                shotRequests.SelectMany((shot, shotIndex) => (shot.UnsurveyedLines ?? []).Select((unsurveyedLine, index) =>
                    (unsurveyedLine.Id, FieldRules.ItemKey($"{FieldRules.ItemKey("shots", shotIndex)}.unsurveyedLines", index)))),
                replacing.Shots.SelectMany(shot => shot.UnsurveyedLines).Select(unsurveyedLine => unsurveyedLine.Id),
                "unsurveyed line",
                errors);
        }

        // Every station and shot is present when nothing was rejected.
        return errors.IsValid
            ? new ValidSegment(request.SurveyDate, name, note, stations!, shots!)
            : null;
    }

    private static ValidStation? ValidateStation(
        StationRequest station, string path, UnitSystem unitSystem, ModelStateDictionary errors)
    {
        var depth = ValidateLength(station.Depth!.Value, $"{path}.depth", "Depth", allowZero: true, unitSystem, errors);
        var note = FieldRules.OptionalText(station.Note, $"{path}.note", "Note", RowNoteMaxLength, errors);

        return depth is decimal value
            ? new ValidStation(station.Id, value, note, station.OpenWater!.Value, station.StationType!.Value)
            : null;
    }

    private static ValidShot? ValidateShot(
        ShotRequest shot, string path, UnitSystem unitSystem, ModelStateDictionary errors)
    {
        var distance = ValidateLength(shot.Distance!.Value, $"{path}.distance", "Distance", allowZero: false, unitSystem, errors);
        var note = FieldRules.OptionalText(shot.Note, $"{path}.note", "Note", RowNoteMaxLength, errors);
        var lineMarkers = (shot.LineMarkers ?? [])
            .Select((lineMarker, index) =>
                ValidateLineMarker(lineMarker, FieldRules.ItemKey($"{path}.lineMarkers", index), errors))
            .ToList();

        // Every line marker is present when none was rejected.
        return distance is decimal value && !lineMarkers.Contains(null)
            ? new ValidShot(
                shot.Id,
                value,
                StoredAzimuth(shot.Azimuth!.Value),
                shot.Type!.Value,
                note,
                lineMarkers!,
                [.. (shot.UnsurveyedLines ?? []).Select(unsurveyedLine => ToUnsurveyedLine(unsurveyedLine, unitSystem))])
            : null;
    }

    // The contract has every other rule a line marker has. Only an arrow points a way, so it alone has a direction.
    private static ValidLineMarker? ValidateLineMarker(
        LineMarkerRequest lineMarker, string path, ModelStateDictionary errors)
    {
        var type = lineMarker.Type!.Value;
        var directionProblem = (type, lineMarker.Direction) switch
        {
            (LineMarkerType.Arrow, null) => "Direction is required for an arrow.",
            (not LineMarkerType.Arrow, not null) => $"A {TypeName(type)} has no direction.",
            _ => null,
        };

        if (directionProblem is not null)
        {
            errors.AddModelError($"{path}.direction", directionProblem);
            return null;
        }

        return new ValidLineMarker(
            lineMarker.Id,
            lineMarker.Position!.Value,
            type,
            lineMarker.Direction,
            lineMarker.Color!.Value,
            FieldRules.Trimmed(lineMarker.Note));
    }

    // Every rule an unsurveyed line has is the contract's, so it only needs its distance in metres and its note
    // trimmed. Nothing is rounded, since every value was set by eye.
    private static ValidUnsurveyedLine ToUnsurveyedLine(UnsurveyedLineRequest unsurveyedLine, UnitSystem unitSystem)
    {
        return new ValidUnsurveyedLine(
            unsurveyedLine.Id,
            unsurveyedLine.Position!.Value,
            LengthUnits.ToMetres(unsurveyedLine.OffsetDistance!.Value, unitSystem),
            unsurveyedLine.OffsetDirection!.Value,
            unsurveyedLine.Direction!.Value,
            FieldRules.Trimmed(unsurveyedLine.Note));
    }

    // A line marker's type by its name, as a message writes it within a sentence.
    private static string TypeName(LineMarkerType type)
    {
        return type switch
        {
            LineMarkerType.Arrow => "arrow",
            LineMarkerType.Cookie => "cookie",
            _ => "REM",
        };
    }

    // A shot can't be shorter than the depth change between its stations, compared as stored. A shot is checked only
    // when its distance and both its stations' depths passed their own rules.
    private static void CheckShotsReachTheirStations(
        List<ValidStation?> stations, List<ValidShot?> shots, ModelStateDictionary errors)
    {
        for (var index = 0; index < shots.Count && index + 1 < stations.Count; index++)
        {
            if (shots[index] is { } shot
                && stations[index] is { } from
                && stations[index + 1] is { } to
                && Math.Abs(from.Depth - to.Depth) > shot.Distance)
            {
                errors.AddModelError(
                    $"{FieldRules.ItemKey("shots", index)}.distance",
                    "Distance must be at least the depth change between this shot's stations.");
            }
        }
    }

    // Each identity must be one of the segment's own rows, and appear only once. Rows without one are new. Each row is
    // given with the key of its item in the request (shots[1]).
    private static void CheckIdentities(
        IEnumerable<(int? Id, string Item)> rows, IEnumerable<int> segmentIds, string row, ModelStateDictionary errors)
    {
        var belonging = segmentIds.ToHashSet();
        var seen = new HashSet<int>();

        foreach (var (id, item) in rows)
        {
            if (id is not int value)
            {
                continue;
            }

            var key = $"{item}.id";

            if (!belonging.Contains(value))
            {
                errors.AddModelError(key, $"This {row} isn't part of the segment.");
            }
            else if (!seen.Add(value))
            {
                errors.AddModelError(key, $"This {row} appears more than once.");
            }
        }
    }

    // Converted to metres before it's rounded and checked, so the limits apply to the value that's stored.
    private static decimal? ValidateLength(
        decimal value, string key, string reading, bool allowZero, UnitSystem unitSystem, ModelStateDictionary errors)
    {
        var metres = Math.Round(LengthUnits.ToMetres(value, unitSystem), LengthDecimals, MidpointRounding.AwayFromZero);

        if (allowZero && value < 0)
        {
            errors.AddModelError(key, $"{reading} must be zero or more.");
            return null;
        }

        if (!allowZero && metres <= 0)
        {
            errors.AddModelError(key, $"{reading} must be more than zero.");
            return null;
        }

        if (metres >= LengthLimit)
        {
            errors.AddModelError(key, $"{reading} must be less than 100,000 m.");
            return null;
        }

        return metres;
    }

    // 360 is stored as 0, so due north is stored one way. The contract keeps it from 0 to 360.
    private static decimal StoredAzimuth(decimal value)
    {
        var degrees = Math.Round(value, AzimuthDecimals, MidpointRounding.AwayFromZero);

        return degrees == 360 ? 0 : degrees;
    }
}
