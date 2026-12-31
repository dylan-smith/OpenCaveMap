using Microsoft.AspNetCore.Mvc;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.ProjectMaps;
using OpenCaveMap.Api.Segments;

namespace OpenCaveMap.Api.Controllers;

[ApiController]
[Route("api/projects/{projectId:int}/line-markers")]
public class LineMarkersController(OpenCaveMapDbContext dbContext, ILogger<LineMarkersController> logger)
    : ShotItemsController<LineMarker, ShotLineMarkerRequest>(dbContext, logger)
{
    /// <summary>
    /// Adds a line marker to one shot of the project, after the shot's others.
    /// </summary>
    [HttpPost]
    [ProducesResponseType<LineMarkerResponse>(StatusCodes.Status201Created)]
    public async Task<ActionResult<LineMarkerResponse>> Create(int projectId, [FromBody] ShotLineMarkerRequest request)
    {
        return await CreateAsync(projectId, request);
    }

    /// <summary>
    /// Replaces the values of one line marker of the project, keeping its identity. It moves to the shot it is sent
    /// with, which can be any shot of the project, and so to the segment that shot is on.
    /// </summary>
    [HttpPut("{lineMarkerId:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public Task<IActionResult> Replace(int projectId, int lineMarkerId, [FromBody] ShotLineMarkerRequest request)
    {
        return ReplaceAsync(projectId, lineMarkerId, request);
    }

    /// <summary>
    /// Removes one line marker of the project.
    /// </summary>
    [HttpDelete("{lineMarkerId:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public Task<IActionResult> Delete(int projectId, int lineMarkerId)
    {
        return DeleteAsync(projectId, lineMarkerId);
    }

    protected override IQueryable<LineMarker> ItemsOf(IQueryable<Shot> shots)
    {
        return shots.SelectMany(shot => shot.LineMarkers);
    }

    protected override IQueryable<ItemShot> WithItemIds(IQueryable<Shot> shots)
    {
        return shots.Select(shot => new ItemShot(
            shot.Id, shot.SegmentId, shot.LineMarkers.Select(lineMarker => lineMarker.Id).ToList()));
    }

    protected override ValidItemOnShot<LineMarker>? Validate(
        ShotLineMarkerRequest request, IReadOnlyList<ItemShot> shots, int? replacing)
    {
        return ShotLineMarkerValidator.Validate(request, shots, replacing, ModelState);
    }

    protected override object ResponseOf(LineMarker item)
    {
        return SegmentResponseMapping.LineMarkerOf(item);
    }
}
