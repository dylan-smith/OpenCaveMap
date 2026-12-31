using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Validation;

namespace OpenCaveMap.Api.Segments;

/// <summary>
/// An unsurveyed line that has passed every rule of its own, ready to store.
/// </summary>
/// <param name="Id">
/// One of the saved segment's unsurveyed lines, off this shot or another of its shots, or null for a new one.
/// </param>
/// <param name="OffsetDistance">In metres, unrounded.</param>
public sealed record ValidUnsurveyedLine(
    int? Id, double Position, double OffsetDistance, double OffsetDirection, double Direction, string? Note)
    : IValidShotItem<UnsurveyedLine>
{
    /// <summary>
    /// The unsurveyed line of a request, saved with its segment or on its own. Every rule it has is the contract's
    /// (<see cref="UnsurveyedLineFieldsRequest"/>), so it only needs its distance in metres and its note trimmed.
    /// Nothing is rounded, since every value was set by eye.
    /// </summary>
    /// <param name="unitSystem">The unit system its offset distance is in.</param>
    public static ValidUnsurveyedLine From(UnsurveyedLineFieldsRequest unsurveyedLine, int? id, UnitSystem unitSystem)
    {
        return new ValidUnsurveyedLine(
            id,
            unsurveyedLine.Position!.Value,
            LengthUnits.ToMetres(unsurveyedLine.OffsetDistance!.Value, unitSystem),
            unsurveyedLine.OffsetDirection!.Value,
            unsurveyedLine.Direction!.Value,
            FieldRules.Trimmed(unsurveyedLine.Note));
    }

    /// <summary>
    /// Writes these values to the unsurveyed line, which may be a new one, and returns it. Its shot is the caller's to
    /// set.
    /// </summary>
    public UnsurveyedLine WriteTo(UnsurveyedLine unsurveyedLine)
    {
        unsurveyedLine.Position = Position;
        unsurveyedLine.OffsetDistance = OffsetDistance;
        unsurveyedLine.OffsetDirection = OffsetDirection;
        unsurveyedLine.Direction = Direction;
        unsurveyedLine.Note = Note;
        return unsurveyedLine;
    }
}
