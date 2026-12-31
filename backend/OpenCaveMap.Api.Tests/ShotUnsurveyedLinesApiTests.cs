using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// Adding, changing and removing one unsurveyed line on the project map, and who can, over HTTP. Those saved with their
// segment are in UnsurveyedLinesApiTests.
public class ShotUnsurveyedLinesApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    // The segment's own page reads the distance in feet, and the project map in metres, as it was sent.
    [Fact]
    public async Task Create_AddsTheLineOffItsShot_ItsDistanceInMetresInAnImperialProject_AndReturnsIt()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var (projectId, segment) = await CreateTwoShotsAsync(client);
        await SetUnitSystemAsync(client, projectId, "imperial");

        var response = await client.PostAsJsonAsync(
            Url(projectId), UnsurveyedLine(ShotId(segment, 1), 0.25, 3.048, 90, 45, "  Red line  "));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = (await response.Content.ReadFromJsonAsync<JsonNode>())!;
        var expected =
            $$"""{ "id": {{created["id"]}}, "position": 0.25, "offsetDistance": 3.048, "offsetDirection": 90, "direction": 45, "note": "Red line" }""";
        AssertJson(expected, created);
        AssertJson($"[[], [{expected}]]", await OnProjectMapAsync(client, projectId));
        var saved = await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{segment["id"]}");
        Assert.Equal(10, (double)GetField(saved, "shots[1].unsurveyedLines")![0]!["offsetDistance"]!, 9);
    }

    [Fact]
    public async Task Replace_ChangesTheLine_AndMovesItToAShotOfAnotherSegment()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var (projectId, segment) = await CreateTwoShotsAsync(client);
        var other = await CreateSegmentAsync(client, projectId, "2026-11-22");
        var id = await AddAsync(client, projectId, ShotId(segment, 0));

        var response = await client.PutAsJsonAsync(
            Url(projectId, id), UnsurveyedLine(ShotId(other, 0), 0.75, 1.5, 180, 200, "Goes down"));

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        AssertJson(
            $$"""[[], [], [{ "id": {{id}}, "position": 0.75, "offsetDistance": 1.5, "offsetDirection": 180, "direction": 200, "note": "Goes down" }]]""",
            await OnProjectMapAsync(client, projectId));
    }

    [Fact]
    public async Task Delete_RemovesOnlyThatLine()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var (projectId, segment) = await CreateTwoShotsAsync(client);
        var id = await AddAsync(client, projectId, ShotId(segment, 0));
        var kept = await AddAsync(client, projectId, ShotId(segment, 0));

        var response = await client.DeleteAsync(Url(projectId, id));

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal([kept], Ids((await OnProjectMapAsync(client, projectId))[0]));
    }

    // Keyed as a field of its own, with the message a segment's save gives.
    [Fact]
    public async Task Create_RejectsANegativeDistance_AndSavesNothing()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var (projectId, segment) = await CreateTwoShotsAsync(client);

        var response = await client.PostAsJsonAsync(
            Url(projectId), UnsurveyedLine(ShotId(segment, 0), 0.5, -1, 0, 0, null));

        await AssertValidationErrorsAsync(response, new()
        {
            ["offsetDistance"] = ["Offset distance must be zero or more."],
        });
        AssertJson("[[], []]", await OnProjectMapAsync(client, projectId));
    }

    // The other rules for the shot it is sent with are in ShotItemValidatorTests.
    [Fact]
    public async Task Replace_RejectsAMoveToAShotOfAnotherProject_AndChangesNothing()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var (projectId, segment) = await CreateTwoShotsAsync(client);
        var (_, other) = await CreateTwoShotsAsync(client);
        var id = await AddAsync(client, projectId, ShotId(segment, 0));
        var before = await OnProjectMapAsync(client, projectId);

        var response = await client.PutAsJsonAsync(
            Url(projectId, id), UnsurveyedLine(ShotId(other, 0), 0.9, 1, 0, 0, null));

        await AssertValidationErrorsAsync(response, new()
        {
            ["shotId"] = ["That shot isn't in this project."],
        });
        AssertJson(before.ToJsonString(), await OnProjectMapAsync(client, projectId));
    }

    [Fact]
    public async Task EveryAction_IsNotFound_ForAnotherUsersProject_AndChangesNothing()
    {
        using var alice = TestApi.SignInAsNewUser(webFactory, "Alice");
        using var bob = TestApi.SignInAsNewUser(webFactory, "Bob");
        var (projectId, segment) = await CreateTwoShotsAsync(alice);
        var id = await AddAsync(alice, projectId, ShotId(segment, 0));
        var before = await OnProjectMapAsync(alice, projectId);
        var sent = UnsurveyedLine(ShotId(segment, 0), 0.9, 1, 0, 0, null);

        HttpResponseMessage[] responses =
        [
            await bob.PostAsJsonAsync(Url(projectId), sent),
            await bob.PutAsJsonAsync(Url(projectId, id), sent),
            await bob.DeleteAsync(Url(projectId, id)),
        ];

        Assert.All(responses, response => Assert.Equal(HttpStatusCode.NotFound, response.StatusCode));
        AssertJson(before.ToJsonString(), await OnProjectMapAsync(alice, projectId));
    }

    // One of the user's own projects, but not the line's. It is sent with a shot of the project it is sent through.
    [Fact]
    public async Task ReplaceAndDelete_AreNotFound_ThroughAnotherOfTheUsersProjects_AndChangeNothing()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var (projectId, segment) = await CreateTwoShotsAsync(client);
        var (otherProjectId, other) = await CreateTwoShotsAsync(client);
        var id = await AddAsync(client, projectId, ShotId(segment, 0));
        var before = await OnProjectMapAsync(client, projectId);

        var replaced = await client.PutAsJsonAsync(
            Url(otherProjectId, id), UnsurveyedLine(ShotId(other, 0), 0.9, 1, 0, 0, null));
        var deleted = await client.DeleteAsync(Url(otherProjectId, id));

        Assert.Equal(HttpStatusCode.NotFound, replaced.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, deleted.StatusCode);
        AssertJson(before.ToJsonString(), await OnProjectMapAsync(client, projectId));
    }

    private static string Url(int projectId, int? id = null)
    {
        return $"/api/projects/{projectId}/unsurveyed-lines{(id is null ? "" : $"/{id}")}";
    }

    // A metric project with one segment of two shots, which have no unsurveyed lines.
    private static async Task<(int ProjectId, JsonNode Segment)> CreateTwoShotsAsync(HttpClient client)
    {
        var projectId = await CreateProjectAsync(client);
        return (projectId, await CreateSegmentAsync(client, projectId, "2026-11-21", distances: [5, 6]));
    }

    private static async Task<int> AddAsync(HttpClient client, int projectId, int shotId)
    {
        var created = await PostCreatedAsync(client, Url(projectId), UnsurveyedLine(shotId, 0.5, 2, 0, 20, null));
        return (int)created["id"]!;
    }

    private static JsonObject UnsurveyedLine(
        int shotId, double position, double offsetDistance, double offsetDirection, double direction, string? note)
    {
        return new JsonObject
        {
            ["shotId"] = shotId,
            ["position"] = position,
            ["offsetDistance"] = offsetDistance,
            ["offsetDirection"] = offsetDirection,
            ["direction"] = direction,
            ["note"] = note,
        };
    }

    private static int ShotId(JsonNode segment, int shot)
    {
        return (int)segment["shots"]![shot]!["id"]!;
    }

    // The unsurveyed lines of each shot of the project, every segment's in turn, as the project map reads them.
    private static async Task<JsonArray> OnProjectMapAsync(HttpClient client, int projectId)
    {
        var map = await GetJsonAsync(client, $"/api/projects/{projectId}/map");
        var shots = map["groups"]!.AsArray()
            .SelectMany(group => group!["segments"]!.AsArray())
            .SelectMany(segment => segment!["shots"]!.AsArray());
        return new JsonArray([.. shots.Select(shot => shot!["unsurveyedLines"]!.DeepClone())]);
    }
}
