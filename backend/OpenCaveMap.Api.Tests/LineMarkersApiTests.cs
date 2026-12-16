using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// The line markers on a segment's shots, saved and replaced with the segment, over HTTP. The contract's rules for them
// are rows in SegmentValidationApiTests.
public class LineMarkersApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    [Fact]
    public async Task Create_SavesEachShotsLineMarkers_WhichAreReadBack_AndNotListed()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var body = ValidSegmentBody();
        body["shots"]![0]!["lineMarkers"] = new JsonArray(
            Marker(null, 0.25, "towardsFrom", "red", "  Exit 300 m  "),
            Marker(null, 1, "towardsTo", "white", "   "));

        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", body);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = (await response.Content.ReadFromJsonAsync<JsonNode>())!;
        var ids = Ids(created["shots"]![0]!["lineMarkers"]).ToList();
        var expected =
            $$"""
            [
              { "id": {{ids[0]}}, "position": 0.25, "direction": "towardsFrom", "colour": "red", "note": "Exit 300 m" },
              { "id": {{ids[1]}}, "position": 1, "direction": "towardsTo", "colour": "white", "note": null }
            ]
            """;
        AssertJson(expected, created["shots"]![0]!["lineMarkers"]);
        var read = await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{created["id"]}");
        AssertJson(expected, read["shots"]![0]!["lineMarkers"]);
        var listed = Assert.Single((await GetJsonAsync(client, $"/api/projects/{projectId}/segments")).AsArray())!;
        Assert.DoesNotContain("lineMarkers", listed.ToJsonString(), StringComparison.Ordinal);
    }

    // Shot 1 has two line markers and shot 2 one. The replacement changes the first, leaves out the second, moves shot
    // 2's to shot 3, which is new, and adds one to shot 1.
    [Fact]
    public async Task Replace_UpdatesAddsRemovesAndMovesLineMarkers_KeepingTheirIdentities()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateWithMarkersAsync(client, projectId);
        var url = $"/api/projects/{projectId}/segments/{segment["id"]}";
        var (first, second, moved) = (MarkerId(segment, 0, 0), MarkerId(segment, 0, 1), MarkerId(segment, 1, 0));
        var body = segment.DeepClone();
        body["stations"]!.AsArray().Add(new JsonObject { ["id"] = null, ["depth"] = 10, ["note"] = null });
        body["shots"]!.AsArray().Add(new JsonObject
        {
            ["id"] = null,
            ["distance"] = 4,
            ["azimuth"] = 0,
            ["type"] = "permanent",
            ["note"] = null,
            ["lineMarkers"] = new JsonArray(Marker(moved, 0.9, "towardsTo", "blue", null)),
        });
        body["shots"]![1]!["lineMarkers"] = new JsonArray();
        body["shots"]![0]!["lineMarkers"] = new JsonArray(
            Marker(first, 0.75, "towardsTo", "yellow", "Team B"),
            Marker(null, 0, "towardsFrom", "black", null));

        var saved = await PutJsonAsync(client, url, body);

        var added = MarkerId(saved, 0, 1);
        Assert.NotEqual(second, added);
        AssertJson(
            $$"""
            [
              [
                { "id": {{first}}, "position": 0.75, "direction": "towardsTo", "colour": "yellow", "note": "Team B" },
                { "id": {{added}}, "position": 0, "direction": "towardsFrom", "colour": "black", "note": null }
              ],
              [],
              [{ "id": {{moved}}, "position": 0.9, "direction": "towardsTo", "colour": "blue", "note": null }]
            ]
            """,
            LineMarkers(saved));
        AssertJson(LineMarkers(saved).ToJsonString(), LineMarkers(await GetJsonAsync(client, url)));
    }

    // Removing station 1.1 removes shot 1.1 with its line marker. Shot 1.2's line marker moves to shot 1.3 in the same
    // save, and shot 1.2 is removed with station 1.2.
    [Fact]
    public async Task Replace_RemovesAShotsLineMarkers_WithTheShot_UnlessTheyMoveOffIt()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateWithMarkersAsync(client, projectId, distances: [5, 6, 7]);
        var url = $"/api/projects/{projectId}/segments/{segment["id"]}";
        var moved = MarkerId(segment, 1, 0);
        var body = segment.DeepClone();
        body["shots"]![2]!["lineMarkers"] = new JsonArray(Marker(moved, 0.5, "towardsFrom", "green", null));
        body["stations"]!.AsArray().RemoveAt(2);
        body["stations"]!.AsArray().RemoveAt(1);
        body["shots"]!.AsArray().RemoveAt(1);
        body["shots"]!.AsArray().RemoveAt(0);

        var saved = await PutJsonAsync(client, url, body);

        AssertJson(
            $$"""[[{ "id": {{moved}}, "position": 0.5, "direction": "towardsFrom", "colour": "green", "note": null }]]""",
            LineMarkers(saved));
        AssertJson(LineMarkers(saved).ToJsonString(), LineMarkers(await GetJsonAsync(client, url)));
    }

    // Shot 1 has one line marker more than it can hold, and shot 2's line marker has a note over its limit. The other
    // rules are rows in SegmentValidationApiTests.
    [Fact]
    public async Task Replace_RejectsLineMarkersThatBreakTheContract_AndChangesNothing()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateWithMarkersAsync(client, projectId);
        var url = $"/api/projects/{projectId}/segments/{segment["id"]}";
        var body = segment.DeepClone();
        body["shots"]![0]!["lineMarkers"] = new JsonArray(
            [.. Enumerable.Range(0, 51).Select(_ => Marker(null, 0.5, "towardsFrom", "red", null))]);
        body["shots"]![1]!["lineMarkers"]![0]!["note"] = new string('a', 501);

        var response = await client.PutAsJsonAsync(url, body);

        await AssertValidationErrorsAsync(response, new()
        {
            ["shots[0].lineMarkers"] = ["A shot can have at most 50 line markers."],
            ["shots[1].lineMarkers[0].note"] = ["Note must be 500 characters or fewer."],
        });
        AssertJson(segment.ToJsonString(), await GetJsonAsync(client, url));
    }

    // A line marker of another segment, the user's own or another user's, can't be moved into this one.
    [Fact]
    public async Task Replace_RejectsLineMarkersOfAnotherSegment_AndChangesNothing()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        using var otherUser = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateWithMarkersAsync(client, projectId);
        var own = await CreateWithMarkersAsync(client, projectId);
        var others = await CreateWithMarkersAsync(otherUser, await CreateProjectAsync(otherUser));
        var url = $"/api/projects/{projectId}/segments/{segment["id"]}";
        var body = segment.DeepClone();
        body["shots"]![0]!["lineMarkers"]![1]!["id"] = MarkerId(own, 0, 0);
        body["shots"]![1]!["lineMarkers"]![0]!["id"] = MarkerId(others, 0, 0);

        var response = await client.PutAsJsonAsync(url, body);

        await AssertValidationErrorsAsync(response, new()
        {
            ["shots[0].lineMarkers[1].id"] = ["This line marker isn't part of the segment."],
            ["shots[1].lineMarkers[0].id"] = ["This line marker isn't part of the segment."],
        });
        AssertJson(segment.ToJsonString(), await GetJsonAsync(client, url));
    }

    [Fact]
    public async Task Replace_IsNotFound_ForAnotherUsersSegment()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        using var otherUser = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateWithMarkersAsync(client, projectId);
        var url = $"/api/projects/{projectId}/segments/{segment["id"]}";
        var body = segment.DeepClone();
        body["shots"]![0]!["lineMarkers"] = new JsonArray();

        var response = await otherUser.PutAsJsonAsync(url, body);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        AssertJson(segment.ToJsonString(), await GetJsonAsync(client, url));
    }

    // Shot 1 has two line markers and shot 2 one, and any later shots none.
    private static async Task<JsonNode> CreateWithMarkersAsync(HttpClient client, int projectId, decimal[]? distances = null)
    {
        distances ??= [5, 6];
        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", new JsonObject
        {
            ["surveyDate"] = "2026-11-21",
            ["unitSystem"] = "metric",
            ["stations"] = new JsonArray([.. Enumerable.Range(0, distances.Length + 1).Select(_ => new JsonObject { ["depth"] = 10 })]),
            ["shots"] = new JsonArray([.. distances.Select((distance, index) => new JsonObject
            {
                ["distance"] = distance,
                ["azimuth"] = 90,
                ["type"] = "permanent",
                ["lineMarkers"] = index switch
                {
                    0 => new JsonArray(Marker(null, 0.2, "towardsFrom", "red", null), Marker(null, 0.6, "towardsFrom", "red", "Exit")),
                    1 => new JsonArray(Marker(null, 0.4, "towardsTo", "orange", null)),
                    _ => new JsonArray(),
                },
            })]),
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonNode>())!;
    }

    private static JsonObject Marker(int? id, double position, string direction, string colour, string? note)
    {
        return new JsonObject
        {
            ["id"] = id,
            ["position"] = position,
            ["direction"] = direction,
            ["colour"] = colour,
            ["note"] = note,
        };
    }

    private static int MarkerId(JsonNode segment, int shot, int marker)
    {
        return (int)segment["shots"]![shot]!["lineMarkers"]![marker]!["id"]!;
    }

    // Each shot's line markers, in order along the segment.
    private static JsonArray LineMarkers(JsonNode segment)
    {
        return new JsonArray([.. segment["shots"]!.AsArray().Select(shot => shot!["lineMarkers"]!.DeepClone())]);
    }
}
