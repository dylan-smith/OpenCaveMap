namespace OpenCaveMap.Api.Models;

/// <summary>
/// A statement that a station in one segment and a station in another segment of the same project are the same point
/// in the cave. It has no direction, so a pair is stored once, with the lower station id first. Only reached through
/// its project, and removed with either of its stations.
/// </summary>
public class Connection
{
    public int Id { get; set; }

    public int ProjectId { get; set; }

    // Only there for the query filter that limits connections to the current user's projects.
    public Project Project { get; set; } = null!;

    /// <summary>
    /// The lower of the two stations' ids.
    /// </summary>
    public int StationId { get; set; }

    /// <summary>
    /// The higher of the two stations' ids.
    /// </summary>
    public int OtherStationId { get; set; }
}
