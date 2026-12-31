using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using OpenCaveMap.Api.Connections;
using static OpenCaveMap.Api.Tests.ConnectionApiHelpers;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// Connecting two segments' stations, and who can, over HTTP. The no-loop rule's cases are in ConnectionValidatorTests,
// how a group's positions are worked out in GroupPositionsTests, and the rule for combining marks in CombinedMarksTests.
public class ConnectionsApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    // Segment 1's stations lie 0, 5 and 11 m east of its first, and segment 2's 0 and 4 m east of its first. Connected
    // at segment 1's second station, segment 2 starts 5 m east of the group's origin.
    [Fact]
    public async Task Create_ConnectsTheStations_SoTheProjectMapPlacesBothSegmentsInOneGroup()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var one = await CreateSegmentAsync(client, projectId, "2026-11-21", distances: [5, 6]);
        var two = await CreateSegmentAsync(client, projectId, "2026-11-22", distances: [4]);

        // Sent the other way round, it is stored with the lower id first, as a connection has no direction.
        var response = await PostConnectionAsync(client, projectId, StationId(two, 0), StationId(one, 1));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = (await response.Content.ReadFromJsonAsync<JsonNode>())!;
        var connection = $$"""{ "id": {{created["id"]}}, "stationId": {{StationId(one, 1)}}, "otherStationId": {{StationId(two, 0)}} }""";
        AssertJson(connection, created);
        var map = await GetJsonAsync(client, $"/api/projects/{projectId}/map");
        AssertJson($"[{connection}]", map["connections"]);
        var group = Assert.Single(map["groups"]!.AsArray())!["segments"]!.AsArray();
        Assert.Equal([1, 2], group.Select(segment => (int)segment!["number"]!));
        Assert.Equal(
            [[0d, 5d, 11d], [5d, 9d]],
            group.Select(segment => segment!["stations"]!.AsArray().Select(station => (double)station!["east"]!).ToArray()));
        Assert.All(
            group.SelectMany(segment => segment!["stations"]!.AsArray()),
            station => Assert.Equal(0d, (double)station!["north"]!, 1e-9));
    }

    // Segment 1's second station is connected to segment 2's first, and that to segment 3's first, which is the only one
    // of the three that is a T.
    [Fact]
    public async Task Connecting_AndRemovingAConnection_ChangeAPointsCombinedMarks_AndNoStationsOwn()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var url = $"/api/projects/{projectId}/segments";
        var one = await PostCreatedAsync(client, url, SegmentWithMarks(station: 1, openWater: false, "endOfLine"));
        var two = await PostCreatedAsync(client, url, SegmentWithMarks(station: 0, openWater: true, "none"));
        var three = await PostCreatedAsync(client, url, SegmentWithMarks(station: 0, openWater: false, "t"));
        int[] point = [StationId(one, 1), StationId(two, 0), StationId(three, 0)];

        await ConnectAsync(client, projectId, point[0], point[1]);
        var last = await ConnectAsync(client, projectId, point[1], point[2]);

        Assert.Equal(
            ["False endOfLine in True t", "True none in True t", "False t in True t"],
            await MarksAsync(client, projectId, point));

        await client.DeleteAsync($"/api/projects/{projectId}/connections/{last["id"]}");

        Assert.Equal(
            ["False endOfLine in True endOfLine", "True none in True endOfLine", "False t in False t"],
            await MarksAsync(client, projectId, point));
    }

    [Fact]
    public async Task Create_RefusesAConnectionThatWouldCloseALoop_KeyedToTheOtherStation_AndSavesNothing()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var one = await CreateSegmentAsync(client, projectId, "2026-11-21", distances: [5, 6]);
        var two = await CreateSegmentAsync(client, projectId, "2026-11-22", distances: [4]);
        var first = await ConnectAsync(client, projectId, StationId(one, 1), StationId(two, 0));

        var response = await PostConnectionAsync(client, projectId, StationId(one, 2), StationId(two, 1));

        await AssertValidationErrorsAsync(response, new() { ["otherStationId"] = [ConnectionValidator.LoopMessage] });
        AssertJson($"[{first.ToJsonString()}]", await ConnectionsAsync(client, projectId));
    }

    // The stations the controller looks up are the project's own, so one in another of the user's projects isn't found.
    [Fact]
    public async Task Create_RefusesAStationOfAnotherProject_KeyedToItsField_AndSavesNothing()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var otherProjectId = await CreateProjectAsync(client);
        var one = await CreateSegmentAsync(client, projectId, "2026-11-21");
        var other = await CreateSegmentAsync(client, otherProjectId, "2026-11-22");

        var response = await PostConnectionAsync(client, projectId, StationId(one, 0), StationId(other, 0));

        await AssertValidationErrorsAsync(
            response, new() { ["otherStationId"] = ["That station isn't in this project."] });
        Assert.Empty(await ConnectionsAsync(client, projectId));
        Assert.Empty(await ConnectionsAsync(client, otherProjectId));
    }

    [Fact]
    public async Task Create_RequiresBothStations()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);

        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/connections", new { });

        await AssertValidationErrorsAsync(response, new()
        {
            ["stationId"] = ["Station is required."],
            ["otherStationId"] = ["Other station is required."],
        });
    }

    [Fact]
    public async Task Create_IsNotFound_ForAnotherUsersProject_OrAnUnknownOne()
    {
        using var alice = TestApi.SignInAsNewUser(webFactory, "Alice");
        using var bob = TestApi.SignInAsNewUser(webFactory, "Bob");
        var projectId = await CreateProjectAsync(alice);
        var one = await CreateSegmentAsync(alice, projectId, "2026-11-21");
        var two = await CreateSegmentAsync(alice, projectId, "2026-11-22");

        var response = await PostConnectionAsync(bob, projectId, StationId(one, 0), StationId(two, 0));

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(
            HttpStatusCode.NotFound,
            (await PostConnectionAsync(alice, 999999, StationId(one, 0), StationId(two, 0))).StatusCode);
        Assert.Empty(await ConnectionsAsync(alice, projectId));
    }

    // Segments 2 and 3 both start at segment 1's second station. Removing one connection leaves the other, and segment
    // 3 is again a group of its own.
    [Fact]
    public async Task Delete_RemovesThatConnectionOnly_SoItsSegmentIsAGroupOfItsOwnAgain()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var one = await CreateSegmentAsync(client, projectId, "2026-11-21", distances: [5, 6]);
        var two = await CreateSegmentAsync(client, projectId, "2026-11-22", distances: [4]);
        var three = await CreateSegmentAsync(client, projectId, "2026-11-23", distances: [3]);
        var kept = await ConnectAsync(client, projectId, StationId(one, 1), StationId(two, 0));
        var removed = await ConnectAsync(client, projectId, StationId(one, 1), StationId(three, 0));

        var response = await client.DeleteAsync($"/api/projects/{projectId}/connections/{removed["id"]}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var map = await GetJsonAsync(client, $"/api/projects/{projectId}/map");
        AssertJson($"[{kept.ToJsonString()}]", map["connections"]);
        Assert.Equal(
            [[1, 2], [3]],
            map["groups"]!.AsArray().Select(group => group!["segments"]!.AsArray().Select(segment => (int)segment!["number"]!).ToArray()));
    }

    [Fact]
    public async Task Delete_IsNotFound_ForAnotherUsersProject_OrAConnectionOfAnotherProject()
    {
        using var alice = TestApi.SignInAsNewUser(webFactory, "Alice");
        using var bob = TestApi.SignInAsNewUser(webFactory, "Bob");
        var projectId = await CreateProjectAsync(alice);
        var otherProjectId = await CreateProjectAsync(alice);
        var one = await CreateSegmentAsync(alice, projectId, "2026-11-21");
        var two = await CreateSegmentAsync(alice, projectId, "2026-11-22");
        var connection = await ConnectAsync(alice, projectId, StationId(one, 0), StationId(two, 0));

        var response = await bob.DeleteAsync($"/api/projects/{projectId}/connections/{connection["id"]}");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(
            HttpStatusCode.NotFound,
            (await alice.DeleteAsync($"/api/projects/{otherProjectId}/connections/{connection["id"]}")).StatusCode);
        AssertJson($"[{connection.ToJsonString()}]", await ConnectionsAsync(alice, projectId));
    }

    // A valid segment whose station at the position given has the marks given.
    private static JsonObject SegmentWithMarks(int station, bool openWater, string stationType)
    {
        var body = ValidSegmentBody();
        body["stations"]![station]!["openWater"] = openWater;
        body["stations"]![station]!["stationType"] = stationType;
        return body;
    }

    // The marks the project map gives each station, in the order of the ids given: its own, then its point's combined
    // ones, each open water and station type, as "False t in True t".
    private static async Task<string[]> MarksAsync(HttpClient client, int projectId, int[] stationIds)
    {
        var map = await GetJsonAsync(client, $"/api/projects/{projectId}/map");
        var stations = map["groups"]!.AsArray()
            .SelectMany(group => group!["segments"]!.AsArray())
            .SelectMany(segment => segment!["stations"]!.AsArray())
            .ToDictionary(station => (int)station!["id"]!, station => station!);
        static string Marks(JsonNode marks)
        {
            return $"{(bool)marks["openWater"]!} {(string)marks["stationType"]!}";
        }

        return [.. stationIds.Select(id => $"{Marks(stations[id])} in {Marks(stations[id]["combinedMarks"]!)}")];
    }
}
