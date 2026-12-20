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
    public async Task Get_GivesEachSegmentAGroupOfItsOwn_InNumberOrder_WithPositionsAndLengthsInMetresUnrounded()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var url = $"/api/projects/{projectId}/segments";
        var first = ValidSegmentBody();
        first["stations"]![0]!["openWater"] = true;
        first["stations"]![1]!["stationType"] = "endOfLine";
        first["stations"]![0]!["depth"] = 10;
        first["stations"]![1]!["depth"] = 13;
        first["shots"]![0]!["distance"] = 5;
        first["shots"]![0]!["azimuth"] = 0;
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
            ["note"] = null,
        });
        var one = await PostCreatedAsync(client, url, first);
        var second = ValidSegmentBody();
        second["name"] = null;
        second["shots"]![0]!["azimuth"] = 0;
        second["stations"]![1]!["stationType"] = "t";
        var two = await PostCreatedAsync(client, url, second);
        // The project map is in metres whatever the project's unit system.
        await SetUnitSystemAsync(client, projectId, "imperial");

        var map = await GetJsonAsync(client, $"/api/projects/{projectId}/map");

        // A 5 m shot down 3 m is 4 m long seen from above, and a 30 m shot down 9.5 m is about 28.46 m, unrounded. Both head
        // north, as sines and cosines of other azimuths differ in their last digit between platforms.
        var stations = (JsonNode segment) => segment["stations"]!.AsArray();
        var shots = (JsonNode segment) => segment["shots"]!.AsArray();
        AssertJson(
            $$"""
            {
              "groups": [
                { "segments": [ {
                  "id": {{one["id"]}}, "number": 1, "name": "Main line",
                  "stations": [
                    { "id": {{stations(one)[0]!["id"]}}, "depth": 10, "openWater": true, "stationType": "none", "east": 0, "north": 0 },
                    { "id": {{stations(one)[1]!["id"]}}, "depth": 13, "openWater": false, "stationType": "endOfLine", "east": 0, "north": 4 }
                  ],
                  "shots": [ {
                    "id": {{shots(one)[0]!["id"]}}, "distance": 5, "azimuth": 0, "type": "jump",
                    "lineMarkers": [
                      { "id": {{shots(one)[0]!["lineMarkers"]![0]!["id"]}}, "position": 0.5, "type": "arrow", "direction": "towardsTo", "color": "white", "note": "Exit" }
                    ],
                    "unsurveyedLines": [
                      { "id": {{shots(one)[0]!["unsurveyedLines"]![0]!["id"]}}, "position": 0.25, "offsetDistance": 2, "offsetDirection": 90, "direction": 0 }
                    ]
                  } ]
                } ] },
                { "segments": [ {
                  "id": {{two["id"]}}, "number": 2, "name": null,
                  "stations": [
                    { "id": {{stations(two)[0]!["id"]}}, "depth": 3, "openWater": false, "stationType": "none", "east": 0, "north": 0 },
                    { "id": {{stations(two)[1]!["id"]}}, "depth": 12.5, "openWater": false, "stationType": "t", "east": 0, "north": 28.45610655026439 }
                  ],
                  "shots": [ {
                    "id": {{shots(two)[0]!["id"]}}, "distance": 30, "azimuth": 0, "type": "permanent", "lineMarkers": [], "unsurveyedLines": []
                  } ]
                } ] }
              ],
              "connections": []
            }
            """,
            map);
    }

    [Fact]
    public async Task Get_HasNoGroups_ForAProjectWithNoSegments()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);

        AssertJson("""{ "groups": [], "connections": [] }""", await GetJsonAsync(client, $"/api/projects/{projectId}/map"));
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
