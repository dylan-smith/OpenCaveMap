namespace OpenCaveMap.Api.Connections;

/// <summary>
/// Follows pairs of connected ids, whatever they are the ids of: a project's segments (see <see cref="SegmentGroups"/>)
/// or its stations (see <see cref="StationPoints"/>).
/// </summary>
internal static class ConnectedIds
{
    /// <summary>
    /// The ids given in sets, each holding the ids paired with each other, directly or through other ids. An id in no
    /// pair is a set of one, and a pair naming an id that isn't given is ignored. Sets come in the order of their first
    /// id given.
    /// </summary>
    public static IReadOnlyList<IReadOnlySet<int>> Of(IEnumerable<int> ids, IEnumerable<(int Id, int OtherId)> pairs)
    {
        var given = ids.ToList();
        var parent = given.ToDictionary(id => id, id => id);

        int Root(int id)
        {
            while (parent[id] != id)
            {
                id = parent[id];
            }

            return id;
        }

        foreach (var (id, otherId) in pairs)
        {
            if (parent.ContainsKey(id) && parent.ContainsKey(otherId))
            {
                parent[Root(otherId)] = Root(id);
            }
        }

        return [.. given
            .GroupBy(Root)
            .Select(set => (IReadOnlySet<int>)set.ToHashSet())];
    }
}
