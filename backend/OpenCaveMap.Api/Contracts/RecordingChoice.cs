namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// A recording in a Mnemo file to import as a segment, sent as the form fields recordings[i].position and
/// recordings[i].surveyDate. Everything is optional, so that the API, not the model binder, decides what's missing and
/// writes that message, keyed by its field.
/// </summary>
public class RecordingChoice
{
    /// <summary>
    /// The recording's position in the list of the file's recordings, from 0.
    /// </summary>
    public int? Position { get; set; }

    public DateOnly? SurveyDate { get; set; }
}
