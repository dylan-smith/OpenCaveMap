using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// Correcting a saved segment, over HTTP.
public class SegmentReplaceApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    [Fact]
    public async Task Replace_StoresChangedReadingsNotesDateAndName_KeepingIdentitiesAndTheNumber()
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
        body["stations"]![1]!["depth"] = 21.5;
        body["stations"]![1]!["note"] = "Jump left";
        body["shots"]![0]!["distance"] = 7;
        body["shots"]![0]!["azimuth"] = 360;
        body["shots"]![0]!["note"] = "Restriction";

        var response = await client.PutAsJsonAsync(url, body);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var expected =
            $$"""
            {
              "id": {{segment["id"]}}, "number": 2, "surveyDate": "2026-03-02", "name": "Upstream", "note": "Silty", "unitSystem": "metric",
              "stations": [
                { "id": {{segment["stations"]![0]!["id"]}}, "depth": 10, "note": null },
                { "id": {{segment["stations"]![1]!["id"]}}, "depth": 21.5, "note": "Jump left" }
              ],
              "shots": [
                { "id": {{segment["shots"]![0]!["id"]}}, "distance": 7, "azimuth": 0, "note": "Restriction" }
              ]
            }
            """;
        AssertJson(expected, await response.Content.ReadFromJsonAsync<JsonNode>());
        AssertJson(expected, await GetJsonAsync(client, url));
        var listed = (await GetJsonAsync(client, $"/api/projects/{projectId}/segments")).AsArray();
        Assert.Equal(["2026-11-20", "2026-03-02"], listed.Select(row => (string?)row!["surveyDate"]));
        Assert.Equal(7m, (decimal)listed[1]!["totalLength"]!);
    }

    [Fact]
    public async Task Replace_AddingAShotAndStationAtTheEnd_GivesThemNewIdentitiesAtTheEnd()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateSegmentAsync(client, projectId, "2026-11-21");
        var body = segment.DeepClone();
        body["stations"]!.AsArray().Add(new JsonObject { ["id"] = null, ["depth"] = 4, ["note"] = "Sump" });
        body["shots"]!.AsArray().Add(new JsonObject { ["id"] = null, ["distance"] = 6, ["azimuth"] = 180, ["note"] = null });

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
        body["stations"]!.AsArray().Insert(1, new JsonObject { ["id"] = null, ["depth"] = 11, ["note"] = "Missed" });
        body["shots"]!.AsArray().Insert(0, new JsonObject { ["id"] = null, ["distance"] = 0.5, ["azimuth"] = 10, ["note"] = null });

        var saved = await PutJsonAsync(client, $"/api/projects/{projectId}/segments/{segment["id"]}", body);

        Assert.Equal((int)segment["stations"]![1]!["id"]!, (int)saved["stations"]![2]!["id"]!);
        Assert.Equal((int)segment["shots"]![0]!["id"]!, (int)saved["shots"]![1]!["id"]!);
        Assert.Equal([null, "Missed", "Jump left", null], saved["stations"]!.AsArray().Select(row => (string?)row!["note"]));
        Assert.Equal([0.5m, 1m, 2m], Distances(saved));
        Assert.Equal([null, null, "Restriction"], saved["shots"]!.AsArray().Select(row => (string?)row!["note"]));
        AssertJson(saved.ToJsonString(), await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{segment["id"]}"));
    }

    [Theory]
    [InlineData("surveyDate", null, "Survey date is required.")]
    [InlineData("stations[1].depth", null, "Depth is required.")]
    [InlineData("stations[1].depth", -0.5, "Depth must be zero or more.")]
    [InlineData("shots[0].distance", 0.0, "Distance must be more than zero.")]
    [InlineData("shots[0].azimuth", 400.0, "Azimuth must be from 0 to 360.")]
    public async Task Replace_RejectsAnInvalidField_WithAMessageKeyedByThatField_AndChangesNothing(
        string path, double? value, string message)
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateSegmentAsync(client, projectId, "2026-11-21");
        var url = $"/api/projects/{projectId}/segments/{segment["id"]}";
        var body = (JsonObject)segment.DeepClone();
        body["name"] = "Changed";
        SetField(body, path, value);

        var response = await client.PutAsJsonAsync(url, body);

        await AssertValidationErrorsAsync(response, new() { [path] = [message] });
        AssertJson(segment.ToJsonString(), await GetJsonAsync(client, url));
    }

    [Theory]
    [InlineData("surveyDate", "\"2026-02-30\"")]
    [InlineData("stations[1].depth", "\"deep\"")]
    [InlineData("shots[0].azimuth", "\"90\"")]
    public async Task Replace_RejectsAFieldOfTheWrongType_AndChangesNothing(string path, string json)
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateSegmentAsync(client, projectId, "2026-11-21");
        var url = $"/api/projects/{projectId}/segments/{segment["id"]}";
        var body = (JsonObject)segment.DeepClone();
        body["name"] = "Changed";
        SetField(body, path, JsonNode.Parse(json));

        var response = await client.PutAsJsonAsync(url, body);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        AssertJson(segment.ToJsonString(), await GetJsonAsync(client, url));
    }

    [Fact]
    public async Task Replace_RejectsTheWrongNumberOfStationsAndShots()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateSegmentAsync(client, projectId, "2026-11-21");
        var body = segment.DeepClone();
        body["stations"]!.AsArray().RemoveAt(1);

        var response = await client.PutAsJsonAsync($"/api/projects/{projectId}/segments/{segment["id"]}", body);

        await AssertValidationErrorsAsync(response, new()
        {
            ["stations"] = ["A segment needs at least two stations."],
            ["shots"] = ["A segment needs exactly one fewer shot than it has stations."],
        });
    }

    [Fact]
    public async Task Replace_RejectsIdentitiesFromOutsideTheSegment_AndIdentitiesThatRepeat_AndChangesNothing()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateSegmentAsync(client, projectId, "2026-11-21", distances: [1m, 2m]);
        var other = await CreateSegmentAsync(client, projectId, "2026-11-21");
        var url = $"/api/projects/{projectId}/segments/{segment["id"]}";
        var body = segment.DeepClone();
        body["stations"]![1]!["id"] = (int)other["stations"]![1]!["id"]!;
        body["stations"]![2]!["id"] = (int)segment["stations"]![0]!["id"]!;
        body["shots"]![0]!["id"] = (int)other["shots"]![0]!["id"]!;
        body["shots"]![1]!["id"] = 999999;

        var response = await client.PutAsJsonAsync(url, body);

        await AssertValidationErrorsAsync(response, new()
        {
            ["stations[1].id"] = ["This station isn't part of the segment."],
            ["stations[2].id"] = ["This station appears more than once."],
            ["shots[0].id"] = ["This shot isn't part of the segment."],
            ["shots[1].id"] = ["This shot isn't part of the segment."],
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
