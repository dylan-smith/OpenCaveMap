namespace OpenCaveMap.Api.Models;

public class Station
{
    public int Id { get; set; }

    public int SegmentId { get; set; }

    /// <summary>
    /// Counts from 0 along the segment.
    /// </summary>
    public int Position { get; set; }

    /// <summary>
    /// In metres (ADR 0001).
    /// </summary>
    public decimal Depth { get; set; }

    public string? Note { get; set; }

    /// <summary>
    /// Whether the station is in open water, with no overhead above it. Marked by the surveyor, never worked out from
    /// the depth.
    /// </summary>
    public bool OpenWater { get; set; }

    /// <summary>
    /// Whether the station is an end of line, where the permanent line stops, a T, where another line is tied into this
    /// one, or neither. Marked by the surveyor, never worked out from where the segment stops.
    /// </summary>
    public StationType StationType { get; set; }
}
