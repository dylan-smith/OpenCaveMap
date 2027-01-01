namespace OpenCaveMap.Api.Connections;

/// <summary>
/// The spots a project's stations are at: stations connected to each other, directly or through other
/// stations, are at one spot. A station with no connection is a spot of one.
/// </summary>
public static class StationSpots
{
    /// <summary>
    /// The spots of the stations given, each the set of the ids of every station there, given the two stations of each
    /// connection. A connection naming a station that isn't given is ignored. Spots come in the order of their first
    /// station given.
    /// </summary>
    public static IReadOnlyList<IReadOnlySet<int>> Of(
        IEnumerable<int> stationIds, IEnumerable<(int StationId, int OtherStationId)> connections)
    {
        return ConnectedIds.Of(stationIds, connections);
    }
}
