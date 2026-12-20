namespace OpenCaveMap.Api.Connections;

/// <summary>
/// The groups of a project's segments: the segments that connections connect, directly or through other segments. A
/// segment with no connection is a group of one.
/// </summary>
public static class SegmentGroups
{
    /// <summary>
    /// The groups of the segments given, each a set of segment ids, given the pair of segments each connection connects.
    /// A pair naming a segment that isn't given is ignored. Groups come in the order of their first segment given.
    /// </summary>
    public static IReadOnlyList<IReadOnlySet<int>> Of(
        IEnumerable<int> segmentIds, IEnumerable<(int Segment, int OtherSegment)> connectedSegments)
    {
        var ids = segmentIds.ToList();
        var parent = ids.ToDictionary(id => id, id => id);

        int Root(int id)
        {
            while (parent[id] != id)
            {
                id = parent[id];
            }

            return id;
        }

        foreach (var (segment, otherSegment) in connectedSegments)
        {
            if (parent.ContainsKey(segment) && parent.ContainsKey(otherSegment))
            {
                parent[Root(otherSegment)] = Root(segment);
            }
        }

        return [.. ids
            .GroupBy(Root)
            .Select(group => (IReadOnlySet<int>)group.ToHashSet())];
    }
}
