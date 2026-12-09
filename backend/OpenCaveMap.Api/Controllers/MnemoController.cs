using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Mnemo;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Projects;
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
    private const string NoChoices = "Choose at least one recording to import.";

    /// <summary>
    /// The recordings in a Mnemo file, in the order they were recorded, with lengths and depths in the project's unit
    /// system. Recordings with no shots are left out.
    /// </summary>
    [HttpPost("recordings")]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<IEnumerable<RecordingSummary>>> ListRecordings(
        int projectId, [Required(ErrorMessage = MnemoUpload.Missing)] IFormFile file)
    {
        if (await dbContext.Projects.FindUnitSystemAsync(projectId) is not UnitSystem projectUnitSystem)
        {
            logger.LogWarning("Project {ProjectId} not found for listing a Mnemo file's recordings", projectId);
            return NotFound();
        }

        if (await MnemoUpload.ReadAsync(file, ModelState) is not { } recordings)
        {
            logger.LogWarning("Mnemo file for project {ProjectId} was refused", projectId);
            return ValidationProblem(ModelState);
        }

        // A recording is already imported when a segment in this project was made from it.
        var imported = await dbContext.Segments
            .Where(segment => segment.ProjectId == projectId && segment.RecordingFingerprint != null)
            .Select(segment => segment.RecordingFingerprint!)
            .ToHashSetAsync();

        logger.LogInformation("Read {Count} recordings from a Mnemo file for project {ProjectId}", recordings.Count, projectId);

        return Ok(recordings.Select((recording, position) => new RecordingSummary(
            position,
            recording.Name,
            recording.Date,
            recording.Shots.Count,
            LengthUnits.FromMetres(recording.Shots.Sum(shot => shot.Length), projectUnitSystem),
            LengthUnits.FromMetres(RecordingConversion.StationDepths(recording).Max(), projectUnitSystem),
            projectUnitSystem,
            imported.Contains(RecordingFingerprints.Of(recording)))));
    }

    /// <summary>
    /// Imports the chosen recordings in the file, each as a new segment with the project's next number, in the order
    /// chosen. Either every choice is imported or, when any is refused, none is. Returns the segments created, with
    /// total lengths in the project's unit system.
    /// </summary>
    [HttpPost("import")]
    [Consumes("multipart/form-data")]
    public async Task<ActionResult<IEnumerable<SegmentSummary>>> Import(
        int projectId,
        [Required(ErrorMessage = MnemoUpload.Missing)] IFormFile file,
        // Named, so that an empty list's message is keyed by recordings and not by the empty prefix the binder falls
        // back to when no field starts with recordings.
        [FromForm(Name = "recordings")]
        [Required(ErrorMessage = NoChoices)]
        [MinLength(1, ErrorMessage = NoChoices)]
        List<RecordingChoice> recordings)
    {
        var project = await dbContext.Projects.FirstOrDefaultAsync(item => item.Id == projectId);

        if (project is null)
        {
            logger.LogWarning("Project {ProjectId} not found for importing from a Mnemo file", projectId);
            return NotFound();
        }

        // The contract's rules have been checked: the file is sent, and each choice has a position and a date.
        if (await MnemoImportValidator.ValidateAsync(file, recordings, ModelState) is not { } choices)
        {
            logger.LogWarning("Import from a Mnemo file into project {ProjectId} was refused", projectId);
            return ValidationProblem(ModelState);
        }

        // Each chosen recording becomes a segment as a typed-in one does.
        var segments = choices.Select(choice =>
        {
            var segment = SegmentFactory.Create(choice.Segment);
            segment.ProjectId = projectId;
            segment.RecordingFingerprint = RecordingFingerprints.Of(choice.Recording);
            return segment;
        }).ToList();

        dbContext.Segments.AddRange(segments);
        await SegmentNumbering.SaveWithNextNumbersAsync(dbContext, project, segments, logger);

        logger.LogInformation(
            "Imported {Count} segments from a Mnemo file into project {ProjectId}", segments.Count, projectId);

        return Ok(segments.Select(segment => new SegmentSummary(
            segment.Id,
            segment.Number,
            segment.Name,
            segment.SurveyDate,
            segment.Stations.Count,
            LengthUnits.FromMetres(segment.Shots.Sum(shot => shot.Distance), project.UnitSystem),
            project.UnitSystem)));
    }
}
