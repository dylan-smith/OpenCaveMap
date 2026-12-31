using Microsoft.AspNetCore.Mvc.ModelBinding;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Models;
using OpenCaveMap.Api.Segments;

namespace OpenCaveMap.Api.Tests;

// A line marker's own rule, that only an arrow points a way, by calling the validator.
public class LineMarkerValidatorTests
{
    // Each row: a line marker's type, the direction sent with it, and the message, or null when it can be stored.
    [Theory]
    [InlineData(LineMarkerType.Arrow, LineMarkerDirection.TowardsTo, null)]
    [InlineData(LineMarkerType.Cookie, null, null)]
    [InlineData(LineMarkerType.Rem, null, null)]
    [InlineData(LineMarkerType.Arrow, null, "Direction is required for an arrow.")]
    [InlineData(LineMarkerType.Cookie, LineMarkerDirection.TowardsFrom, "A cookie has no direction.")]
    [InlineData(LineMarkerType.Rem, LineMarkerDirection.TowardsTo, "A REM has no direction.")]
    public void Validate_NeedsADirectionOnAnArrow_AndRefusesOneOnAnythingElse(
        LineMarkerType type, LineMarkerDirection? direction, string? message)
    {
        var errors = new ModelStateDictionary();
        var request = new LineMarkerRequest
        {
            Position = 0.5,
            Type = type,
            Direction = direction,
            Color = LineMarkerColor.Red,
            Note = "Exit",
        };

        var valid = LineMarkerValidator.Validate(request, 7, "direction", errors);

        Assert.Equal(
            message is null ? new ValidLineMarker(7, 0.5, type, direction, LineMarkerColor.Red, "Exit") : null, valid);
        Assert.Equal(
            message is null ? [] : [("direction", message)],
            errors.SelectMany(entry => entry.Value!.Errors.Select(error => (entry.Key, error.ErrorMessage))));
    }
}
