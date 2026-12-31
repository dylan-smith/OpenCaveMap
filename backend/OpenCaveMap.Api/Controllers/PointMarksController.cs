using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Connections;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.ProjectMaps;
using OpenCaveMap.Api.Projects;

namespace OpenCaveMap.Api.Controllers;

/// <remarks>
/// A point's stations are only reached through their project. The action looks the project up first, and answers 404
/// when it isn't the current user's: <see cref="OpenCaveMapDbContext"/> filters every query for projects to the current
/// user, and every query for segments and connections to that user's projects.
/// Log statements use typed identifiers only, never user-typed text, to prevent log-forging.
/// </remarks>
[ApiController]
[Route("api/projects/{projectId:int}/point-marks")]
public class PointMarksController(OpenCaveMapDbContext dbContext, ILogger<PointMarksController> logger) : ControllerBase
{
    /// <summary>
    /// Sets the marks of a point: writes the open water value and the station type to the station given and to every
    /// station connected to it, directly or through other stations, in one save. Refused when the station isn't in the
    /// project.
    /// </summary>
    [HttpPut]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Set(int projectId, [FromBody] PointMarksRequest request)
    {
        if (!await dbContext.Projects.ExistsAsync(projectId))
        {
            logger.LogWarning("Project {ProjectId} not found for marking a point", projectId);
            return NotFound();
        }

        var projectStations = dbContext.Segments
            .Where(segment => segment.ProjectId == projectId)
            .SelectMany(segment => segment.Stations);
        var input = PointMarksValidator.Validate(
            request,
            await projectStations.Select(station => station.Id).ToListAsync(),
            await StationConnections.PairsAsync(dbContext, projectId),
            ModelState);

        if (input is null)
        {
            logger.LogWarning("Marking a point in project {ProjectId} failed validation", projectId);
            return ValidationProblem(ModelState);
        }

        var stations = await projectStations.Where(station => input.StationIds.Contains(station.Id)).ToListAsync();
        foreach (var station in stations)
        {
            station.OpenWater = input.OpenWater;
            station.StationType = input.StationType;
        }

        await dbContext.SaveChangesAsync();

        logger.LogInformation("Marked a point of {Count} stations in project {ProjectId}", stations.Count, projectId);

        return NoContent();
    }
}
