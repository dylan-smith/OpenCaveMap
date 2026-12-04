using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// What a new segment must be to be saved, and how its fields are stored, over HTTP.
public class SegmentValidationApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    [Theory]
    [InlineData("surveyDate", null, "Survey date is required.")]
    [InlineData("stations[1].depth", null, "Depth is required.")]
    [InlineData("stations[1].depth", -0.5, "Depth must be zero or more.")]
    [InlineData("stations[1].depth", 100000.0, "Depth must be less than 100,000 m.")]
    [InlineData("stations[1].depth", 99999.9999999, "Depth must be less than 100,000 m.")]
    [InlineData("stations[1].depth", 1e28, "Depth must be less than 100,000 m.")]
    [InlineData("shots[0].distance", null, "Distance is required.")]
    [InlineData("shots[0].distance", 0.0, "Distance must be more than zero.")]
    [InlineData("shots[0].distance", -3.0, "Distance must be more than zero.")]
    [InlineData("shots[0].distance", 100000.0, "Distance must be less than 100,000 m.")]
    [InlineData("shots[0].azimuth", null, "Azimuth is required.")]
    [InlineData("shots[0].azimuth", -1.0, "Azimuth must be from 0 to 360.")]
    [InlineData("shots[0].azimuth", 360.5, "Azimuth must be from 0 to 360.")]
    public async Task Create_RejectsAnInvalidField_WithAMessageKeyedByThatField(string path, double? value, string message)
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var body = ValidSegmentBody();
        SetField(body, path, value);

        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", body);

        await AssertValidationErrorsAsync(response, new() { [path] = [message] });
    }

    // A date is sent as YYYY-MM-DD and a reading as a number. Anything else can't be read, so it never reaches the
    // rules above and has no message of its own.
    [Theory]
    [InlineData("surveyDate", "\"2026-02-30\"")]
    [InlineData("surveyDate", "\"21/11/2026\"")]
    [InlineData("surveyDate", "\"\"")]
    [InlineData("surveyDate", "20261121")]
    [InlineData("stations[1].depth", "\"12.5\"")]
    [InlineData("stations[1].depth", "\"deep\"")]
    [InlineData("stations[1].depth", "\"\"")]
    [InlineData("stations[1].depth", "1e40")]
    [InlineData("shots[0].distance", "true")]
    [InlineData("shots[0].azimuth", "\"045\"")]
    public async Task Create_RejectsAFieldOfTheWrongType_AndSavesNothing(string path, string json)
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var body = ValidSegmentBody();
        SetField(body, path, JsonNode.Parse(json));

        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", body);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ValidationProblem>();
        Assert.Contains($"$.{path}", problem!.Errors.Keys);
        AssertJson("[]", await GetJsonAsync(client, $"/api/projects/{projectId}/segments"));
    }

    [Theory]
    [InlineData("name", 201, "Name must be 200 characters or fewer.")]
    [InlineData("note", 2001, "Note must be 2000 characters or fewer.")]
    [InlineData("stations[0].note", 501, "Note must be 500 characters or fewer.")]
    [InlineData("shots[0].note", 501, "Note must be 500 characters or fewer.")]
    public async Task Create_RejectsTextThatIsTooLong(string path, int length, string message)
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var body = ValidSegmentBody();
        SetField(body, path, new string('a', length));

        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", body);

        await AssertValidationErrorsAsync(response, new() { [path] = [message] });
    }

    [Theory]
    [InlineData("name", 200)]
    [InlineData("note", 2000)]
    [InlineData("stations[0].note", 500)]
    [InlineData("shots[0].note", 500)]
    public async Task Create_AcceptsTextAtTheLimit_IgnoringSurroundingSpaces(string path, int length)
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var body = ValidSegmentBody();
        SetField(body, path, $"  {new string('a', length)}  ");

        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", body);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    [Fact]
    public async Task Create_RejectsFewerThanTwoStations()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var body = ValidSegmentBody();
        body["stations"] = new JsonArray(new JsonObject { ["depth"] = 3 });
        body["shots"] = new JsonArray();

        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", body);

        await AssertValidationErrorsAsync(response, new() { ["stations"] = ["A segment needs at least two stations."] });
    }

    [Theory]
    [InlineData(0)]
    [InlineData(2)]
    public async Task Create_RejectsAnyNumberOfShotsButOneFewerThanTheStations(int shotCount)
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var body = ValidSegmentBody();
        body["shots"] = new JsonArray([.. Enumerable.Range(0, shotCount)
            .Select(_ => new JsonObject { ["distance"] = 5, ["azimuth"] = 90 })]);

        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", body);

        await AssertValidationErrorsAsync(
            response, new() { ["shots"] = ["A segment needs exactly one fewer shot than it has stations."] });
    }

    [Fact]
    public async Task Create_ReadsAMissingStationOrShotAsABlankOne()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var body = ValidSegmentBody();
        body["stations"]![1] = null;
        body["shots"]![0] = null;

        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", body);

        await AssertValidationErrorsAsync(response, new()
        {
            ["stations[1].depth"] = ["Depth is required."],
            ["shots[0].distance"] = ["Distance is required."],
            ["shots[0].azimuth"] = ["Azimuth is required."],
        });
    }

    [Fact]
    public async Task Create_ReportsEveryProblemAtOnce_AndSavesNothing()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var body = ValidSegmentBody();
        SetField(body, "surveyDate", null);
        SetField(body, "stations[0].depth", null);
        SetField(body, "shots[0].azimuth", 400);

        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", body);

        await AssertValidationErrorsAsync(response, new()
        {
            ["surveyDate"] = ["Survey date is required."],
            ["stations[0].depth"] = ["Depth is required."],
            ["shots[0].azimuth"] = ["Azimuth must be from 0 to 360."],
        });
        AssertJson("[]", await GetJsonAsync(client, $"/api/projects/{projectId}/segments"));
        Assert.Equal(1, (int)(await GetJsonAsync(client, $"/api/projects/{projectId}/segments/new"))["number"]!);
    }

    [Theory]
    [InlineData("stations[0].depth", 0.0, 0.0)]
    [InlineData("stations[0].depth", 0.5, 0.5)]
    [InlineData("stations[0].depth", 1.005, 1.005)]
    [InlineData("stations[0].depth", 1.0000005, 1.000001)]
    [InlineData("stations[0].depth", 99999.99, 99999.99)]
    [InlineData("shots[0].distance", 0.25, 0.25)]
    [InlineData("shots[0].distance", 9.144, 9.144)]
    [InlineData("shots[0].azimuth", 0.0, 0.0)]
    [InlineData("shots[0].azimuth", 12.345, 12.345)]
    [InlineData("shots[0].azimuth", 12.3456, 12.346)]
    [InlineData("shots[0].azimuth", 360.0, 0.0)]
    [InlineData("shots[0].azimuth", 359.9999, 0.0)]
    public async Task Create_AcceptsAReading_AndReturnsItAsStored(string path, double value, double stored)
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var body = ValidSegmentBody();
        SetField(body, path, value);

        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", body);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var segment = await response.Content.ReadFromJsonAsync<JsonNode>();
        Assert.Equal((decimal)stored, (decimal)GetField(segment!, path)!);
    }

    [Fact]
    public async Task Create_StoresBlankNamesAndNotesAsAbsent()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var body = ValidSegmentBody();
        SetField(body, "name", "   ");
        SetField(body, "note", "");
        SetField(body, "shots[0].note", " \t ");

        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", body);

        var segment = (await response.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Null(segment["name"]);
        Assert.Null(segment["note"]);
        Assert.Null(segment["shots"]![0]!["note"]);
    }
}
