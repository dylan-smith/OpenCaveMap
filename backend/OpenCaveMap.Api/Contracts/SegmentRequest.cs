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

public class StationRequest : StationMarksRequest
{
    public int? Id { get; set; }

    /// <summary>
    /// In the request's unit system.
    /// </summary>
    [Required(ErrorMessage = "Depth is required.")]
    public decimal? Depth { get; set; }

    public string? Note { get; set; }
}

public class ShotRequest : ShotTypeRequest
{
    public const int MaxLineMarkers = 50;
    public const string TooManyLineMarkers = "A shot can have at most 50 line markers.";
    public const int MaxUnsurveyedLines = 50;
    public const string TooManyUnsurveyedLines = "A shot can have at most 50 unsurveyed lines.";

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

    public string? Note { get; set; }

    /// <summary>
    /// What is fixed to the line along this shot. Left out, the shot has none.
    /// </summary>
    [MaxLength(MaxLineMarkers, ErrorMessage = TooManyLineMarkers)]
    [NoNullItems(ErrorMessage = "A line marker can't be null.")]
    public List<LineMarkerRequest>? LineMarkers { get; set; }

    /// <summary>
    /// The lines seen off to the side of this shot and not surveyed, counted apart from its line markers. Left out, the
    /// shot has none.
    /// </summary>
    [MaxLength(MaxUnsurveyedLines, ErrorMessage = TooManyUnsurveyedLines)]
    [NoNullItems(ErrorMessage = "An unsurveyed line can't be null.")]
    public List<UnsurveyedLineRequest>? UnsurveyedLines { get; set; }
}

/// <summary>
/// A line marker on a shot. One with an identity may have been on another shot of the segment, and moves to this one.
/// </summary>
public class LineMarkerRequest : LineMarkerFieldsRequest
{
    public int? Id { get; set; }
}

/// <summary>
/// A line seen off to the side of a shot and not surveyed, placed relative to a point on the shot with compass
/// directions (ADR 0005). One with an identity may have been off another shot of the segment, and moves to this one.
/// </summary>
public class UnsurveyedLineRequest : UnsurveyedLineFieldsRequest
{
    public int? Id { get; set; }
}
