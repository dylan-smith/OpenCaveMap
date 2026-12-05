using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// That a new segment is checked before it's saved, over HTTP. The rules themselves are in SegmentValidatorTests.
public class SegmentValidationApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    // A date is sent as YYYY-MM-DD and a reading as a number. Anything else can't be read, so it never reaches the
    // validator and has no message of its own.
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
}
