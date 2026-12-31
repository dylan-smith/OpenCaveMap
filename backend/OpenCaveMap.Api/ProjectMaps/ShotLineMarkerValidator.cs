using Microsoft.AspNetCore.Mvc.ModelBinding;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Segments;

namespace OpenCaveMap.Api.ProjectMaps;

/// <summary>
/// A line marker saved on its own that has passed every rule, ready to store on the shot with this id.
/// </summary>
public sealed record ValidShotLineMarker(int ShotId, ValidLineMarker LineMarker);

/// <summary>
/// Validates a line marker saved on its own against the project it is saved in: which shot it is sent with
/// (<see cref="ShotItemValidator"/>), and a line marker's own rule (<see cref="LineMarkerValidator"/>). The request is
/// one that has met the contract's rules (<see cref="ShotLineMarkerRequest"/>).
/// </summary>
public static class ShotLineMarkerValidator
{
    /// <summary>
    /// Returns the line marker, or null after adding a message to <paramref name="errors"/> for every problem found.
    /// </summary>
    /// <param name="shots">Every shot of the project, with its line markers.</param>
    /// <param name="replacing">The saved line marker the request replaces, by id, or null for a new one.</param>
    public static ValidShotLineMarker? Validate(
        ShotLineMarkerRequest request, IReadOnlyList<ItemShot> shots, int? replacing, ModelStateDictionary errors)
    {
        var shotId = request.ShotId!.Value;
        ShotItemValidator.Validate(shotId, shots, replacing, ShotItemKind.LineMarker, errors);
        var lineMarker = LineMarkerValidator.Validate(request, replacing, "direction", errors);

        return errors.IsValid ? new ValidShotLineMarker(shotId, lineMarker!) : null;
    }
}
