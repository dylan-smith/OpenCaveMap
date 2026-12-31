using System.ComponentModel.DataAnnotations;

namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// The marks to give a point in the cave: the station given and every station connected to it, directly or through other
/// stations. Any station at the point names it. Each field's own rule is an attribute here. The rule that needs the
/// project's stations is in PointMarksValidator.
/// </summary>
public class PointMarksRequest : StationMarksRequest
{
    [Required(ErrorMessage = "Station is required.")]
    public int? StationId { get; set; }
}
