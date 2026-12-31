using Microsoft.AspNetCore.Mvc.ModelBinding;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Segments;

namespace OpenCaveMap.Api.ProjectMaps;

/// <summary>
/// A line marker saved on its own that has passed every rule, ready to store on the shot with this id.
/// </summary>
public sealed record ValidShotLineMarker(int ShotId, ValidLineMarker LineMarker);

/// <summary>
/// A shot of the project a line marker can be put on: its id, its segment's, and those of the line markers on it.
/// </summary>
public sealed record LineMarkerShot(int Id, int SegmentId, IReadOnlyList<int> LineMarkerIds);

/// <summary>
/// Validates a line marker saved on its own against the project it is saved in: the rules that need the project's
/// shots, and a line marker's own (<see cref="LineMarkerValidator"/>). The request is one that has met the contract's
/// rules (<see cref="ShotLineMarkerRequest"/>).
/// </summary>
public static class ShotLineMarkerValidator
{
    public const string ShotNotInProject = "That shot isn't in this project.";
    public const string ShotOfAnotherSegment = "A line marker can only move to another shot of its own segment.";

    /// <summary>
    /// Returns the line marker, or null after adding a message to <paramref name="errors"/> for every problem found.
    /// </summary>
    /// <param name="shots">Every shot of the project.</param>
    /// <param name="replacing">The saved line marker the request replaces, by id, or null for a new one.</param>
    public static ValidShotLineMarker? Validate(
        ShotLineMarkerRequest request, IReadOnlyList<LineMarkerShot> shots, int? replacing, ModelStateDictionary errors)
    {
        var shot = shots.FirstOrDefault(item => item.Id == request.ShotId!.Value);
        var from = replacing is int id ? shots.First(item => item.LineMarkerIds.Contains(id)) : null;

        if (shot is null)
        {
            errors.AddModelError("shotId", ShotNotInProject);
        }
        else if (from is not null && from.SegmentId != shot.SegmentId)
        {
            errors.AddModelError("shotId", ShotOfAnotherSegment);
        }
        else if (from?.Id != shot.Id && shot.LineMarkerIds.Count >= ShotRequest.MaxLineMarkers)
        {
            errors.AddModelError("shotId", ShotRequest.TooManyLineMarkers);
        }

        var lineMarker = LineMarkerValidator.Validate(request, replacing, "direction", errors);

        return errors.IsValid ? new ValidShotLineMarker(shot!.Id, lineMarker!) : null;
    }
}
