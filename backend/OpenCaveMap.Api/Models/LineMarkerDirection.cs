using System.Text.Json.Serialization;

namespace OpenCaveMap.Api.Models;

/// <summary>
/// Which of its shot's stations an arrow points towards. In JSON it is "towardsFrom", towards the station the shot runs
/// from, or "towardsTo", towards the one it runs to.
/// </summary>
[JsonConverter(typeof(LineMarkerDirectionJsonConverter))]
public enum LineMarkerDirection
{
    [JsonStringEnumMemberName("towardsFrom")]
    TowardsFrom,

    [JsonStringEnumMemberName("towardsTo")]
    TowardsTo,
}

/// <summary>
/// Reads and writes a direction by its name only, as a shot type is (see <see cref="ShotTypeJsonConverter"/>).
/// </summary>
public sealed class LineMarkerDirectionJsonConverter()
    : JsonStringEnumConverter<LineMarkerDirection>(namingPolicy: null, allowIntegerValues: false);
