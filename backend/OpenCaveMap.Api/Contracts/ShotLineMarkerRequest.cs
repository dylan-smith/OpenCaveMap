using System.ComponentModel.DataAnnotations;

namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// One line marker to save on its own, with the shot it is on. Each field's own rule is an attribute here. The rules
/// that need the project's shots are in ShotLineMarkerValidator.
/// </summary>
public class ShotLineMarkerRequest : LineMarkerFieldsRequest
{
    /// <summary>
    /// The shot it is on. A saved line marker sent with another shot of the project moves to that one.
    /// </summary>
    [Required(ErrorMessage = "Shot is required.")]
    public int? ShotId { get; set; }
}
