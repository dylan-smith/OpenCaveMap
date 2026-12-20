using Microsoft.AspNetCore.Mvc.ModelBinding;
using OpenCaveMap.Api.Contracts;

namespace OpenCaveMap.Api.Connections;

/// <summary>
/// A connection request that has passed every rule, ready to store: its two stations, the lower id first, as a
/// connection is stored.
/// </summary>
public sealed record ValidConnection(int StationId, int OtherStationId);

/// <summary>
/// Validates a connection request against the project it is made in: the rules that need the project's stations and
/// its other connections. The request is one that has met the contract's rules (<see cref="ConnectionRequest"/>), so
/// both stations are given. Each message is keyed by the camelCase path of the field it belongs to.
/// </summary>
public static class ConnectionValidator
{
    public const string LoopMessage = "These stations are already connected through their segments, and a loop can't be closed yet.";

    /// <summary>
    /// Returns the connection, or null after adding a message to <paramref name="errors"/> for every problem found.
    /// Each station must be in the project. Connections never form a loop, so the two stations must not already be in
    /// one group (see <see cref="SegmentGroups"/>): that refuses two stations of one segment, a second connection
    /// between two segments, and one that closes a chain. A station may have several connections.
    /// </summary>
    /// <param name="stationSegments">The segment of each station of the project, by the station's id.</param>
    /// <param name="connections">The project's connections, each its two stations.</param>
    public static ValidConnection? Validate(
        ConnectionRequest request,
        IReadOnlyDictionary<int, int> stationSegments,
        IEnumerable<(int StationId, int OtherStationId)> connections,
        ModelStateDictionary errors)
    {
        var stationId = request.StationId!.Value;
        var otherStationId = request.OtherStationId!.Value;
        var found = true;

        foreach (var (id, key) in new[] { (stationId, "stationId"), (otherStationId, "otherStationId") })
        {
            if (!stationSegments.ContainsKey(id))
            {
                errors.AddModelError(key, "That station isn't in this project.");
                found = false;
            }
        }

        if (!found)
        {
            return null;
        }

        var groups = SegmentGroups.Of(
            stationSegments.Values.Distinct(),
            connections
                .Where(connection =>
                    stationSegments.ContainsKey(connection.StationId) &&
                    stationSegments.ContainsKey(connection.OtherStationId))
                .Select(connection => (stationSegments[connection.StationId], stationSegments[connection.OtherStationId])));
        var segment = stationSegments[stationId];
        var otherSegment = stationSegments[otherStationId];

        if (groups.Any(group => group.Contains(segment) && group.Contains(otherSegment)))
        {
            errors.AddModelError("otherStationId", LoopMessage);
            return null;
        }

        return new ValidConnection(Math.Min(stationId, otherStationId), Math.Max(stationId, otherStationId));
    }
}
