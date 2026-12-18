using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using static OpenCaveMap.Api.Tests.MnemoApiHelpers;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// Importing chosen recordings from a Mnemo file, over HTTP, with the contract's rules, which only a request can show.
// The rules that need the file are in MnemoImportValidatorTests and how a recording becomes a segment's readings in
// RecordingConversionTests: these show that both are wired in.
public class MnemoImportApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    // The excerpt's B52 (position 2) and B03 (position 1), chosen in that order, after a segment typed in by hand. B03
    // is sent with no survey date.
    [Fact]
    public async Task Import_CreatesASegmentForEachChoice_WithTheProjectsNextNumbersTheRecordingsNamesAndTheGivenDates()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        await CreateSegmentAsync(client, projectId, "2026-01-02", "By hand");

        var response = await ImportAsync(client, projectId, Excerpt, (2, "2026-11-10"), (1, null));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var created = (await response.Content.ReadFromJsonAsync<JsonNode>())!.AsArray();
        Assert.Equal(["B52", "B03"], created.Select(segment => (string?)segment!["name"]));
        Assert.Equal([2, 3], created.Select(segment => (int)segment!["number"]!));
        Assert.Equal(["2026-11-10", null], created.Select(segment => (string?)segment!["surveyDate"]));
        var listed = await GetJsonAsync(client, $"/api/projects/{projectId}/segments");
        Assert.Equal(
            ["3 B03 none", "2 B52 2026-11-10", "1 By hand 2026-01-02"],
            listed.AsArray().Select(segment =>
                $"{segment!["number"]} {segment["name"]} {(string?)segment["surveyDate"] ?? "none"}"));

        var b03 = await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{created[1]!["id"]}");
        Assert.Equal([0.49m, 5.1m, 6.99m], Depths(b03));
        Assert.Equal([9.21m, 6.63m], Distances(b03));
        Assert.Null((string?)b03["note"]);
        Assert.All(b03["shots"]!.AsArray(), shot => Assert.Empty(shot!["lineMarkers"]!.AsArray()));
        Assert.All(b03["shots"]!.AsArray(), shot => Assert.Empty(shot!["unsurveyedLines"]!.AsArray()));
        // Where the recording stops is no sign that the line ends there, so not even its last station is an end of line, and nothing in it is a T.
        Assert.All(b03["stations"]!.AsArray(), station => Assert.Equal("none", (string?)station!["stationType"]));

        // B52 was recorded at the surface, and still no station is in open water until the surveyor marks it.
        var b52 = await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{created[0]!["id"]}");
        Assert.Equal([0m, 0m], Depths(b52));
        Assert.All(b52["stations"]!.AsArray(), station => Assert.False((bool)station!["openWater"]!));
    }

    // B52 is chosen at a position the file has, and the second choice at one it hasn't, so neither is imported.
    [Fact]
    public async Task Import_RefusesTheWholeRequest_WithAMessageKeyedToTheChoice_AndSavesNothing()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);

        var response = await ImportAsync(client, projectId, Excerpt, (2, "2026-11-10"), (9, "2026-03-06"));

        await AssertValidationErrorsAsync(
            response, new() { ["recordings[1].position"] = ["This file has no recording at this position."] });
        AssertJson("[]", await GetJsonAsync(client, $"/api/projects/{projectId}/segments"));
        Assert.Equal(1, (int)(await GetJsonAsync(client, $"/api/projects/{projectId}/segments/new"))["number"]!);
    }

    // The contract's rules, from the attributes on the request. Null leaves a field out, so the first row sends no
    // choice at all.
    public static TheoryData<string, string?, string?, string, string> ContractRefusals => new()
    {
        { "No choices", null, null, "recordings", "Choose at least one recording to import." },
        { "No position", null, "2026-11-10", "recordings[0].position", "Position is required." },
        { "Below the first", "-1", "2026-11-10", "recordings[0].position", "Position must be 0 or more." },
    };

    [Theory]
    [MemberData(nameof(ContractRefusals))]
    public async Task Import_RefusesWhatTheContractRefuses_WithAMessageKeyedToItsField(
        string refusal, string? position, string? surveyDate, string key, string message)
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var fields = new Dictionary<string, string?>
        {
            ["recordings[0].position"] = position,
            ["recordings[0].surveyDate"] = surveyDate,
        };

        var response = await PostFileAsync(
            client,
            $"/api/projects/{projectId}/segments/mnemo/import",
            Excerpt,
            fields
                .Where(field => field.Value is not null)
                .Select(field => KeyValuePair.Create(field.Key, field.Value!)));

        Assert.True(response.StatusCode == HttpStatusCode.BadRequest, refusal);
        await AssertValidationErrorsAsync(response, new() { [key] = [message] });
    }

    // The contract's rules are checked before the action runs, so a missing file is reported with a choice's missing
    // position, and a recording chosen twice, which needs the file, only in the response once those are fixed.
    [Fact]
    public async Task Import_ReportsTheContractsProblemsTogether_BeforeTheChecksThatNeedTheFile()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);

        var response = await PostFileAsync(
            client,
            $"/api/projects/{projectId}/segments/mnemo/import",
            file: null,
            [
                new("recordings[0].surveyDate", "2026-11-10"),
                new("recordings[1].position", "0"),
                new("recordings[2].position", "0"),
            ]);

        await AssertValidationErrorsAsync(response, new()
        {
            ["file"] = ["Choose a Mnemo file."],
            ["recordings[0].position"] = ["Position is required."],
        });
    }

    // A date that can't be read is answered by the model binder, in its own words, and nothing is imported.
    [Fact]
    public async Task Import_RefusesASurveyDateThatIsNotADate_AndSavesNothing()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);

        var response = await ImportAsync(client, projectId, Excerpt, (1, "2026-02-30"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ValidationProblem>();
        Assert.Contains("recordings[0].surveyDate", problem!.Errors.Keys);
        AssertJson("[]", await GetJsonAsync(client, $"/api/projects/{projectId}/segments"));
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
}
