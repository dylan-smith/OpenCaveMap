namespace OpenCaveMap.Api.Models;

/// <summary>
/// The measurement between two consecutive stations: shot n runs from station n-1 to station n.
/// </summary>
public class Shot
{
    public int Id { get; set; }

    public int SegmentId { get; set; }

    // Only there for the query filter that limits line markers and unsurveyed lines to the current user's projects.
    public Segment Segment { get; set; } = null!;

    /// <summary>
    /// Counts from 1 along the segment.
    /// </summary>
    public int Position { get; set; }

    /// <summary>
    /// In metres (ADR 0001).
    /// </summary>
    public decimal Distance { get; set; }

    /// <summary>
    /// In degrees, from 0 up to but not including 360.
    /// </summary>
    public decimal Azimuth { get; set; }

    public ShotType Type { get; set; }

    public string? Note { get; set; }

    public List<LineMarker> LineMarkers { get; set; } = [];

    public List<UnsurveyedLine> UnsurveyedLines { get; set; } = [];
}
