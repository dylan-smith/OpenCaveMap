using System.Diagnostics.CodeAnalysis;
using System.Globalization;
using System.Text;

namespace OpenCaveMap.Api.Mnemo;

/// <summary>
/// Reads the file a Mnemo survey device produces into its recordings. The file is text: signed byte values separated
/// by semicolons. Decoded, it is a sequence of recordings, each a header followed by shots, the last of which marks the
/// end of the recording. Only format version 5 is read.
/// </summary>
public static class MnemoFile
{
    public const string Refusal = "This file can't be read. It isn't a complete Mnemo version 5 file.";

    private const int Version = 5;
    private const int EndOfRecording = 3;

    // Dates before this are from a device whose clock was never set, which starts at January 2000.
    private const int FirstUsableYear = 2015;

    private static readonly sbyte[] RecordingMarker = [68, 89, 101];
    private static readonly sbyte[] ShotMarker = [57, 67, 77];
    private static readonly sbyte[] ShotEndMarker = [95, 25, 35];

    /// <summary>
    /// Reads every recording in the file, in file order, leaving out those with no shots. A file of another version,
    /// with a missing marker or that ends mid-recording is refused as a whole: false, with <paramref name="refusal"/>
    /// saying so in the API's wording.
    /// </summary>
    public static bool TryRead(
        ReadOnlySpan<byte> file,
        [NotNullWhen(true)] out IReadOnlyList<Recording>? recordings,
        [NotNullWhen(false)] out string? refusal)
    {
        try
        {
            recordings = Read(Decode(file));
            refusal = null;
            return true;
        }
        catch (FormatException)
        {
            recordings = null;
            refusal = Refusal;
            return false;
        }
    }

    private static sbyte[] Decode(ReadOnlySpan<byte> file)
    {
        var text = Encoding.ASCII.GetString(file).Trim();
        if (text.EndsWith(';'))
        {
            text = text[..^1];
        }

        // An empty file is one empty value, which isn't a byte.
        return [.. text.Split(';').Select(value =>
            sbyte.TryParse(value.Trim(), NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture, out var number)
                ? number
                : throw new FormatException($"'{value}' isn't a byte value."))];
    }

    private static List<Recording> Read(sbyte[] values)
    {
        var reader = new Reader(values);
        var recordings = new List<Recording>();
        while (!reader.AtEnd)
        {
            var recording = ReadRecording(reader);
            if (recording.Shots.Count > 0)
            {
                recordings.Add(recording);
            }
        }

        return recordings;
    }

    // A header: version, marker, year, month, day, hour, minute, a three-character name and a direction flag, which
    // is dropped. Then shots, up to and including the end-of-recording shot.
    private static Recording ReadRecording(Reader reader)
    {
        if (reader.Byte() != Version)
        {
            throw new FormatException("Only format version 5 is read.");
        }

        reader.Expect(RecordingMarker);
        var year = 2000 + reader.Byte();
        var month = reader.Byte();
        var day = reader.Byte();
        var hour = reader.Byte();
        var minute = reader.Byte();
        var name = new string([(char)reader.Byte(), (char)reader.Byte(), (char)reader.Byte()]);
        reader.Byte();

        var shots = new List<RecordingShot>();
        while (ReadShot(reader) is { } shot)
        {
            shots.Add(shot);
        }

        return new Recording(name, DateOf(year, month, day), TimeOf(hour, minute), shots);
    }

    // A marker and a type, then 16-bit values: heading in and out (tenths of a degree), length, depth in and out
    // (centimetres), pitch in and out, left, right, up, down and temperature. Then hour, minute, second, a marker
    // number and an end marker. Only the length, depths and headings are kept. Null for the end-of-recording shot.
    private static RecordingShot? ReadShot(Reader reader)
    {
        reader.Expect(ShotMarker);
        var type = reader.Byte();
        var headingIn = reader.Int16();
        var headingOut = reader.Int16();
        var length = reader.Int16();
        var depthIn = reader.Int16();
        var depthOut = reader.Int16();
        reader.Skip((7 * 2) + 4);
        reader.Expect(ShotEndMarker);

        return type == EndOfRecording
            ? null
            : new RecordingShot(
                Length: length / 100m,
                DepthIn: depthIn / 100m,
                DepthOut: depthOut / 100m,
                HeadingIn: headingIn / 10m,
                HeadingOut: headingOut / 10m);
    }

    // An unset clock is checked first, as its month or day can be 0.
    private static DateOnly? DateOf(int year, int month, int day)
    {
        return year < FirstUsableYear
            ? null
            : month is < 1 or > 12 || day < 1 || day > DateTime.DaysInMonth(year, month)
                ? throw new FormatException("The recording's date isn't a date.")
                : new DateOnly(year, month, day);
    }

    private static TimeOnly TimeOf(int hour, int minute)
    {
        return hour is >= 0 and < 24 && minute is >= 0 and < 60
            ? new TimeOnly(hour, minute)
            : throw new FormatException("The recording's time isn't a time of day.");
    }

    private sealed class Reader(sbyte[] values)
    {
        private int _position;

        public bool AtEnd => _position == values.Length;

        public sbyte Byte()
        {
            return AtEnd ? throw new FormatException("The file ends mid-recording.") : values[_position++];
        }

        // Big-endian and signed, so a depth just above the surface reads as negative.
        public short Int16()
        {
            return unchecked((short)(((byte)Byte() << 8) | (byte)Byte()));
        }

        public void Skip(int count)
        {
            for (var i = 0; i < count; i++)
            {
                Byte();
            }
        }

        public void Expect(sbyte[] marker)
        {
            foreach (var value in marker)
            {
                if (Byte() != value)
                {
                    throw new FormatException("A marker is missing.");
                }
            }
        }
    }
}
