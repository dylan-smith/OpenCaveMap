using System.Text.Json.Serialization;

namespace OpenCaveMap.Api.Models;

/// <summary>
/// The colors a line marker can have. In JSON each is its name in lower case.
/// </summary>
[JsonConverter(typeof(LineMarkerColorJsonConverter))]
public enum LineMarkerColor
{
    [JsonStringEnumMemberName("white")]
    White,

    [JsonStringEnumMemberName("yellow")]
    Yellow,

    [JsonStringEnumMemberName("orange")]
    Orange,

    [JsonStringEnumMemberName("red")]
    Red,

    [JsonStringEnumMemberName("pink")]
    Pink,

    [JsonStringEnumMemberName("green")]
    Green,

    [JsonStringEnumMemberName("blue")]
    Blue,

    [JsonStringEnumMemberName("black")]
    Black,
}

/// <summary>
/// Reads and writes a color by its name only, as a shot type is (see <see cref="ShotTypeJsonConverter"/>).
/// </summary>
public sealed class LineMarkerColorJsonConverter()
    : JsonStringEnumConverter<LineMarkerColor>(namingPolicy: null, allowIntegerValues: false);
