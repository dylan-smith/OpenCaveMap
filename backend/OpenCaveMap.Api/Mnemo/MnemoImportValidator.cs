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
/// Validates an import's choices against the recordings read from its file: the rules that need the file. The rules
/// that need only the request, that the file is sent and each choice has a position and a survey date, are the
/// contract's, checked before this runs. A choice's messages are keyed by its path (recordings[1].position,
/// recordings[0].shots[2].distance), so the screen can put each on that row, and the file's by file.
/// </summary>
public static class MnemoImportValidator
{
    private const string ListKey = "recordings";

    /// <summary>
    /// Reads the file, then validates the choices against it. Null after adding a message, when the file can't be read
    /// or any choice is refused.
    /// </summary>
    public static async Task<IReadOnlyList<ValidRecordingChoice>?> ValidateAsync(
        IFormFile file, IReadOnlyList<RecordingChoice> choices, ModelStateDictionary errors)
    {
        var recordings = await MnemoUpload.ReadAsync(file, errors);

        return recordings is null ? null : Validate(recordings, choices, errors);
    }

    /// <summary>
    /// Each choice's recording and segment, in the order chosen, or null after adding a message to
    /// <paramref name="errors"/> for every problem found.
    /// </summary>
    public static IReadOnlyList<ValidRecordingChoice>? Validate(
        IReadOnlyList<Recording> recordings, IReadOnlyList<RecordingChoice> choices, ModelStateDictionary errors)
    {
        var chosen = new HashSet<int>();
        var valid = choices
            .Select((choice, index) =>
                ValidateChoice(choice, FieldRules.ItemKey(ListKey, index), recordings, chosen, errors))
            .ToList();

        // Every choice is present when nothing was rejected.
        return errors.IsValid ? [.. valid.Select(choice => choice!)] : null;
    }

    private static ValidRecordingChoice? ValidateChoice(
        RecordingChoice choice,
        string path,
        IReadOnlyList<Recording> recordings,
        HashSet<int> chosen,
        ModelStateDictionary errors)
    {
        // The contract requires both, and a position of 0 or more.
        var index = choice.Position!.Value;
        var date = choice.SurveyDate!.Value;

        if (index >= recordings.Count)
        {
            errors.AddModelError($"{path}.position", "This file has no recording at this position.");
            return null;
        }

        if (!chosen.Add(index))
        {
            errors.AddModelError($"{path}.position", "This recording is chosen more than once.");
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
