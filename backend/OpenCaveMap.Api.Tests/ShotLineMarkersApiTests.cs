using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// Adding, changing and removing one line marker on the project map, and who can, over HTTP. Those saved with their
// segment are in LineMarkersApiTests.
public class ShotLineMarkersApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    [Fact]
    public async Task Create_AddsTheLineMarkerToItsShot_WithItsNoteTrimmed_AndReturnsIt()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var (projectId, segment) = await CreateTwoShotsAsync(client);

        var response = await client.PostAsJsonAsync(
            Url(projectId), LineMarker(ShotId(segment, 1), 0.25, "arrow", "towardsTo", "white", "  Exit 300 m  "));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = (await response.Content.ReadFromJsonAsync<JsonNode>())!;
        var expected =
            $$"""{ "id": {{created["id"]}}, "position": 0.25, "type": "arrow", "direction": "towardsTo", "color": "white", "note": "Exit 300 m" }""";
        AssertJson(expected, created);
        AssertJson($"[[], [{expected}]]", await LineMarkersAsync(client, projectId, segment));
    }

    [Fact]
    public async Task Replace_ChangesTheLineMarker_AndMovesItToAShotOfAnotherSegment()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var (projectId, segment) = await CreateTwoShotsAsync(client);
        var other = await CreateSegmentAsync(client, projectId, "2026-11-22");
        var id = await AddArrowAsync(client, projectId, ShotId(segment, 0));

        var response = await client.PutAsJsonAsync(
            Url(projectId, id), LineMarker(ShotId(other, 0), 0.75, "arrow", "towardsTo", "blue", "Exit"));

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        AssertJson(
            $$"""[[{ "id": {{id}}, "position": 0.75, "type": "arrow", "direction": "towardsTo", "color": "blue", "note": "Exit" }]]""",
            await LineMarkersAsync(client, projectId, other));
        AssertJson("[[], []]", await LineMarkersAsync(client, projectId, segment));
    }

    [Fact]
    public async Task Delete_RemovesOnlyThatLineMarker()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var (projectId, segment) = await CreateTwoShotsAsync(client);
        var id = await AddArrowAsync(client, projectId, ShotId(segment, 0));
        var kept = await AddArrowAsync(client, projectId, ShotId(segment, 0));

        var response = await client.DeleteAsync(Url(projectId, id));

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var left = await LineMarkersAsync(client, projectId, segment);
        Assert.Equal([kept], Ids(left[0]));
    }

    // Keyed as a field of its own, with the message a segment's save gives. The shots' rules are in
    // ShotItemValidatorTests.
    [Fact]
    public async Task Create_RejectsAnArrowWithoutADirection_OnAShotNotInTheProject_AndSavesNothing()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var (projectId, _) = await CreateTwoShotsAsync(client);
        var (otherProjectId, other) = await CreateTwoShotsAsync(client);

        var response = await client.PostAsJsonAsync(
            Url(projectId), LineMarker(ShotId(other, 0), 0.5, "arrow", null, "red", null));

        await AssertValidationErrorsAsync(response, new()
        {
            ["shotId"] = ["That shot isn't in this project."],
            ["direction"] = ["Direction is required for an arrow."],
        });
        AssertJson("[[], []]", await LineMarkersAsync(client, otherProjectId, other));
    }

    [Fact]
    public async Task Replace_RejectsAMoveToAShotOfAnotherProject_AndChangesNothing()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var (projectId, segment) = await CreateTwoShotsAsync(client);
        var (_, other) = await CreateTwoShotsAsync(client);
        var id = await AddArrowAsync(client, projectId, ShotId(segment, 0));
        var before = await LineMarkersAsync(client, projectId, segment);

        var response = await client.PutAsJsonAsync(
            Url(projectId, id), LineMarker(ShotId(other, 0), 0.5, "arrow", "towardsTo", "blue", null));

        await AssertValidationErrorsAsync(response, new()
        {
            ["shotId"] = ["That shot isn't in this project."],
        });
        AssertJson(before.ToJsonString(), await LineMarkersAsync(client, projectId, segment));
    }

    [Fact]
    public async Task EveryAction_IsNotFound_ForAnotherUsersProject_AndChangesNothing()
    {
        using var alice = TestApi.SignInAsNewUser(webFactory, "Alice");
        using var bob = TestApi.SignInAsNewUser(webFactory, "Bob");
        var (projectId, segment) = await CreateTwoShotsAsync(alice);
        var id = await AddArrowAsync(alice, projectId, ShotId(segment, 0));
        var before = await LineMarkersAsync(alice, projectId, segment);
        var sent = LineMarker(ShotId(segment, 0), 0.9, "cookie", null, "blue", null);

        HttpResponseMessage[] responses =
        [
            await bob.PostAsJsonAsync(Url(projectId), sent),
            await bob.PutAsJsonAsync(Url(projectId, id), sent),
            await bob.DeleteAsync(Url(projectId, id)),
        ];

        Assert.All(responses, response => Assert.Equal(HttpStatusCode.NotFound, response.StatusCode));
        AssertJson(before.ToJsonString(), await LineMarkersAsync(alice, projectId, segment));
    }

    // One of the user's own projects, but not the line marker's. It is sent with a shot of the project it is sent through.
    [Fact]
    public async Task ReplaceAndDelete_AreNotFound_ThroughAnotherOfTheUsersProjects_AndChangeNothing()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var (projectId, segment) = await CreateTwoShotsAsync(client);
        var (otherProjectId, other) = await CreateTwoShotsAsync(client);
        var id = await AddArrowAsync(client, projectId, ShotId(segment, 0));
        var before = await LineMarkersAsync(client, projectId, segment);

        var replaced = await client.PutAsJsonAsync(
            Url(otherProjectId, id), LineMarker(ShotId(other, 0), 0.9, "cookie", null, "blue", null));
        var deleted = await client.DeleteAsync(Url(otherProjectId, id));

        Assert.Equal(HttpStatusCode.NotFound, replaced.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, deleted.StatusCode);
        AssertJson(before.ToJsonString(), await LineMarkersAsync(client, projectId, segment));
    }

    private static string Url(int projectId, int? id = null)
    {
        return $"/api/projects/{projectId}/line-markers{(id is null ? "" : $"/{id}")}";
    }

    // A project with one segment of two shots, which have no line markers.
    private static async Task<(int ProjectId, JsonNode Segment)> CreateTwoShotsAsync(HttpClient client)
    {
        var projectId = await CreateProjectAsync(client);
        return (projectId, await CreateSegmentAsync(client, projectId, "2026-11-21", distances: [5, 6]));
    }

    private static async Task<int> AddArrowAsync(HttpClient client, int projectId, int shotId)
    {
        var created = await PostCreatedAsync(
            client, Url(projectId), LineMarker(shotId, 0.5, "arrow", "towardsFrom", "red", null));
        return (int)created["id"]!;
    }

    private static JsonObject LineMarker(
        int shotId, double position, string type, string? direction, string color, string? note)
    {
        return new JsonObject
        {
            ["shotId"] = shotId,
            ["position"] = position,
            ["type"] = type,
            ["direction"] = direction,
            ["color"] = color,
            ["note"] = note,
        };
    }

    private static int ShotId(JsonNode segment, int shot)
    {
        return (int)segment["shots"]![shot]!["id"]!;
    }

    // Each shot's line markers, as the segment's own page reads them.
    private static async Task<JsonArray> LineMarkersAsync(HttpClient client, int projectId, JsonNode segment)
    {
        var saved = await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{segment["id"]}");
        return new JsonArray([.. saved["shots"]!.AsArray().Select(shot => shot!["lineMarkers"]!.DeepClone())]);
    }
}
