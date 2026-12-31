using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using static OpenCaveMap.Api.Tests.ConnectionApiHelpers;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// Correcting a saved segment, over HTTP.
public class SegmentReplaceApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    [Fact]
    public async Task Replace_StoresChangedReadingsNotesMarksDateAndName_KeepingIdentitiesAndTheNumber()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        await CreateSegmentAsync(client, projectId, "2026-11-20");
        var segment = await CreateSegmentAsync(client, projectId, "2026-11-21", name: "Main line");
        var url = $"/api/projects/{projectId}/segments/{segment["id"]}";
        var body = segment.DeepClone();
        body["surveyDate"] = "2026-03-02";
        body["name"] = "  Upstream  ";
        body["note"] = "Silty";
        body["stations"]![1]!["depth"] = 15.5;
        body["stations"]![1]!["note"] = "Jump left";
        body["stations"]![1]!["openWater"] = true;
        body["stations"]![1]!["stationType"] = "t";
        body["shots"]![0]!["distance"] = 7;
        body["shots"]![0]!["azimuth"] = 270;
        body["shots"]![0]!["note"] = "Restriction";
        body["shots"]![0]!["type"] = "jump";

        var response = await client.PutAsJsonAsync(url, body);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var expected =
            $$"""
            {
              "id": {{segment["id"]}}, "number": 2, "surveyDate": "2026-03-02", "name": "Upstream", "note": "Silty", "unitSystem": "metric",
              "stations": [
                { "id": {{segment["stations"]![0]!["id"]}}, "depth": 10, "note": null, "openWater": false, "stationType": "none", "connections": [] },
                { "id": {{segment["stations"]![1]!["id"]}}, "depth": 15.5, "note": "Jump left", "openWater": true, "stationType": "t", "connections": [] }
              ],
              "shots": [
                { "id": {{segment["shots"]![0]!["id"]}}, "distance": 7, "azimuth": 270, "type": "jump", "note": "Restriction", "lineMarkers": [], "unsurveyedLines": [] }
              ]
            }
            """;
        AssertJson(expected, await response.Content.ReadFromJsonAsync<JsonNode>());
        AssertJson(expected, await GetJsonAsync(client, url));
        var listed = (await GetJsonAsync(client, $"/api/projects/{projectId}/segments")).AsArray();
        Assert.Equal(["2026-03-02", "2026-11-20"], listed.Select(row => (string?)row!["surveyDate"]));
        Assert.Equal(7m, (decimal)listed[0]!["totalLength"]!);
    }

    // A segment saved with no survey date can be given one later, and a date can be cleared again.
    [Fact]
    public async Task Replace_GivesAnUndatedSegmentASurveyDate_AndClearsItAgain()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateSegmentAsync(client, projectId, surveyDate: null);
        var url = $"/api/projects/{projectId}/segments/{segment["id"]}";
        Assert.Null((string?)segment["surveyDate"]);
        var body = segment.DeepClone();

        body["surveyDate"] = "2026-03-02";
        var dated = await PutJsonAsync(client, url, body);
        body["surveyDate"] = null;
        var undated = await PutJsonAsync(client, url, body);

        Assert.Equal("2026-03-02", (string?)dated["surveyDate"]);
        Assert.Null((string?)undated["surveyDate"]);
        Assert.Null((string?)(await GetJsonAsync(client, url))["surveyDate"]);
    }

    [Fact]
    public async Task Replace_AddingAShotAndStationAtTheEnd_GivesThemNewIdentitiesAtTheEnd()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateSegmentAsync(client, projectId, "2026-11-21");
        var body = segment.DeepClone();
        body["stations"]!.AsArray().Add(new JsonObject { ["id"] = null, ["openWater"] = false, ["stationType"] = "none", ["depth"] = 4, ["note"] = "Sump" });
        body["shots"]!.AsArray().Add(new JsonObject { ["id"] = null, ["distance"] = 6, ["azimuth"] = 180, ["type"] = "permanent", ["note"] = null });

        var saved = await PutJsonAsync(client, $"/api/projects/{projectId}/segments/{segment["id"]}", body);

        Assert.Equal(Ids(segment["stations"]), Ids(saved["stations"]).Take(2));
        Assert.Equal(Ids(segment["shots"]), Ids(saved["shots"]).Take(1));
        Assert.DoesNotContain((int)saved["stations"]![2]!["id"]!, Ids(segment["stations"]));
        Assert.Equal("Sump", (string?)saved["stations"]![2]!["note"]);
        Assert.Equal(180m, (decimal)saved["shots"]![1]!["azimuth"]!);
    }

    [Fact]
    public async Task Replace_OmittingAStationAndItsShot_KeepsTheRestInOrder_AndNotesStayWithTheirRows()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateSegmentAsync(client, projectId, "2026-11-21", distances: [1m, 2m, 3m]);
        var body = segment.DeepClone();
        body["stations"]![2]!["note"] = "Line arrow";
        body["shots"]![2]!["note"] = "Restriction";
        // Removes station 1.1 and the shot arriving at it.
        body["stations"]!.AsArray().RemoveAt(1);
        body["shots"]!.AsArray().RemoveAt(0);

        var saved = await PutJsonAsync(client, $"/api/projects/{projectId}/segments/{segment["id"]}", body);

        Assert.Equal(
            [(int)segment["stations"]![0]!["id"]!, (int)segment["stations"]![2]!["id"]!, (int)segment["stations"]![3]!["id"]!],
            Ids(saved["stations"]));
        Assert.Equal([(int)segment["shots"]![1]!["id"]!, (int)segment["shots"]![2]!["id"]!], Ids(saved["shots"]));
        Assert.Equal([null, "Line arrow", null], saved["stations"]!.AsArray().Select(row => (string?)row!["note"]));
        Assert.Equal([2m, 3m], Distances(saved));
        Assert.Equal([null, "Restriction"], saved["shots"]!.AsArray().Select(row => (string?)row!["note"]));
        AssertJson(saved.ToJsonString(), await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{segment["id"]}"));
    }

    // Station 1.1 is left out, and station 1.2, which becomes 1.1, is kept.
    [Fact]
    public async Task Replace_RemovesTheConnectionsOfAStationLeftOut_AndKeepsThoseOfAStationKept()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateSegmentAsync(client, projectId, "2026-11-21", distances: [1m, 2m, 3m]);
        var two = await CreateSegmentAsync(client, projectId, "2026-11-21");
        var three = await CreateSegmentAsync(client, projectId, "2026-11-21");
        await ConnectAsync(client, projectId, StationId(segment, 1), StationId(two, 0));
        var kept = await ConnectAsync(client, projectId, StationId(segment, 2), StationId(three, 0));
        var body = segment.DeepClone();
        body["stations"]!.AsArray().RemoveAt(1);
        body["shots"]!.AsArray().RemoveAt(0);

        await PutJsonAsync(client, $"/api/projects/{projectId}/segments/{segment["id"]}", body);

        AssertJson($"[{kept.ToJsonString()}]", await ConnectionsAsync(client, projectId));
    }

    [Fact]
    public async Task Replace_ChangesOnlyItsOwnStations_NotTheOneConnectedToThem()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateSegmentAsync(client, projectId, "2026-11-21");
        var other = await CreateSegmentAsync(client, projectId, "2026-11-22");
        await ConnectAsync(client, projectId, StationId(segment, 1), StationId(other, 0));
        var otherUrl = $"/api/projects/{projectId}/segments/{other["id"]}";
        var before = await GetJsonAsync(client, otherUrl);
        var body = segment.DeepClone();
        body["stations"]![1]!["openWater"] = true;
        body["stations"]![1]!["stationType"] = "t";
        body["stations"]![1]!["note"] = "Tie-off";

        await PutJsonAsync(client, $"/api/projects/{projectId}/segments/{segment["id"]}", body);

        AssertJson(before.ToJsonString(), await GetJsonAsync(client, otherUrl));
    }

    [Fact]
    public async Task Replace_AddingAStationInTheMiddle_PutsItInOrder_AndNotesStayWithTheirRows()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateSegmentAsync(client, projectId, "2026-11-21", distances: [1m, 2m]);
        var body = segment.DeepClone();
        body["stations"]![1]!["note"] = "Jump left";
        body["shots"]![1]!["note"] = "Restriction";
        // Inserts a station after 1.0, with the shot arriving at it.
        body["stations"]!.AsArray().Insert(1, new JsonObject { ["id"] = null, ["openWater"] = false, ["stationType"] = "none", ["depth"] = 10.5, ["note"] = "Missed" });
        body["shots"]!.AsArray().Insert(0, new JsonObject { ["id"] = null, ["distance"] = 0.5, ["azimuth"] = 10, ["type"] = "permanent", ["note"] = null });

        var saved = await PutJsonAsync(client, $"/api/projects/{projectId}/segments/{segment["id"]}", body);

        Assert.Equal((int)segment["stations"]![1]!["id"]!, (int)saved["stations"]![2]!["id"]!);
        Assert.Equal((int)segment["shots"]![0]!["id"]!, (int)saved["shots"]![1]!["id"]!);
        Assert.Equal([null, "Missed", "Jump left", null], saved["stations"]!.AsArray().Select(row => (string?)row!["note"]));
        Assert.Equal([0.5m, 1m, 2m], Distances(saved));
        Assert.Equal([null, null, "Restriction"], saved["shots"]!.AsArray().Select(row => (string?)row!["note"]));
        AssertJson(saved.ToJsonString(), await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{segment["id"]}"));
    }

    // The other rules, and the rest of the identities' cases, are in SegmentValidatorTests.
    [Fact]
    public async Task Replace_RejectsRowsOfAnotherSegment_AndChangesNothing()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateSegmentAsync(client, projectId, "2026-11-21", distances: [1m, 2m]);
        var other = await CreateSegmentAsync(client, projectId, "2026-11-21");
        var url = $"/api/projects/{projectId}/segments/{segment["id"]}";
        var body = segment.DeepClone();
        body["name"] = "Changed";
        body["stations"]![1]!["id"] = (int)other["stations"]![1]!["id"]!;
        body["shots"]![0]!["id"] = (int)other["shots"]![0]!["id"]!;

        var response = await client.PutAsJsonAsync(url, body);

        await AssertValidationErrorsAsync(response, new()
        {
            ["stations[1].id"] = ["This station isn't part of the segment."],
            ["shots[0].id"] = ["This shot isn't part of the segment."],
        });
        AssertJson(segment.ToJsonString(), await GetJsonAsync(client, url));
    }

    // Readings come back unrounded, so a segment sent back as it was returned is stored exactly as it was.
    [Fact]
    public async Task Replace_StoresReadingsAsSent_SoUnchangedOnesStayAsStored()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateSegmentAsync(client, projectId, "2026-11-21", distances: [1.004m, 1.004m]);
        var url = $"/api/projects/{projectId}/segments/{segment["id"]}";
        var body = await GetJsonAsync(client, url);
        body["shots"]![1]!["distance"] = 2.0005m;

        var saved = await PutJsonAsync(client, url, body);

        Assert.Equal([1.004m, 2.0005m], Distances(saved));
        Assert.Equal(3.0045m, await TotalLengthAsync(client, projectId));
    }

    [Fact]
    public async Task Replace_IsNotFound_ForAnUnknownSegment_OrOneInAnotherProject()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var otherProjectId = await CreateProjectAsync(client);
        var segment = await CreateSegmentAsync(client, projectId, "2026-11-21");

        Assert.Equal(
            HttpStatusCode.NotFound,
            (await client.PutAsJsonAsync($"/api/projects/{projectId}/segments/999999", ValidSegmentBody())).StatusCode);
        Assert.Equal(
            HttpStatusCode.NotFound,
            (await client.PutAsJsonAsync($"/api/projects/{otherProjectId}/segments/{segment["id"]}", segment)).StatusCode);
        AssertJson(segment.ToJsonString(), await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{segment["id"]}"));
    }
}
