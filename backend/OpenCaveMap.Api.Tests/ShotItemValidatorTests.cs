using Microsoft.AspNetCore.Mvc.ModelBinding;
using OpenCaveMap.Api.ProjectMaps;

namespace OpenCaveMap.Api.Tests;

// Which shots a line marker or an unsurveyed line saved on its own can be put on, by calling the validator. That each
// kind's save asks it is in ShotLineMarkersApiTests and ShotUnsurveyedLinesApiTests, and a line marker's own rule in
// LineMarkerValidatorTests.
public class ShotItemValidatorTests
{
    // Shots 11 to 14 of segment 1, and shot 21 of segment 2. Shot 11 has item 1, shot 12 has 49, and shot 13 has 50, of
    // which one is item 200.
    private static readonly ItemShot[] Shots =
    [
        new(11, 1, [1]),
        new(12, 1, [.. Enumerable.Range(100, 49)]),
        new(13, 1, [.. Enumerable.Range(200, 50)]),
        new(14, 1, []),
        new(21, 2, []),
    ];

    // Each row: the line marker replaced, or null for a new one, the shot it is sent with, and the message, or null
    // when it can go there.
    [Theory]
    [InlineData(null, 21, null)]
    [InlineData(null, 12, null)]
    [InlineData(null, 13, "A shot can have at most 50 line markers.")]
    [InlineData(null, 99, "That shot isn't in this project.")]
    [InlineData(1, 11, null)]
    [InlineData(1, 14, null)]
    [InlineData(1, 21, null)]
    [InlineData(1, 99, "That shot isn't in this project.")]
    [InlineData(1, 13, "A shot can have at most 50 line markers.")]
    [InlineData(200, 13, null)]
    public void Validate_PutsALineMarkerOnAnyShotWithRoom(
        int? replacing, int shotId, string? message)
    {
        AssertValidates(shotId, replacing, ShotItemKind.LineMarker, message);
    }

    [Theory]
    [InlineData(null, 12, null)]
    [InlineData(null, 13, "A shot can have at most 50 unsurveyed lines.")]
    [InlineData(null, 21, null)]
    [InlineData(1, 14, null)]
    [InlineData(1, 21, "An unsurveyed line can only move to another shot of its own segment.")]
    public void Validate_PutsAnUnsurveyedLineOffAShotWithRoom_OfItsOwnSegmentWhenItIsSaved(
        int? replacing, int shotId, string? message)
    {
        AssertValidates(shotId, replacing, ShotItemKind.UnsurveyedLine, message);
    }

    private static void AssertValidates(int shotId, int? replacing, ShotItemKind kind, string? message)
    {
        var errors = new ModelStateDictionary();

        var shot = ShotItemValidator.Validate(shotId, Shots, replacing, kind, errors);

        Assert.Equal(message is null ? shotId : null, shot?.Id);
        Assert.Equal(
            message is null ? [] : [("shotId", message)],
            errors.SelectMany(entry => entry.Value!.Errors.Select(error => (entry.Key, error.ErrorMessage))));
    }
}
