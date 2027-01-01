using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using OpenCaveMap.Api.Data;

namespace OpenCaveMap.Api.Tests;

// Runs the real API in-process for tests that go over HTTP.
internal static class TestApi
{
    public const string AdminToken = "test:admin";

    // The API runs on the in-memory database unless it's given a SQL Server connection string. The setting is made
    // here, not left to the environment, so a machine that turns it off (the dev container does) can't point the
    // tests at a real database.
    // It runs on the system clock unless it's given one. admins is the setting that lists them (see Admins).
    // Every in-process API shares one in-memory database, so a test that reads across all users asks for its own.
    public static WebApplicationFactory<Program> Configure(
        WebApplicationFactory<Program> factory,
        bool allowTestSignIn = true,
        string serviceToken = "",
        string? sqlConnectionString = null,
        string admins = AdminToken,
        TimeProvider? clock = null,
        bool ownDatabase = false)
    {
        return factory.WithWebHostBuilder(builder =>
        {
            builder
                .UseEnvironment("Development")
                .UseSetting("UseInMemoryDatabase", (sqlConnectionString is null).ToString())
                .UseSetting("Authentication:AllowTestSignIn", allowTestSignIn.ToString())
                .UseSetting("Authentication:ServiceToken", serviceToken)
                .UseSetting("Authentication:Admins", admins);

            if (sqlConnectionString is not null)
            {
                builder.UseSetting("ConnectionStrings:OpenCaveMap", sqlConnectionString);
            }

            if (clock is not null)
            {
                builder.ConfigureTestServices(services => services.AddSingleton(clock));
            }

            if (ownDatabase)
            {
                var databaseName = Guid.NewGuid().ToString();
                builder.ConfigureTestServices(services => services.ConfigureDbContext<OpenCaveMapDbContext>(
                    options => options.UseInMemoryDatabase(databaseName)));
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
