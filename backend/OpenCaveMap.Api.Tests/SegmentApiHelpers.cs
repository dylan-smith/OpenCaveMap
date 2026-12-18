using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;

namespace OpenCaveMap.Api.Tests;

// What the segment tests that go over HTTP share: requests to send, and ways to read and check what comes back.
internal static class SegmentApiHelpers
{
    // Two stations and one shot, all valid.
    public static JsonObject ValidSegmentBody()
    {
        return new JsonObject
        {
            ["surveyDate"] = "2026-11-21",
            ["unitSystem"] = "metric",
            ["name"] = "Main line",
            ["note"] = "Good visibility",
            ["stations"] = new JsonArray(
                new JsonObject { ["id"] = null, ["openWater"] = false, ["stationType"] = "none", ["depth"] = 3, ["note"] = null },
                new JsonObject { ["id"] = null, ["openWater"] = false, ["stationType"] = "none", ["depth"] = 12.5, ["note"] = null }),
            ["shots"] = new JsonArray(
                new JsonObject { ["id"] = null, ["distance"] = 30, ["azimuth"] = 45, ["type"] = "permanent", ["note"] = null }),
        };
    }

    // Sets a field by its path in the request, such as "stations[1].depth".
    public static void SetField(JsonObject body, string path, JsonNode? value)
    {
        var (parent, name) = Resolve(body, path);
        parent[name] = value;
    }

    public static JsonNode? GetField(JsonNode body, string path)
    {
        var (parent, name) = Resolve(body, path);
        return parent[name];
    }

    public static (JsonNode Parent, string Name) Resolve(JsonNode body, string path)
    {
        var parts = path.Split('.');
        var parent = body;
        foreach (var part in parts[..^1])
        {
            var open = part.IndexOf('[', StringComparison.Ordinal);
            parent = parent[part[..open]]![int.Parse(part[(open + 1)..^1], System.Globalization.CultureInfo.InvariantCulture)]!;
        }

        return (parent, parts[^1]);
    }

    public static async Task AssertValidationErrorsAsync(HttpResponseMessage response, Dictionary<string, string[]> expected)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ValidationProblem>();
        Assert.Equal(
            expected.OrderBy(error => error.Key, StringComparer.Ordinal),
            problem!.Errors.OrderBy(error => error.Key, StringComparer.Ordinal));
    }

    public static async Task<JsonNode> CreateSegmentAsync(
        HttpClient client,
        int projectId,
        string? surveyDate,
        string? name = null,
        decimal[]? distances = null,
        string unitSystem = "metric")
    {
        distances ??= [5];
        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", new
        {
            surveyDate,
            unitSystem,
            name,
            stations = Enumerable.Range(0, distances.Length + 1).Select(_ => new { depth = 10, openWater = false, stationType = "none" }),
            shots = distances.Select(distance => new { distance, azimuth = 90, type = "permanent" }),
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonNode>())!;
    }

    public static async Task<JsonNode> PostCreatedAsync(HttpClient client, string url, JsonNode body)
    {
        var response = await client.PostAsJsonAsync(url, body);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonNode>())!;
    }

    public static async Task<JsonNode> PutJsonAsync(HttpClient client, string url, JsonNode body)
    {
        var response = await client.PutAsJsonAsync(url, body);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonNode>())!;
    }

    // The total length of the project's only segment, as listed.
    public static async Task<decimal> TotalLengthAsync(HttpClient client, int projectId)
    {
        var segments = await GetJsonAsync(client, $"/api/projects/{projectId}/segments");
        return (decimal)Assert.Single(segments.AsArray())!["totalLength"]!;
    }

    public static IEnumerable<decimal> Distances(JsonNode segment)
    {
        return segment["shots"]!.AsArray().Select(row => (decimal)row!["distance"]!);
    }

    // A decimal can't be written in a test's attribute.
    public static decimal Number(string text)
    {
        return decimal.Parse(text, System.Globalization.CultureInfo.InvariantCulture);
    }

    public static IEnumerable<decimal> Depths(JsonNode segment)
    {
        return segment["stations"]!.AsArray().Select(row => (decimal)row!["depth"]!);
    }

    public static IEnumerable<int> Ids(JsonNode? rows)
    {
        return rows!.AsArray().Select(row => (int)row!["id"]!);
    }

    public static async Task<int> CreateProjectAsync(HttpClient client)
    {
        var response = await client.PostAsJsonAsync("/api/projects", new { name = $"Cave {Guid.NewGuid()}" });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var project = await response.Content.ReadFromJsonAsync<JsonObject>();
        return (int)project!["id"]!;
    }

    public static async Task SetUnitSystemAsync(HttpClient client, int projectId, string unitSystem)
    {
        var project = await GetJsonAsync(client, $"/api/projects/{projectId}");
        var response = await client.PutAsJsonAsync($"/api/projects/{projectId}", new { name = (string?)project["name"], unitSystem });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    public static async Task<JsonNode> GetJsonAsync(HttpClient client, string url)
    {
        var response = await client.GetAsync(url);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonNode>())!;
    }

    public sealed record ValidationProblem(string Title, Dictionary<string, string[]> Errors);

    // Compares the whole JSON document, so a missing, extra or renamed field fails the test.
    public static void AssertJson(string expected, JsonNode? actual)
    {
        Assert.True(
            JsonNode.DeepEquals(JsonNode.Parse(expected), actual),
            $"Expected {JsonNode.Parse(expected)!.ToJsonString()}{Environment.NewLine}but got {actual?.ToJsonString()}");
    }
}
