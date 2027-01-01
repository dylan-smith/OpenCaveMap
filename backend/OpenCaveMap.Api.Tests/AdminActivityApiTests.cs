using System.Globalization;
using System.Net;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Models;
using static OpenCaveMap.Api.Tests.AdminApiHelpers;

namespace OpenCaveMap.Api.Tests;

// When users are active, as the Admin page's endpoint returns it. Each test sets the time and has a database of its
// own, since the endpoint reads every user.
public class AdminActivityApiTests(WebApplicationFactory<Program> factory)
    : IClassFixture<WebApplicationFactory<Program>>
{
    private const string Ann = "Ann";
    private const string AnnToken = "test:Ann";

    // The user joins at 23:30 and sends each later request in turn. The last active time moves only when it is more
    // than an hour old, even on a new day, and a day is counted once.
    [Theory]
    [InlineData("2026-12-30T23:30:00Z", 1, "2026-12-30T23:30:00Z")]
    [InlineData("2026-12-30T23:59:59Z", 1, "2026-12-30T23:30:00Z")]
    [InlineData("2026-12-31T00:00:00Z", 2, "2026-12-30T23:30:00Z")]
    [InlineData("2026-12-31T00:30:00Z", 2, "2026-12-30T23:30:00Z")]
    [InlineData("2026-12-31T00:30:01Z", 2, "2026-12-31T00:30:01Z")]
    [InlineData("2026-12-31T23:59:59Z", 2, "2026-12-31T23:59:59Z")]
    public async Task ARequest_RecordsItsDayOnce_AndTheLastActiveTimeToTheHour(
        string lastRequest, int expectedDays, string expectedLastActive)
    {
        var joined = Time("2026-12-30T23:30:00Z");
        var clock = new TestClock(joined);
        await using var webFactory = TestApi.Configure(factory, clock: clock, ownDatabase: true);
        await SendRequestAsync(webFactory, AnnToken);

        clock.Now = Time(lastRequest);
        await SendRequestAsync(webFactory, AnnToken);
        await SendRequestAsync(webFactory, AnnToken);

        AssertActivity(
            await GetAdminUserAsync(webFactory, Ann), Time(expectedLastActive), expectedDays, expectedDays, expectedDays);
    }

    // The day is recorded before the request reaches its endpoint, so one that isn't let in counts too.
    [Fact]
    public async Task ARequestTheUserIsNotAllowedToMake_StillRecordsTheDay()
    {
        var clock = new TestClock(Time("2026-12-30T12:00:00Z"));
        await using var webFactory = TestApi.Configure(factory, clock: clock, ownDatabase: true);
        await SendRequestAsync(webFactory, AnnToken);

        clock.Now = clock.Now.AddDays(1);
        using (var client = TestApi.CreateClient(webFactory, AnnToken))
        {
            Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/admin")).StatusCode);
        }

        AssertActivity(await GetAdminUserAsync(webFactory, Ann), clock.Now, 2, 2, 2);
    }

    // The user had an account before activity was recorded, which is the one thing a request can't set up.
    [Fact]
    public async Task AUserWithNoRequestSinceActivityWasRecorded_HasNone_UntilTheirNextRequest()
    {
        var clock = new TestClock(Time("2026-12-31T12:00:00Z"));
        await using var webFactory = TestApi.Configure(factory, clock: clock, ownDatabase: true);
        using (var scope = webFactory.Services.CreateScope())
        {
            var dbContext = scope.ServiceProvider.GetRequiredService<OpenCaveMapDbContext>();
            // A test user's subject is their token in lower case.
            dbContext.Users.Add(new User { Subject = "test:ann", DisplayName = Ann, CreatedAt = clock.Now.AddDays(-60) });
            await dbContext.SaveChangesAsync();
        }

        AssertActivity(await GetAdminUserAsync(webFactory, Ann), null, 0, 0, 0);

        await SendRequestAsync(webFactory, AnnToken);

        AssertActivity(await GetAdminUserAsync(webFactory, Ann), clock.Now, 1, 1, 1);
    }

    // The last N days are today and the N - 1 UTC days before it, so they start at midnight.
    [Fact]
    public async Task Get_CountsActivityInTheLast7And30Days()
    {
        var clock = new TestClock(Time("2026-11-01T12:00:00Z"));
        await using var webFactory = TestApi.Configure(factory, clock: clock, ownDatabase: true);
        // Each user joined long before, and was active again at one time. Ann was at all of them.
        string[] times = ["2026-12-01T23:59:59Z", "2026-12-02T00:00:00Z", "2026-12-24T23:59:59Z", "2026-12-25T00:00:00Z"];
        foreach (var token in times.Select(OnceActive).Append(AnnToken))
        {
            await SendRequestAsync(webFactory, token);
        }

        foreach (var time in times)
        {
            clock.Now = Time(time);
            await SendRequestAsync(webFactory, OnceActive(time));
            await SendRequestAsync(webFactory, AnnToken);
        }

        // The admin is active now, so is in both totals.
        clock.Now = Time("2026-12-31T15:30:00Z");
        var response = await GetAdminAsync(webFactory);

        Assert.Equal(3, (int)response["totals"]!["usersActiveLast7Days"]!);
        Assert.Equal(5, (int)response["totals"]!["usersActiveLast30Days"]!);
        // Her last request came a second after the one before, so it left her last active time as it was.
        AssertActivity(await GetAdminUserAsync(webFactory, Ann), Time(times[2]), 1, 3, 5);

        static string OnceActive(string time)
        {
            return $"test:Active at {time}";
        }
    }

    private static void AssertActivity(JsonNode user, DateTimeOffset? lastActive, int last7Days, int last30Days, int total)
    {
        Assert.Equal(
            (lastActive, last7Days, last30Days, total),
            (
                user["lastActiveAt"]?.GetValue<DateTimeOffset>(),
                (int)user["activeDaysLast7Days"]!,
                (int)user["activeDaysLast30Days"]!,
                (int)user["activeDaysTotal"]!));
    }

    private static DateTimeOffset Time(string time)
    {
        return DateTimeOffset.Parse(time, CultureInfo.InvariantCulture);
    }
}
