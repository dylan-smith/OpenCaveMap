using OpenCaveMap.Api.Models;

namespace OpenCaveMap.Api.Contracts;

/// <summary>
/// A row in the list of the recordings a Mnemo file holds.
/// </summary>
/// <param name="Position">The recording's place among those listed, from 0, in the order they were recorded.</param>
/// <param name="Name">The name the device gave the recording.</param>
/// <param name="Date">The day the recording was made, or null when the device's clock was unset.</param>
/// <param name="TotalLength">The sum of the shots' lengths in <paramref name="UnitSystem"/>, unrounded.</param>
/// <param name="MaxDepth">The deepest of the station depths the recording's segment would get, in
/// <paramref name="UnitSystem"/>, unrounded: a middle station's two readings averaged, and a depth above the surface
/// counted as 0.</param>
/// <param name="UnitSystem">The project's unit system.</param>
/// <param name="AlreadyImported">Whether a segment in this project was imported from this recording.</param>
/// <param name="Readings">The readings importing the recording would give its segment, in
/// <paramref name="UnitSystem"/>, for its segment map. Given even when importing it would be refused.</param>
public record RecordingSummary(
    int Position,
    string Name,
    DateOnly? Date,
    int ShotCount,
    decimal TotalLength,
    decimal MaxDepth,
    UnitSystem UnitSystem,
    bool AlreadyImported,
    SegmentReadings Readings);
