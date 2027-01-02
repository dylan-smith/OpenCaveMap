using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace OpenCaveMap.Api.Models;

public class Project
{
    public int Id { get; set; }

    [Required]
    [MaxLength(200)]
    public string Name { get; set; } = string.Empty;

    // The project is returned as it is, and callers only ever see their own, so the owner isn't part of it.
    [JsonIgnore]
    public int UserId { get; set; }

    // Only set on a new user's sample project, which is saved together with the user, before the user has an id.
    [JsonIgnore]
    public User? User { get; set; }

    /// <summary>
    /// How the project's depths and distances are entered and shown. They're stored in metres either way.
    /// </summary>
    public UnitSystem UnitSystem { get; set; } = UnitSystem.Metric;

    // Started as the sample project, so the Admin page leaves it out of its counts. Set when a new user is given it,
    // and never changed.
    [JsonIgnore]
    public bool IsSample { get; set; }

    // Only for the Admin page's totals. Null for a project added before this was first recorded.
    [JsonIgnore]
    public DateTimeOffset? CreatedAt { get; set; }

    // The number the project's last new segment was given. Callers get the next one from the blank new segment.
    [JsonIgnore]
    public int LastSegmentNumber { get; set; }
}
