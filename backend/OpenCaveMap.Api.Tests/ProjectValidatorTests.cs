using Microsoft.AspNetCore.Mvc.ModelBinding;
using OpenCaveMap.Api.Contracts;
using OpenCaveMap.Api.Projects;

namespace OpenCaveMap.Api.Tests;

// The rules a project request must meet, and the name it's stored with, by calling the validator. Required text in
// FieldRules is covered through it.
public class ProjectValidatorTests
{
    // A name is trimmed before it's measured, so the spaces around one don't count towards its length.
    public static TheoryData<string, string> StoredNames => new()
    {
        { "  Deep cave  ", "Deep cave" },
        { new string('a', 200), new string('a', 200) },
        { $" {new string('a', 200)}\t", new string('a', 200) },
    };

    [Theory]
    [MemberData(nameof(StoredNames))]
    public void Validate_TrimsTheName(string sent, string stored)
    {
        var (project, errors) = Validate(new ProjectRequest { Name = sent });

        Assert.Empty(errors);
        Assert.Equal(stored, project!.Name);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Validate_RejectsAMissingOrBlankName(string? name)
    {
        AssertRejected(new ProjectRequest { Name = name }, "Project name is required.");
    }

    [Fact]
    public void Validate_RejectsANameOver200Characters()
    {
        AssertRejected(new ProjectRequest { Name = new string('a', 201) }, "Project name must be 200 characters or fewer.");
    }

    private static (ValidProject? Project, Dictionary<string, string[]> Errors) Validate(ProjectRequest request)
    {
        var errors = new ModelStateDictionary();
        var project = ProjectValidator.Validate(request, errors);
        return (project, errors.ToDictionary(
            entry => entry.Key, entry => entry.Value!.Errors.Select(error => error.ErrorMessage).ToArray()));
    }

    private static void AssertRejected(ProjectRequest request, string message)
    {
        var (project, errors) = Validate(request);

        Assert.Null(project);
        var error = Assert.Single(errors);
        Assert.Equal("name", error.Key);
        Assert.Equal([message], error.Value);
    }
}
