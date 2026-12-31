using Microsoft.AspNetCore.Mvc.ModelBinding;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.ProjectMaps;

namespace OpenCaveMap.Api.Tests;

// Which shots a line marker saved on its own can be put on, by calling the validator. A line marker's own rule is in
// LineMarkerValidatorTests.
public class ShotLineMarkerValidatorTests
{
    // Shots 11 to 14 of segment 1, and shot 21 of segment 2. Shot 11 has line marker 1, shot 12 has 49, and shot 13
    // has 50, of which one is line marker 200.
    private static readonly LineMarkerShot[] Shots =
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
    [InlineData(1, 21, "A line marker can only move to another shot of its own segment.")]
    [InlineData(1, 13, "A shot can have at most 50 line markers.")]
    [InlineData(200, 13, null)]
    public void Validate_PutsALineMarkerOnAShotWithRoom_OfItsOwnSegmentWhenItIsSaved(
        int? replacing, int shotId, string? message)
    {
        var errors = new ModelStateDictionary();
        var request = new ShotLineMarkerRequest
        {
            ShotId = shotId,
            Position = 0.5,
            Type = LineMarkerType.Cookie,
            Color = LineMarkerColor.Red,
        };

        var valid = ShotLineMarkerValidator.Validate(request, Shots, replacing, errors);

        Assert.Equal(message is null ? shotId : null, valid?.ShotId);
        Assert.Equal(
            message is null ? [] : [("shotId", message)],
            errors.SelectMany(entry => entry.Value!.Errors.Select(error => (entry.Key, error.ErrorMessage))));
    }
}
