using Microsoft.AspNetCore.Mvc.ModelBinding;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Segments;

namespace OpenCaveMap.Api.ProjectMaps;

/// <summary>
/// Validates an unsurveyed line saved on its own against the project it is saved in: which shot it is sent with
/// (<see cref="ShotItemValidator"/>), as its own rules are all the contract's. The request is one that has met those
/// (<see cref="ShotUnsurveyedLineRequest"/>).
/// </summary>
public static class ShotUnsurveyedLineValidator
{
    /// <summary>
    /// Returns the unsurveyed line, or null after adding a message to <paramref name="errors"/>.
    /// </summary>
    /// <param name="shots">Every shot of the project, with its unsurveyed lines.</param>
    /// <param name="replacing">The saved unsurveyed line the request replaces, by id, or null for a new one.</param>
    public static ValidItemOnShot<UnsurveyedLine>? Validate(
        ShotUnsurveyedLineRequest request, IReadOnlyList<ItemShot> shots, int? replacing, ModelStateDictionary errors)
    {
        var shot = ShotItemValidator.Validate(request.ShotId!.Value, shots, replacing, ShotItemKind.UnsurveyedLine, errors);

        // Its offset distance is in metres, whatever the project's unit system.
        return shot is null
            ? null
            : new ValidItemOnShot<UnsurveyedLine>(shot.Id, ValidUnsurveyedLine.From(request, replacing, UnitSystem.Metric));
    }
}
