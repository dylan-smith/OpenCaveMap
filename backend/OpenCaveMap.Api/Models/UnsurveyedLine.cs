namespace OpenCaveMap.Api.Models;

/// <summary>
/// A line the surveyor saw off to the side of a shot and did not survey. It is placed relative to a point on the shot,
/// with compass directions (ADR 0005), so it keeps its place beside the shot when the shot's readings are corrected.
/// It belongs to one shot and is removed with it. It is not a line marker.
/// </summary>
public class UnsurveyedLine : IShotItem
{
    public int Id { get; set; }

    public int ShotId { get; set; }

    // Only there for the query filter that limits unsurveyed lines to the current user's projects.
    public Shot Shot { get; set; } = null!;

    /// <summary>
    /// The point on the shot it is placed against: a fraction along it, from 0 at the station it runs from to 1 at the
    /// one it runs to, both allowed (ADR 0004).
    /// </summary>
    public double Position { get; set; }

    /// <summary>
    /// How far its start is from that point, in metres (ADR 0001). Zero starts it on the shot.
    /// </summary>
    public double OffsetDistance { get; set; }

    /// <summary>
    /// The compass direction its start lies in from that point, in degrees from 0 to 360.
    /// </summary>
    public double OffsetDirection { get; set; }

    /// <summary>
    /// The compass direction it heads from its start, in degrees from 0 to 360.
    /// </summary>
    public double Direction { get; set; }

    public string? Note { get; set; }
}
