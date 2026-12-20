using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Connections;

/// <summary>
/// Makes the row of a new connection, as every connection is stored.
/// </summary>
public static class ConnectionFactory
{
    /// <summary>
    /// The connection in the project between the two stations, the lower id first, as a connection has no direction and
    /// a pair is stored once.
    /// </summary>
    public static Connection Create(int projectId, int stationId, int otherStationId)
    {
        return new Connection
        {
            ProjectId = projectId,
            StationId = Math.Min(stationId, otherStationId),
            OtherStationId = Math.Max(stationId, otherStationId),
        };
    }
}
