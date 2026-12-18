using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// That a new segment is checked before it's saved, over HTTP, and the contract's rules, which only a request can show.
// The validator's rules are in SegmentValidatorTests.
public class SegmentValidationApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    // A date is sent as YYYY-MM-DD, a reading as a number and a shot type by its name. Anything else can't be read, so it never reaches the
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
    [InlineData("shots[0].type", "\"reference\"")]
    [InlineData("shots[0].type", "1")]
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

    // Rows of the table below that are too long to write in an attribute: one line marker more than a shot can hold, and
    // a note one character over its limit.
    public static TheoryData<string, string, string, string> LineMarkerLimits => new()
    {
        {
            "shots[0].lineMarkers",
            $"[{string.Join(", ", Enumerable.Repeat("""{ "position": 0.5, "type": "arrow", "direction": "towardsFrom", "color": "red" }""", 51))}]",
            "shots[0].lineMarkers",
            "A shot can have at most 50 line markers."
        },
        {
            "shots[0].lineMarkers",
            $$"""[{ "position": 0.5, "type": "arrow", "direction": "towardsFrom", "color": "red", "note": "{{new string('a', 501)}}" }]""",
            "shots[0].lineMarkers[0].note",
            "Note must be 500 characters or fewer."
        },
    };

    // An unsurveyed line's rows of the table below. Each is one line sent with every value set but those it replaces or
    // leaves out (null).
    public static TheoryData<string, string, string, string> UnsurveyedLineRules => new()
    {
        { "shots[0].unsurveyedLines", "[null]", "shots[0].unsurveyedLines", "An unsurveyed line can't be null." },
        {
            "shots[0].unsurveyedLines",
            $"[{string.Join(", ", Enumerable.Repeat(UnsurveyedLine(), 51))}]",
            "shots[0].unsurveyedLines",
            "A shot can have at most 50 unsurveyed lines."
        },
        { "shots[0].unsurveyedLines", $"[{UnsurveyedLine(position: null)}]", "shots[0].unsurveyedLines[0].position", "Position is required." },
        { "shots[0].unsurveyedLines", $"[{UnsurveyedLine(position: "-0.0001")}]", "shots[0].unsurveyedLines[0].position", "Position must be from 0 to 1." },
        { "shots[0].unsurveyedLines", $"[{UnsurveyedLine(position: "1.0001")}]", "shots[0].unsurveyedLines[0].position", "Position must be from 0 to 1." },
        { "shots[0].unsurveyedLines", $"[{UnsurveyedLine(offsetDistance: null)}]", "shots[0].unsurveyedLines[0].offsetDistance", "Offset distance is required." },
        { "shots[0].unsurveyedLines", $"[{UnsurveyedLine(offsetDistance: "-0.0001")}]", "shots[0].unsurveyedLines[0].offsetDistance", "Offset distance must be zero or more." },
        { "shots[0].unsurveyedLines", $"[{UnsurveyedLine(offsetDirection: null)}]", "shots[0].unsurveyedLines[0].offsetDirection", "Offset direction is required." },
        { "shots[0].unsurveyedLines", $"[{UnsurveyedLine(offsetDirection: "-0.0001")}]", "shots[0].unsurveyedLines[0].offsetDirection", "Offset direction must be from 0 to 360." },
        { "shots[0].unsurveyedLines", $"[{UnsurveyedLine(offsetDirection: "360.0001")}]", "shots[0].unsurveyedLines[0].offsetDirection", "Offset direction must be from 0 to 360." },
        { "shots[0].unsurveyedLines", $"[{UnsurveyedLine(direction: null)}]", "shots[0].unsurveyedLines[0].direction", "Direction is required." },
        { "shots[0].unsurveyedLines", $"[{UnsurveyedLine(direction: "-0.0001")}]", "shots[0].unsurveyedLines[0].direction", "Direction must be from 0 to 360." },
        { "shots[0].unsurveyedLines", $"[{UnsurveyedLine(direction: "360.0001")}]", "shots[0].unsurveyedLines[0].direction", "Direction must be from 0 to 360." },
        {
            "shots[0].unsurveyedLines",
            $"[{UnsurveyedLine(note: $"\"{new string('a', 501)}\"")}]",
            "shots[0].unsurveyedLines[0].note",
            "Note must be 500 characters or fewer."
        },
    };

    // Each rule of the contract, with its message keyed by the field's path in the request.
    [Theory]
    [InlineData("unitSystem", "null", "unitSystem", "Unit system is required.")]
    [InlineData("stations", "null", "stations", "A segment needs at least two stations.")]
    [InlineData("stations", """[{ "depth": 3, "openWater": false, "stationType": "none" }]""", "stations", "A segment needs at least two stations.")]
    [InlineData("stations", """[{ "depth": 3, "openWater": false, "stationType": "none" }, null]""", "stations", "A station can't be null.")]
    [InlineData("shots", "[null]", "shots", "A shot can't be null.")]
    [InlineData("stations[1].depth", "null", "stations[1].depth", "Depth is required.")]
    [InlineData("stations[1].openWater", "null", "stations[1].openWater", "Open water is required.")]
    [InlineData("stations[1].stationType", "null", "stations[1].stationType", "Station type is required.")]
    [InlineData("shots[0].distance", "null", "shots[0].distance", "Distance is required.")]
    [InlineData("shots[0].azimuth", "null", "shots[0].azimuth", "Azimuth is required.")]
    [InlineData("shots[0].type", "null", "shots[0].type", "Shot type is required.")]
    [InlineData("shots[0].azimuth", "-0.0001", "shots[0].azimuth", "Azimuth must be from 0 to 360.")]
    // Would round to 360, but it was sent over it.
    [InlineData("shots[0].azimuth", "360.0001", "shots[0].azimuth", "Azimuth must be from 0 to 360.")]
    [InlineData("shots[0].lineMarkers", "[null]", "shots[0].lineMarkers", "A line marker can't be null.")]
    [InlineData(
        "shots[0].lineMarkers",
        """[{ "type": "arrow", "direction": "towardsFrom", "color": "red" }]""",
        "shots[0].lineMarkers[0].position",
        "Position is required.")]
    [InlineData(
        "shots[0].lineMarkers",
        """[{ "position": -0.0001, "type": "arrow", "direction": "towardsFrom", "color": "red" }]""",
        "shots[0].lineMarkers[0].position",
        "Position must be from 0 to 1.")]
    [InlineData(
        "shots[0].lineMarkers",
        """[{ "position": 1.0001, "type": "arrow", "direction": "towardsFrom", "color": "red" }]""",
        "shots[0].lineMarkers[0].position",
        "Position must be from 0 to 1.")]
    [InlineData(
        "shots[0].lineMarkers",
        """[{ "position": 0.5, "direction": "towardsFrom", "color": "red" }]""",
        "shots[0].lineMarkers[0].type",
        "Type is required.")]
    [InlineData(
        "shots[0].lineMarkers",
        """[{ "position": 0.5, "type": "arrow", "direction": "towardsTo" }]""",
        "shots[0].lineMarkers[0].color",
        "Color is required.")]
    [MemberData(nameof(LineMarkerLimits))]
    [MemberData(nameof(UnsurveyedLineRules))]
    public async Task Create_RejectsARequestThatBreaksTheContract(string path, string json, string key, string message)
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var body = ValidSegmentBody();
        SetField(body, path, JsonNode.Parse(json));

        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", body);

        await AssertValidationErrorsAsync(response, new() { [key] = [message] });
    }

    [Theory]
    [InlineData(0)]
    [InlineData(360)]
    public async Task Create_AcceptsAnAzimuthFrom0To360(int azimuth)
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var body = ValidSegmentBody();
        SetField(body, "shots[0].azimuth", azimuth);

        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", body);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    // The stations are 9.5 m apart in depth. The rule's cases are in SegmentValidatorTests.
    [Fact]
    public async Task Create_RejectsAShotShorterThanItsDepthChange_AndSavesNothing()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var body = ValidSegmentBody();
        SetField(body, "shots[0].distance", 9);

        var response = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", body);

        await AssertValidationErrorsAsync(response, new()
        {
            ["shots[0].distance"] = ["Distance must be at least the depth change between this shot's stations."],
        });
        AssertJson("[]", await GetJsonAsync(client, $"/api/projects/{projectId}/segments"));
    }

    // The contract's rules are checked first, and the validator's once they pass.
    [Fact]
    public async Task Create_ReportsTheContractsProblemsTogether_ThenTheValidators_AndSavesNothing()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var projectId = await CreateProjectAsync(client);
        var body = ValidSegmentBody();
        SetField(body, "stations[0].depth", null);
        SetField(body, "shots[0].azimuth", 400);
        SetField(body, "shots[0].note", new string('a', 501));

        var first = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", body);

        await AssertValidationErrorsAsync(first, new()
        {
            ["stations[0].depth"] = ["Depth is required."],
            ["shots[0].azimuth"] = ["Azimuth must be from 0 to 360."],
        });

        SetField(body, "stations[0].depth", 3);
        SetField(body, "shots[0].azimuth", 45);

        var second = await client.PostAsJsonAsync($"/api/projects/{projectId}/segments", body);

        await AssertValidationErrorsAsync(second, new() { ["shots[0].note"] = ["Note must be 500 characters or fewer."] });
        AssertJson("[]", await GetJsonAsync(client, $"/api/projects/{projectId}/segments"));
        Assert.Equal(1, (int)(await GetJsonAsync(client, $"/api/projects/{projectId}/segments/new"))["number"]!);
    }

    // An unsurveyed line as JSON, each value written as JSON, and one given as null left out.
    private static string UnsurveyedLine(
        string? position = "0.5",
        string? offsetDistance = "3",
        string? offsetDirection = "90",
        string? direction = "45",
        string? note = null)
    {
        var fields = new (string Name, string? Json)[]
        {
            ("position", position),
            ("offsetDistance", offsetDistance),
            ("offsetDirection", offsetDirection),
            ("direction", direction),
            ("note", note),
        };

        return $"{{ {string.Join(", ", fields.Where(field => field.Json is not null).Select(field => $"\"{field.Name}\": {field.Json}"))} }}";
    }
}
