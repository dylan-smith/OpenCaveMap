using Microsoft.AspNetCore.Mvc.ModelBinding;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Segments;
using OpenCaveMap.Api.Validation;

namespace OpenCaveMap.Api.Mnemo;

/// <summary>
/// A chosen recording that has passed every rule, with the segment it becomes, ready to store.
/// </summary>
public sealed record ValidRecordingChoice(Recording Recording, ValidSegment Segment);

/// <summary>
/// Validates an import: its file, and its choices against the recordings read from the file. A choice's messages are
/// keyed by its path (recordings[1].surveyDate, recordings[0].shots[2].distance), so the screen can put each on that
/// row, and the file's by file.
/// </summary>
public static class MnemoImportValidator
{
    private const string ListKey = "recordings";

    /// <summary>
    /// Reads the file, then validates the choices against it, so the file's and the choices' problems are reported
    /// together.
    /// </summary>
    public static async Task<IReadOnlyList<ValidRecordingChoice>?> ValidateAsync(
        IFormFile? file, IReadOnlyList<RecordingChoice?>? choices, ModelStateDictionary errors)
    {
        var recordings = await MnemoUpload.ReadAsync(file, errors);

        return Validate(recordings, choices, errors);
    }

    /// <summary>
    /// Each choice's recording and segment, in the order chosen, or null after adding a message to
    /// <paramref name="errors"/> for every problem found. With no <paramref name="recordings"/>, since the file couldn't
    /// be read, only what the choices hold themselves is checked.
    /// </summary>
    public static IReadOnlyList<ValidRecordingChoice>? Validate(
        IReadOnlyList<Recording>? recordings, IReadOnlyList<RecordingChoice?>? choices, ModelStateDictionary errors)
    {
        choices ??= [];

        if (choices.Count == 0)
        {
            errors.AddModelError(ListKey, "Choose at least one recording to import.");
        }

        var chosen = new HashSet<int>();
        var valid = choices
            .Select((choice, index) =>
                ValidateChoice(choice, FieldRules.ItemKey(ListKey, index), recordings, chosen, errors))
            .ToList();

        // Every choice is present when nothing was rejected.
        return recordings is not null && errors.IsValid ? [.. valid.Select(choice => choice!)] : null;
    }

    private static ValidRecordingChoice? ValidateChoice(
        RecordingChoice? choice,
        string path,
        IReadOnlyList<Recording>? recordings,
        HashSet<int> chosen,
        ModelStateDictionary errors)
    {
        // A missing choice is read as a blank one, so its position and date are reported as required.
        choice ??= new RecordingChoice();

        var position = FieldRules.Required(choice.Position, $"{path}.position", "Position", errors);
        var surveyDate = FieldRules.Required(choice.SurveyDate, $"{path}.surveyDate", "Survey date", errors);

        if (position is not int index || recordings is null)
        {
            return null;
        }

        if (index < 0 || index >= recordings.Count)
        {
            errors.AddModelError($"{path}.position", "This file has no recording at this position.");
            return null;
        }

        if (!chosen.Add(index))
        {
            errors.AddModelError($"{path}.position", "This recording is chosen more than once.");
            return null;
        }

        if (surveyDate is not DateOnly date)
        {
            return null;
        }

        // The conversion keys its messages by the segment's fields (shots[1].distance), which are this choice's.
        var segmentErrors = new ModelStateDictionary();
        var segment = RecordingConversion.ToSegment(recordings[index], date, segmentErrors);

        foreach (var (key, entry) in segmentErrors)
        {
            foreach (var error in entry.Errors)
            {
                errors.AddModelError($"{path}.{key}", error.ErrorMessage);
            }
        }

        return segment is null ? null : new ValidRecordingChoice(recordings[index], segment);
    }
}
