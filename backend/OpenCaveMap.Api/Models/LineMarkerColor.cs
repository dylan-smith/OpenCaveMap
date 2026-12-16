using System.Text.Json.Serialization;

namespace OpenCaveMap.Api.Models;

/// <summary>
/// The colours a line marker can have. In JSON each is its name in lower case.
/// </summary>
[JsonConverter(typeof(LineMarkerColourJsonConverter))]
public enum LineMarkerColour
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
/// Reads and writes a colour by its name only, as a shot type is (see <see cref="ShotTypeJsonConverter"/>).
/// </summary>
public sealed class LineMarkerColourJsonConverter()
    : JsonStringEnumConverter<LineMarkerColour>(namingPolicy: null, allowIntegerValues: false);
