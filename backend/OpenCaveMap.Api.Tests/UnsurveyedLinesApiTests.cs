using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// The unsurveyed lines off a segment's shots, saved and replaced with the segment, over HTTP. The contract's rules for
// them are rows in SegmentValidationApiTests.
public class UnsurveyedLinesApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    // The first is a T, starting on the shot's first station, and the second is opposite its last, at the ends of
    // every range.
    [Fact]
    public async Task Create_SavesEachShotsUnsurveyedLines_WhichAreReadBack_AndNotListed()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var body = ValidSegmentBody();
        body["shots"]![0]!["unsurveyedLines"] = new JsonArray(
            UnsurveyedLine(null, 0, 0, 0, 0, "  Red line  "),
            UnsurveyedLine(null, 1, 12.75, 360, 360, "   "));

        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", body);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = (await response.Content.ReadFromJsonAsync<JsonNode>())!;
        var ids = Ids(created["shots"]![0]!["unsurveyedLines"]).ToList();
        var expected =
            $$"""
            [
              { "id": {{ids[0]}}, "position": 0, "offsetDistance": 0, "offsetDirection": 0, "direction": 0, "note": "Red line" },
              { "id": {{ids[1]}}, "position": 1, "offsetDistance": 12.75, "offsetDirection": 360, "direction": 360, "note": null }
            ]
            """;
        AssertJson(expected, created["shots"]![0]!["unsurveyedLines"]);
        var read = await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{created["id"]}");
        AssertJson(expected, read["shots"]![0]!["unsurveyedLines"]);
        var listed = Assert.Single((await GetJsonAsync(client, $"/api/projects/{projectId}/segments")).AsArray())!;
        Assert.DoesNotContain("unsurveyedLines", listed.ToJsonString(), StringComparison.Ordinal);
    }

    // Sent in feet to a metric project, and read back in metres, then in feet once the project is imperial.
    [Fact]
    public async Task UnsurveyedLinesOffsetDistance_IsConvertedBetweenUnitSystems()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var body = ValidSegmentBody();
        body["unitSystem"] = "imperial";
        body["shots"]![0]!["unsurveyedLines"] = new JsonArray(UnsurveyedLine(null, 0.5, 10, 90, 45, null));

        var created = await PostCreatedAsync(client, projectId, body);

        Assert.Equal(3.048, OffsetDistance(created), 9);
        await SetUnitSystemAsync(client, projectId, "imperial");
        var read = await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{created["id"]}");
        Assert.Equal(10, OffsetDistance(read), 9);
    }

    // Shot 1 has two unsurveyed lines and shot 2 one. The replacement changes the first, leaves out the second, moves
    // shot 2's to shot 3, which is new, and adds one to shot 1.
    [Fact]
    public async Task Replace_UpdatesAddsRemovesAndMovesUnsurveyedLines_KeepingTheirIdentities()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateWithUnsurveyedLinesAsync(client, projectId);
        var url = $"/api/projects/{projectId}/segments/{segment["id"]}";
        var (first, second, moved) = (UnsurveyedLineId(segment, 0, 0), UnsurveyedLineId(segment, 0, 1), UnsurveyedLineId(segment, 1, 0));
        var body = segment.DeepClone();
        body["stations"]!.AsArray().Add(new JsonObject { ["id"] = null, ["openWater"] = false, ["depth"] = 10, ["note"] = null });
        body["shots"]!.AsArray().Add(new JsonObject
        {
            ["id"] = null,
            ["distance"] = 4,
            ["azimuth"] = 0,
            ["type"] = "permanent",
            ["note"] = null,
            ["lineMarkers"] = new JsonArray(),
            ["unsurveyedLines"] = new JsonArray(UnsurveyedLine(moved, 0.9, 2, 270, 300, null)),
        });
        body["shots"]![1]!["unsurveyedLines"] = new JsonArray();
        body["shots"]![0]!["unsurveyedLines"] = new JsonArray(
            UnsurveyedLine(first, 0.75, 4.5, 180, 135, "Tight"),
            UnsurveyedLine(null, 0, 0, 0, 10, null));

        var saved = await PutJsonAsync(client, url, body);

        var added = UnsurveyedLineId(saved, 0, 1);
        Assert.NotEqual(second, added);
        AssertJson(
            $$"""
            [
              [
                { "id": {{first}}, "position": 0.75, "offsetDistance": 4.5, "offsetDirection": 180, "direction": 135, "note": "Tight" },
                { "id": {{added}}, "position": 0, "offsetDistance": 0, "offsetDirection": 0, "direction": 10, "note": null }
              ],
              [],
              [{ "id": {{moved}}, "position": 0.9, "offsetDistance": 2, "offsetDirection": 270, "direction": 300, "note": null }]
            ]
            """,
            UnsurveyedLines(saved));
        AssertJson(UnsurveyedLines(saved).ToJsonString(), UnsurveyedLines(await GetJsonAsync(client, url)));
    }

    // An unsurveyed line of another segment, the user's own or another user's, can't be moved into this one.
    [Fact]
    public async Task Replace_RejectsUnsurveyedLinesOfAnotherSegment_AndChangesNothing()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        using var otherUser = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateWithUnsurveyedLinesAsync(client, projectId);
        var own = await CreateWithUnsurveyedLinesAsync(client, projectId);
        var others = await CreateWithUnsurveyedLinesAsync(otherUser, await CreateProjectAsync(otherUser));
        var url = $"/api/projects/{projectId}/segments/{segment["id"]}";
        var body = segment.DeepClone();
        body["shots"]![0]!["unsurveyedLines"]![1]!["id"] = UnsurveyedLineId(own, 0, 0);
        body["shots"]![1]!["unsurveyedLines"]![0]!["id"] = UnsurveyedLineId(others, 0, 0);

        var response = await client.PutAsJsonAsync(url, body);

        await AssertValidationErrorsAsync(response, new()
        {
            ["shots[0].unsurveyedLines[1].id"] = ["This unsurveyed line isn't part of the segment."],
            ["shots[1].unsurveyedLines[0].id"] = ["This unsurveyed line isn't part of the segment."],
        });
        AssertJson(segment.ToJsonString(), await GetJsonAsync(client, url));
    }

    // Shot 1 has two unsurveyed lines and shot 2 one.
    private static async Task<JsonNode> CreateWithUnsurveyedLinesAsync(HttpClient client, int projectId)
    {
        return await PostCreatedAsync(client, projectId, new JsonObject
        {
            ["surveyDate"] = "2026-11-21",
            ["unitSystem"] = "metric",
            ["stations"] = new JsonArray([.. Enumerable.Range(0, 3).Select(_ => new JsonObject { ["openWater"] = false, ["depth"] = 10 })]),
            ["shots"] = new JsonArray([.. Enumerable.Range(0, 2).Select(index => new JsonObject
            {
                ["distance"] = 5 + index,
                ["azimuth"] = 90,
                ["type"] = "permanent",
                ["unsurveyedLines"] = index == 0
                    ? new JsonArray(UnsurveyedLine(null, 0.2, 3, 0, 20, null), UnsurveyedLine(null, 0.6, 1.5, 180, 200, "Goes down"))
                    : new JsonArray(UnsurveyedLine(null, 0.4, 2, 0, 45, null)),
            })]),
        });
    }

    private static async Task<JsonNode> PostCreatedAsync(HttpClient client, int projectId, JsonObject body)
    {
        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", body);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonNode>())!;
    }

    private static JsonObject UnsurveyedLine(
        int? id, double position, double offsetDistance, double offsetDirection, double direction, string? note)
    {
        return new JsonObject
        {
            ["id"] = id,
            ["position"] = position,
            ["offsetDistance"] = offsetDistance,
            ["offsetDirection"] = offsetDirection,
            ["direction"] = direction,
            ["note"] = note,
        };
    }

    private static int UnsurveyedLineId(JsonNode segment, int shot, int unsurveyedLine)
    {
        return (int)segment["shots"]![shot]!["unsurveyedLines"]![unsurveyedLine]!["id"]!;
    }

    private static double OffsetDistance(JsonNode segment)
    {
        return (double)segment["shots"]![0]!["unsurveyedLines"]![0]!["offsetDistance"]!;
    }

    // Each shot's unsurveyed lines, in order along the segment.
    private static JsonArray UnsurveyedLines(JsonNode segment)
    {
        return new JsonArray([.. segment["shots"]!.AsArray().Select(shot => shot!["unsurveyedLines"]!.DeepClone())]);
    }
}
