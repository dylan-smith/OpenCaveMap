namespace OpenCaveMap.Api.Models;

/// <summary>
/// Something a diver has fixed to the line at a point along a shot: an arrow, a cookie or a REM. It belongs to one shot
/// and is removed with it. Every line marker has a color, and only an arrow has a direction.
/// </summary>
public class LineMarker : IShotItem
{
    public int Id { get; set; }

    public int ShotId { get; set; }

    // Only there for the query filter that limits line markers to the current user's projects.
    public Shot Shot { get; set; } = null!;

    /// <summary>
    /// A fraction along the shot, from 0 at the station it runs from to 1 at the one it runs to (ADR 0004). Not a
    /// distance, so it has no unit.
    /// </summary>
    public double Position { get; set; }

    public LineMarkerType Type { get; set; }

    /// <summary>
    /// Which way an arrow points. Null for a cookie or a REM, which point neither way.
    /// </summary>
    public LineMarkerDirection? Direction { get; set; }

    public LineMarkerColor Color { get; set; }

    public string? Note { get; set; }
}
