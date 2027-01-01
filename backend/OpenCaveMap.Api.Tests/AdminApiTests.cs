using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;

namespace OpenCaveMap.Api.Tests;

// Who is an admin, and what the Admin page's endpoint returns to them. The tests of what it returns each
// have a database of their own, since the endpoint reads every user.
public class AdminApiTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
{
    private const string ServiceToken = "service-token-for-tests";

    // The admin's email in the setting for the tests of Google sign-in.
    private const string AdminEmail = "Admin@example.com";

    private static readonly DateTimeOffset Now = new(2026, 12, 31, 15, 30, 0, TimeSpan.Zero);

    [Theory]
    [InlineData(TestApi.AdminToken, true)]
    [InlineData("test:Admin", true)]
    [InlineData("test:administrator", false)]
    [InlineData(ServiceToken, false)]
    public async Task AnAdmin_IsATestUserTheSettingNames(string token, bool isAdmin)
    {
        // The service user stays out even if the setting names it.
        await using var webFactory = TestApi.Configure(
            factory, serviceToken: ServiceToken, admins: $"someone@example.com, {TestApi.AdminToken}, service:ci");

        await AssertAdminAsync(webFactory, token, isAdmin);
    }

    [Theory]
    [InlineData("admin@EXAMPLE.com", true, true)]
    [InlineData("admin@example.com", false, false)]
    [InlineData("admin@example.com", null, false)]
    [InlineData("other@example.com", true, false)]
    public async Task AnAdmin_IsAGoogleUserWithAListedEmail_OnlyWhenItIsVerified(
        string email, bool? emailVerified, bool isAdmin)
    {
        await using var webFactory = GoogleSignIn.Enable(TestApi.Configure(factory, admins: AdminEmail));

        await AssertAdminAsync(webFactory, GoogleSignIn.CreateToken(email, emailVerified), isAdmin);
    }

    [Fact]
    public async Task Get_ReturnsEveryUserButTheServiceUser_TheAdminIncluded()
    {
        var clock = new TestClock(Now.AddDays(-1));
        await using var webFactory = GoogleSignIn.Enable(
            TestApi.Configure(factory, serviceToken: ServiceToken, clock: clock, ownDatabase: true));
        await JoinAsync(webFactory, ServiceToken);
        await JoinAsync(webFactory, GoogleSignIn.CreateToken("ann@example.com", emailVerified: true));
        clock.Now = Now;

        var response = await GetAdminAsync(webFactory);

        Assert.Equal(2, (int)response["totals"]!["users"]!);
        Assert.Equal(
            [
                ("Google User", "ann@example.com", Now.AddDays(-1)),
                ("admin", null, Now),
            ],
            response["users"]!.AsArray()
                .Select(user => (
                    (string?)user!["name"],
                    (string?)user["email"],
                    user["joinedAt"]!.GetValue<DateTimeOffset>()))
                .OrderBy(user => user.Item3));
    }

    // The last N days are today and the N - 1 UTC days before it, so they start at midnight.
    [Fact]
    public async Task Get_CountsTheUsersWhoJoinedInTheLast7And30Days()
    {
        var clock = new TestClock(Now);
        await using var webFactory = TestApi.Configure(factory, clock: clock, ownDatabase: true);
        var joined = new[]
        {
            new DateTimeOffset(2026, 12, 1, 23, 59, 59, TimeSpan.Zero),
            new DateTimeOffset(2026, 12, 2, 0, 0, 0, TimeSpan.Zero),
            new DateTimeOffset(2026, 12, 24, 23, 59, 59, TimeSpan.Zero),
            new DateTimeOffset(2026, 12, 25, 0, 0, 0, TimeSpan.Zero),
        };
        foreach (var time in joined)
        {
            clock.Now = time;
            await JoinAsync(webFactory, $"test:Joined {time:O}");
        }

        // The admin joins now, so is in both.
        clock.Now = Now;
        var totals = (await GetAdminAsync(webFactory))["totals"]!;

        Assert.Equal(5, (int)totals["users"]!);
        Assert.Equal(2, (int)totals["usersJoinedLast7Days"]!);
        Assert.Equal(4, (int)totals["usersJoinedLast30Days"]!);
    }

    private static async Task AssertAdminAsync(WebApplicationFactory<Program> webFactory, string token, bool isAdmin)
    {
        using var client = TestApi.CreateClient(webFactory, token);

        var me = await client.GetFromJsonAsync<JsonObject>("/api/me");
        var response = await client.GetAsync("/api/admin");

        Assert.Equal(isAdmin, (bool)me!["isAdmin"]!);
        Assert.Equal(isAdmin ? HttpStatusCode.OK : HttpStatusCode.Forbidden, response.StatusCode);
    }

    // A user joins with their first request.
    private static async Task JoinAsync(WebApplicationFactory<Program> webFactory, string token)
    {
        using var client = TestApi.CreateClient(webFactory, token);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/me")).StatusCode);
    }

    private static async Task<JsonObject> GetAdminAsync(WebApplicationFactory<Program> webFactory)
    {
        using var client = TestApi.CreateClient(webFactory, TestApi.AdminToken);
        return (await client.GetFromJsonAsync<JsonObject>("/api/admin"))!;
    }
}
