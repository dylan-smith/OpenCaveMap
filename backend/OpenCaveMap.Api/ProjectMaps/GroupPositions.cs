using OpenCaveMap.Api.Connections;

namespace OpenCaveMap.Api.ProjectMaps;

/// <summary>
/// A segment to place: its stations' ids and their positions along it, in order, with its first station at the
/// origin (see <see cref="StationPositions"/>).
/// </summary>
public sealed record SegmentToPlace(int Id, int Number, IReadOnlyList<int> StationIds, IReadOnlyList<StationPosition> Positions);

/// <summary>
/// A segment placed in its group: its stations' positions, in order, relative to the group's origin.
/// </summary>
public sealed record PlacedSegment(int Id, IReadOnlyList<StationPosition> Positions);

/// <summary>
/// Where each segment lies within its group (see <see cref="SegmentGroups"/>): the group's lowest-numbered segment
/// stays where it is, with its first station at the group's origin, and every other segment is moved, without turning,
/// so that each of its stations connected to a segment already placed lies on the station it is connected to.
/// Connections never form a loop, so walking them from the first segment places each segment once.
/// </summary>
public static class GroupPositions
{
    /// <summary>
    /// The groups of the segments, ordered by the lowest segment number in each, each holding its segments placed in
    /// number order, given the project's connections, each its two stations. A connection naming a station that isn't
    /// given is ignored.
    /// </summary>
    public static IReadOnlyList<IReadOnlyList<PlacedSegment>> Of(
        IReadOnlyList<SegmentToPlace> segments, IReadOnlyList<(int StationId, int OtherStationId)> connections)
    {
        var ordered = segments.OrderBy(segment => segment.Number).ToList();
        var byStation = ordered
            .SelectMany(segment => segment.StationIds.Select((station, index) => (station, segment, index)))
            .ToDictionary(item => item.station, item => (Segment: item.segment, Index: item.index));
        var joins = connections
            .Where(connection => byStation.ContainsKey(connection.StationId) && byStation.ContainsKey(connection.OtherStationId))
            .SelectMany(connection => new[]
            {
                (From: byStation[connection.StationId], To: byStation[connection.OtherStationId]),
                (From: byStation[connection.OtherStationId], To: byStation[connection.StationId]),
            })
            .ToLookup(join => join.From.Segment.Id);
        var groups = SegmentGroups.Of(
            ordered.Select(segment => segment.Id),
            joins.SelectMany(group => group).Select(join => (join.From.Segment.Id, join.To.Segment.Id)));

        return [.. groups.Select(group =>
        {
            var members = ordered.Where(segment => group.Contains(segment.Id)).ToList();
            var shifts = new Dictionary<int, StationPosition> { [members[0].Id] = new(0, 0) };
            var waiting = new Queue<SegmentToPlace>([members[0]]);

            while (waiting.TryDequeue(out var placed))
            {
                foreach (var (from, to) in joins[placed.Id])
                {
                    if (shifts.ContainsKey(to.Segment.Id))
                    {
                        continue;
                    }

                    var at = Shifted(from.Segment.Positions[from.Index], shifts[placed.Id]);
                    var own = to.Segment.Positions[to.Index];
                    shifts[to.Segment.Id] = new(at.East - own.East, at.North - own.North);
                    waiting.Enqueue(to.Segment);
                }
            }

            IReadOnlyList<PlacedSegment> placedGroup = [.. members.Select(segment => new PlacedSegment(
                segment.Id,
                [.. segment.Positions.Select(position => Shifted(position, shifts[segment.Id]))]))];
            return placedGroup;
        })];
    }

    private static StationPosition Shifted(StationPosition position, StationPosition shift)
    {
        return new(position.East + shift.East, position.North + shift.North);
    }
}
