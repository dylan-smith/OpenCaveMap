using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;

namespace OpenCaveMap.Api.Tests;

// The projects endpoints, over HTTP. AuthenticationTests covers keeping one user's projects from another.
public class ProjectsApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> webFactory = TestApi.Configure(factory);

    [Fact]
    public async Task GetAll_OrdersProjectsByName()
    {
        using var client = await TestApi.SignInWithNoProjectsAsync(webFactory);
        await CreateProjectAsync(client, "Zulu");
        await CreateProjectAsync(client, "Alpha");

        var projects = await GetJsonAsync(client, "/api/projects");

        Assert.Equal(["Alpha", "Zulu"], projects.AsArray().Select(project => (string?)project!["name"]));
    }

    [Fact]
    public async Task CreateAndUpdate_TrimTheName()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);

        var created = await client.PostAsJsonAsync("/api/projects", new { name = "  Weekly  " });
        var id = (int)(await created.Content.ReadFromJsonAsync<JsonNode>())!["id"]!;
        var afterCreate = await GetJsonAsync(client, $"/api/projects/{id}");
        var updated = await client.PutAsJsonAsync($"/api/projects/{id}", new { name = "  Workday  " });

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        Assert.Equal("Weekly", (string?)afterCreate["name"]);
        Assert.Equal(HttpStatusCode.OK, updated.StatusCode);
        Assert.Equal("Workday", (string?)(await updated.Content.ReadFromJsonAsync<JsonNode>())!["name"]);
        Assert.Equal("Workday", (string?)(await GetJsonAsync(client, $"/api/projects/{id}"))["name"]);
    }

    // Names are unique for each user whatever their case, so "daily" clashes with "Daily".
    [Theory]
    [InlineData("Daily")]
    [InlineData("daily")]
    [InlineData("  DAILY  ")]
    public async Task CreateAndUpdate_RejectANameTheUserAlreadyHas(string name)
    {
        using var client = await TestApi.SignInWithNoProjectsAsync(webFactory);
        await CreateProjectAsync(client, "Daily");
        var otherId = await CreateProjectAsync(client, "Other");

        var created = await client.PostAsJsonAsync("/api/projects", new { name });
        var updated = await client.PutAsJsonAsync($"/api/projects/{otherId}", new { name });

        Assert.Equal(HttpStatusCode.Conflict, created.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, updated.StatusCode);
        var projects = await GetJsonAsync(client, "/api/projects");
        Assert.Equal(["Daily", "Other"], projects.AsArray().Select(project => (string?)project!["name"]));
    }

    [Fact]
    public async Task GetUpdateAndDelete_ReturnNotFound_ForAProjectThatDoesNotExist()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var url = $"/api/projects/{int.MaxValue}";

        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync(url)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.PutAsJsonAsync(url, new { name = "Cave" })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.DeleteAsync(url)).StatusCode);
    }

    [Fact]
    public async Task Update_ReturnsNotFound_ForAnotherUsersProject()
    {
        using var alice = TestApi.SignInAsNewUser(webFactory, "Alice");
        using var bob = TestApi.SignInAsNewUser(webFactory, "Bob");
        var id = await CreateProjectAsync(alice);

        var response = await bob.PutAsJsonAsync($"/api/projects/{id}", new { name = "Mine" });

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("Cave", (string?)(await GetJsonAsync(alice, $"/api/projects/{id}"))["name"]);
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("""{ "name": null }""")]
    [InlineData("""{ "name": "" }""")]
    [InlineData("""{ "name": "   " }""")]
    public async Task CreateAndUpdate_RejectAMissingOrBlankName(string json)
    {
        using var client = await TestApi.SignInWithNoProjectsAsync(webFactory);
        var id = await CreateProjectAsync(client);

        var created = await client.PostAsJsonAsync("/api/projects", JsonNode.Parse(json));
        var updated = await client.PutAsJsonAsync($"/api/projects/{id}", JsonNode.Parse(json));

        await AssertValidationErrorsAsync(created, new() { ["name"] = ["Project name is required."] });
        await AssertValidationErrorsAsync(updated, new() { ["name"] = ["Project name is required."] });
        var project = Assert.Single((await GetJsonAsync(client, "/api/projects")).AsArray())!;
        Assert.Equal("Cave", (string?)project["name"]);
    }

    [Fact]
    public async Task CreateAndUpdate_RejectANameOver200Characters()
    {
        using var client = await TestApi.SignInWithNoProjectsAsync(webFactory);
        var id = await CreateProjectAsync(client);
        var name = new string('a', 201);

        var created = await client.PostAsJsonAsync("/api/projects", new { name });
        var updated = await client.PutAsJsonAsync($"/api/projects/{id}", new { name });

        await AssertValidationErrorsAsync(created, new() { ["name"] = ["Project name must be 200 characters or fewer."] });
        await AssertValidationErrorsAsync(updated, new() { ["name"] = ["Project name must be 200 characters or fewer."] });
        var project = Assert.Single((await GetJsonAsync(client, "/api/projects")).AsArray())!;
        Assert.Equal("Cave", (string?)project["name"]);
    }

    [Fact]
    public async Task Create_AcceptsA200CharacterName()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var name = new string('a', 200);

        var response = await client.PostAsJsonAsync("/api/projects", new { name });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.Equal(name, (string?)(await response.Content.ReadFromJsonAsync<JsonNode>())!["name"]);
    }

    [Fact]
    public async Task ANewProject_IsMetric()
    {
        using var client = await TestApi.SignInWithNoProjectsAsync(webFactory);

        var response = await client.PostAsJsonAsync("/api/projects", new { name = "Cave" });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = (await response.Content.ReadFromJsonAsync<JsonNode>())!;
        Assert.Equal("metric", (string?)created["unitSystem"]);
        Assert.Equal("metric", (string?)(await GetJsonAsync(client, $"/api/projects/{created["id"]}"))["unitSystem"]);
        Assert.Equal("metric", (string?)(await GetJsonAsync(client, "/api/projects"))[0]!["unitSystem"]);
    }

    [Fact]
    public async Task Create_SetsTheUnitSystem_WhenOneIsGiven()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);

        var response = await client.PostAsJsonAsync("/api/projects", new { name = "Cave", unitSystem = "imperial" });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.Equal("imperial", (string?)(await response.Content.ReadFromJsonAsync<JsonNode>())!["unitSystem"]);
    }

    [Fact]
    public async Task Update_ChangesTheUnitSystem_WhenOneIsGiven()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var id = await CreateProjectAsync(client);

        var toImperial = await client.PutAsJsonAsync($"/api/projects/{id}", new { name = "Cave", unitSystem = "imperial" });
        var afterImperial = await GetJsonAsync(client, $"/api/projects/{id}");
        var toMetric = await client.PutAsJsonAsync($"/api/projects/{id}", new { name = "Cave", unitSystem = "metric" });
        var afterMetric = await GetJsonAsync(client, $"/api/projects/{id}");

        Assert.Equal(HttpStatusCode.OK, toImperial.StatusCode);
        Assert.Equal("imperial", (string?)(await toImperial.Content.ReadFromJsonAsync<JsonNode>())!["unitSystem"]);
        Assert.Equal("imperial", (string?)afterImperial["unitSystem"]);
        Assert.Equal(HttpStatusCode.OK, toMetric.StatusCode);
        Assert.Equal("metric", (string?)afterMetric["unitSystem"]);
    }

    [Fact]
    public async Task Update_LeavesTheUnitSystemAsItWas_WhenNoneIsGiven()
    {
        using var client = TestApi.SignInAsNewUser(webFactory);
        var id = await CreateProjectAsync(client);
        await client.PutAsJsonAsync($"/api/projects/{id}", new { name = "Cave", unitSystem = "imperial" });

        var response = await client.PutAsJsonAsync($"/api/projects/{id}", new { name = "Renamed cave" });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var project = await GetJsonAsync(client, $"/api/projects/{id}");
        Assert.Equal("Renamed cave", (string?)project["name"]);
        Assert.Equal("imperial", (string?)project["unitSystem"]);
    }

    // A unit system is sent by its name, exactly as responses write it.
    [Theory]
    [InlineData("\"feet\"")]
    [InlineData("\"Imperial\"")]
    [InlineData("\"\"")]
    [InlineData("1")]
    public async Task CreateAndUpdate_RejectAnUnknownUnitSystem(string json)
    {
        using var client = await TestApi.SignInWithNoProjectsAsync(webFactory);
        var id = await CreateProjectAsync(client);
        var unitSystem = JsonNode.Parse(json);

        var created = await client.PostAsJsonAsync(
            "/api/projects", new JsonObject { ["name"] = "Other cave", ["unitSystem"] = unitSystem!.DeepClone() });
        var updated = await client.PutAsJsonAsync(
            $"/api/projects/{id}", new JsonObject { ["name"] = "Renamed cave", ["unitSystem"] = unitSystem.DeepClone() });

        Assert.Equal(HttpStatusCode.BadRequest, created.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, updated.StatusCode);
        var projects = await GetJsonAsync(client, "/api/projects");
        var project = Assert.Single(projects.AsArray())!;
        Assert.Equal("Cave", (string?)project["name"]);
        Assert.Equal("metric", (string?)project["unitSystem"]);
    }

    private static async Task<int> CreateProjectAsync(HttpClient client, string name = "Cave")
    {
        var response = await client.PostAsJsonAsync("/api/projects", new { name });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (int)(await response.Content.ReadFromJsonAsync<JsonNode>())!["id"]!;
    }

    private static async Task<JsonNode> GetJsonAsync(HttpClient client, string url)
    {
        var response = await client.GetAsync(url);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonNode>())!;
    }

    private static async Task AssertValidationErrorsAsync(HttpResponseMessage response, Dictionary<string, string[]> expected)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ValidationProblem>();
        Assert.Equal(
            expected.OrderBy(error => error.Key, StringComparer.Ordinal),
            problem!.Errors.OrderBy(error => error.Key, StringComparer.Ordinal));
    }

    private sealed record ValidationProblem(string Title, Dictionary<string, string[]> Errors);
}
