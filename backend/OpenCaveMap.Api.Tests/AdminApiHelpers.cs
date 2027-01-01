using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;

namespace OpenCaveMap.Api.Tests;

internal static class AdminApiHelpers
{
    // Any signed-in request: a user joins with their first, and each one is activity.
    public static async Task SendRequestAsync(WebApplicationFactory<Program> webFactory, string token)
    {
        using var client = TestApi.CreateClient(webFactory, token);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/me")).StatusCode);
    }

    // What the Admin page's endpoint returns to the admin.
    public static async Task<JsonObject> GetAdminAsync(WebApplicationFactory<Program> webFactory)
    {
        using var client = TestApi.CreateClient(webFactory, TestApi.AdminToken);
        return (await client.GetFromJsonAsync<JsonObject>("/api/admin"))!;
    }

    // The one user of that name in it.
    public static async Task<JsonNode> GetAdminUserAsync(WebApplicationFactory<Program> webFactory, string name)
    {
        return Assert.Single(
            (await GetAdminAsync(webFactory))["users"]!.AsArray(), user => (string?)user!["name"] == name)!;
    }
}
