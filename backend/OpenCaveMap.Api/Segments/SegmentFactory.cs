using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Segments;

/// <summary>
/// Turns a checked segment into the rows of a new one, as every new segment is stored.
/// </summary>
public static class SegmentFactory
{
    /// <summary>
    /// The segment with its stations, shots and their line markers and unsurveyed lines, in the order given. Identities
    /// in the input are ignored: every row of a new segment is new. It still needs its project and a number
    /// (<see cref="IssueNextNumber"/>).
    /// </summary>
    public static Segment Create(ValidSegment input)
    {
        return new Segment
        {
            SurveyDate = input.SurveyDate,
            Name = input.Name,
            Note = input.Note,
            Stations = [.. input.Stations.Select((station, position) => new Station
            {
                Position = position,
                Depth = station.Depth,
                Note = station.Note,
                OpenWater = station.OpenWater,
                StationType = station.StationType,
            })],
            Shots = [.. input.Shots.Select((shot, index) => new Shot
            {
                Position = index + 1,
                Distance = shot.Distance,
                Azimuth = shot.Azimuth,
                Type = shot.Type,
                Note = shot.Note,
                LineMarkers = [.. shot.LineMarkers.Select(lineMarker => new LineMarker
                {
                    Position = lineMarker.Position,
                    Type = lineMarker.Type,
                    Direction = lineMarker.Direction,
                    Color = lineMarker.Color,
                    Note = lineMarker.Note,
                })],
                UnsurveyedLines = [.. shot.UnsurveyedLines.Select(unsurveyedLine => new UnsurveyedLine
                {
                    Position = unsurveyedLine.Position,
                    OffsetDistance = unsurveyedLine.OffsetDistance,
                    OffsetDirection = unsurveyedLine.OffsetDirection,
                    Direction = unsurveyedLine.Direction,
                    Note = unsurveyedLine.Note,
                })],
            })],
        };
    }

    /// <summary>
    /// Gives the segment the project's next number, and records it as the project's last. Numbers are never reused.
    /// </summary>
    public static void IssueNextNumber(Project project, Segment segment)
    {
        project.LastSegmentNumber++;
        segment.Number = project.LastSegmentNumber;
    }
}
