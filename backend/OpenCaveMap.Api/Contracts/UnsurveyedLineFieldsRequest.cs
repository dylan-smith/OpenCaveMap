using System.ComponentModel.DataAnnotations;

namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// What a save writes to an unsurveyed line, whole: its place relative to a point on its shot, with compass directions
/// (ADR 0005), and its note. Every rule is an attribute here.
/// </summary>
public abstract class UnsurveyedLineFieldsRequest
{
    /// <summary>
    /// The point on the shot it is placed against: a fraction along it, from 0 at the station it runs from to 1 at the
    /// one it runs to.
    /// </summary>
    [Required(ErrorMessage = "Position is required.")]
    [Range(0.0, 1.0, ErrorMessage = "Position must be from 0 to 1.")]
    public double? Position { get; set; }

    /// <summary>
    /// How far its start is from that point: in the request's unit system when it is saved with its segment, and in
    /// metres when it is saved on its own. Zero starts it on the shot.
    /// </summary>
    [Required(ErrorMessage = "Offset distance is required.")]
    [Range(0.0, double.MaxValue, ErrorMessage = "Offset distance must be zero or more.")]
    public double? OffsetDistance { get; set; }

    /// <summary>
    /// The compass direction its start lies in from that point, in degrees. Required at zero distance too, where it
    /// changes nothing.
    /// </summary>
    [Required(ErrorMessage = "Offset direction is required.")]
    [Range(0.0, 360.0, ErrorMessage = "Offset direction must be from 0 to 360.")]
    public double? OffsetDirection { get; set; }

    /// <summary>
    /// The compass direction it heads from its start, in degrees.
    /// </summary>
    [Required(ErrorMessage = "Direction is required.")]
    [Range(0.0, 360.0, ErrorMessage = "Direction must be from 0 to 360.")]
    public double? Direction { get; set; }

    /// <summary>
    /// Trimmed, and absent when blank.
    /// </summary>
    [MaxLength(500, ErrorMessage = "Note must be 500 characters or fewer.")]
    public string? Note { get; set; }
}
