namespace OpenCaveMap.Api.Connections;

/// <summary>
/// The groups of a project's segments: segments connected to each other, directly or through other segments. A segment
/// with no connection is a group of one.
/// </summary>
public static class SegmentGroups
{
    /// <summary>
    /// The groups of the segments given, each a set of segment ids, given the two segments of each connection. A pair
    /// naming a segment that isn't given is ignored. Groups come in the order of their first segment given.
    /// </summary>
    public static IReadOnlyList<IReadOnlySet<int>> Of(
        IEnumerable<int> segmentIds, IEnumerable<(int Segment, int OtherSegment)> connectedSegments)
    {
        return ConnectedIds.Of(segmentIds, connectedSegments);
    }
}
