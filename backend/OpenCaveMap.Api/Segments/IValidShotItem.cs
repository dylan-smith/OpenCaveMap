using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Segments;

/// <summary>
/// The values of a line marker or an unsurveyed line that have passed every rule of its own, ready to store.
/// </summary>
public interface IValidShotItem<TItem>
    where TItem : IShotItem
{
    /// <summary>
    /// Writes these values to the item, which may be a new one, and returns it. Its shot is the caller's to set.
    /// </summary>
    TItem WriteTo(TItem item);
}
