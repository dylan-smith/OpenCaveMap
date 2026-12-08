using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Mnemo;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Segments;

namespace OpenCaveMap.Api.Controllers;

/// <remarks>
/// Importing a project's segments from a Mnemo file. Like every segment endpoint, each action looks the project up
/// first, and answers 404 when it isn't the current user's. The file is sent with each request, and nothing is kept
/// between them.
/// </remarks>
[ApiController]
[Route("api/projects/{projectId:int}/segments/mnemo")]
public class MnemoController(OpenCaveMapDbContext dbContext, ILogger<MnemoController> logger) : ControllerBase
{
    /// <summary>
    /// The recordings in a Mnemo file, in the order they were recorded, with lengths and depths in the project's unit
    /// system. Recordings with no shots are left out.
    /// </summary>
    [HttpPost("recordings")]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<IEnumerable<RecordingSummary>>> ListRecordings(int projectId, IFormFile? file)
    {
        var unitSystem = await dbContext.Projects
            .Where(item => item.Id == projectId)
            .Select(item => (UnitSystem?)item.UnitSystem)
            .FirstOrDefaultAsync();

        if (unitSystem is not UnitSystem projectUnitSystem)
        {
            logger.LogWarning("Project {ProjectId} not found for listing a Mnemo file's recordings", projectId);
            return NotFound();
        }

        if (await MnemoUpload.ReadAsync(file, ModelState) is not { } recordings)
        {
            logger.LogWarning("Mnemo file for project {ProjectId} was refused", projectId);
            return ValidationProblem(ModelState);
        }

        logger.LogInformation("Read {Count} recordings from a Mnemo file for project {ProjectId}", recordings.Count, projectId);

        return Ok(recordings.Select((recording, position) => new RecordingSummary(
            position,
            recording.Name,
            recording.Date,
            recording.Shots.Count,
            LengthUnits.FromMetres(recording.Shots.Sum(shot => shot.Length), projectUnitSystem),
            LengthUnits.FromMetres(
                recording.Shots.Max(shot => Math.Max(Math.Max(shot.DepthIn, shot.DepthOut), 0)), projectUnitSystem),
            projectUnitSystem)));
    }
}
