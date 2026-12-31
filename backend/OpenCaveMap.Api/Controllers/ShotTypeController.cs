using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Projects;

namespace OpenCaveMap.Api.Controllers;

/// <remarks>
/// A shot is only reached through its project. The action looks the project up first, and answers 404 when it isn't the
/// current user's: <see cref="OpenCaveMapDbContext"/> filters every query for projects to the current user, and every
/// query for segments to that user's projects.
/// Log statements use typed identifiers only, never user-typed text, to prevent log-forging.
/// </remarks>
[ApiController]
[Route("api/projects/{projectId:int}/shots/{shotId:int}/type")]
public class ShotTypeController(OpenCaveMapDbContext dbContext, ILogger<ShotTypeController> logger) : ControllerBase
{
    /// <summary>
    /// Sets the type of one shot of the project, and changes nothing else of its segment.
    /// </summary>
    [HttpPut]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Set(int projectId, int shotId, [FromBody] ShotTypeRequest request)
    {
        if (!await dbContext.Projects.ExistsAsync(projectId))
        {
            logger.LogWarning("Project {ProjectId} not found for setting a shot's type", projectId);
            return NotFound();
        }

        var shot = await dbContext.Segments
            .Where(segment => segment.ProjectId == projectId)
            .SelectMany(segment => segment.Shots)
            .SingleOrDefaultAsync(shot => shot.Id == shotId);

        if (shot is null)
        {
            logger.LogWarning("Shot {ShotId} not found in project {ProjectId} for setting its type", shotId, projectId);
            return NotFound();
        }

        shot.Type = request.Type!.Value;
        await dbContext.SaveChangesAsync();

        logger.LogInformation("Set the type of shot {ShotId} in project {ProjectId}", shotId, projectId);

        return NoContent();
    }
}
