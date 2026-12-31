using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.ProjectMaps;
using OpenCaveMap.Api.Projects;

namespace OpenCaveMap.Api.Controllers;

/// <remarks>
/// An unsurveyed line is only reached through its project. Every action looks the project up first, and answers 404
/// when it isn't the current user's: <see cref="OpenCaveMapDbContext"/> filters every query for projects to the current user,
/// and every query for segments and unsurveyed lines to that user's projects.
/// Log statements use typed identifiers only, never user-typed text, to prevent log-forging.
/// </remarks>
[ApiController]
[Route("api/projects/{projectId:int}/unsurveyed-lines")]
public class UnsurveyedLinesController(OpenCaveMapDbContext dbContext, ILogger<UnsurveyedLinesController> logger) : ControllerBase
{
    /// <summary>
    /// Adds an unsurveyed line off one shot of the project, after the shot's others.
    /// </summary>
    [HttpPost]
    [ProducesResponseType<ProjectMapUnsurveyedLine>(StatusCodes.Status201Created)]
    public async Task<ActionResult<ProjectMapUnsurveyedLine>> Create(int projectId, [FromBody] ShotUnsurveyedLineRequest request)
    {
        if (!await dbContext.Projects.ExistsAsync(projectId))
        {
            logger.LogWarning("Project {ProjectId} not found for unsurveyed line creation", projectId);
            return NotFound();
        }

        var input = ShotUnsurveyedLineValidator.Validate(request, await ShotsAsync(projectId), replacing: null, ModelState);

        if (input is null)
        {
            logger.LogWarning("Unsurveyed line creation in project {ProjectId} failed validation", projectId);
            return ValidationProblem(ModelState);
        }

        var unsurveyedLine = input.UnsurveyedLine.WriteTo(new UnsurveyedLine { ShotId = input.ShotId });
        dbContext.Add(unsurveyedLine);
        await dbContext.SaveChangesAsync();

        logger.LogInformation("Created unsurveyed line {UnsurveyedLineId} in project {ProjectId}", unsurveyedLine.Id, projectId);

        return StatusCode(StatusCodes.Status201Created, ProjectMapMapping.UnsurveyedLineOf(unsurveyedLine));
    }

    /// <summary>
    /// Replaces the values of one unsurveyed line of the project, keeping its identity. It moves to the shot it is sent
    /// with, which must be one of its own segment's.
    /// </summary>
    [HttpPut("{unsurveyedLineId:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Replace(int projectId, int unsurveyedLineId, [FromBody] ShotUnsurveyedLineRequest request)
    {
        if (await FindAsync(projectId, unsurveyedLineId) is not { } unsurveyedLine)
        {
            return NotFound();
        }

        var input = ShotUnsurveyedLineValidator.Validate(request, await ShotsAsync(projectId), unsurveyedLineId, ModelState);

        if (input is null)
        {
            logger.LogWarning(
                "Changing unsurveyed line {UnsurveyedLineId} in project {ProjectId} failed validation", unsurveyedLineId, projectId);
            return ValidationProblem(ModelState);
        }

        input.UnsurveyedLine.WriteTo(unsurveyedLine).ShotId = input.ShotId;
        await dbContext.SaveChangesAsync();

        logger.LogInformation("Changed unsurveyed line {UnsurveyedLineId} in project {ProjectId}", unsurveyedLineId, projectId);

        return NoContent();
    }

    /// <summary>
    /// Removes one unsurveyed line of the project.
    /// </summary>
    [HttpDelete("{unsurveyedLineId:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(int projectId, int unsurveyedLineId)
    {
        if (await FindAsync(projectId, unsurveyedLineId) is not { } unsurveyedLine)
        {
            return NotFound();
        }

        dbContext.Remove(unsurveyedLine);
        await dbContext.SaveChangesAsync();

        logger.LogInformation("Removed unsurveyed line {UnsurveyedLineId} in project {ProjectId}", unsurveyedLineId, projectId);

        return NoContent();
    }

    // The project's unsurveyed line with this id, or null when the project isn't the current user's or has no such one.
    private async Task<UnsurveyedLine?> FindAsync(int projectId, int unsurveyedLineId)
    {
        if (!await dbContext.Projects.ExistsAsync(projectId))
        {
            logger.LogWarning("Project {ProjectId} not found for changing an unsurveyed line", projectId);
            return null;
        }

        var unsurveyedLine = await dbContext.Segments
            .Where(segment => segment.ProjectId == projectId)
            .SelectMany(segment => segment.Shots)
            .SelectMany(shot => shot.UnsurveyedLines)
            .SingleOrDefaultAsync(unsurveyedLine => unsurveyedLine.Id == unsurveyedLineId);

        if (unsurveyedLine is null)
        {
            logger.LogWarning("Unsurveyed line {UnsurveyedLineId} not found in project {ProjectId}", unsurveyedLineId, projectId);
        }

        return unsurveyedLine;
    }

    // Every shot of the project, as an unsurveyed line's rules need them.
    private async Task<List<ItemShot>> ShotsAsync(int projectId)
    {
        return await dbContext.Segments
            .Where(segment => segment.ProjectId == projectId)
            .SelectMany(segment => segment.Shots)
            .Select(shot => new ItemShot(
                shot.Id, shot.SegmentId, shot.UnsurveyedLines.Select(unsurveyedLine => unsurveyedLine.Id).ToList()))
            .ToListAsync();
    }
}
