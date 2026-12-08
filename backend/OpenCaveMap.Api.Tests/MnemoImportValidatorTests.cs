using Microsoft.AspNetCore.Mvc.ModelBinding;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Mnemo;

namespace OpenCaveMap.Api.Tests;

// The import's rules, by calling the validator with recordings built here: A1 at position 0, A2 at 1 and A3 at 2.
// How each recording's readings are converted is in RecordingConversionTests.
public class MnemoImportValidatorTests
{
    private static readonly DateOnly Date = new(2026, 11, 9);

    private static readonly Recording[] Recordings =
    [
        Recording("A1", length: 5m),
        Recording("A2", length: 6m),
        // A shot of zero length breaks a segment's limits.
        Recording("A3", length: 0m),
    ];

    [Fact]
    public void Validate_GivesEachChoicesRecordingAndSegment_InTheOrderChosen()
    {
        var (choices, errors) = Validate([Choice(1, Date), Choice(0, Date.AddDays(1))]);

        Assert.Empty(errors);
        Assert.Equal(["A2", "A1"], choices!.Select(choice => choice.Recording.Name));
        Assert.Equal(["A2", "A1"], choices!.Select(choice => choice.Segment.Name));
        Assert.Equal([Date, Date.AddDays(1)], choices!.Select(choice => choice.Segment.SurveyDate));
    }

    public static TheoryData<string, RecordingChoice?[]?, string, string> Refusals => new()
    {
        { "No choices", null, "recordings", "Choose at least one recording to import." },
        { "Empty list", [], "recordings", "Choose at least one recording to import." },
        { "No position", [Choice(null, Date)], "recordings[0].position", "Position is required." },
        { "Below the first", [Choice(-1, Date)], "recordings[0].position", "This file has no recording at this position." },
        { "After the last", [Choice(3, Date)], "recordings[0].position", "This file has no recording at this position." },
        { "Chosen twice", [Choice(1, Date), Choice(1, Date)], "recordings[1].position", "This recording is chosen more than once." },
        { "No survey date", [Choice(0, Date), Choice(1, null)], "recordings[1].surveyDate", "Survey date is required." },
        { "Breaks a segment's limits", [Choice(0, Date), Choice(2, Date)], "recordings[1].shots[0].distance", "Distance must be more than zero." },
    };

    [Theory]
    [MemberData(nameof(Refusals))]
    public void Validate_RefusesTheImport_WithAMessageKeyedToItsChoice(
        string refusal, RecordingChoice?[]? chosen, string key, string message)
    {
        var (choices, errors) = Validate(chosen);

        Assert.True(choices is null, refusal);
        Assert.Equal([key], errors.Keys);
        Assert.Equal(message, errors[key]!.Errors.Single().ErrorMessage);
    }

    // The model binder leaves a value it can't read null, with an error of its own keyed by the property's name.
    [Theory]
    [InlineData("Position", "recordings[0].position", "Position must be a whole number.")]
    [InlineData("SurveyDate", "recordings[0].surveyDate", "Survey date must be a date.")]
    public void Validate_RefusesAValueTheBinderCouldntRead(string property, string key, string message)
    {
        var binding = new ModelStateDictionary();
        binding.AddModelError($"recordings[0].{property}", "The value 'x' is not valid.");
        var choice = new RecordingChoice
        {
            Position = property == "Position" ? null : 0,
            SurveyDate = property == "SurveyDate" ? null : Date,
        };

        var (choices, errors) = Validate([choice], binding: binding);

        Assert.Null(choices);
        Assert.Equal([key], errors.Keys);
        Assert.Equal(message, errors[key]!.Errors.Single().ErrorMessage);
    }

    // Without the file, a position can't be checked against it, nor a recording converted.
    [Fact]
    public void Validate_WithoutTheFile_ChecksOnlyTheChoices()
    {
        var (choices, errors) = Validate([Choice(7, Date), Choice(null, Date)], withFile: false);

        Assert.Null(choices);
        Assert.Equal(["recordings[1].position"], errors.Keys);
    }

    [Fact]
    public void Validate_ReportsEveryChoicesProblemAtOnce()
    {
        var (choices, errors) = Validate([Choice(5, Date), Choice(0, null), Choice(2, Date)]);

        Assert.Null(choices);
        Assert.Equal(
            ["recordings[0].position", "recordings[1].surveyDate", "recordings[2].shots[0].distance"],
            errors.Keys.Order(StringComparer.Ordinal));
    }

    private static Recording Recording(string name, decimal length)
    {
        return new Recording(name, null, new TimeOnly(9, 0), [new RecordingShot(length, 1m, 2m, 90m, 90m)]);
    }

    private static RecordingChoice Choice(int? position, DateOnly? surveyDate)
    {
        return new RecordingChoice { Position = position, SurveyDate = surveyDate };
    }

    private static (IReadOnlyList<ValidRecordingChoice>? Choices, ModelStateDictionary Errors) Validate(
        RecordingChoice?[]? choices, bool withFile = true, ModelStateDictionary? binding = null)
    {
        var errors = new ModelStateDictionary();
        var valid = MnemoImportValidator.Validate(
            withFile ? Recordings : null, choices, binding ?? new ModelStateDictionary(), errors);

        return (valid, errors);
    }
}
