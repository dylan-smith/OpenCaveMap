using System.Net;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// Reading a project's project map, and who can reach it, over HTTP. How the stations' positions are worked out is in
// StationPositionsTests, and across a group in GroupPositionsTests. The map of connected segments is in
// ConnectionsApiTests.
public class ProjectMapApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    [Fact]
    public async Task Get_GivesEachSegmentAGroupOfItsOwn_InNumberOrder_WithLengthsInMetres_AndReadingsInTheProjectsUnitSystem_Unrounded()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var url = $"/api/projects/{projectId}/segments";
        var first = ValidSegmentBody();
        first["stations"]![0]!["openWater"] = true;
        first["stations"]![1]!["stationType"] = "endOfLine";
        first["stations"]![0]!["depth"] = 10;
        first["stations"]![0]!["note"] = "Tie-off";
        first["stations"]![1]!["depth"] = 13;
        first["shots"]![0]!["distance"] = 5;
        first["shots"]![0]!["azimuth"] = 0;
        first["shots"]![0]!["note"] = "Restriction";
        first["shots"]![0]!["type"] = "jump";
        first["shots"]![0]!["lineMarkers"] = new JsonArray(new JsonObject
        {
            ["position"] = 0.5,
            ["type"] = "arrow",
            ["direction"] = "towardsTo",
            ["color"] = "white",
            ["note"] = "Exit",
        });
        first["shots"]![0]!["unsurveyedLines"] = new JsonArray(new JsonObject
        {
            ["position"] = 0.25,
            ["offsetDistance"] = 2,
            ["offsetDirection"] = 90,
            ["direction"] = 0,
            ["note"] = "Gold line",
        });
        var one = await PostCreatedAsync(client, url, first);
        var second = ValidSegmentBody();
        second["name"] = null;
        second["note"] = null;
        second["surveyDate"] = null;
        second["shots"]![0]!["azimuth"] = 0;
        second["stations"]![1]!["stationType"] = "t";
        var two = await PostCreatedAsync(client, url, second);
        // The project map is drawn in metres whatever the project's unit system, and its readings are in feet.
        await SetUnitSystemAsync(client, projectId, "imperial");

        var map = await GetJsonAsync(client, $"/api/projects/{projectId}/map");

        // A 5 m shot down 3 m is 4 m long seen from above, and a 30 m shot down 9.5 m is about 28.46 m, unrounded. Both head
        // north, as sines and cosines of other azimuths differ in their last digit between platforms.
        var stations = (JsonNode segment) => segment["stations"]!.AsArray();
        var shots = (JsonNode segment) => segment["shots"]!.AsArray();
        AssertJson(
            $$"""
            {
              "unitSystem": "imperial",
              "groups": [
                { "segments": [ {
                  "id": {{one["id"]}}, "number": 1, "surveyDate": "2026-11-21", "name": "Main line", "note": "Good visibility",
                  "stations": [
                    { "id": {{stations(one)[0]!["id"]}}, "depth": 10, "depthReading": 32.808398950131233595800524934, "note": "Tie-off", "openWater": true, "stationType": "none", "combinedMarks": { "openWater": true, "stationType": "none" }, "east": 0, "north": 0 },
                    { "id": {{stations(one)[1]!["id"]}}, "depth": 13, "depthReading": 42.650918635170603674540682415, "note": null, "openWater": false, "stationType": "endOfLine", "combinedMarks": { "openWater": false, "stationType": "endOfLine" }, "east": 0, "north": 4 }
                  ],
                  "shots": [ {
                    "id": {{shots(one)[0]!["id"]}}, "distance": 5, "distanceReading": 16.404199475065616797900262467, "azimuth": 0, "type": "jump", "note": "Restriction",
                    "lineMarkers": [
                      { "id": {{shots(one)[0]!["lineMarkers"]![0]!["id"]}}, "position": 0.5, "type": "arrow", "direction": "towardsTo", "color": "white", "note": "Exit" }
                    ],
                    "unsurveyedLines": [
                      { "id": {{shots(one)[0]!["unsurveyedLines"]![0]!["id"]}}, "position": 0.25, "offsetDistance": 2, "offsetDirection": 90, "direction": 0, "note": "Gold line" }
                    ]
                  } ]
                } ] },
                { "segments": [ {
                  "id": {{two["id"]}}, "number": 2, "surveyDate": null, "name": null, "note": null,
                  "stations": [
                    { "id": {{stations(two)[0]!["id"]}}, "depth": 3, "depthReading": 9.842519685039370078740157480, "note": null, "openWater": false, "stationType": "none", "combinedMarks": { "openWater": false, "stationType": "none" }, "east": 0, "north": 0 },
                    { "id": {{stations(two)[1]!["id"]}}, "depth": 12.5, "depthReading": 41.010498687664041994750656168, "note": null, "openWater": false, "stationType": "t", "combinedMarks": { "openWater": false, "stationType": "t" }, "east": 0, "north": 28.45610655026439 }
                  ],
                  "shots": [ {
                    "id": {{shots(two)[0]!["id"]}}, "distance": 30, "distanceReading": 98.42519685039370078740157480, "azimuth": 0, "type": "permanent", "note": null, "lineMarkers": [], "unsurveyedLines": []
                  } ]
                } ] }
              ],
              "connections": []
            }
            """,
            map);
    }

    [Fact]
    public async Task Get_GivesReadingsInMetres_ForAMetricProject()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        await PostCreatedAsync(client, $"/api/projects/{projectId}/segments", ValidSegmentBody());

        var map = await GetJsonAsync(client, $"/api/projects/{projectId}/map");

        Assert.Equal("metric", (string?)map["unitSystem"]);
        var segment = map["groups"]![0]!["segments"]![0]!;
        Assert.Equal([3m, 12.5m], segment["stations"]!.AsArray().Select(station => (decimal)station!["depthReading"]!));
        Assert.Equal(30m, (decimal)segment["shots"]![0]!["distanceReading"]!);
    }

    [Fact]
    public async Task Get_HasNoGroups_ForAProjectWithNoSegments()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);

        AssertJson("""{ "unitSystem": "metric", "groups": [], "connections": [] }""", await GetJsonAsync(client, $"/api/projects/{projectId}/map"));
    }

    [Fact]
    public async Task Get_IsNotFound_ForAnotherUsersProject_OrAnUnknownOne()
    {
        using var alice = TestApi.SignInAsNewUser(webFactory, "Alice");
        using var bob = TestApi.SignInAsNewUser(webFactory, "Bob");
        var projectId = await CreateProjectAsync(alice);
        await CreateSegmentAsync(alice, projectId, "2026-11-21");

        Assert.Equal(HttpStatusCode.NotFound, (await bob.GetAsync($"/api/projects/{projectId}/map")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await alice.GetAsync("/api/projects/999999/map")).StatusCode);
    }
}
