using System.ComponentModel.DataAnnotations;
using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// What a save writes to a line marker, whole. The rule that spans its fields is in LineMarkerValidator.
/// </summary>
public abstract class LineMarkerFieldsRequest
{
    /// <summary>
    /// A fraction along the shot, from 0 at the station it runs from to 1 at the one it runs to.
    /// </summary>
    [Required(ErrorMessage = "Position is required.")]
    [Range(0.0, 1.0, ErrorMessage = "Position must be from 0 to 1.")]
    public double? Position { get; set; }

    [Required(ErrorMessage = "Type is required.")]
    public LineMarkerType? Type { get; set; }

    /// <summary>
    /// Which way an arrow points. An arrow must have one, and a cookie or a REM must not.
    /// </summary>
    public LineMarkerDirection? Direction { get; set; }

    [Required(ErrorMessage = "Color is required.")]
    public LineMarkerColor? Color { get; set; }

    /// <summary>
    /// Trimmed, and absent when blank.
    /// </summary>
    [MaxLength(500, ErrorMessage = "Note must be 500 characters or fewer.")]
    public string? Note { get; set; }
}
