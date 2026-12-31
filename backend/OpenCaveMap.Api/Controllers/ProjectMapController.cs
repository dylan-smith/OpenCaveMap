using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.ProjectMaps;
using OpenCaveMap.Api.Projects;

namespace OpenCaveMap.Api.Controllers;

/// <remarks>
/// The project map is only reached through its project. Every action looks the project up first, and answers 404 when
/// it isn't the current user's: <see cref="OpenCaveMapDbContext"/> filters every query for projects to the current
/// user, and every query for segments to that user's projects.
/// Log statements use typed identifiers only, never user-typed text, to prevent log-forging.
/// </remarks>
[ApiController]
[Route("api/projects/{projectId:int}/map")]
public class ProjectMapController(OpenCaveMapDbContext dbContext, ILogger<ProjectMapController> logger) : ControllerBase
{
    /// <summary>
    /// The project's project map: every segment, in groups, with where each station lies within its group, and the
    /// project's connections. Readings are in the project's unit system.
    /// </summary>
    [HttpGet]
    public async Task<ActionResult<ProjectMapResponse>> Get(int projectId)
    {
        if (await dbContext.Projects.FindUnitSystemAsync(projectId) is not UnitSystem unitSystem)
        {
            logger.LogWarning("Project {ProjectId} not found for its project map", projectId);
            return NotFound();
        }

        // Split, so the stations, shots, line markers and unsurveyed lines of every segment come in one query each.
        var segments = await dbContext.Segments
            .AsNoTracking()
            .Where(segment => segment.ProjectId == projectId)
            .Include(segment => segment.Stations)
            .Include(segment => segment.Shots)
            .ThenInclude(shot => shot.LineMarkers)
            .Include(segment => segment.Shots)
            .ThenInclude(shot => shot.UnsurveyedLines)
            .AsSplitQuery()
            .ToListAsync();
        var connections = await dbContext.Connections
            .AsNoTracking()
            .Where(connection => connection.ProjectId == projectId)
            .ToListAsync();

        logger.LogInformation("Retrieved the project map of {Count} segments in project {ProjectId}", segments.Count, projectId);

        return Ok(ProjectMapMapping.Of(segments, connections, unitSystem));
    }
}
