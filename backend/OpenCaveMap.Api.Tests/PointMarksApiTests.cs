using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using static OpenCaveMap.Api.Tests.ConnectionApiHelpers;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// Setting the marks of a point on the project map, and who can, over HTTP.
public class PointMarksApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    // Station 1.1 is connected to 2.0, and 2.0 to 3.1, so the three are one point, and station 1.1 is connected to 3.1
    // only through 2.0. Station 3.1 disagrees with the others before.
    [Fact]
    public async Task Set_WritesBothMarksToEveryStationAtThePoint_ThroughAChainOfConnections_AndToNoOther()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var one = await CreateSegmentAsync(client, projectId, "2026-11-21");
        var two = await CreateSegmentAsync(client, projectId, "2026-11-22");
        var body = ValidSegmentBody();
        body["stations"]![0]!["openWater"] = true;
        body["stations"]![1]!["stationType"] = "endOfLine";
        var three = await PostCreatedAsync(client, $"/api/projects/{projectId}/segments", body);
        await ConnectAsync(client, projectId, StationId(one, 1), StationId(two, 0));
        await ConnectAsync(client, projectId, StationId(two, 0), StationId(three, 1));

        var response = await PutMarksAsync(client, projectId, StationId(one, 1), openWater: true, "t");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(["none", "open t"], await MarksAsync(client, projectId, one));
        Assert.Equal(["open t", "none"], await MarksAsync(client, projectId, two));
        Assert.Equal(["open none", "open t"], await MarksAsync(client, projectId, three));
    }

    [Fact]
    public async Task Set_RefusesAStationOfAnotherProject_KeyedToTheStation_AndChangesNothing()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var otherProjectId = await CreateProjectAsync(client);
        await CreateSegmentAsync(client, projectId, "2026-11-21");
        var other = await CreateSegmentAsync(client, otherProjectId, "2026-11-22");

        var response = await PutMarksAsync(client, projectId, StationId(other, 0), openWater: true, "t");

        await AssertValidationErrorsAsync(response, new() { ["stationId"] = ["That station isn't in this project."] });
        Assert.Equal(["none", "none"], await MarksAsync(client, otherProjectId, other));
    }

    [Fact]
    public async Task Set_RequiresTheStationAndBothMarks()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);

        var response = await client.PutAsJsonAsync($"/api/projects/{projectId}/point-marks", new { });

        await AssertValidationErrorsAsync(response, new()
        {
            ["stationId"] = ["Station is required."],
            ["openWater"] = ["Open water is required."],
            ["stationType"] = ["Station type is required."],
        });
    }

    [Fact]
    public async Task Set_IsNotFound_ForAnotherUsersProject_AndChangesNothing()
    {
        using var alice = TestApi.SignInAsNewUser(webFactory, "Alice");
        using var bob = TestApi.SignInAsNewUser(webFactory, "Bob");
        var projectId = await CreateProjectAsync(alice);
        var segment = await CreateSegmentAsync(alice, projectId, "2026-11-21");

        var response = await PutMarksAsync(bob, projectId, StationId(segment, 0), openWater: true, "t");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(["none", "none"], await MarksAsync(alice, projectId, segment));
    }

    private static Task<HttpResponseMessage> PutMarksAsync(
        HttpClient client, int projectId, int stationId, bool openWater, string stationType)
    {
        return client.PutAsJsonAsync(
            $"/api/projects/{projectId}/point-marks", new { stationId, openWater, stationType });
    }

    // The marks stored with each station of a segment, as its own page reads them: its type, after "open" in open water.
    private static async Task<IEnumerable<string>> MarksAsync(HttpClient client, int projectId, JsonNode segment)
    {
        var saved = await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{segment["id"]}");
        return saved["stations"]!.AsArray().Select(station =>
            ((bool)station!["openWater"]! ? "open " : "") + (string)station["stationType"]!);
    }
}
