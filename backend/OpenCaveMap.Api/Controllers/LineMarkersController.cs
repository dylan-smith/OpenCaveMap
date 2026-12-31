using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.ProjectMaps;
using OpenCaveMap.Api.Projects;
using OpenCaveMap.Api.Segments;

namespace OpenCaveMap.Api.Controllers;

/// <remarks>
/// A line marker is only reached through its project. Every action looks the project up first, and answers 404 when it
/// isn't the current user's: <see cref="OpenCaveMapDbContext"/> filters every query for projects to the current user,
/// and every query for segments and line markers to that user's projects.
/// Log statements use typed identifiers only, never user-typed text, to prevent log-forging.
/// </remarks>
[ApiController]
[Route("api/projects/{projectId:int}/line-markers")]
public class LineMarkersController(OpenCaveMapDbContext dbContext, ILogger<LineMarkersController> logger) : ControllerBase
{
    /// <summary>
    /// Adds a line marker to one shot of the project, after the shot's others.
    /// </summary>
    [HttpPost]
    [ProducesResponseType<LineMarkerResponse>(StatusCodes.Status201Created)]
    public async Task<ActionResult<LineMarkerResponse>> Create(int projectId, [FromBody] ShotLineMarkerRequest request)
    {
        if (!await dbContext.Projects.ExistsAsync(projectId))
        {
            logger.LogWarning("Project {ProjectId} not found for line marker creation", projectId);
            return NotFound();
        }

        var input = ShotLineMarkerValidator.Validate(request, await ShotsAsync(projectId), replacing: null, ModelState);

        if (input is null)
        {
            logger.LogWarning("Line marker creation in project {ProjectId} failed validation", projectId);
            return ValidationProblem(ModelState);
        }

        var lineMarker = input.LineMarker.WriteTo(new LineMarker { ShotId = input.ShotId });
        dbContext.Add(lineMarker);
        await dbContext.SaveChangesAsync();

        logger.LogInformation("Created line marker {LineMarkerId} in project {ProjectId}", lineMarker.Id, projectId);

        return StatusCode(StatusCodes.Status201Created, SegmentResponseMapping.LineMarkerOf(lineMarker));
    }

    /// <summary>
    /// Replaces the values of one line marker of the project, keeping its identity. It moves to the shot it is sent
    /// with, which must be one of its own segment's.
    /// </summary>
    [HttpPut("{lineMarkerId:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Replace(int projectId, int lineMarkerId, [FromBody] ShotLineMarkerRequest request)
    {
        if (await FindAsync(projectId, lineMarkerId) is not { } lineMarker)
        {
            return NotFound();
        }

        var input = ShotLineMarkerValidator.Validate(request, await ShotsAsync(projectId), lineMarkerId, ModelState);

        if (input is null)
        {
            logger.LogWarning(
                "Changing line marker {LineMarkerId} in project {ProjectId} failed validation", lineMarkerId, projectId);
            return ValidationProblem(ModelState);
        }

        input.LineMarker.WriteTo(lineMarker).ShotId = input.ShotId;
        await dbContext.SaveChangesAsync();

        logger.LogInformation("Changed line marker {LineMarkerId} in project {ProjectId}", lineMarkerId, projectId);

        return NoContent();
    }

    /// <summary>
    /// Removes one line marker of the project.
    /// </summary>
    [HttpDelete("{lineMarkerId:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(int projectId, int lineMarkerId)
    {
        if (await FindAsync(projectId, lineMarkerId) is not { } lineMarker)
        {
            return NotFound();
        }

        dbContext.Remove(lineMarker);
        await dbContext.SaveChangesAsync();

        logger.LogInformation("Removed line marker {LineMarkerId} in project {ProjectId}", lineMarkerId, projectId);

        return NoContent();
    }

    // The project's line marker with this id, or null when the project isn't the current user's or has no such one.
    private async Task<LineMarker?> FindAsync(int projectId, int lineMarkerId)
    {
        if (!await dbContext.Projects.ExistsAsync(projectId))
        {
            logger.LogWarning("Project {ProjectId} not found for changing a line marker", projectId);
            return null;
        }

        var lineMarker = await dbContext.Segments
            .Where(segment => segment.ProjectId == projectId)
            .SelectMany(segment => segment.Shots)
            .SelectMany(shot => shot.LineMarkers)
            .SingleOrDefaultAsync(lineMarker => lineMarker.Id == lineMarkerId);

        if (lineMarker is null)
        {
            logger.LogWarning("Line marker {LineMarkerId} not found in project {ProjectId}", lineMarkerId, projectId);
        }

        return lineMarker;
    }

    // Every shot of the project, as a line marker's rules need them.
    private async Task<List<LineMarkerShot>> ShotsAsync(int projectId)
    {
        return await dbContext.Segments
            .Where(segment => segment.ProjectId == projectId)
            .SelectMany(segment => segment.Shots)
            .Select(shot => new LineMarkerShot(
                shot.Id, shot.SegmentId, shot.LineMarkers.Select(lineMarker => lineMarker.Id).ToList()))
            .ToListAsync();
    }
}
