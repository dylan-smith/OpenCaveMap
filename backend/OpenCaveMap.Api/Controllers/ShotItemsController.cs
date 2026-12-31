using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.ProjectMaps;
using OpenCaveMap.Api.Projects;
using OpenCaveMap.Api.Segments;

namespace OpenCaveMap.Api.Controllers;

/// <summary>
/// Saves the items of one kind that a project's shots have, line markers or unsurveyed lines, one at a time. Each
/// kind's controller declares the actions, and gives what differs.
/// </summary>
/// <remarks>
/// An item is only reached through its project. Every action looks the project up first, and answers 404 when it isn't
/// the current user's: <see cref="OpenCaveMapDbContext"/> filters every query for projects to the current user, and
/// every query for segments and what their shots have to that user's projects.
/// Log statements use typed identifiers only, never user-typed text, to prevent log-forging.
/// </remarks>
public abstract class ShotItemsController<TItem, TRequest>(OpenCaveMapDbContext dbContext, ILogger logger) : ControllerBase
    where TItem : class, IShotItem, new()
{
    private static readonly string Kind = typeof(TItem).Name;

    /// <summary>
    /// The items of this kind that the shots have.
    /// </summary>
    protected abstract IQueryable<TItem> ItemsOf(IQueryable<Shot> shots);

    /// <summary>
    /// The shots with the ids of their items of this kind, as the rules for which shot one can go on need them.
    /// </summary>
    protected abstract IQueryable<ItemShot> WithItemIds(IQueryable<Shot> shots);

    /// <summary>
    /// The item sent, ready to store, or null after adding a message to the model state for every problem found.
    /// </summary>
    protected abstract ValidItemOnShot<TItem>? Validate(TRequest request, IReadOnlyList<ItemShot> shots, int? replacing);

    /// <summary>
    /// The item as the API returns it.
    /// </summary>
    protected abstract object ResponseOf(TItem item);

    protected async Task<ActionResult> CreateAsync(int projectId, TRequest request)
    {
        if (!await dbContext.Projects.ExistsAsync(projectId))
        {
            logger.LogWarning("Project {ProjectId} not found for {Kind} creation", projectId, Kind);
            return NotFound();
        }

        var input = Validate(request, await ShotsAsync(projectId), replacing: null);

        if (input is null)
        {
            logger.LogWarning("{Kind} creation in project {ProjectId} failed validation", Kind, projectId);
            return ValidationProblem(ModelState);
        }

        var item = input.Values.WriteTo(new TItem { ShotId = input.ShotId });
        dbContext.Add(item);
        await dbContext.SaveChangesAsync();

        logger.LogInformation("Created {Kind} {ItemId} in project {ProjectId}", Kind, item.Id, projectId);

        return StatusCode(StatusCodes.Status201Created, ResponseOf(item));
    }

    protected async Task<IActionResult> ReplaceAsync(int projectId, int itemId, TRequest request)
    {
        if (await FindAsync(projectId, itemId) is not { } item)
        {
            return NotFound();
        }

        var input = Validate(request, await ShotsAsync(projectId), itemId);

        if (input is null)
        {
            logger.LogWarning("Changing {Kind} {ItemId} in project {ProjectId} failed validation", Kind, itemId, projectId);
            return ValidationProblem(ModelState);
        }

        input.Values.WriteTo(item).ShotId = input.ShotId;
        await dbContext.SaveChangesAsync();

        logger.LogInformation("Changed {Kind} {ItemId} in project {ProjectId}", Kind, itemId, projectId);

        return NoContent();
    }

    protected async Task<IActionResult> DeleteAsync(int projectId, int itemId)
    {
        if (await FindAsync(projectId, itemId) is not { } item)
        {
            return NotFound();
        }

        dbContext.Remove(item);
        await dbContext.SaveChangesAsync();

        logger.LogInformation("Removed {Kind} {ItemId} in project {ProjectId}", Kind, itemId, projectId);

        return NoContent();
    }

    // The project's item with this id, or null when the project isn't the current user's or has no such one.
    private async Task<TItem?> FindAsync(int projectId, int itemId)
    {
        if (!await dbContext.Projects.ExistsAsync(projectId))
        {
            logger.LogWarning("Project {ProjectId} not found for changing a {Kind}", projectId, Kind);
            return null;
        }

        var item = await ItemsOf(dbContext.Segments.ShotsOfProject(projectId)).SingleOrDefaultAsync(item => item.Id == itemId);

        if (item is null)
        {
            logger.LogWarning("{Kind} {ItemId} not found in project {ProjectId}", Kind, itemId, projectId);
        }

        return item;
    }

    private async Task<List<ItemShot>> ShotsAsync(int projectId)
    {
        return await WithItemIds(dbContext.Segments.ShotsOfProject(projectId)).ToListAsync();
    }
}
