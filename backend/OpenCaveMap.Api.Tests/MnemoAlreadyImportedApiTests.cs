using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using static OpenCaveMap.Api.Tests.MnemoApiHelpers;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// Which of a file's recordings are listed as already imported into the project, over HTTP. What makes two recordings
// the same is in RecordingFingerprintsTests.
public class MnemoAlreadyImportedApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    // The excerpt's B03 is at position 1.
    [Fact]
    public async Task List_MarksARecordingImportedIntoTheProject_AndNotInAnotherProject()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var otherProjectId = await CreateProjectAsync(client);
        await CreateSegmentAsync(client, projectId, "2026-03-06", "B01");

        await ImportOkAsync(client, projectId, 1);

        Assert.Equal([false, true, false], await AlreadyImportedAsync(client, projectId));
        Assert.Equal([false, false, false], await AlreadyImportedAsync(client, otherProjectId));
    }

    // Importing a recording again is allowed, and makes a second segment. The mark stays while either segment does,
    // however it has been edited.
    [Fact]
    public async Task List_KeepsTheMarkWhileASegmentFromTheRecordingRemains_EvenEdited()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var first = await ImportOkAsync(client, projectId, 1);
        var second = await ImportOkAsync(client, projectId, 1);
        Assert.Equal([1, 2], new[] { first, second }.Select(segment => (int)segment["number"]!));

        var url = $"/api/projects/{projectId}/segments/{first["id"]}";
        var edited = await GetJsonAsync(client, url);
        edited["name"] = "Renamed";
        edited["stations"]![0]!["depth"] = 1.5m;
        await PutJsonAsync(client, url, edited);
        await DeleteOkAsync(client, $"/api/projects/{projectId}/segments/{second["id"]}");

        Assert.Equal([false, true, false], await AlreadyImportedAsync(client, projectId));

        await DeleteOkAsync(client, url);

        Assert.Equal([false, false, false], await AlreadyImportedAsync(client, projectId));
    }

    private static async Task<JsonNode> ImportOkAsync(HttpClient client, int projectId, int position)
    {
        var response = await ImportAsync(client, projectId, Excerpt, (position, "2026-03-06"));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return Assert.Single((await response.Content.ReadFromJsonAsync<JsonNode>())!.AsArray())!;
    }

    private static async Task DeleteOkAsync(HttpClient client, string url)
    {
        var response = await client.DeleteAsync(url);
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    private static async Task<IEnumerable<bool>> AlreadyImportedAsync(HttpClient client, int projectId)
    {
        var response = await ListAsync(client, projectId, Excerpt);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var recordings = (await response.Content.ReadFromJsonAsync<JsonNode>())!.AsArray();
        return [.. recordings.Select(recording => (bool)recording!["alreadyImported"]!)];
    }
}
