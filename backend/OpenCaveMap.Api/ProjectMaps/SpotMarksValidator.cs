using Microsoft.AspNetCore.Mvc.ModelBinding;
using OpenCaveMap.Api.Connections;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Validation;

namespace OpenCaveMap.Api.ProjectMaps;

/// <summary>
/// A spot marks request that has passed every rule, ready to store: every station at the spot, and the marks to write
/// to each.
/// </summary>
public sealed record ValidSpotMarks(IReadOnlySet<int> StationIds, bool OpenWater, StationType StationType);

/// <summary>
/// Validates a spot marks request against the project it is made in: the rule that needs the project's stations. The
/// request is one that has met the contract's rules (<see cref="SpotMarksRequest"/>), so every field is given.
/// </summary>
public static class SpotMarksValidator
{
    /// <summary>
    /// Returns the marks with the stations of the spot the request's station is at (see <see cref="StationSpots"/>),
    /// or null after adding a message to <paramref name="errors"/> when that station isn't in the project.
    /// </summary>
    /// <param name="stationIds">Every station of the project.</param>
    /// <param name="connections">The project's connections, each its two stations.</param>
    public static ValidSpotMarks? Validate(
        SpotMarksRequest request,
        IEnumerable<int> stationIds,
        IEnumerable<(int StationId, int OtherStationId)> connections,
        ModelStateDictionary errors)
    {
        var spot = StationSpots.Of(stationIds, connections)
            .FirstOrDefault(stations => stations.Contains(request.StationId!.Value));

        if (spot is null)
        {
            errors.AddModelError("stationId", FieldRules.StationNotInProject);
            return null;
        }

        return new ValidSpotMarks(spot, request.OpenWater!.Value, request.StationType!.Value);
    }
}
