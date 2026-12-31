using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.ProjectMaps;

/// <summary>
/// The one set of marks the project map draws a point with (see <see cref="Connections.StationPoints"/>), combined from
/// the marks stored with every station there. Nothing is stored: each station keeps its own.
/// </summary>
public static class CombinedMarks
{
    // Each wins over those after it, and over none.
    private static readonly StationType[] TypesByPrecedence = [StationType.T, StationType.EndOfLine];

    /// <summary>
    /// The combined marks of the stations at a point: in open water if any of them is, a station type other than none
    /// over none, and a T over an end of line, as a line that ends by being tied into another meets it in a T.
    /// </summary>
    public static ProjectMapMarks Of(IReadOnlyCollection<Station> stations)
    {
        return new ProjectMapMarks(
            stations.Any(station => station.OpenWater),
            TypesByPrecedence.FirstOrDefault(
                type => stations.Any(station => station.StationType == type), StationType.None));
    }
}
