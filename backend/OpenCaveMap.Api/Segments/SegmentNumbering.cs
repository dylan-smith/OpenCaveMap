using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Segments;

/// <summary>
/// Saves new segments with the project's next numbers.
/// </summary>
public static class SegmentNumbering
{
    // How many times a save is tried before a number taken by another request is an error.
    private const int MaxAttempts = 5;

    /// <summary>
    /// Gives each segment, already added to <paramref name="dbContext"/>, the project's next number in turn, and saves.
    /// The numbers are issued and the segments inserted in one save, so either all of it happens or none does. A
    /// request that read the project at the same moment may have issued the same numbers first, and the database then
    /// turns this save away: the project is read again and the next numbers tried.
    /// </summary>
    public static async Task SaveWithNextNumbersAsync(
        OpenCaveMapDbContext dbContext, Project project, IReadOnlyList<Segment> segments, ILogger logger)
    {
        for (var attempt = 1; ; attempt++)
        {
            foreach (var segment in segments)
            {
                SegmentFactory.IssueNextNumber(project, segment);
            }

            try
            {
                await dbContext.SaveChangesAsync();
                return;
            }
            catch (DbUpdateException) when (attempt < MaxAttempts)
            {
                var entry = dbContext.Entry(project);
                await entry.ReloadAsync();

                // Only a number that has since been issued is worth another attempt. A project deleted meanwhile is
                // no longer tracked.
                if (entry.State == EntityState.Detached || project.LastSegmentNumber < segments[0].Number)
                {
                    throw;
                }

                logger.LogInformation(
                    "Segment number {SegmentNumber} in project {ProjectId} was issued by another request; trying the next",
                    segments[0].Number, project.Id);
            }
        }
    }
}
