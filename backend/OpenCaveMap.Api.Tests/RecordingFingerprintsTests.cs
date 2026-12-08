using OpenCaveMap.Api.Mnemo;

namespace OpenCaveMap.Api.Tests;

// The fingerprint that tells whether a recording was imported before, by calling it with recordings built here.
public class RecordingFingerprintsTests
{
    private static readonly Recording B03 = new("B03", new DateOnly(2026, 3, 6), new TimeOnly(12, 21), [
        new RecordingShot(9.21m, 0.49m, 5.04m, 166.7m, 182.9m),
        new RecordingShot(6.63m, 5.16m, 6.99m, 84.5m, 81.4m),
    ]);

    // The same readings, however the file wrote them, are the same recording.
    [Fact]
    public void Of_IsTheSame_ForARecordingReadAgain()
    {
        var readAgain = B03 with
        {
            Shots = [
                new RecordingShot(9.210m, 0.49m, 5.04m, 166.70m, 182.9m),
                new RecordingShot(6.63m, 5.16m, 6.990m, 84.5m, 81.4m),
            ],
        };

        Assert.Equal(RecordingFingerprints.Of(B03), RecordingFingerprints.Of(readAgain));
    }

    public static TheoryData<string, Recording> ChangedRecordings => new()
    {
        { "Name", B03 with { Name = "B04" } },
        { "Date", B03 with { Date = new DateOnly(2026, 3, 7) } },
        { "No date", B03 with { Date = null } },
        { "Time", B03 with { Time = new TimeOnly(12, 22) } },
        { "Length", WithFirstShot(B03.Shots[0] with { Length = 9.22m }) },
        { "Depth in", WithFirstShot(B03.Shots[0] with { DepthIn = 0.5m }) },
        { "Depth out", WithFirstShot(B03.Shots[0] with { DepthOut = 5.05m }) },
        { "Heading in", WithFirstShot(B03.Shots[0] with { HeadingIn = 166.8m }) },
        { "Heading out", WithFirstShot(B03.Shots[0] with { HeadingOut = 183m }) },
        { "A shot fewer", B03 with { Shots = [B03.Shots[0]] } },
        { "Shots reversed", B03 with { Shots = [B03.Shots[1], B03.Shots[0]] } },
        // Readings that would run together if they weren't kept apart.
        { "Readings moved between shots", B03 with { Name = "B0", Shots = [new RecordingShot(39.21m, 0.49m, 5.04m, 166.7m, 182.9m), B03.Shots[1]] } },
    };

    [Theory]
    [MemberData(nameof(ChangedRecordings))]
    public void Of_Differs_ForARecordingWithAnythingChanged(string change, Recording changed)
    {
        Assert.True(RecordingFingerprints.Of(B03) != RecordingFingerprints.Of(changed), change);
    }

    private static Recording WithFirstShot(RecordingShot shot)
    {
        return B03 with { Shots = [shot, B03.Shots[1]] };
    }
}
