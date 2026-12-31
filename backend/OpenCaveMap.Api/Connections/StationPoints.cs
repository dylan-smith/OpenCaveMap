namespace OpenCaveMap.Api.Connections;

/// <summary>
/// The points in the cave a project's stations are at: stations connected to each other, directly or through other
/// stations, are at one point. A station with no connection is a point of one.
/// </summary>
public static class StationPoints
{
    /// <summary>
    /// The points of the stations given, each the set of the ids of every station there, given the two stations of each
    /// connection. A connection naming a station that isn't given is ignored. Points come in the order of their first
    /// station given.
    /// </summary>
    public static IReadOnlyList<IReadOnlySet<int>> Of(
        IEnumerable<int> stationIds, IEnumerable<(int StationId, int OtherStationId)> connections)
    {
        return ConnectedIds.Of(stationIds, connections);
    }
}
