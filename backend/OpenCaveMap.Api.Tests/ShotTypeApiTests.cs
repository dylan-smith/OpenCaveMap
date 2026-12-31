using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// Setting the type of one shot on the project map, and who can, over HTTP.
public class ShotTypeApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    [Fact]
    public async Task Set_ChangesTheShotsType_AndNothingElseOfItsSegment()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateSegmentAsync(client, projectId, "2026-11-21", distances: [5, 6]);

        var response = await PutTypeAsync(client, projectId, ShotId(segment, 1), "jump");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        segment["shots"]![1]!["type"] = "jump";
        AssertJson(segment.ToJsonString(), await ReadAsync(client, projectId, segment));
    }

    [Fact]
    public async Task Set_RequiresTheType_AndChangesNothing()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateSegmentAsync(client, projectId, "2026-11-21");

        var response = await PutTypeAsync(client, projectId, ShotId(segment, 0), null);

        await AssertValidationErrorsAsync(response, new() { ["type"] = ["Shot type is required."] });
        AssertJson(segment.ToJsonString(), await ReadAsync(client, projectId, segment));
    }

    // Another user's project, and the user's own project without that shot.
    [Fact]
    public async Task Set_IsNotFound_OutsideTheShotsOwnProject_AndChangesNothing()
    {
        using var alice = TestApi.SignInAsNewUser(webFactory, "Alice");
        using var bob = TestApi.SignInAsNewUser(webFactory, "Bob");
        var projectId = await CreateProjectAsync(alice);
        var segment = await CreateSegmentAsync(alice, projectId, "2026-11-21");

        var byBob = await PutTypeAsync(bob, projectId, ShotId(segment, 0), "jump");
        var elsewhere = await PutTypeAsync(alice, await CreateProjectAsync(alice), ShotId(segment, 0), "jump");

        Assert.Equal(HttpStatusCode.NotFound, byBob.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, elsewhere.StatusCode);
        AssertJson(segment.ToJsonString(), await ReadAsync(alice, projectId, segment));
    }

    private static Task<HttpResponseMessage> PutTypeAsync(HttpClient client, int projectId, int shotId, string? type)
    {
        return client.PutAsJsonAsync($"/api/projects/{projectId}/shots/{shotId}/type", new { type });
    }

    private static int ShotId(JsonNode segment, int shot)
    {
        return (int)segment["shots"]![shot]!["id"]!;
    }

    private static Task<JsonNode> ReadAsync(HttpClient client, int projectId, JsonNode segment)
    {
        return GetJsonAsync(client, $"/api/projects/{projectId}/segments/{segment["id"]}");
    }
}
