using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;

namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// A recording in a Mnemo file to import as a segment, sent as the form fields recordings[i].position and
/// recordings[i].surveyDate. The rules that need only the choice are attributes here, checked before the controller
/// runs; the ones that need the file are in MnemoImportValidator. Each field is named as it's sent, so that the model
/// binder keeps its value under the same camelCase key as an attribute's message about it, and not under the
/// property's name, which would take the message's place.
/// </summary>
public class RecordingChoice
{
    /// <summary>
    /// The recording's position in the list of the file's recordings, from 0.
    /// </summary>
    [FromForm(Name = "position")]
    [Required(ErrorMessage = "Position is required.")]
    [Range(0, int.MaxValue, ErrorMessage = "Position must be 0 or more.")]
    public int? Position { get; set; }

    /// <summary>
    /// Left out when the survey date is unknown.
    /// </summary>
    [FromForm(Name = "surveyDate")]
    public DateOnly? SurveyDate { get; set; }
}
