using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace OpenCaveMap.Api.Tests;

// Runs the real API in-process for tests that go over HTTP.
internal static class TestApi
{
    // The API runs on the in-memory database unless it's given a SQL Server connection string. The setting is made
    // here, not left to the environment, so a machine that turns it off (the dev container does) can't point the
    // tests at a real database.
    public static WebApplicationFactory<Program> Configure(
        WebApplicationFactory<Program> factory,
        bool allowTestSignIn = true,
        string serviceToken = "",
        string? sqlConnectionString = null)
    {
        return factory.WithWebHostBuilder(builder =>
        {
            builder
                .UseEnvironment("Development")
                .UseSetting("UseInMemoryDatabase", (sqlConnectionString is null).ToString())
                .UseSetting("Authentication:AllowTestSignIn", allowTestSignIn.ToString())
                .UseSetting("Authentication:ServiceToken", serviceToken);

            if (sqlConnectionString is not null)
            {
                builder.UseSetting("ConnectionStrings:OpenCaveMap", sqlConnectionString);
            }
        });
    }

    public static HttpClient CreateClient(WebApplicationFactory<Program> webFactory, string? token)
    {
        var client = webFactory.CreateClient();

        if (token is not null)
        {
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        }

        return client;
    }

    // Signs in as a new test user. The database is shared by every test using the factory, so each test
    // gets a user, and so projects, of its own.
    public static HttpClient SignInAsNewUser(WebApplicationFactory<Program> webFactory, string name = "Tester")
    {
        return CreateClient(webFactory, $"test:{name} {Guid.NewGuid()}");
    }

    // Signs in as a new test user and deletes the sample project they're given, for tests of the user's list of
    // projects.
    public static async Task<HttpClient> SignInWithNoProjectsAsync(WebApplicationFactory<Program> webFactory)
    {
        var client = SignInAsNewUser(webFactory);
        var projects = await client.GetFromJsonAsync<JsonArray>("/api/projects");
        foreach (var project in projects!)
        {
            var response = await client.DeleteAsync($"/api/projects/{project!["id"]}");
            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        }

        return client;
    }
}
