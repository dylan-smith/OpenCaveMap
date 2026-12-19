using System.ComponentModel.DataAnnotations;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Validation;

namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// A whole segment to save. The rules that concern one field are attributes here: they are checked before the
/// controller runs, and the OpenAPI document shows them. The rules that span fields, apply to a value once it's
/// converted (a reading in metres, trimmed text) or need the saved segment are in SegmentValidator.
/// </summary>
public class SegmentRequest
{
    /// <summary>
    /// Null when the survey date is unknown.
    /// </summary>
    public DateOnly? SurveyDate { get; set; }

    public string? Name { get; set; }

    public string? Note { get; set; }

    /// <summary>
    /// The unit system the depths and distances are in. It's used to convert them even when the project's own setting
    /// has changed since.
    /// </summary>
    [Required(ErrorMessage = "Unit system is required.")]
    public UnitSystem? UnitSystem { get; set; }

    /// <summary>
    /// In order along the segment.
    /// </summary>
    [Required(ErrorMessage = "A segment needs at least two stations.")]
    [MinLength(2, ErrorMessage = "A segment needs at least two stations.")]
    [NoNullItems(ErrorMessage = "A station can't be null.")]
    public List<StationRequest>? Stations { get; set; }

    /// <summary>
    /// In order along the segment: one fewer than the stations.
    /// </summary>
    [NoNullItems(ErrorMessage = "A shot can't be null.")]
    public List<ShotRequest>? Shots { get; set; }
}

public class StationRequest
{
    public int? Id { get; set; }

    /// <summary>
    /// In the request's unit system.
    /// </summary>
    [Required(ErrorMessage = "Depth is required.")]
    public decimal? Depth { get; set; }

    public string? Note { get; set; }

    /// <summary>
    /// Whether the station is in open water. Required, since a save replaces the whole segment and a missing value
    /// would clear the mark.
    /// </summary>
    [Required(ErrorMessage = "Open water is required.")]
    public bool? OpenWater { get; set; }

    /// <summary>
    /// Whether the station is an end of line, a T, or neither. Required, since a save replaces the whole segment and a
    /// missing value would clear the mark.
    /// </summary>
    [Required(ErrorMessage = "Station type is required.")]
    public StationType? StationType { get; set; }
}

public class ShotRequest
{
    public int? Id { get; set; }

    /// <summary>
    /// In the request's unit system.
    /// </summary>
    [Required(ErrorMessage = "Distance is required.")]
    public decimal? Distance { get; set; }

    /// <summary>
    /// In degrees.
    /// </summary>
    [Required(ErrorMessage = "Azimuth is required.")]
    [Range(
        typeof(decimal),
        "0",
        "360",
        ParseLimitsInInvariantCulture = true,
        ConvertValueInInvariantCulture = true,
        ErrorMessage = "Azimuth must be from 0 to 360.")]
    public decimal? Azimuth { get; set; }

    [Required(ErrorMessage = "Shot type is required.")]
    public ShotType? Type { get; set; }

    public string? Note { get; set; }

    /// <summary>
    /// What is fixed to the line along this shot. Left out, the shot has none.
    /// </summary>
    [MaxLength(50, ErrorMessage = "A shot can have at most 50 line markers.")]
    [NoNullItems(ErrorMessage = "A line marker can't be null.")]
    public List<LineMarkerRequest>? LineMarkers { get; set; }

    /// <summary>
    /// The lines seen off to the side of this shot and not surveyed, counted apart from its line markers. Left out, the
    /// shot has none.
    /// </summary>
    [MaxLength(50, ErrorMessage = "A shot can have at most 50 unsurveyed lines.")]
    [NoNullItems(ErrorMessage = "An unsurveyed line can't be null.")]
    public List<UnsurveyedLineRequest>? UnsurveyedLines { get; set; }
}

/// <summary>
/// A line marker on a shot. One with an identity may have been on another shot of the segment, and moves to this one.
/// </summary>
public class LineMarkerRequest
{
    public int? Id { get; set; }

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

/// <summary>
/// A line seen off to the side of a shot and not surveyed, placed relative to a point on the shot with compass
/// directions (ADR 0005). One with an identity may have been off another shot of the segment, and moves to this one.
/// </summary>
public class UnsurveyedLineRequest
{
    public int? Id { get; set; }

    /// <summary>
    /// The point on the shot it is placed against: a fraction along it, from 0 at the station it runs from to 1 at the
    /// one it runs to.
    /// </summary>
    [Required(ErrorMessage = "Position is required.")]
    [Range(0.0, 1.0, ErrorMessage = "Position must be from 0 to 1.")]
    public double? Position { get; set; }

    /// <summary>
    /// How far its start is from that point, in the request's unit system. Zero starts it on the shot.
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
