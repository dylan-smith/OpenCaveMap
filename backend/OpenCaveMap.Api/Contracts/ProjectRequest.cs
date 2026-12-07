using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Projects;

namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// A project to save. Every field is optional here, so that <see cref="ProjectValidator"/> can report what is missing
/// in its own words.
/// </summary>
public class ProjectRequest
{
    public string? Name { get; set; }

    /// <summary>
    /// Optional: a new project is metric, and an update without one leaves it unchanged.
    /// </summary>
    public UnitSystem? UnitSystem { get; set; }
}
