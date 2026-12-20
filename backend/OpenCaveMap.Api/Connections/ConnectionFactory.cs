using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Connections;

/// <summary>
/// Turns a checked connection into the row of a new one, as every connection is stored.
/// </summary>
public static class ConnectionFactory
{
    /// <summary>
    /// The connection between the two stations, the lower id first, as a connection has no direction and a pair is
    /// stored once. It still needs its project.
    /// </summary>
    public static Connection Create(ValidConnection input)
    {
        return new Connection
        {
            StationId = Math.Min(input.StationId, input.OtherStationId),
            OtherStationId = Math.Max(input.StationId, input.OtherStationId),
        };
    }
}
