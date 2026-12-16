namespace OpenCaveMap.Api.Models;

/// <summary>
/// Something a diver has fixed to the line at a point along a shot. It belongs to one shot and is removed with it. For
/// now every line marker is an arrow, so it has a direction and a colour.
/// </summary>
public class LineMarker
{
    public int Id { get; set; }

    public int ShotId { get; set; }

    // Only there for the query filter that limits line markers to the current user's projects.
    public Shot Shot { get; set; } = null!;

    /// <summary>
    /// Counts from 0 among its shot's line markers, in the order they were last sent.
    /// </summary>
    public int Ordinal { get; set; }

    /// <summary>
    /// A fraction along the shot, from 0 at the station it runs from to 1 at the one it runs to (ADR 0004). Not a
    /// distance, so it has no unit.
    /// </summary>
    public double Position { get; set; }

    public LineMarkerDirection Direction { get; set; }

    public LineMarkerColour Colour { get; set; }

    public string? Note { get; set; }
}
