using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

public static class ConnectionApiHelpers
{
    // The id of a saved segment's station at a position along it.
    public static int StationId(JsonNode segment, int position)
    {
        return (int)segment["stations"]![position]!["id"]!;
    }

    public static async Task<HttpResponseMessage> PostConnectionAsync(
        HttpClient client, int projectId, int stationId, int otherStationId)
    {
        return await client.PostAsJsonAsync($"/api/projects/{projectId}/connections", new { stationId, otherStationId });
    }

    public static async Task<JsonNode> ConnectAsync(HttpClient client, int projectId, int stationId, int otherStationId)
    {
        var response = await PostConnectionAsync(client, projectId, stationId, otherStationId);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonNode>())!;
    }

    // The project's connections, as its project map lists them.
    public static async Task<JsonArray> ConnectionsAsync(HttpClient client, int projectId)
    {
        return (await GetJsonAsync(client, $"/api/projects/{projectId}/map"))["connections"]!.AsArray();
    }
}
