using System.ComponentModel.DataAnnotations;
using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// The type a save writes to a shot, on its own or with the rest of the shot (<see cref="ShotRequest"/>).
/// </summary>
public class ShotTypeRequest
{
    /// <summary>
    /// Whether the shot is a permanent shot or a jump shot.
    /// </summary>
    [Required(ErrorMessage = "Shot type is required.")]
    public ShotType? Type { get; set; }
}
