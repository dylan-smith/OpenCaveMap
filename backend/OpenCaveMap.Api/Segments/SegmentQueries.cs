using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Segments;

/// <summary>
/// Lookups of a project's segments that the controllers under it share.
/// </summary>
public static class SegmentQueries
{
    /// <summary>
    /// Every shot of the project's segments.
    /// </summary>
    public static IQueryable<Shot> ShotsOfProject(this IQueryable<Segment> segments, int projectId)
    {
        return segments
            .Where(segment => segment.ProjectId == projectId)
            .SelectMany(segment => segment.Shots);
    }
}
