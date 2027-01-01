using Microsoft.AspNetCore.Mvc.ModelBinding;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Validation;

namespace OpenCaveMap.Api.Segments;

/// <summary>
/// A line marker that has passed every rule of its own, ready to store.
/// </summary>
/// <param name="Id">
/// One of the saved segment's line markers, on this shot or another of its shots, or null for a new one.
/// </param>
/// <param name="Direction">An arrow's direction, or null for a cookie or a REM.</param>
public sealed record ValidLineMarker(
    int? Id, double Position, LineMarkerType Type, LineMarkerDirection? Direction, LineMarkerColor Color, string? Note)
    : IValidShotItem<LineMarker>
{
    /// <summary>
    /// Writes these values to the line marker, which may be a new one, and returns it. Its shot is the caller's to set.
    /// </summary>
    public LineMarker WriteTo(LineMarker lineMarker)
    {
        lineMarker.Position = Position;
        lineMarker.Type = Type;
        lineMarker.Direction = Direction;
        lineMarker.Color = Color;
        lineMarker.Note = Note;
        return lineMarker;
    }
}

/// <summary>
/// Validates a line marker's own values, saved with its segment or on their own: the one rule the contract can't
/// express. The request is one that has met the contract's rules (<see cref="LineMarkerFieldsRequest"/>).
/// </summary>
public static class LineMarkerValidator
{
    /// <summary>
    /// Returns the line marker, or null after adding a message to <paramref name="errors"/>. Only an arrow points a
    /// way, so it alone has a direction.
    /// </summary>
    /// <param name="directionKey">The key of its direction in the request, such as shots[0].lineMarkers[1].direction.</param>
    public static ValidLineMarker? Validate(
        LineMarkerFieldsRequest lineMarker, int? id, string directionKey, ModelStateDictionary errors)
    {
        var type = lineMarker.Type!.Value;
        var directionProblem = (type, lineMarker.Direction) switch
        {
            (LineMarkerType.Arrow, null) => "Direction is required for an arrow.",
            (not LineMarkerType.Arrow, not null) => $"A {TypeName(type)} has no direction.",
            _ => null,
        };

        if (directionProblem is not null)
        {
            errors.AddModelError(directionKey, directionProblem);
            return null;
        }

        return new ValidLineMarker(
            id,
            lineMarker.Position!.Value,
            type,
            lineMarker.Direction,
            lineMarker.Color!.Value,
            FieldRules.Trimmed(lineMarker.Note));
    }

    // A line marker's type by its name, as a message writes it within a sentence.
    private static string TypeName(LineMarkerType type)
    {
        return type switch
        {
            LineMarkerType.Arrow => "arrow",
            LineMarkerType.Cookie => "cookie",
            _ => "REM",
        };
    }
}
