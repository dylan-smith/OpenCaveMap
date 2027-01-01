namespace OpenCaveMap.Api.Models;

/// <summary>
/// A UTC day on which a user used the app: the API got at least one signed-in request from them.
/// </summary>
public class ActiveDay
{
    public int UserId { get; set; }

    public DateOnly Date { get; set; }
}
