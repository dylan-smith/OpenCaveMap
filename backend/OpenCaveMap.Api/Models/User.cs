namespace OpenCaveMap.Api.Models;

public class User
{
    public int Id { get; set; }

    /// <summary>
    /// The signed-in identity, prefixed with where it came from, such as "google:&lt;sub&gt;".
    /// </summary>
    public string Subject { get; set; } = string.Empty;

    public string? Email { get; set; }

    public string? DisplayName { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    /// <summary>
    /// When they last sent a request, to about the hour. Null when they have sent none since this was first recorded.
    /// </summary>
    public DateTimeOffset? LastActiveAt { get; set; }

    public List<ActiveDay> ActiveDays { get; set; } = [];
}
