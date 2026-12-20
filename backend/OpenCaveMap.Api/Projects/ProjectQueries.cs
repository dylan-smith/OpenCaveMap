using Microsoft.EntityFrameworkCore;
using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Projects;

/// <summary>
/// Lookups of a project that the controllers under it share.
/// </summary>
public static class ProjectQueries
{
    /// <summary>
    /// The project's unit system, or null unless the project is the current user's.
    /// </summary>
    public static Task<UnitSystem?> FindUnitSystemAsync(this IQueryable<Project> projects, int projectId)
    {
        return projects
            .Where(item => item.Id == projectId)
            .Select(item => (UnitSystem?)item.UnitSystem)
            .FirstOrDefaultAsync();
    }

    /// <summary>
    /// Whether the project is the current user's.
    /// </summary>
    public static Task<bool> ExistsAsync(this IQueryable<Project> projects, int projectId)
    {
        return projects.AnyAsync(item => item.Id == projectId);
    }
}
