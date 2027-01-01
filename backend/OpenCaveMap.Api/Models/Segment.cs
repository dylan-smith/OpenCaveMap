namespace OpenCaveMap.Api.Models;

/// <summary>
/// A continuous run of stations joined by shots, surveyed in one go. Only reached through its project.
/// </summary>
public class Segment
{
    public int Id { get; set; }

    public int ProjectId { get; set; }

    // Only there for the query filter that limits segments to the current user's projects.
    public Project Project { get; set; } = null!;

    /// <summary>
    /// Issued from the project's counter when the segment is created, and never changed or reused.
    /// </summary>
    public int Number { get; set; }

    public DateOnly? SurveyDate { get; set; }

    public string? Name { get; set; }

    public string? Note { get; set; }

    /// <summary>
    /// The fingerprint of the recording an import made this segment from, so a later file's copy of it is known as
    /// already imported. Null for a segment typed in by hand. Never returned or shown.
    /// </summary>
    public string? RecordingFingerprint { get; set; }

    /// <summary>
    /// When the segment was added, for the Admin page's totals. Null for one added before this was first recorded.
    /// </summary>
    public DateTimeOffset? CreatedAt { get; set; }

    public List<Station> Stations { get; set; } = [];

    public List<Shot> Shots { get; set; } = [];
}
