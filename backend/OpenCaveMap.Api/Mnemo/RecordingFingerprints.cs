using System.Globalization;
using System.Security.Cryptography;
using System.Text;

namespace OpenCaveMap.Api.Mnemo;

/// <summary>
/// What a segment made by an import remembers of its recording, so a later file's copy of the recording is known as
/// already imported. It is taken from the recording as read from the file, so editing the segment doesn't change it.
/// </summary>
public static class RecordingFingerprints
{
    /// <summary>The length of every fingerprint, in characters.</summary>
    public const int Length = 64;

    /// <summary>
    /// The SHA-256 hash, in lowercase hexadecimal, of the recording's name, start date and time, and each shot's
    /// readings in order. Two recordings have the same fingerprint only when all of these are equal.
    /// </summary>
    public static string Of(Recording recording)
    {
        // One field per line, each shot's readings on a line of their own, so no two recordings read the same.
        var text = new StringBuilder()
            .Append(recording.Name).Append('\n')
            .Append(recording.Date?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) ?? "-").Append('\n')
            .Append(recording.Time.ToString("HH:mm:ss", CultureInfo.InvariantCulture)).Append('\n');

        foreach (var shot in recording.Shots)
        {
            text.AppendJoin(';', new[] { shot.Length, shot.DepthIn, shot.DepthOut, shot.HeadingIn, shot.HeadingOut }.Select(Format))
                .Append('\n');
        }

        return Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(text.ToString())));
    }

    // Without trailing zeros, so a reading is written the same however its scale came out.
    private static string Format(decimal value)
    {
        return value.ToString("0.############################", CultureInfo.InvariantCulture);
    }
}
