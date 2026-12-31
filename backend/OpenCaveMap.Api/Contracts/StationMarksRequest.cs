using System.ComponentModel.DataAnnotations;
using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// The marks a save writes to a station. Both are required, since a save writes them whole and a missing value would
/// clear the mark.
/// </summary>
public abstract class StationMarksRequest
{
    /// <summary>
    /// Whether the station is in open water.
    /// </summary>
    [Required(ErrorMessage = "Open water is required.")]
    public bool? OpenWater { get; set; }

    /// <summary>
    /// Whether the station is an end of line, a T, or neither.
    /// </summary>
    [Required(ErrorMessage = "Station type is required.")]
    public StationType? StationType { get; set; }
}
