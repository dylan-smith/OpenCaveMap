using System.ComponentModel.DataAnnotations;

namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// A connection to make: two stations, in different segments of the project, that are the same point in the cave. A
/// connection has no direction, so which station is which makes no difference to it. Each field's own rule is an
/// attribute here. The rules that need the project's stations and connections are in ConnectionValidator.
/// </summary>
public class ConnectionRequest
{
    [Required(ErrorMessage = "Station is required.")]
    public int? StationId { get; set; }

    [Required(ErrorMessage = "Other station is required.")]
    public int? OtherStationId { get; set; }
}
