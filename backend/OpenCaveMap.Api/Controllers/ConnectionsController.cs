using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Connections;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Projects;

namespace OpenCaveMap.Api.Controllers;

/// <remarks>
/// Connections are only reached through their project. Every action looks the project up first, and answers 404 when
/// it isn't the current user's: <see cref="OpenCaveMapDbContext"/> filters every query for projects to the current
/// user, and every query for segments and connections to that user's projects.
/// Log statements use typed identifiers only, never user-typed text, to prevent log-forging.
/// </remarks>
[ApiController]
[Route("api/projects/{projectId:int}/connections")]
public class ConnectionsController(OpenCaveMapDbContext dbContext, ILogger<ConnectionsController> logger) : ControllerBase
{
    /// <summary>
    /// Connects two stations in different segments of the project, which are then the same point in the cave. Refused
    /// when a station isn't in the project, or when the two are already connected through their segments, which would
    /// close a loop.
    /// </summary>
    [HttpPost]
    [ProducesResponseType<ConnectionResponse>(StatusCodes.Status201Created)]
    public async Task<ActionResult<ConnectionResponse>> Create(int projectId, [FromBody] ConnectionRequest request)
    {
        if (await dbContext.Projects.FindUnitSystemAsync(projectId) is null)
        {
            logger.LogWarning("Project {ProjectId} not found for connection creation", projectId);
            return NotFound();
        }

        var stationSegments = await dbContext.Segments
            .Where(segment => segment.ProjectId == projectId)
            .SelectMany(segment => segment.Stations.Select(station => new { station.Id, station.SegmentId }))
            .ToDictionaryAsync(station => station.Id, station => station.SegmentId);
        var connections = await dbContext.Connections
            .Where(connection => connection.ProjectId == projectId)
            .Select(connection => new { connection.StationId, connection.OtherStationId })
            .ToListAsync();

        var input = ConnectionValidator.Validate(
            request,
            stationSegments,
            connections.Select(connection => (connection.StationId, connection.OtherStationId)),
            ModelState);

        if (input is null)
        {
            logger.LogWarning("Connection creation in project {ProjectId} failed validation", projectId);
            return ValidationProblem(ModelState);
        }

        var connection = new Connection
        {
            ProjectId = projectId,
            StationId = input.StationId,
            OtherStationId = input.OtherStationId,
        };
        dbContext.Connections.Add(connection);
        await dbContext.SaveChangesAsync();

        logger.LogInformation("Created connection {ConnectionId} in project {ProjectId}", connection.Id, projectId);

        return StatusCode(
            StatusCodes.Status201Created,
            new ConnectionResponse(connection.Id, connection.StationId, connection.OtherStationId));
    }

    /// <summary>
    /// Removes one connection of the project. Its two stations stay as they are, and the project's other connections
    /// are kept.
    /// </summary>
    [HttpDelete("{connectionId:int}")]
    public async Task<IActionResult> Delete(int projectId, int connectionId)
    {
        if (await dbContext.Projects.FindUnitSystemAsync(projectId) is null)
        {
            logger.LogWarning("Project {ProjectId} not found for connection removal", projectId);
            return NotFound();
        }

        var connection = await dbContext.Connections
            .SingleOrDefaultAsync(connection => connection.Id == connectionId && connection.ProjectId == projectId);

        if (connection is null)
        {
            logger.LogWarning("Connection {ConnectionId} not found in project {ProjectId} for removal", connectionId, projectId);
            return NotFound();
        }

        dbContext.Connections.Remove(connection);
        await dbContext.SaveChangesAsync();

        logger.LogInformation("Removed connection {ConnectionId} in project {ProjectId}", connectionId, projectId);

        return NoContent();
    }
}
