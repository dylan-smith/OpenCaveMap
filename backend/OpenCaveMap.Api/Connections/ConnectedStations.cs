using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Data;

namespace OpenCaveMap.Api.Connections;

/// <summary>
/// The stations a segment's stations are connected to, which the segment response names so that the entry screen can
/// say which connections go with a station it removes.
/// </summary>
public static class ConnectedStations
{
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
            let ownIsFirst = stationIds.Contains(connection.StationId)
            from segment in dbContext.Segments
            where segment.ProjectId == projectId
            from station in segment.Stations
            where station.Id == (ownIsFirst ? connection.OtherStationId : connection.StationId)
            orderby connection.Id
            select new
            {
                Own = ownIsFirst ? connection.StationId : connection.OtherStationId,
                Other = new StationConnectionResponse(station.Id, segment.Number, station.Position),
            })
            .ToListAsync();

        return ends.ToLookup(end => end.Own, end => end.Other);
    }
}
