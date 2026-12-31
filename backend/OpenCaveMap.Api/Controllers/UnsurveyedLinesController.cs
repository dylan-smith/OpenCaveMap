using Microsoft.AspNetCore.Mvc;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.ProjectMaps;

namespace OpenCaveMap.Api.Controllers;

[ApiController]
[Route("api/projects/{projectId:int}/unsurveyed-lines")]
public class UnsurveyedLinesController(OpenCaveMapDbContext dbContext, ILogger<UnsurveyedLinesController> logger)
    : ShotItemsController<UnsurveyedLine, ShotUnsurveyedLineRequest>(dbContext, logger)
{
    /// <summary>
    /// Adds an unsurveyed line off one shot of the project, after the shot's others.
    /// </summary>
    [HttpPost]
    [ProducesResponseType<ProjectMapUnsurveyedLine>(StatusCodes.Status201Created)]
    public async Task<ActionResult<ProjectMapUnsurveyedLine>> Create(int projectId, [FromBody] ShotUnsurveyedLineRequest request)
    {
        return await CreateAsync(projectId, request);
    }

    /// <summary>
    /// Replaces the values of one unsurveyed line of the project, keeping its identity. It moves to the shot it is sent
    /// with, which must be one of its own segment's.
    /// </summary>
    [HttpPut("{unsurveyedLineId:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public Task<IActionResult> Replace(int projectId, int unsurveyedLineId, [FromBody] ShotUnsurveyedLineRequest request)
    {
        return ReplaceAsync(projectId, unsurveyedLineId, request);
    }

    /// <summary>
    /// Removes one unsurveyed line of the project.
    /// </summary>
    [HttpDelete("{unsurveyedLineId:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public Task<IActionResult> Delete(int projectId, int unsurveyedLineId)
    {
        return DeleteAsync(projectId, unsurveyedLineId);
    }

    protected override IQueryable<UnsurveyedLine> ItemsOf(IQueryable<Shot> shots)
    {
        return shots.SelectMany(shot => shot.UnsurveyedLines);
    }

    protected override IQueryable<ItemShot> WithItemIds(IQueryable<Shot> shots)
    {
        return shots.Select(shot => new ItemShot(
            shot.Id, shot.SegmentId, shot.UnsurveyedLines.Select(unsurveyedLine => unsurveyedLine.Id).ToList()));
    }

    protected override ValidItemOnShot<UnsurveyedLine>? Validate(
        ShotUnsurveyedLineRequest request, IReadOnlyList<ItemShot> shots, int? replacing)
    {
        return ShotUnsurveyedLineValidator.Validate(request, shots, replacing, ModelState);
    }

    protected override object ResponseOf(UnsurveyedLine item)
    {
        return ProjectMapMapping.UnsurveyedLineOf(item);
    }
}
