using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using static OpenCaveMap.Api.Tests.MnemoApiHelpers;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// Importing chosen recordings from a Mnemo file, over HTTP. The import's rules are in MnemoImportValidatorTests and
// how a recording becomes a segment's readings in RecordingConversionTests: these show that both are wired in.
public class MnemoImportApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    // The excerpt's B52 (position 2) and B03 (position 1), chosen in that order, after a segment typed in by hand.
    [Fact]
    public async Task Import_CreatesASegmentForEachChoice_WithTheProjectsNextNumbersTheRecordingsNamesAndTheGivenDates()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        await CreateSegmentAsync(client, projectId, "2026-01-02", "By hand");

        var response = await ImportAsync(client, projectId, Excerpt, (2, "2026-11-10"), (1, "2026-03-06"));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var created = (await response.Content.ReadFromJsonAsync<JsonNode>())!.AsArray();
        Assert.Equal(["B52", "B03"], created.Select(segment => (string?)segment!["name"]));
        Assert.Equal([2, 3], created.Select(segment => (int)segment!["number"]!));
        var listed = await GetJsonAsync(client, $"/api/projects/{projectId}/segments");
        Assert.Equal(
            ["2 B52 2026-11-10", "3 B03 2026-03-06", "1 By hand 2026-01-02"],
            listed.AsArray().Select(segment => $"{segment!["number"]} {segment["name"]} {segment["surveyDate"]}"));

        var b03 = await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{created[1]!["id"]}");
        Assert.Equal([0.49m, 5.1m, 6.99m], Depths(b03));
        Assert.Equal([9.21m, 6.63m], Distances(b03));
        Assert.Null((string?)b03["note"]);
    }

    // B03 is chosen with no survey date, so B52, chosen with one, isn't imported either.
    [Fact]
    public async Task Import_RefusesTheWholeRequest_WithAMessageKeyedToTheChoice_AndSavesNothing()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);

        var response = await ImportAsync(client, projectId, Excerpt, (2, "2026-11-10"), (1, null));

        await AssertValidationErrorsAsync(response, new() { ["recordings[1].surveyDate"] = ["Survey date is required."] });
        AssertJson("[]", await GetJsonAsync(client, $"/api/projects/{projectId}/segments"));
        Assert.Equal(1, (int)(await GetJsonAsync(client, $"/api/projects/{projectId}/segments/new"))["number"]!);
    }

    // Values the model binder can't read are the validator's to word, and are reported with the missing file.
    [Fact]
    public async Task Import_ReportsAMissingFileAndUnreadableValuesTogether_InTheApisWordingKeyedToTheChoice()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);

        var response = await PostFileAsync(
            client,
            $"/api/projects/{projectId}/segments/mnemo/import",
            file: null,
            [new("recordings[0].position", "first"), new("recordings[0].surveyDate", "2026-13-45")]);

        await AssertValidationErrorsAsync(response, new()
        {
            ["file"] = ["Choose a Mnemo file."],
            ["recordings[0].position"] = ["Position must be a whole number."],
            ["recordings[0].surveyDate"] = ["Survey date must be a date."],
        });
    }

    [Fact]
    public async Task Import_RefusesAFileThatCantBeRead()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);

        var response = await ImportAsync(client, projectId, "Not a Mnemo file"u8.ToArray(), (0, "2026-11-10"));

        await AssertValidationErrorsAsync(
            response, new() { ["file"] = ["This file can't be read. It isn't a complete Mnemo version 5 file."] });
    }

    [Fact]
    public async Task Import_IsNotFound_ForAnotherUsersProject()
    {
        using var owner = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(owner);
        using var other = TestApi.SignInAsNewUser(webFactory);

        var response = await ImportAsync(other, projectId, Excerpt, (1, "2026-03-06"));

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        AssertJson("[]", await GetJsonAsync(owner, $"/api/projects/{projectId}/segments"));
    }

    // Each choice as the screen sends it: the form fields recordings[i].position and recordings[i].surveyDate. A null
    // date is left out.
    private static Task<HttpResponseMessage> ImportAsync(
        HttpClient client, int projectId, byte[] file, params (int Position, string? SurveyDate)[] choices)
    {
        var fields = choices.SelectMany((choice, index) =>
        {
            var key = string.Create(CultureInfo.InvariantCulture, $"recordings[{index}]");
            KeyValuePair<string, string>[] position =
                [new($"{key}.position", choice.Position.ToString(CultureInfo.InvariantCulture))];
            return choice.SurveyDate is null ? position : [.. position, new($"{key}.surveyDate", choice.SurveyDate)];
        });

        return PostFileAsync(client, $"/api/projects/{projectId}/segments/mnemo/import", file, fields);
    }
}
