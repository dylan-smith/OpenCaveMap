using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Data;

namespace OpenCaveMap.Api.Connections;

/// <summary>
/// Removes the connections of stations that are going. A connection goes when either of its stations goes, and the
/// database doesn't cascade from a station to its connections (SQL Server refuses a second cascade path to the
/// table), so whatever removes stations calls this before its save, and the one save removes both.
/// </summary>
public static class StationConnections
{
    /// <summary>
    /// Marks every connection of the stations given for removal by the next save.
    /// </summary>
    public static async Task RemoveAsync(OpenCaveMapDbContext dbContext, IReadOnlyCollection<int> stationIds)
    {
        if (stationIds.Count == 0)
        {
            return;
        }

        var connections = await dbContext.Connections
            .Where(connection =>
                stationIds.Contains(connection.StationId) || stationIds.Contains(connection.OtherStationId))
            .ToListAsync();

        dbContext.Connections.RemoveRange(connections);
    }
}
