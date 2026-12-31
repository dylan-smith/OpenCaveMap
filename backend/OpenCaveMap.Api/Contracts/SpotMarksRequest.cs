using System.ComponentModel.DataAnnotations;

namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// The marks to give a spot: the station given and every station connected to it, directly or through other
/// stations. Any station at the spot names it. Each field's own rule is an attribute here. The rule that needs the
/// project's stations is in SpotMarksValidator.
/// </summary>
public class SpotMarksRequest : StationMarksRequest
{
    [Required(ErrorMessage = "Station is required.")]
    public int? StationId { get; set; }
}
