using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using OpenCaveMap.Api.Projects;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// The sample project every user is given on their first request, read back through the endpoints.
public class SampleProjectApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    [Fact]
    public async Task ANewUser_HasTheSampleProject()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);

        var projects = await GetJsonAsync(client, "/api/projects");

        var project = Assert.Single(projects.AsArray())!;
        var projectId = (int)project["id"]!;
        AssertJson($$"""{ "id": {{projectId}}, "name": "Sample: Crystal Cave", "unitSystem": "metric" }""", project);
        var segments = await GetJsonAsync(client, $"/api/projects/{projectId}/segments");
        // The sample's readings are checked below as each segment returns them, and the list's in SegmentsApiTests.
        foreach (var segment in segments.AsArray())
        {
            segment!.AsObject().Remove("readings");
        }

        AssertJson(
            $$"""
            [
              { "id": {{segments[0]!["id"]}}, "number": 3, "name": "Downstream to the sump", "surveyDate": "2026-04-02",
                "stationCount": 5, "totalLength": 55, "unitSystem": "metric" },
              { "id": {{segments[1]!["id"]}}, "number": 2, "name": null, "surveyDate": "2026-03-14",
                "stationCount": 4, "totalLength": 22.5, "unitSystem": "metric" },
              { "id": {{segments[2]!["id"]}}, "number": 1, "name": "Main line upstream", "surveyDate": "2026-03-14",
                "stationCount": 7, "totalLength": 65.5, "unitSystem": "metric" }
            ]
            """,
            segments);
        Assert.Equal(4, (await GetJsonAsync(client, $"/api/projects/{projectId}/segments/new"))["number"]!.GetValue<int>());

        var main = await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{segments[2]!["id"]}");
        Assert.Equal(
            "Visibility about 12 m, light flow against us. Started at the T where the main line meets the upstream tunnel.",
            (string?)main["note"]);
        Assert.Equal([16, 16.5m, 17.5m, 18.5m, 19, 18.5m, 19], Depths(main));
        Assert.Equal(
            ["Tie-off at the T", null, null, "tie-off on a boulder", null, "jump left", null],
            Notes(main["stations"]));
        Assert.All(Flags(main, "openWater"), Assert.False);
        Assert.Equal(["t", "none", "none", "none", "none", "none", "none"], StationTypes(main));
        Assert.Equal([12, 9, 15, 11.5m, 12, 6], Distances(main));
        Assert.Equal([45, 62, 78, 110, 95, 70], Azimuths(main));
        Assert.Equal([null, null, null, "restriction", null, null], Notes(main["shots"]));
        Assert.Equal(["permanent", "permanent", "permanent", "permanent", "permanent", "permanent"], Types(main));
        AssertJson(
            """
            [
              [{ "position": 0.4, "type": "arrow", "direction": "towardsFrom", "color": "red", "note": "Exit via the T" },
                { "position": 0.2, "type": "cookie", "direction": null, "color": "white", "note": "KR" }],
              [],
              [{ "position": 0.75, "type": "arrow", "direction": "towardsFrom", "color": "yellow", "note": null }],
              [],
              [{ "position": 0.5, "type": "arrow", "direction": "towardsTo", "color": "blue", "note": null },
                { "position": 0.82, "type": "cookie", "direction": null, "color": "orange", "note": "Team Kraken, in the jump" }],
              [{ "position": 0.3, "type": "rem", "direction": null, "color": "yellow", "note": "Exit downstream, past the jump to the T" }]
            ]
            """,
            ShotListsWithoutIds(main, "lineMarkers"));
        AssertJson(
            """
            [
              [],
              [],
              [{ "position": 0.72, "offsetDistance": 3, "offsetDirection": 345, "direction": 338,
                 "note": "Gold line, tight" }],
              [],
              [{ "position": 0.55, "offsetDistance": 2.5, "offsetDirection": 188, "direction": 197, "note": null }],
              []
            ]
            """,
            ShotListsWithoutIds(main, "unsurveyedLines"));

        var jump = await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{segments[1]!["id"]}");
        Assert.Null((string?)jump["note"]);
        Assert.Equal([18.5m, 19.5m, 20, 20], Depths(jump));
        Assert.Equal(
            ["Jump from the main line", null, null, "line ends, passage continues"], Notes(jump["stations"]));
        Assert.All(Flags(jump, "openWater"), Assert.False);
        Assert.Equal(["none", "endOfLine", "none", "endOfLine"], StationTypes(jump));
        Assert.Equal([6, 9, 7.5m], Distances(jump));
        Assert.Equal([350, 5, 330], Azimuths(jump));
        Assert.Equal([null, "low bedding plane", null], Notes(jump["shots"]));
        Assert.Equal(["jump", "permanent", "permanent"], Types(jump));
        AssertJson("[[], [], []]", ShotListsWithoutIds(jump, "lineMarkers"));

        var downstream = await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{segments[0]!["id"]}");
        Assert.Equal(
            "Second dive of the resurvey. Silted out on the way back, so the last shot was checked on the next dive.",
            (string?)downstream["note"]);
        Assert.Equal([16, 14.5m, 13.5m, 12.5m, 11.5m], Depths(downstream));
        Assert.Equal([null, null, "cookie", null, "Sump pool, surface above"], Notes(downstream["stations"]));
        Assert.Equal([false, false, false, false, true], Flags(downstream, "openWater"));
        Assert.Equal(["none", "none", "none", "none", "endOfLine"], StationTypes(downstream));
        Assert.Equal([15, 12, 18, 10], Distances(downstream));
        Assert.Equal([225, 210, 238, 190], Azimuths(downstream));
        Assert.Equal([null, null, null, "restriction"], Notes(downstream["shots"]));
        Assert.Equal(["permanent", "permanent", "permanent", "permanent"], Types(downstream));
        AssertJson(
            """
            [
              [{ "position": 0.15, "type": "rem", "direction": null, "color": "red", "note": "Exit via the T" }],
              [{ "position": 0.6, "type": "arrow", "direction": "towardsFrom", "color": "red", "note": null },
                { "position": 0.85, "type": "cookie", "direction": null, "color": "green", "note": "AL" }],
              [],
              []
            ]
            """,
            ShotListsWithoutIds(downstream, "lineMarkers"));
        AssertJson(
            """
            [
              [],
              [{ "position": 0.63, "offsetDistance": 4, "offsetDirection": 122, "direction": 114,
                 "note": "Drops down a slope" }],
              [],
              []
            ]
            """,
            ShotListsWithoutIds(downstream, "unsurveyedLines"));
    }

    // The sample's connections are added without the connection validator, so its project map shows they close no loop.
    [Fact]
    public async Task ANewUsersSample_ConnectsTheDownstreamSegmentAtTheMainLinesT_AndLeavesTheJumpUnconnected()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = (int)Assert.Single((await GetJsonAsync(client, "/api/projects")).AsArray())!["id"]!;

        var map = await GetJsonAsync(client, $"/api/projects/{projectId}/map");

        var groups = map["groups"]!.AsArray()
            .Select(group => group!["segments"]!.AsArray().Select(segment => (int)segment!["number"]!))
            .ToList();
        Assert.Equal([[1, 3], [2]], groups);
        var segments = map["groups"]![0]!["segments"]!.AsArray();
        var tieOff = (int)segments[0]!["stations"]![0]!["id"]!;
        var downstreamStart = (int)segments[1]!["stations"]![0]!["id"]!;
        var connection = Assert.Single(map["connections"]!.AsArray())!;
        Assert.Equal(
            [Math.Min(tieOff, downstreamStart), Math.Max(tieOff, downstreamStart)],
            [(int)connection["stationId"]!, (int)connection["otherStationId"]!]);
    }

    [Fact]
    public async Task ALaterRequest_DoesNotAddAnotherSample()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        await GetJsonAsync(client, "/api/me");

        var projects = await GetJsonAsync(client, "/api/projects");

        Assert.Equal(SampleProject.Name, (string?)Assert.Single(projects.AsArray())!["name"]);
    }

    [Fact]
    public async Task ADeletedSample_IsNotAddedAgain()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var sample = Assert.Single((await GetJsonAsync(client, "/api/projects")).AsArray())!;

        var deleted = await client.DeleteAsync($"/api/projects/{sample["id"]}");

        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.Empty((await GetJsonAsync(client, "/api/projects")).AsArray());
    }

    [Fact]
    public async Task ChangesToOneUsersSample_DoNotShowInAnothers()
    {
        using var alice = TestApi.SignInAsNewUser(webFactory, "Alice");
        using var bob = TestApi.SignInAsNewUser(webFactory, "Bob");
        var alicesId = (int)Assert.Single((await GetJsonAsync(alice, "/api/projects")).AsArray())!["id"]!;
        var alicesSegment = (await GetJsonAsync(alice, $"/api/projects/{alicesId}/segments"))[0]!["id"];

        await alice.DeleteAsync($"/api/projects/{alicesId}/segments/{alicesSegment}");
        await alice.PutAsJsonAsync($"/api/projects/{alicesId}", new { name = "Alice's cave", unitSystem = "imperial" });

        var bobs = Assert.Single((await GetJsonAsync(bob, "/api/projects")).AsArray())!;
        Assert.NotEqual(alicesId, (int)bobs["id"]!);
        Assert.Equal(SampleProject.Name, (string?)bobs["name"]);
        Assert.Equal("metric", (string?)bobs["unitSystem"]);
        Assert.Equal(3, (await GetJsonAsync(bob, $"/api/projects/{bobs["id"]}/segments")).AsArray().Count);
    }

    private static IEnumerable<decimal> Azimuths(JsonNode segment)
    {
        return segment["shots"]!.AsArray().Select(row => (decimal)row!["azimuth"]!);
    }

    // Each station's value of a yes/no field, such as "openWater".
    private static IEnumerable<bool> Flags(JsonNode segment, string field)
    {
        return segment["stations"]!.AsArray().Select(row => (bool)row![field]!);
    }

    private static IEnumerable<string?> StationTypes(JsonNode segment)
    {
        return segment["stations"]!.AsArray().Select(row => (string?)row!["stationType"]);
    }

    private static IEnumerable<string?> Types(JsonNode segment)
    {
        return segment["shots"]!.AsArray().Select(row => (string?)row!["type"]);
    }

    // Identities differ from user to user.
    private static JsonArray ShotListsWithoutIds(JsonNode segment, string list)
    {
        var shots = segment["shots"]!.AsArray().Select(shot => shot![list]!.DeepClone().AsArray());
        var result = new JsonArray([.. shots]);
        foreach (var item in result.SelectMany(shot => shot!.AsArray()))
        {
            item!.AsObject().Remove("id");
        }

        return result;
    }

    private static IEnumerable<string?> Notes(JsonNode? rows)
    {
        return rows!.AsArray().Select(row => (string?)row!["note"]);
    }
}
