using Microsoft.AspNetCore.Mvc.ModelBinding;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Mnemo;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Segments;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// Turning a recording into a segment's readings, by calling the conversion with recordings built here: as a segment to
// store, and as the readings its thumbnail is drawn from. The segment validator's own limits are covered by
// SegmentValidatorTests; one row here shows they apply.
public class RecordingConversionTests
{
    private static readonly DateOnly SurveyDate = new(2026, 11, 9);

    [Fact]
    public void ToSegment_GivesOneSegmentNamedForTheRecording_WithAStationEitherSideOfEachShot()
    {
        var recording = new Recording("B03", null, new TimeOnly(12, 21), [
            Shot(length: 9.21m, depthIn: 0.49m, depthOut: 5.04m, headingIn: 166.7m, headingOut: 182.9m),
            Shot(length: 6.63m, depthIn: 5.16m, depthOut: 6.99m, headingIn: 84.5m, headingOut: 81.4m),
        ]);

        var (segment, errors) = Convert(recording);

        Assert.Empty(errors);
        Assert.Equal(SurveyDate, segment!.SurveyDate);
        Assert.Equal("B03", segment.Name);
        Assert.Null(segment.Note);
        Assert.Equal(
            [new ValidStation(null, 0.49m, null, false, StationType.None), new ValidStation(null, 5.1m, null, false, StationType.None), new ValidStation(null, 6.99m, null, false, StationType.None)],
            segment.Stations);
        Assert.Equivalent(new[] { new ValidShot(null, 9.21m, 174.8m, ShotType.Permanent, null, [], []), new ValidShot(null, 6.63m, 82.95m, ShotType.Permanent, null, [], []) }, segment.Shots, strict: true);
    }

    // The circular mean, so two headings either side of north average to north, not south. Stored from 0 up to but
    // not including 360, to three decimal places as the validator rounds them. The contract's azimuth range doesn't
    // run on a converted recording, so any heading the file can hold (-3276.8 to 3276.7) must give one in range.
    [Theory]
    [InlineData("10", "20", "15")]
    [InlineData("359", "1", "0")]
    [InlineData("1", "359", "0")]
    [InlineData("350", "4", "357")]
    [InlineData("356", "10", "3")]
    [InlineData("0", "0", "0")]
    [InlineData("359.9", "359.9", "359.9")]
    [InlineData("180", "182", "181")]
    [InlineData("328.1", "330", "329.05")]
    [InlineData("0", "180", "90")]
    [InlineData("180", "0", "270")]
    [InlineData("-10", "10", "0")]
    [InlineData("3276.7", "3276.7", "36.7")]
    [InlineData("-3276.8", "-3276.8", "323.2")]
    public void ToSegment_TakesEachShotsAzimuthAsTheMeanOfItsTwoHeadings(string headingIn, string headingOut, string azimuth)
    {
        var (segment, _) = Convert(Recording(Shot(headingIn: Number(headingIn), headingOut: Number(headingOut))));

        Assert.Equal(Number(azimuth), segment!.Shots[0].Azimuth);
    }

    // Three shots, each reading its depth in and out: shot 1 reads 2 and 4, shot 2 reads 6 and 8, shot 3 reads 10 and
    // 12. A middle station is the mean of the depth out before it and the depth in after it.
    [Theory]
    [InlineData(0, "2")]
    [InlineData(1, "5")]
    [InlineData(2, "9")]
    [InlineData(3, "12")]
    public void ToSegment_TakesEachStationsDepthFromTheReadingsAtIt(int station, string depth)
    {
        var (segment, _) = Convert(Recording(
            Shot(depthIn: 2m, depthOut: 4m), Shot(depthIn: 6m, depthOut: 8m), Shot(depthIn: 10m, depthOut: 12m)));

        Assert.Equal(4, segment!.Stations.Count);
        Assert.Equal(3, segment.Shots.Count);
        Assert.Equal(Number(depth), segment.Stations[station].Depth);
    }

    // A recording started above water reads small negative depths, which are stored as the surface.
    [Theory]
    [InlineData("-0.12", "-0.11", "0", "0")]
    [InlineData("-0.02", "0.01", "0", "0.01")]
    [InlineData("0.04", "-0.01", "0.04", "0")]
    [InlineData("0", "0", "0", "0")]
    public void ToSegment_StoresANegativeDepthAsZero(string depthIn, string depthOut, string first, string last)
    {
        var (segment, errors) = Convert(Recording(Shot(depthIn: Number(depthIn), depthOut: Number(depthOut))));

        Assert.Empty(errors);
        Assert.Equal([Number(first), Number(last)], segment!.Stations.Select(row => row.Depth));
    }

    // Middle stations are clamped after their readings are averaged: -0.04 and 0.02 give -0.01, stored as 0.
    [Theory]
    [InlineData("-0.04", "0.02", "0")]
    [InlineData("-0.02", "0.04", "0.01")]
    public void ToSegment_ClampsAMiddleStationsMeanDepth(string depthOut, string depthIn, string depth)
    {
        var (segment, _) = Convert(Recording(Shot(depthOut: Number(depthOut)), Shot(depthIn: Number(depthIn))));

        Assert.Equal(Number(depth), segment!.Stations[1].Depth);
    }

    [Fact]
    public void ToSegment_RefusesARecordingThatBreaksASegmentsLimits()
    {
        var (segment, errors) = Convert(Recording(Shot(), Shot(length: 0m)));

        Assert.Null(segment);
        Assert.Equal(["shots[1].distance"], errors.Keys);
        Assert.Equal("Distance must be more than zero.", errors["shots[1].distance"]!.Errors.Single().ErrorMessage);
    }

    // In feet, where 3.048 m is 10 ft. The first station reads above the surface, the middle one reads 3 and 3.096,
    // and the second shot's headings are either side of north.
    [Fact]
    public void Readings_GiveTheConvertedDepthsDistancesAndAzimuths_InTheUnitSystem()
    {
        var readings = RecordingConversion.Readings(
            Recording(
                Shot(length: 3.048m, depthIn: -0.1m, depthOut: 3m, headingIn: 80m, headingOut: 100m),
                Shot(length: 1.524m, depthIn: 3.096m, depthOut: 6.096m, headingIn: 359m, headingOut: 1m)),
            UnitSystem.Imperial);

        Assert.Equal([new StationReadings(0m, false, StationType.None), new StationReadings(10m, false, StationType.None), new StationReadings(20m, false, StationType.None)], readings.Stations);
        Assert.Equal([new ShotReadings(10m, 90m, ShotType.Permanent), new ShotReadings(5m, 0m, ShotType.Permanent)], readings.Shots);
    }

    // The readings are drawn as a thumbnail before the recording is imported, so the validator doesn't decide them.
    [Fact]
    public void Readings_AreGiven_ForARecordingThatBreaksASegmentsLimits()
    {
        var readings = RecordingConversion.Readings(Recording(Shot(), Shot(length: 0m)), UnitSystem.Metric);

        Assert.Equal([1m, 1m, 1m], readings.Stations.Select(station => station.Depth));
        Assert.Equal([new ShotReadings(10m, 90m, ShotType.Permanent), new ShotReadings(0m, 90m, ShotType.Permanent)], readings.Shots);
    }

    private static Recording Recording(params RecordingShot[] shots)
    {
        return new Recording("B01", null, new TimeOnly(2, 38), shots);
    }

    private static RecordingShot Shot(
        decimal length = 10m, decimal depthIn = 1m, decimal depthOut = 1m, decimal headingIn = 90m, decimal headingOut = 90m)
    {
        return new RecordingShot(length, depthIn, depthOut, headingIn, headingOut);
    }

    private static (ValidSegment? Segment, ModelStateDictionary Errors) Convert(Recording recording)
    {
        var errors = new ModelStateDictionary();
        var segment = RecordingConversion.ToSegment(recording, SurveyDate, errors);

        return (segment, errors);
    }
}
