using System.Text;
using OpenCaveMap.Api.Mnemo;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// Reading a Mnemo file into its recordings, against MnemoExcerpt.dmp: four recordings cut from a real file. B01 has
// an unset clock and a negative depth, B03 has two shots, B52 has negative depths and B65 has no shots. The expected
// values were decoded from the file by hand.
public class MnemoFileTests
{
    private static readonly string Excerpt = File.ReadAllText(Path.Join(AppContext.BaseDirectory, "MnemoExcerpt.dmp"));

    // B03's header from the year on: 2026-03-06 12:21.
    private const string B03Date = "26;3;6;12;21;";

    [Fact]
    public void TryRead_ReturnsTheRecordingsInFileOrder_LeavingOutOnesWithNoShots()
    {
        var recordings = Read(Excerpt);

        Assert.Equal(["B01", "B03", "B52"], recordings.Select(recording => recording.Name));
    }

    // B01's clock was unset, so it is dated January 2000.
    [Theory]
    [InlineData(0, null, "02:38")]
    [InlineData(1, "2026-03-06", "12:21")]
    [InlineData(2, "2026-11-09", "15:29")]
    public void TryRead_ReadsEachRecordingsStart_WithNoDateWhenTheClockWasUnset(int index, string? date, string time)
    {
        var recording = Read(Excerpt)[index];

        Assert.Equal(date is null ? null : DateOnly.Parse(date, null), recording.Date);
        Assert.Equal(TimeOnly.Parse(time, null), recording.Time);
    }

    // An unset clock can give a month or day of 0, which is no date at all, but the file is still read.
    [Theory]
    [InlineData("14;3;6;", null)]
    [InlineData("15;3;6;", "2015-03-06")]
    [InlineData("0;0;0;", null)]
    public void TryRead_TreatsADateBefore2015AsAnUnsetClock(string yearMonthDay, string? date)
    {
        var recording = Read(Excerpt.Replace(B03Date, yearMonthDay + B03Date[7..], StringComparison.Ordinal))[1];

        Assert.Equal(date is null ? null : DateOnly.Parse(date, null), recording.Date);
    }

    [Theory]
    [InlineData(0, 0, "2.98", "0.02", "-0.01", "58.2", "54.9")]
    [InlineData(1, 0, "9.21", "0.49", "5.04", "166.7", "182.9")]
    [InlineData(1, 1, "6.63", "5.16", "6.99", "84.5", "81.4")]
    [InlineData(2, 0, "2.29", "-0.12", "-0.11", "328.1", "330")]
    public void TryRead_ReadsEachShotInMetresAndDegrees(
        int recording, int shot, string length, string depthIn, string depthOut, string headingIn, string headingOut)
    {
        var recordings = Read(Excerpt);

        Assert.Equal([1, 2, 1], recordings.Select(read => read.Shots.Count));
        Assert.Equal(
            new RecordingShot(Number(length), Number(depthIn), Number(depthOut), Number(headingIn), Number(headingOut)),
            recordings[recording].Shots[shot]);
    }

    [Fact]
    public void TryRead_ReadsAFileEndingInANewLine()
    {
        Assert.Equal(3, Read(Excerpt + "\r\n").Count);
    }

    // Each a fault put into the excerpt, or a file that isn't one at all. The whole file is refused, though only one
    // recording is wrong.
    [Theory]
    [InlineData("Another version first", "5;68;89;101;0;", "4;68;89;101;0;")]
    [InlineData("Another version later", "5;68;89;101;26;3;", "6;68;89;101;26;3;")]
    [InlineData("Recording marker missing", "5;68;89;101;26;3;", "5;68;89;100;26;3;")]
    [InlineData("Shot marker missing", "57;67;77;2;2;70;", "57;67;76;2;2;70;")]
    [InlineData("Shot end marker missing", "2;38;47;0;95;25;35;", "2;38;47;0;95;25;36;")]
    [InlineData("Month out of range", B03Date, "26;13;6;12;21;")]
    [InlineData("Hour out of range", B03Date, "26;3;6;24;21;")]
    [InlineData("Value not a number", "5;68;89;101;0;", "5;68;x;101;0;")]
    [InlineData("Value out of range", "5;68;89;101;0;", "5;68;300;101;0;")]
    [InlineData("Value missing", "5;68;89;101;0;", "5;68;;89;101;0;")]
    public void TryRead_RefusesAFileWithAFault(string fault, string original, string faulty)
    {
        Assert.True(Excerpt.Contains(original, StringComparison.Ordinal), fault);

        AssertRefused(Excerpt.Replace(original, faulty, StringComparison.Ordinal));
    }

    // Each the excerpt cut off before the end of what it starts.
    [Theory]
    [InlineData("Mid-header", "5;68;89;101;0;1;6;")]
    [InlineData("Mid-shot", "5;68;89;101;0;1;6;2;38;66;48;49;0;57;67;77;2;2;70;2;37;1;42;")]
    [InlineData(
        "Before the end-of-recording shot",
        "5;68;89;101;0;1;6;2;38;66;48;49;0;57;67;77;2;2;70;2;37;1;42;0;2;-1;-1;0;45;0;25;0;0;0;0;0;0;0;0;0;-25;2;38;47;0;95;25;35;")]
    public void TryRead_RefusesAFileThatEndsMidRecording(string cut, string text)
    {
        Assert.True(Excerpt.StartsWith(text, StringComparison.Ordinal), cut);

        AssertRefused(text);
    }

    [Theory]
    [InlineData("")]
    [InlineData("Not a Mnemo file")]
    public void TryRead_RefusesAFileThatIsntAMnemoFile(string text)
    {
        AssertRefused(text);
    }

    private static IReadOnlyList<Recording> Read(string text)
    {
        Assert.True(MnemoFile.TryRead(Encoding.ASCII.GetBytes(text), out var recordings, out var refusal), refusal);
        return recordings;
    }

    private static void AssertRefused(string text)
    {
        Assert.False(MnemoFile.TryRead(Encoding.ASCII.GetBytes(text), out var recordings, out var refusal));
        Assert.Null(recordings);
        Assert.Equal("This file can't be read. It isn't a complete Mnemo version 5 file.", refusal);
    }
}
