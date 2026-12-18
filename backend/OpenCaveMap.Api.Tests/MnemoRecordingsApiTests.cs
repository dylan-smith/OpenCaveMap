using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using static OpenCaveMap.Api.Tests.MnemoApiHelpers;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// Listing the recordings in a Mnemo file, over HTTP. How the file is read is in MnemoFileTests: these use its excerpt
// only to show that the reading is wired in.
public class MnemoRecordingsApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    // B01's clock was unset, and B52's depths are all just above the surface. How the readings are converted is in
    // RecordingConversionTests.
    [Fact]
    public async Task List_ReturnsEachRecordingInFileOrder_WithItsShotCountTotalLengthMaximumDepthAndReadings()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);

        var response = await ListAsync(client, projectId, Excerpt);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        AssertJson(
            """
            [
              {
                "position": 0, "name": "B01", "date": null, "shotCount": 1, "totalLength": 2.98, "maxDepth": 0.02, "unitSystem": "metric", "alreadyImported": false,
                "readings": { "stations": [{ "depth": 0.02, "openWater": false, "stationType": "none" }, { "depth": 0, "openWater": false, "stationType": "none" }], "shots": [{ "distance": 2.98, "azimuth": 56.55, "type": "permanent" }] }
              },
              {
                "position": 1, "name": "B03", "date": "2026-03-06", "shotCount": 2, "totalLength": 15.84, "maxDepth": 6.99, "unitSystem": "metric", "alreadyImported": false,
                "readings": { "stations": [{ "depth": 0.49, "openWater": false, "stationType": "none" }, { "depth": 5.1, "openWater": false, "stationType": "none" }, { "depth": 6.99, "openWater": false, "stationType": "none" }], "shots": [{ "distance": 9.21, "azimuth": 174.8, "type": "permanent" }, { "distance": 6.63, "azimuth": 82.95, "type": "permanent" }] }
              },
              {
                "position": 2, "name": "B52", "date": "2026-11-09", "shotCount": 1, "totalLength": 2.29, "maxDepth": 0, "unitSystem": "metric", "alreadyImported": false,
                "readings": { "stations": [{ "depth": 0, "openWater": false, "stationType": "none" }, { "depth": 0, "openWater": false, "stationType": "none" }], "shots": [{ "distance": 2.29, "azimuth": 329.05, "type": "permanent" }] }
              }
            ]
            """,
            await response.Content.ReadFromJsonAsync<JsonNode>());
    }

    // B03 is listed and then imported, in a project in feet: the readings listed are those its segment is stored with.
    [Fact]
    public async Task List_GivesEachRecordingTheReadingsImportingItWouldStore_InTheProjectsUnitSystem()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        await SetUnitSystemAsync(client, projectId, "imperial");

        var response = await ListAsync(client, projectId, Excerpt);
        var listed = (await response.Content.ReadFromJsonAsync<JsonNode>())![1]!["readings"];
        await ImportAsync(client, projectId, Excerpt, (1, "2026-03-06"));

        var segments = await GetJsonAsync(client, $"/api/projects/{projectId}/segments");
        var stored = Assert.Single(segments.AsArray())!["readings"]!;
        Assert.Equal(3, stored["stations"]!.AsArray().Count);
        AssertJson(stored.ToJsonString(), listed);
    }

    [Fact]
    public async Task List_GivesLengthsAndDepthsInFeet_ForAnImperialProject()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        await SetUnitSystemAsync(client, projectId, "imperial");

        var response = await ListAsync(client, projectId, Excerpt);

        var b03 = (await response.Content.ReadFromJsonAsync<JsonNode>())![1]!;
        Assert.Equal(51.9685039370m, Math.Round((decimal)b03["totalLength"]!, 10));
        Assert.Equal(22.9330708661m, Math.Round((decimal)b03["maxDepth"]!, 10));
        Assert.Equal("imperial", (string?)b03["unitSystem"]);
    }

    [Fact]
    public async Task List_IsNotFound_ForAnotherUsersProject()
    {
        using var owner = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(owner);
        using var other = TestApi.SignInAsNewUser(webFactory);

        var response = await ListAsync(other, projectId, Excerpt);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    public static TheoryData<string, byte[]?, string> RefusedFiles => new()
    {
        { "No file", null, "Choose a Mnemo file." },
        { "Not a Mnemo file", Encoding.ASCII.GetBytes("Not a Mnemo file"), "This file can't be read. It isn't a complete Mnemo version 5 file." },
        // The excerpt, padded with spaces to one byte over 1 MB, so only its size is wrong.
        { "Over 1 MB", [.. Excerpt, .. Enumerable.Repeat((byte)' ', (1024 * 1024) - Excerpt.Length + 1)], "This file is too large. A Mnemo file can be at most 1 MB." },
    };

    [Theory]
    [MemberData(nameof(RefusedFiles))]
    public async Task List_RefusesTheFile_WithAMessageKeyedToIt(string refusal, byte[]? file, string message)
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);

        var response = await ListAsync(client, projectId, file);

        Assert.True(response.StatusCode == HttpStatusCode.BadRequest, refusal);
        await AssertValidationErrorsAsync(response, new() { ["file"] = [message] });
    }
}
