using Microsoft.AspNetCore.Mvc.ModelBinding;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Segments;
using OpenCaveMap.Api.Validation;

namespace OpenCaveMap.Api.ProjectMaps;

/// <summary>
/// A shot of the project an item can be saved on, a line marker or an unsurveyed line: its id, its segment's, and
/// those of the items of that kind it has.
/// </summary>
public sealed record ItemShot(int Id, int SegmentId, IReadOnlyList<int> ItemIds);

/// <summary>
/// An item saved on its own that has passed every rule, ready to store on the shot with this id.
/// </summary>
public sealed record ValidItemOnShot<TItem>(int ShotId, IValidShotItem<TItem> Values)
    where TItem : IShotItem;

/// <summary>
/// What differs between the kinds of item a shot has: how many it can have, the message for one more, and the message
/// for a move to a shot of another segment, or null for a kind that can move to any shot of the project.
/// </summary>
public sealed record ShotItemKind(int Most, string TooMany, string? ShotOfAnotherSegment)
{
    public static readonly ShotItemKind LineMarker = new(
        ShotRequest.MaxLineMarkers,
        ShotRequest.TooManyLineMarkers,
        ShotOfAnotherSegment: null);

    public static readonly ShotItemKind UnsurveyedLine = new(
        ShotRequest.MaxUnsurveyedLines,
        ShotRequest.TooManyUnsurveyedLines,
        "An unsurveyed line can only move to another shot of its own segment.");
}

/// <summary>
/// Validates which shot an item saved on its own, a line marker or an unsurveyed line, is sent with: the rules that
/// need the project's shots.
/// </summary>
public static class ShotItemValidator
{
    /// <summary>
    /// Returns the shot the item goes on, or null after adding a message to <paramref name="errors"/>.
    /// </summary>
    /// <param name="shots">Every shot of the project, with its items of this kind.</param>
    /// <param name="replacing">The saved item the request replaces, by id, or null for a new one.</param>
    public static ItemShot? Validate(
        int shotId, IReadOnlyList<ItemShot> shots, int? replacing, ShotItemKind kind, ModelStateDictionary errors)
    {
        var shot = shots.FirstOrDefault(item => item.Id == shotId);
        var from = replacing is int id ? shots.First(item => item.ItemIds.Contains(id)) : null;
        var problem = shot switch
        {
            null => FieldRules.ShotNotInProject,
            _ when kind.ShotOfAnotherSegment is not null && from is not null && from.SegmentId != shot.SegmentId =>
                kind.ShotOfAnotherSegment,
            _ when from?.Id != shot.Id && shot.ItemIds.Count >= kind.Most => kind.TooMany,
            _ => null,
        };

        if (problem is null)
        {
            return shot;
        }

        errors.AddModelError("shotId", problem);
        return null;
    }
}
