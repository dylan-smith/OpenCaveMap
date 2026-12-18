using Microsoft.AspNetCore.Mvc.ModelBinding;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Projects;
using OpenCaveMap.Api.Segments;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// The rules a segment request must meet, and the values it's stored as, by calling the validator. FieldRules is
// covered through it.
public class SegmentValidatorTests
{
    private const string Depth = "stations[1].depth";
    private const string Distance = "shots[0].distance";
    private const string Azimuth = "shots[0].azimuth";

    [Fact]
    public void Validate_ReturnsTheSegmentReadyToStore_WhenEveryRuleIsMet()
    {
        var (segment, errors) = Validate(ValidRequest());

        Assert.Empty(errors);
        Assert.Equal(new DateOnly(2026, 11, 21), segment!.SurveyDate);
        Assert.Equal("Main line", segment.Name);
        Assert.Equal("Good visibility", segment.Note);
        Assert.Equal([new ValidStation(null, 3m, null, false, StationType.None), new ValidStation(null, 12.5m, null, false, StationType.None)], segment.Stations);
        Assert.Equivalent(new[] { new ValidShot(null, 30m, 45m, ShotType.Permanent, null, [], []) }, segment.Shots, strict: true);
    }

    // The sample project is written as checked segments, without going through the validator. Sent as a user would
    // enter them, they must pass and come back unchanged.
    [Fact]
    public void Validate_AcceptsTheSampleProjectsSegmentsUnchanged()
    {
        foreach (var sample in SampleProject.Segments)
        {
            var (segment, errors) = Validate(new SegmentRequest
            {
                SurveyDate = sample.SurveyDate,
                UnitSystem = UnitSystem.Metric,
                Name = sample.Name,
                Note = sample.Note,
                Stations = [.. sample.Stations.Select(row => new StationRequest { OpenWater = row.OpenWater, StationType = row.StationType, Depth = row.Depth, Note = row.Note })],
                Shots = [.. sample.Shots.Select(row => new ShotRequest
                {
                    Distance = row.Distance,
                    Azimuth = row.Azimuth,
                    Type = row.Type,
                    Note = row.Note,
                    LineMarkers = [.. row.LineMarkers.Select(marker => new LineMarkerRequest
                    {
                        Position = marker.Position,
                        Type = marker.Type,
                        Direction = marker.Direction,
                        Color = marker.Color,
                        Note = marker.Note,
                    })],
                    UnsurveyedLines = [.. row.UnsurveyedLines.Select(line => new UnsurveyedLineRequest
                    {
                        Position = line.Position,
                        OffsetDistance = line.OffsetDistance,
                        OffsetDirection = line.OffsetDirection,
                        Direction = line.Direction,
                        Note = line.Note,
                    })],
                })],
            });

            Assert.Empty(errors);
            Assert.Equal(sample.SurveyDate, segment!.SurveyDate);
            Assert.Equal(sample.Name, segment.Name);
            Assert.Equal(sample.Note, segment.Note);
            Assert.Equal(sample.Stations, segment.Stations);
            Assert.Equivalent(sample.Shots, segment.Shots, strict: true);
        }
    }

    // Depths are converted to metres and rounded to six decimal places, half away from zero.
    public static TheoryData<UnitSystem, decimal, decimal> StoredDepths => new()
    {
        { UnitSystem.Metric, 0m, 0m },
        { UnitSystem.Metric, 0.5m, 0.5m },
        { UnitSystem.Metric, 1.0000004m, 1m },
        { UnitSystem.Metric, 1.0000005m, 1.000001m },
        { UnitSystem.Metric, 99999.9999994m, 99999.999999m },
        { UnitSystem.Imperial, 10m, 3.048m },
        // 0.3762960216 metres.
        { UnitSystem.Imperial, 1.234567m, 0.376296m },
        // 99,999.6984 metres is the most feet below the limit.
        { UnitSystem.Imperial, 328083m, 99999.6984m },
    };

    [Theory]
    [MemberData(nameof(StoredDepths))]
    public void Validate_StoresADepth_InMetresRounded(UnitSystem unitSystem, decimal sent, decimal stored)
    {
        Assert.Equal(stored, StoredReading(Depth, sent, unitSystem));
    }

    public static TheoryData<UnitSystem, decimal, string> RejectedDepths => new()
    {
        { UnitSystem.Metric, -0.5m, "Depth must be zero or more." },
        // Rounds to 0 m, but it was sent below zero.
        { UnitSystem.Metric, -0.0000001m, "Depth must be zero or more." },
        // Rounds up to 100,000 m.
        { UnitSystem.Metric, 99999.9999995m, "Depth must be less than 100,000 m." },
        { UnitSystem.Metric, 100000m, "Depth must be less than 100,000 m." },
        { UnitSystem.Metric, 1e28m, "Depth must be less than 100,000 m." },
        // 100,000.0032 metres.
        { UnitSystem.Imperial, 328084m, "Depth must be less than 100,000 m." },
    };

    [Theory]
    [MemberData(nameof(RejectedDepths))]
    public void Validate_RejectsADepth(UnitSystem unitSystem, decimal sent, string message)
    {
        AssertRejected(WithReading(Depth, sent, unitSystem), new() { [Depth] = [message] });
    }

    public static TheoryData<UnitSystem, decimal, decimal> StoredDistances => new()
    {
        { UnitSystem.Metric, 0.0000005m, 0.000001m },
        { UnitSystem.Metric, 0.25m, 0.25m },
        { UnitSystem.Metric, 1.0000004m, 1m },
        { UnitSystem.Metric, 9.144m, 9.144m },
        { UnitSystem.Imperial, 30m, 9.144m },
        { UnitSystem.Imperial, 1.234567m, 0.376296m },
        { UnitSystem.Imperial, 328083m, 99999.6984m },
    };

    [Theory]
    [MemberData(nameof(StoredDistances))]
    public void Validate_StoresADistance_InMetresRounded(UnitSystem unitSystem, decimal sent, decimal stored)
    {
        Assert.Equal(stored, StoredReading(Distance, sent, unitSystem));
    }

    public static TheoryData<UnitSystem, decimal, string> RejectedDistances => new()
    {
        { UnitSystem.Metric, 0m, "Distance must be more than zero." },
        { UnitSystem.Metric, -3m, "Distance must be more than zero." },
        // More than zero as sent, but 0 m once rounded.
        { UnitSystem.Metric, 0.0000004m, "Distance must be more than zero." },
        // 0.00000048768 metres.
        { UnitSystem.Imperial, 0.0000016m, "Distance must be more than zero." },
        { UnitSystem.Metric, 100000m, "Distance must be less than 100,000 m." },
        { UnitSystem.Imperial, 328084m, "Distance must be less than 100,000 m." },
    };

    [Theory]
    [MemberData(nameof(RejectedDistances))]
    public void Validate_RejectsADistance(UnitSystem unitSystem, decimal sent, string message)
    {
        AssertRejected(WithReading(Distance, sent, unitSystem), new() { [Distance] = [message] });
    }

    // Six decimal places in metres are enough for any reading typed in feet with up to two decimals to convert back as
    // it was typed.
    [Theory]
    [InlineData("30.25")]
    [InlineData("12.34")]
    [InlineData("0.01")]
    [InlineData("328083.98")]
    public void Validate_StoresADistanceTypedInFeet_SoItConvertsBackAsTyped(string typed)
    {
        var stored = StoredReading(Distance, Number(typed), UnitSystem.Imperial);

        Assert.Equal(Number(typed), LengthUnits.FromMetres(stored, UnitSystem.Imperial));
    }

    // Azimuths are in degrees whatever the unit system, rounded to three decimal places half away from zero, and 360
    // is stored as 0.
    public static TheoryData<UnitSystem, decimal, decimal> StoredAzimuths => new()
    {
        { UnitSystem.Metric, 0m, 0m },
        { UnitSystem.Metric, 12.345m, 12.345m },
        { UnitSystem.Metric, 12.3454m, 12.345m },
        { UnitSystem.Metric, 12.3455m, 12.346m },
        { UnitSystem.Metric, 12.3456m, 12.346m },
        { UnitSystem.Metric, 359.9994m, 359.999m },
        { UnitSystem.Metric, 359.9995m, 0m },
        { UnitSystem.Metric, 359.9999m, 0m },
        { UnitSystem.Metric, 360m, 0m },
        { UnitSystem.Imperial, 90m, 90m },
    };

    [Theory]
    [MemberData(nameof(StoredAzimuths))]
    public void Validate_StoresAnAzimuth_Rounded(UnitSystem unitSystem, decimal sent, decimal stored)
    {
        Assert.Equal(stored, StoredReading(Azimuth, sent, unitSystem));
    }

    // An unsurveyed line's offset distance is converted to metres and, being set by eye, isn't rounded. Its directions
    // and position are kept as sent, 360 included, and its note is trimmed, with a blank one absent.
    public static TheoryData<UnitSystem, double, double, string?, string?> StoredUnsurveyedLines => new()
    {
        { UnitSystem.Metric, 0, 0, null, null },
        { UnitSystem.Metric, 3.25, 3.25, "  Red line  ", "Red line" },
        { UnitSystem.Metric, 123456.7, 123456.7, " ", null },
        { UnitSystem.Imperial, 10, 3.048, null, null },
        { UnitSystem.Imperial, 1.234567, 0.3762960216, null, null },
    };

    [Theory]
    [MemberData(nameof(StoredUnsurveyedLines))]
    public void Validate_StoresAnUnsurveyedLine_WithItsOffsetDistanceInMetres(
        UnitSystem unitSystem, double sent, double stored, string? note, string? storedNote)
    {
        var request = ValidRequest(unitSystem);
        request.Shots![0].UnsurveyedLines =
        [
            new UnsurveyedLineRequest { Position = 1, OffsetDistance = sent, OffsetDirection = 360, Direction = 12.345, Note = note },
        ];

        var (segment, errors) = Validate(request);

        Assert.Empty(errors);
        var line = Assert.Single(segment!.Shots[0].UnsurveyedLines);
        Assert.Equal(stored, line.OffsetDistance, 9);
        Assert.Equal(new ValidUnsurveyedLine(null, 1, stored, 360, 12.345, storedNote), line with { OffsetDistance = stored });
    }

    // A shot is impossible when its stations differ in depth by more than its distance, compared as stored: in metres,
    // rounded. Each row is the first station's depth, the second's, and the shot's distance.
    public static TheoryData<UnitSystem, decimal, decimal, decimal> PossibleShots => new()
    {
        // Straight down, and straight up.
        { UnitSystem.Metric, 3m, 12.5m, 9.5m },
        { UnitSystem.Metric, 12.5m, 3m, 9.5m },
        { UnitSystem.Metric, 3m, 12.5m, 10m },
        { UnitSystem.Metric, 12.5m, 3m, 10m },
        // 1 m and 1 m once rounded.
        { UnitSystem.Metric, 0m, 1.0000004m, 1m },
        { UnitSystem.Imperial, 0m, 10m, 10m },
        { UnitSystem.Imperial, 10m, 0m, 10m },
        // 0.376296 m and 0.376296 m once rounded, though less than the depth change as sent.
        { UnitSystem.Imperial, 0m, 1.234567m, 1.2345669m },
    };

    [Theory]
    [MemberData(nameof(PossibleShots))]
    public void Validate_AcceptsAShot_AtLeastAsLongAsItsDepthChange(
        UnitSystem unitSystem, decimal fromDepth, decimal toDepth, decimal distance)
    {
        var (segment, errors) = Validate(WithShot(fromDepth, toDepth, distance, unitSystem));

        Assert.Empty(errors);
        Assert.NotNull(segment);
    }

    public static TheoryData<UnitSystem, decimal, decimal, decimal> ImpossibleShots => new()
    {
        { UnitSystem.Metric, 3m, 12.5m, 9.499999m },
        { UnitSystem.Metric, 12.5m, 3m, 9.499999m },
        // 1.000001 m once rounded, from 1 m.
        { UnitSystem.Metric, 0m, 1.0000005m, 1m },
        { UnitSystem.Imperial, 0m, 10m, 9.99m },
        { UnitSystem.Imperial, 10m, 0m, 9.99m },
    };

    [Theory]
    [MemberData(nameof(ImpossibleShots))]
    public void Validate_RejectsAShot_ShorterThanItsDepthChange(
        UnitSystem unitSystem, decimal fromDepth, decimal toDepth, decimal distance)
    {
        AssertRejected(
            WithShot(fromDepth, toDepth, distance, unitSystem),
            new() { [Distance] = ["Distance must be at least the depth change between this shot's stations."] });
    }

    [Theory]
    [InlineData("name", 200)]
    [InlineData("note", 2000)]
    [InlineData("stations[0].note", 500)]
    [InlineData("shots[0].note", 500)]
    public void Validate_StoresTextAtItsLimit_Trimmed(string key, int length)
    {
        var text = new string('a', length);
        var request = ValidRequest();
        SetText(request, key, $"  {text}  ");

        var (segment, errors) = Validate(request);

        Assert.Empty(errors);
        Assert.Equal(text, GetText(segment!, key));
    }

    [Theory]
    [InlineData("name", 201, "Name must be 200 characters or fewer.")]
    [InlineData("note", 2001, "Note must be 2000 characters or fewer.")]
    [InlineData("stations[0].note", 501, "Note must be 500 characters or fewer.")]
    [InlineData("shots[0].note", 501, "Note must be 500 characters or fewer.")]
    public void Validate_RejectsTextOverItsLimit(string key, int length, string message)
    {
        var request = ValidRequest();
        SetText(request, key, new string('a', length));

        AssertRejected(request, new() { [key] = [message] });
    }

    [Theory]
    [InlineData("name", null)]
    [InlineData("name", "   ")]
    [InlineData("note", "")]
    [InlineData("stations[0].note", " \t ")]
    [InlineData("shots[0].note", "  ")]
    public void Validate_StoresBlankTextAsAbsent(string key, string? text)
    {
        var request = ValidRequest();
        SetText(request, key, text);

        var (segment, errors) = Validate(request);

        Assert.Empty(errors);
        Assert.Null(GetText(segment!, key));
    }

    // Only an arrow points a way. Each row is the second line marker's type and the direction sent with it.
    public static TheoryData<LineMarkerType, LineMarkerDirection?> LineMarkersWithTheirDirection => new()
    {
        { LineMarkerType.Arrow, LineMarkerDirection.TowardsTo },
        { LineMarkerType.Cookie, null },
        { LineMarkerType.Rem, null },
    };

    [Theory]
    [MemberData(nameof(LineMarkersWithTheirDirection))]
    public void Validate_StoresALineMarker_WithADirectionOnlyWhenItIsAnArrow(
        LineMarkerType type, LineMarkerDirection? direction)
    {
        var (segment, errors) = Validate(WithLineMarker(type, direction));

        Assert.Empty(errors);
        Assert.Equal(
            new ValidLineMarker(null, 0.5, type, direction, LineMarkerColor.Red, "Exit"),
            segment!.Shots[0].LineMarkers[1]);
    }

    public static TheoryData<LineMarkerType, LineMarkerDirection?, string> RejectedLineMarkerDirections => new()
    {
        { LineMarkerType.Arrow, null, "Direction is required for an arrow." },
        { LineMarkerType.Cookie, LineMarkerDirection.TowardsFrom, "A cookie has no direction." },
        { LineMarkerType.Rem, LineMarkerDirection.TowardsTo, "A REM has no direction." },
    };

    [Theory]
    [MemberData(nameof(RejectedLineMarkerDirections))]
    public void Validate_RejectsADirection_OnAnythingButAnArrow_AndAnArrowWithout(
        LineMarkerType type, LineMarkerDirection? direction, string message)
    {
        AssertRejected(WithLineMarker(type, direction), new() { ["shots[0].lineMarkers[1].direction"] = [message] });
    }

    // A missing list of shots is read as an empty one.
    [Theory]
    [InlineData(2, null)]
    [InlineData(2, 0)]
    [InlineData(2, 2)]
    [InlineData(3, 1)]
    public void Validate_RejectsAnyNumberOfShotsButOneFewerThanTheStations(int stationCount, int? shotCount)
    {
        var request = ValidRequest();
        request.Stations = [.. Enumerable.Range(0, stationCount).Select(_ => new StationRequest { OpenWater = false, StationType = StationType.None, Depth = 3 })];
        request.Shots = shotCount is int count
            ? [.. Enumerable.Range(0, count).Select(_ => new ShotRequest { Distance = 5, Azimuth = 90, Type = ShotType.Permanent })]
            : null;

        AssertRejected(request, new() { ["shots"] = ["A segment needs exactly one fewer shot than it has stations."] });
    }

    // The segment being replaced has stations 1, 2 and 3, and shots 11 and 12.
    public static TheoryData<int?[], int?[], string, string> RejectedIdentities => new()
    {
        { [1, 2, 99], [11, 12], "stations[2].id", "This station isn't part of the segment." },
        // A shot's identity isn't one of the segment's stations.
        { [1, 11, 3], [11, 12], "stations[1].id", "This station isn't part of the segment." },
        { [1, 1, 3], [11, 12], "stations[1].id", "This station appears more than once." },
        { [1, 2, 3], [11, 99], "shots[1].id", "This shot isn't part of the segment." },
        { [1, 2, 3], [12, 12], "shots[1].id", "This shot appears more than once." },
    };

    [Theory]
    [MemberData(nameof(RejectedIdentities))]
    public void Validate_RejectsAnIdentityFromOutsideTheReplacedSegment_OrOneThatRepeats(
        int?[] stationIds, int?[] shotIds, string key, string message)
    {
        AssertRejected(WithIdentities(stationIds, shotIds), new() { [key] = [message] }, ReplacedSegment());
    }

    // Rows without an identity are new, and the rest may be in any order.
    [Fact]
    public void Validate_AcceptsTheReplacedSegmentsOwnIdentities_AndRowsWithout()
    {
        var (segment, errors) = Validate(WithIdentities([3, null, 1], [null, 11]), ReplacedSegment());

        Assert.Empty(errors);
        Assert.Equal([3, null, 1], segment!.Stations.Select(station => station.Id));
        Assert.Equal([null, 11], segment.Shots.Select(shot => shot.Id));
    }

    [Fact]
    public void Validate_DoesNotCheckIdentities_ForANewSegment()
    {
        var (segment, errors) = Validate(WithIdentities([5, 5, 99], [5, 5]));

        Assert.Empty(errors);
        Assert.NotNull(segment);
    }

    // Two stations and one shot, all valid.
    private static SegmentRequest ValidRequest(UnitSystem unitSystem = UnitSystem.Metric)
    {
        return new SegmentRequest
        {
            SurveyDate = new DateOnly(2026, 11, 21),
            UnitSystem = unitSystem,
            Name = "Main line",
            Note = "Good visibility",
            Stations = [new StationRequest { OpenWater = false, StationType = StationType.None, Depth = 3 }, new StationRequest { OpenWater = false, StationType = StationType.None, Depth = 12.5m }],
            Shots = [new ShotRequest { Distance = 30, Azimuth = 45, Type = ShotType.Permanent }],
        };
    }

    private static SegmentRequest WithReading(string key, decimal value, UnitSystem unitSystem)
    {
        var request = ValidRequest(unitSystem);
        switch (key)
        {
            // The shot is made as long as a shot can be, and the stations level, so it's never impossible.
            case Depth:
                request.Stations![1].Depth = value;
                request.Shots![0].Distance = unitSystem == UnitSystem.Metric ? 99999.999999m : 328083m;
                break;
            case Distance:
                request.Stations![1].Depth = request.Stations[0].Depth;
                request.Shots![0].Distance = value;
                break;
            default:
                request.Shots![0].Azimuth = value;
                break;
        }

        return request;
    }

    private static SegmentRequest WithShot(decimal fromDepth, decimal toDepth, decimal distance, UnitSystem unitSystem)
    {
        var request = ValidRequest(unitSystem);
        request.Stations![0].Depth = fromDepth;
        request.Stations[1].Depth = toDepth;
        request.Shots![0].Distance = distance;
        return request;
    }

    private static decimal StoredReading(string key, decimal value, UnitSystem unitSystem)
    {
        var (segment, errors) = Validate(WithReading(key, value, unitSystem));

        Assert.Empty(errors);
        return key switch
        {
            Depth => segment!.Stations[1].Depth,
            Distance => segment!.Shots[0].Distance,
            _ => segment!.Shots[0].Azimuth,
        };
    }

    // An arrow, then the line marker given, on the shot.
    private static SegmentRequest WithLineMarker(LineMarkerType type, LineMarkerDirection? direction)
    {
        var request = ValidRequest();
        request.Shots![0].LineMarkers =
        [
            new LineMarkerRequest
            {
                Position = 0.2, Type = LineMarkerType.Arrow, Direction = LineMarkerDirection.TowardsFrom, Color = LineMarkerColor.Blue,
            },
            new LineMarkerRequest { Position = 0.5, Type = type, Direction = direction, Color = LineMarkerColor.Red, Note = "Exit" },
        ];
        return request;
    }

    private static void SetText(SegmentRequest request, string key, string? text)
    {
        switch (key)
        {
            case "name":
                request.Name = text;
                break;
            case "note":
                request.Note = text;
                break;
            case "stations[0].note":
                request.Stations![0].Note = text;
                break;
            default:
                request.Shots![0].Note = text;
                break;
        }
    }

    private static string? GetText(ValidSegment segment, string key)
    {
        return key switch
        {
            "name" => segment.Name,
            "note" => segment.Note,
            "stations[0].note" => segment.Stations[0].Note,
            _ => segment.Shots[0].Note,
        };
    }

    private static SegmentRequest WithIdentities(int?[] stationIds, int?[] shotIds)
    {
        var request = ValidRequest();
        request.Stations = [.. stationIds.Select(id => new StationRequest { OpenWater = false, StationType = StationType.None, Id = id, Depth = 3 })];
        request.Shots = [.. shotIds.Select(id => new ShotRequest { Id = id, Distance = 5, Azimuth = 90, Type = ShotType.Permanent })];
        return request;
    }

    private static Segment ReplacedSegment()
    {
        return new Segment
        {
            Stations = [new Station { Id = 1 }, new Station { Id = 2 }, new Station { Id = 3 }],
            Shots = [new Shot { Id = 11 }, new Shot { Id = 12 }],
        };
    }

    private static (ValidSegment? Segment, Dictionary<string, string[]> Errors) Validate(
        SegmentRequest request, Segment? replacing = null)
    {
        var errors = new ModelStateDictionary();
        var segment = SegmentValidator.Validate(request, errors, replacing);
        return (segment, errors.ToDictionary(
            entry => entry.Key, entry => entry.Value!.Errors.Select(error => error.ErrorMessage).ToArray()));
    }

    private static void AssertRejected(
        SegmentRequest request, Dictionary<string, string[]> expected, Segment? replacing = null)
    {
        var (segment, errors) = Validate(request, replacing);

        Assert.Null(segment);
        Assert.Equal(
            expected.OrderBy(error => error.Key, StringComparer.Ordinal),
            errors.OrderBy(error => error.Key, StringComparer.Ordinal));
    }
}
