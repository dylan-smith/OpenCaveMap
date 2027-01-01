using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;

namespace OpenCaveMap.Api.Tests;

// Who may use the Admin page's endpoint, and what it returns to them. The rules for an entry in the setting are in
// AdminsTests, and the days that count as recent in RecentDaysTests. The tests of what it returns each
// have a database of their own, since the endpoint reads every user.
public class AdminApiTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
{
    private const string ServiceToken = "service-token-for-tests";

    private const string AdminEmail = "admin@example.com";

    private static readonly DateTimeOffset Now = new(2026, 12, 31, 15, 30, 0, TimeSpan.Zero);

    [Theory]
    [InlineData(TestApi.AdminToken, true)]
    [InlineData("test:Someone else", false)]
    [InlineData(ServiceToken, false)]
    public async Task OnlyAListedTestUser_IsAnAdmin(string token, bool isAdmin)
    {
        // The service user stays out even if the setting names it.
        await using var webFactory = TestApi.Configure(
            factory, serviceToken: ServiceToken, admins: $"{TestApi.AdminToken}, service:ci");

        await AssertAdminAsync(webFactory, token, isAdmin);
    }

    // What the Google token says about the email, or null when it says nothing.
    [Theory]
    [InlineData(true, true)]
    [InlineData(false, false)]
    [InlineData(null, false)]
    public async Task AListedGoogleUser_IsAnAdmin_OnlyWhenTheTokenSaysTheEmailIsVerified(
        bool? emailVerified, bool isAdmin)
    {
        await using var webFactory = GoogleSignIn.Enable(TestApi.Configure(factory, admins: AdminEmail));

        await AssertAdminAsync(webFactory, GoogleSignIn.CreateToken(AdminEmail, emailVerified), isAdmin);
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

    // One joined the day before the last 30 days start, one on their first day, and one on the first of the last 7.
    [Fact]
    public async Task Get_CountsTheUsersWhoJoinedInTheLast7And30Days()
    {
        var clock = new TestClock(Now);
        await using var webFactory = TestApi.Configure(factory, clock: clock, ownDatabase: true);
        var joined = new[]
        {
            Now.AddDays(-30),
            Now.AddDays(-29),
            Now.AddDays(-6),
        };
        foreach (var time in joined)
        {
            clock.Now = time;
            await JoinAsync(webFactory, $"test:Joined {time:O}");
        }

        // The admin joins now, so is in both.
        clock.Now = Now;
        var totals = (await GetAdminAsync(webFactory))["totals"]!;

        Assert.Equal(4, (int)totals["users"]!);
        Assert.Equal(2, (int)totals["usersJoinedLast7Days"]!);
        Assert.Equal(3, (int)totals["usersJoinedLast30Days"]!);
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
