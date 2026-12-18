using System.Text.Json.Serialization;

namespace OpenCaveMap.Api.Models;

/// <summary>
/// Whether a line marker is an arrow, a cookie or a REM. Every line marker has one. In JSON it is "arrow", "cookie" or
/// "rem".
/// </summary>
[JsonConverter(typeof(LineMarkerTypeJsonConverter))]
public enum LineMarkerType
{
    [JsonStringEnumMemberName("arrow")]
    Arrow,

    [JsonStringEnumMemberName("cookie")]
    Cookie,

    [JsonStringEnumMemberName("rem")]
    Rem,
}

/// <summary>
/// Reads and writes a line marker type by its name only, as a shot type is (see <see cref="ShotTypeJsonConverter"/>).
/// </summary>
public sealed class LineMarkerTypeJsonConverter()
    : JsonStringEnumConverter<LineMarkerType>(namingPolicy: null, allowIntegerValues: false);
