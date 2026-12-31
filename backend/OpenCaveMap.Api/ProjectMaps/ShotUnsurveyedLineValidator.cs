using Microsoft.AspNetCore.Mvc.ModelBinding;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Segments;

namespace OpenCaveMap.Api.ProjectMaps;

/// <summary>
/// An unsurveyed line saved on its own that has passed every rule, ready to store off the shot with this id.
/// </summary>
public sealed record ValidShotUnsurveyedLine(int ShotId, ValidUnsurveyedLine UnsurveyedLine);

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
    public static ValidShotUnsurveyedLine? Validate(
        ShotUnsurveyedLineRequest request, IReadOnlyList<ItemShot> shots, int? replacing, ModelStateDictionary errors)
    {
        var shotId = request.ShotId!.Value;

        // Its offset distance is in metres, whatever the project's unit system.
        return ShotItemValidator.Validate(shotId, shots, replacing, ShotItemKind.UnsurveyedLine, errors)
            ? new ValidShotUnsurveyedLine(shotId, ValidUnsurveyedLine.From(request, replacing, UnitSystem.Metric))
            : null;
    }
}
