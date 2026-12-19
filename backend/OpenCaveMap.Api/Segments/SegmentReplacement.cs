using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Segments;

/// <summary>
/// Replaces a saved segment's contents with a validated request, keeping the identity of every station, shot, line
/// marker and unsurveyed line that survives, so later features can refer to them.
/// </summary>
public static class SegmentReplacement
{
    /// <summary>
    /// Updates <paramref name="segment"/> in place. Its stations, shots and their line markers and unsurveyed lines
    /// must be loaded, and the input's identities must already have been checked against them
    /// (<see cref="SegmentValidator.Validate"/>).
    /// </summary>
    /// <remarks>
    /// A row sent with an identity updates that row, one without is new, and a saved row missing from the input is
    /// removed. Positions are rewritten from the order the rows arrive in. The segment's number never changes. A line
    /// marker or unsurveyed line is matched among all the segment's shots, so one sent under a different shot moves to
    /// it.
    /// </remarks>
    public static void Apply(Segment segment, ValidSegment input)
    {
        segment.SurveyDate = input.SurveyDate;
        segment.Name = input.Name;
        segment.Note = input.Note;

        // Taken before any shot is removed, so a line marker or unsurveyed line can move off a shot that goes.
        var lineMarkers = segment.Shots.SelectMany(shot => shot.LineMarkers).ToDictionary(lineMarker => lineMarker.Id);
        var unsurveyedLines = segment.Shots.SelectMany(shot => shot.UnsurveyedLines).ToDictionary(unsurveyedLine => unsurveyedLine.Id);
        foreach (var shot in segment.Shots)
        {
            shot.LineMarkers.Clear();
            shot.UnsurveyedLines.Clear();
        }

        var stations = Keep(segment.Stations, station => station.Id, input.Stations.Select(row => row.Id));
        foreach (var (row, position) in input.Stations.Select((row, index) => (row, index)))
        {
            var station = Match(segment.Stations, stations, row.Id);
            station.Position = position;
            station.Depth = row.Depth;
            station.Note = row.Note;
            station.OpenWater = row.OpenWater;
            station.StationType = row.StationType;
        }

        var shots = Keep(segment.Shots, shot => shot.Id, input.Shots.Select(row => row.Id));
        foreach (var (row, index) in input.Shots.Select((row, index) => (row, index)))
        {
            var shot = Match(segment.Shots, shots, row.Id);
            shot.Position = index + 1;
            shot.Distance = row.Distance;
            shot.Azimuth = row.Azimuth;
            shot.Type = row.Type;
            shot.Note = row.Note;

            foreach (var lineMarkerRow in row.LineMarkers)
            {
                var lineMarker = Match(shot.LineMarkers, lineMarkers, lineMarkerRow.Id);
                lineMarker.Position = lineMarkerRow.Position;
                lineMarker.Type = lineMarkerRow.Type;
                lineMarker.Direction = lineMarkerRow.Direction;
                lineMarker.Color = lineMarkerRow.Color;
                lineMarker.Note = lineMarkerRow.Note;
            }

            foreach (var unsurveyedLineRow in row.UnsurveyedLines)
            {
                var unsurveyedLine = Match(shot.UnsurveyedLines, unsurveyedLines, unsurveyedLineRow.Id);
                unsurveyedLine.Position = unsurveyedLineRow.Position;
                unsurveyedLine.OffsetDistance = unsurveyedLineRow.OffsetDistance;
                unsurveyedLine.OffsetDirection = unsurveyedLineRow.OffsetDirection;
                unsurveyedLine.Direction = unsurveyedLineRow.Direction;
                unsurveyedLine.Note = unsurveyedLineRow.Note;
            }
        }
    }

    // Removes the saved rows the input leaves out, and returns the rest by identity.
    private static Dictionary<int, T> Keep<T>(List<T> saved, Func<T, int> id, IEnumerable<int?> inputIds)
    {
        var kept = inputIds.OfType<int>().ToHashSet();
        saved.RemoveAll(row => !kept.Contains(id(row)));
        return saved.ToDictionary(id);
    }

    // The row with this identity, or a new one, added to the list it belongs in. A saved row is added again to a list
    // that was cleared for it, or to another one, which moves it there.
    private static T Match<T>(List<T> list, Dictionary<int, T> byId, int? id)
        where T : new()
    {
        if (id is int value)
        {
            var found = byId[value];
            if (!list.Contains(found))
            {
                list.Add(found);
            }

            return found;
        }

        var row = new T();
        list.Add(row);
        return row;
    }
}
