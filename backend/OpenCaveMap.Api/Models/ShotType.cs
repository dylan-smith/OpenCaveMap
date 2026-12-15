using System.Text.Json.Serialization;

namespace OpenCaveMap.Api.Models;

/// <summary>
/// Whether a shot was surveyed along line left in the cave or along a temporary jump line. Every shot has one. In JSON
/// it is "permanent" or "jump".
/// </summary>
[JsonConverter(typeof(ShotTypeJsonConverter))]
public enum ShotType
{
    [JsonStringEnumMemberName("permanent")]
    Permanent,

    [JsonStringEnumMemberName("jump")]
    Jump,
}

/// <summary>
/// Reads and writes a shot type by its name only. A number isn't accepted in its place, because any number would be
/// read as a shot type, including ones that don't exist.
/// </summary>
public sealed class ShotTypeJsonConverter() : JsonStringEnumConverter<ShotType>(namingPolicy: null, allowIntegerValues: false);
