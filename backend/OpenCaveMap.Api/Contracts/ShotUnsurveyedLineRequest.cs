using System.ComponentModel.DataAnnotations;

namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// One unsurveyed line to save on its own, with the shot it is off and its offset distance in metres, as the project
/// map's lengths are. Each field's own rule is an attribute here. The rules that need the project's shots are in
/// ShotItemValidator.
/// </summary>
public class ShotUnsurveyedLineRequest : UnsurveyedLineFieldsRequest
{
    /// <summary>
    /// The shot it is off. A saved unsurveyed line sent with another shot of its segment moves to that one.
    /// </summary>
    [Required(ErrorMessage = "Shot is required.")]
    public int? ShotId { get; set; }
}
