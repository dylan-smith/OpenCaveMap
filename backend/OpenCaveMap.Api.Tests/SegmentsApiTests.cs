using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using static OpenCaveMap.Api.Tests.ConnectionApiHelpers;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// Starting, saving, listing and reading a segment, and who can reach one, over HTTP. What a segment's fields must be is
// in SegmentValidationApiTests, and correcting, deleting and unit systems each have a file of their own.
public class SegmentsApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    [Fact]
    public async Task NewSegment_IsNumberOneWithTwoBlankStationsAndOneBlankShot_ForAProjectsFirstSegment()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);

        var segment = await GetJsonAsync(client, $"/api/projects/{projectId}/segments/new");

        AssertJson(
            """
            {
              "id": null, "number": 1, "surveyDate": null, "name": null, "note": null, "unitSystem": "metric",
              "stations": [
                { "id": null, "depth": null, "note": null, "openWater": false, "stationType": "none", "connections": [] },
                { "id": null, "depth": null, "note": null, "openWater": false, "stationType": "none", "connections": [] }
              ],
              "shots": [
                { "id": null, "distance": null, "azimuth": null, "type": "permanent", "note": null, "lineMarkers": [], "unsurveyedLines": [] }
              ]
            }
            """,
            segment);
    }

    [Fact]
    public async Task Create_ReturnsTheSavedSegment_WithIdsAndReadingsAsStored()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);

        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", new JsonObject
        {
            ["surveyDate"] = "2026-11-21",
            ["unitSystem"] = "metric",
            ["name"] = "  Main line upstream  ",
            ["note"] = "Good visibility",
            ["stations"] = new JsonArray(
                new JsonObject { ["id"] = null, ["openWater"] = true, ["stationType"] = "endOfLine", ["depth"] = 3, ["note"] = "Line arrow" },
                new JsonObject { ["id"] = null, ["openWater"] = false, ["stationType"] = "none", ["depth"] = 12.50m, ["note"] = "   " },
                new JsonObject { ["id"] = null, ["openWater"] = false, ["stationType"] = "t", ["depth"] = 0, ["note"] = null }),
            ["shots"] = new JsonArray(
                new JsonObject { ["id"] = null, ["distance"] = 30.00m, ["azimuth"] = 45, ["type"] = "permanent", ["note"] = "Restriction" },
                new JsonObject { ["id"] = null, ["distance"] = 18.125, ["azimuth"] = 359.5, ["type"] = "jump", ["note"] = null }),
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var segment = (await response.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.True((int)segment["id"]! > 0);
        foreach (var row in segment["stations"]!.AsArray().Concat(segment["shots"]!.AsArray()))
        {
            Assert.True((int)row!["id"]! > 0);
            row.AsObject().Remove("id");
        }

        segment.AsObject().Remove("id");
        AssertJson(
            """
            {
              "number": 1, "surveyDate": "2026-11-21", "name": "Main line upstream", "note": "Good visibility", "unitSystem": "metric",
              "stations": [
                { "depth": 3, "note": "Line arrow", "openWater": true, "stationType": "endOfLine", "connections": [] },
                { "depth": 12.5, "note": null, "openWater": false, "stationType": "none", "connections": [] },
                { "depth": 0, "note": null, "openWater": false, "stationType": "t", "connections": [] }
              ],
              "shots": [
                { "distance": 30, "azimuth": 45, "type": "permanent", "note": "Restriction", "lineMarkers": [], "unsurveyedLines": [] },
                { "distance": 18.125, "azimuth": 359.5, "type": "jump", "note": null, "lineMarkers": [], "unsurveyedLines": [] }
              ]
            }
            """,
            segment);
    }

    [Fact]
    public async Task Create_IssuesNumbersFromOneInCreationOrder_AndTheNextNewSegmentHasNoSurveyDate()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);

        var first = await CreateSegmentAsync(client, projectId, "2026-11-21");
        var second = await CreateSegmentAsync(client, projectId, "2026-03-02");
        var next = await GetJsonAsync(client, $"/api/projects/{projectId}/segments/new");

        Assert.Equal(1, (int)first["number"]!);
        Assert.Equal(2, (int)second["number"]!);
        Assert.Equal(3, (int)next["number"]!);
        Assert.Null(next["surveyDate"]);
    }

    [Fact]
    public async Task List_IsEmpty_ForANewProject()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);

        var segments = await GetJsonAsync(client, $"/api/projects/{projectId}/segments");

        AssertJson("[]", segments);
    }

    [Fact]
    public async Task List_IsHighestNumberFirst_WhateverTheSurveyDatesOrNone_WithStationCountTotalLengthAndReadings()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var first = await CreateSegmentAsync(client, projectId, "2026-03-02", name: "Downstream", distances: [10.004m, 2.5m]);
        var second = await CreateSegmentAsync(client, projectId, surveyDate: null, distances: [30m]);
        var addedLateSurveyedEarly = await CreateSegmentAsync(client, projectId, "2026-02-14", name: "Side passage", distances: [4m, 5m, 6m]);

        var segments = await GetJsonAsync(client, $"/api/projects/{projectId}/segments");

        AssertJson(
            $$"""
            [
              { "id": {{addedLateSurveyedEarly["id"]}}, "number": 3, "name": "Side passage", "surveyDate": "2026-02-14", "stationCount": 4, "totalLength": 15, "unitSystem": "metric",
                "readings": { "stations": [{ "depth": 10, "openWater": false, "stationType": "none" }, { "depth": 10, "openWater": false, "stationType": "none" }, { "depth": 10, "openWater": false, "stationType": "none" }, { "depth": 10, "openWater": false, "stationType": "none" }], "shots": [{ "distance": 4, "azimuth": 90, "type": "permanent" }, { "distance": 5, "azimuth": 90, "type": "permanent" }, { "distance": 6, "azimuth": 90, "type": "permanent" }] } },
              { "id": {{second["id"]}}, "number": 2, "name": null, "surveyDate": null, "stationCount": 2, "totalLength": 30, "unitSystem": "metric",
                "readings": { "stations": [{ "depth": 10, "openWater": false, "stationType": "none" }, { "depth": 10, "openWater": false, "stationType": "none" }], "shots": [{ "distance": 30, "azimuth": 90, "type": "permanent" }] } },
              { "id": {{first["id"]}}, "number": 1, "name": "Downstream", "surveyDate": "2026-03-02", "stationCount": 3, "totalLength": 12.504, "unitSystem": "metric",
                "readings": { "stations": [{ "depth": 10, "openWater": false, "stationType": "none" }, { "depth": 10, "openWater": false, "stationType": "none" }, { "depth": 10, "openWater": false, "stationType": "none" }], "shots": [{ "distance": 10.004, "azimuth": 90, "type": "permanent" }, { "distance": 2.5, "azimuth": 90, "type": "permanent" }] } }
            ]
            """,
            segments);
    }

    // Saved in metres, and listed after the project has switched to feet: 3.048 metres is 10 feet. The station
    // inserted in the middle is stored after the others, so the list must order the readings along the line. The
    // shot added is a jump shot, the station inserted is in open water and the last station is an end of line, so the
    // list gives each shot's type and each station's marks for its thumbnail to draw.
    [Fact]
    public async Task List_GivesEachSegmentsReadings_InOrderAlongTheLineAndInTheProjectsUnitSystem_WithEachShotsTypeAndStationsMarks()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", new JsonObject
        {
            ["surveyDate"] = "2026-11-21",
            ["unitSystem"] = "metric",
            ["stations"] = new JsonArray(
                new JsonObject { ["openWater"] = false, ["stationType"] = "none", ["depth"] = 3.048m, ["note"] = "Line arrow" },
                new JsonObject { ["openWater"] = false, ["stationType"] = "endOfLine", ["depth"] = 6.096m }),
            ["shots"] = new JsonArray(
                new JsonObject { ["distance"] = 9.144m, ["azimuth"] = 359.5m, ["type"] = "permanent", ["note"] = "Restriction" }),
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = (await response.Content.ReadFromJsonAsync<JsonNode>())!;
        var inserted = created.DeepClone();
        inserted["stations"]!.AsArray().Insert(1, new JsonObject { ["openWater"] = true, ["stationType"] = "none", ["depth"] = 7.62m });
        inserted["shots"]!.AsArray().Add(new JsonObject { ["distance"] = 1.524m, ["azimuth"] = 45, ["type"] = "jump" });
        await PutJsonAsync(client, $"/api/projects/{projectId}/segments/{created["id"]}", inserted);
        await SetUnitSystemAsync(client, projectId, "imperial");

        var segments = await GetJsonAsync(client, $"/api/projects/{projectId}/segments");

        AssertJson(
            """
            {
              "stations": [{ "depth": 10, "openWater": false, "stationType": "none" }, { "depth": 25, "openWater": true, "stationType": "none" }, { "depth": 20, "openWater": false, "stationType": "endOfLine" }],
              "shots": [
                { "distance": 30, "azimuth": 359.5, "type": "permanent" },
                { "distance": 5, "azimuth": 45, "type": "jump" }
              ]
            }
            """,
            Assert.Single(segments.AsArray())!["readings"]);
    }

    [Fact]
    public async Task Create_GivesTheAddressOfTheSegment_WhichGetReturnsAsSaved()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var body = ValidSegmentBody();
        SetField(body, "stations[0].note", "Line arrow");
        SetField(body, "shots[0].note", "Restriction");

        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", body);
        var created = await response.Content.ReadFromJsonAsync<JsonNode>();

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.Equal($"/api/projects/{projectId}/segments/{created!["id"]}", response.Headers.Location?.AbsolutePath);
        AssertJson(created.ToJsonString(), await GetJsonAsync(client, response.Headers.Location!.ToString()));
    }

    [Fact]
    public async Task Get_ReturnsTheSegment_WithIdsReadingsAndNotes()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var created = await CreateSegmentAsync(client, projectId, "2026-11-21", name: "Main line", distances: [8.125m, 4m]);

        var segment = await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{created["id"]}");

        AssertJson(
            $$"""
            {
              "id": {{created["id"]}}, "number": 1, "surveyDate": "2026-11-21", "name": "Main line", "note": null, "unitSystem": "metric",
              "stations": [
                { "id": {{created["stations"]![0]!["id"]}}, "depth": 10, "note": null, "openWater": false, "stationType": "none", "connections": [] },
                { "id": {{created["stations"]![1]!["id"]}}, "depth": 10, "note": null, "openWater": false, "stationType": "none", "connections": [] },
                { "id": {{created["stations"]![2]!["id"]}}, "depth": 10, "note": null, "openWater": false, "stationType": "none", "connections": [] }
              ],
              "shots": [
                { "id": {{created["shots"]![0]!["id"]}}, "distance": 8.125, "azimuth": 90, "type": "permanent", "note": null, "lineMarkers": [], "unsurveyedLines": [] },
                { "id": {{created["shots"]![1]!["id"]}}, "distance": 4, "azimuth": 90, "type": "permanent", "note": null, "lineMarkers": [], "unsurveyedLines": [] }
              ]
            }
            """,
            segment);
    }

    // Segment 1's second station is where segments 2 and 3 start, and segment 3 ends at segment 4's last station.
    [Fact]
    public async Task Get_GivesEachStationItsConnections_NamingTheOtherStationsSegmentNumberAndPosition()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var one = await CreateSegmentAsync(client, projectId, "2026-11-21", distances: [5, 6]);
        var two = await CreateSegmentAsync(client, projectId, "2026-11-22", distances: [4]);
        var three = await CreateSegmentAsync(client, projectId, "2026-11-23", distances: [3, 2]);
        var four = await CreateSegmentAsync(client, projectId, "2026-11-24", distances: [7, 1]);
        await ConnectAsync(client, projectId, StationId(one, 1), StationId(two, 0));
        await ConnectAsync(client, projectId, StationId(three, 0), StationId(one, 1));
        await ConnectAsync(client, projectId, StationId(three, 2), StationId(four, 2));

        var segment = await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{three["id"]}");

        AssertJson(
            $$"""
            [
              [{ "stationId": {{StationId(one, 1)}}, "segmentNumber": 1, "position": 1 }],
              [],
              [{ "stationId": {{StationId(four, 2)}}, "segmentNumber": 4, "position": 2 }]
            ]
            """,
            new JsonArray([.. segment["stations"]!.AsArray().Select(station => station!["connections"]!.DeepClone())]));
        AssertJson(
            $$"""
            [
              { "stationId": {{StationId(two, 0)}}, "segmentNumber": 2, "position": 0 },
              { "stationId": {{StationId(three, 0)}}, "segmentNumber": 3, "position": 0 }
            ]
            """,
            (await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{one["id"]}"))["stations"]![1]!["connections"]);
    }

    [Fact]
    public async Task Get_IsNotFound_ForAnUnknownSegment_OrOneInAnotherProject()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var otherProjectId = await CreateProjectAsync(client);
        var segment = await CreateSegmentAsync(client, projectId, "2026-11-21");

        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/projects/{projectId}/segments/999999")).StatusCode);
        Assert.Equal(
            HttpStatusCode.NotFound,
            (await client.GetAsync($"/api/projects/{otherProjectId}/segments/{segment["id"]}")).StatusCode);
    }

    [Fact]
    public async Task AnotherUser_GetsNotFound_ForEverySegmentOperation()
    {
        using var alice = TestApi.SignInAsNewUser(webFactory, "Alice");
        using var bob = TestApi.SignInAsNewUser(webFactory, "Bob");
        var projectId = await CreateProjectAsync(alice);
        var segment = await CreateSegmentAsync(alice, projectId, "2026-11-21");
        var url = $"/api/projects/{projectId}/segments";
        var changed = segment.DeepClone();
        changed["name"] = "Bob was here";

        Assert.Equal(HttpStatusCode.NotFound, (await bob.GetAsync(url)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await bob.GetAsync($"{url}/new")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await bob.PostAsJsonAsync(url, ValidSegmentBody())).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await bob.GetAsync($"{url}/{segment["id"]}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await bob.PutAsJsonAsync($"{url}/{segment["id"]}", changed)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await bob.DeleteAsync($"{url}/{segment["id"]}")).StatusCode);
        Assert.Single((await GetJsonAsync(alice, url)).AsArray());
        AssertJson(segment.ToJsonString(), await GetJsonAsync(alice, $"{url}/{segment["id"]}"));
        Assert.Equal(2, (int)(await GetJsonAsync(alice, $"{url}/new"))["number"]!);
    }

    [Fact]
    public async Task SegmentOperations_GetNotFound_ForAProjectThatDoesNotExist()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        const string url = "/api/projects/999999/segments";

        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync(url)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"{url}/new")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.PostAsJsonAsync(url, ValidSegmentBody())).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"{url}/1")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.PutAsJsonAsync($"{url}/1", ValidSegmentBody())).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.DeleteAsync($"{url}/1")).StatusCode);
    }
}
