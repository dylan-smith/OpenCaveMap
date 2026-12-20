using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Data;

namespace OpenCaveMap.Api.Connections;

/// <summary>
/// Finds a segment's stations' connections, and removes those of stations that are going. A connection goes when
/// either of its stations goes, and the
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

    /// <summary>
    /// The connections of the stations given, all in one segment of the project, keyed by station: each names the
    /// station at its other end, which is in another segment, with its segment's number and its position. One query
    /// for them all, joined through the project's segments, so no other user's station can appear.
    /// </summary>
    public static async Task<ILookup<int, StationConnectionResponse>> OfStationsAsync(
        OpenCaveMapDbContext dbContext, int projectId, IReadOnlyCollection<int> stationIds)
    {
        // A connection's two stations are never in one segment, so only one end is among the stations given.
        var ends = await (
            from connection in dbContext.Connections.AsNoTracking()
            where connection.ProjectId == projectId
                && (stationIds.Contains(connection.StationId) || stationIds.Contains(connection.OtherStationId))
            let own = stationIds.Contains(connection.StationId) ? connection.StationId : connection.OtherStationId
            let other = stationIds.Contains(connection.StationId) ? connection.OtherStationId : connection.StationId
            from segment in dbContext.Segments
            where segment.ProjectId == projectId
            from station in segment.Stations
            where station.Id == other
            orderby connection.Id
            select new { Own = own, Other = new StationConnectionResponse(station.Id, segment.Number, station.Position) })
            .ToListAsync();

        return ends.ToLookup(end => end.Own, end => end.Other);
    }
}
