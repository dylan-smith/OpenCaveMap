using System.Text.Json.Serialization;

namespace OpenCaveMap.Api.Models;

/// <summary>
/// Whether a station is an end of line, a T, or neither. Every station has exactly one, so a station is never both an
/// end of line and a T. In JSON it is "none", "endOfLine" or "t".
/// </summary>
[JsonConverter(typeof(StationTypeJsonConverter))]
public enum StationType
{
    [JsonStringEnumMemberName("none")]
    None,

    [JsonStringEnumMemberName("endOfLine")]
    EndOfLine,

    [JsonStringEnumMemberName("t")]
    T,
}

/// <summary>
/// Reads and writes a station type by its name only, as a shot type is (see <see cref="ShotTypeJsonConverter"/>).
/// </summary>
public sealed class StationTypeJsonConverter()
    : JsonStringEnumConverter<StationType>(namingPolicy: null, allowIntegerValues: false);
