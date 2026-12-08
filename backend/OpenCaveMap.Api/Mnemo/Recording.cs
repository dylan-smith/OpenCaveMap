namespace OpenCaveMap.Api.Mnemo;

/// <summary>
/// One run of shots a Mnemo device stored, as read from its file. <see cref="Date"/> is null when the device's clock
/// was unset, and <see cref="Time"/> is the time of day the recording started, as the device's clock gave it.
/// </summary>
public sealed record Recording(string Name, DateOnly? Date, TimeOnly Time, IReadOnlyList<RecordingShot> Shots);

/// <summary>
/// A shot as the device measured it: its length and the depths at its two ends in metres, and the headings taken at
/// its two ends in degrees.
/// </summary>
public sealed record RecordingShot(
    decimal Length,
    decimal DepthIn,
    decimal DepthOut,
    decimal HeadingIn,
    decimal HeadingOut);
