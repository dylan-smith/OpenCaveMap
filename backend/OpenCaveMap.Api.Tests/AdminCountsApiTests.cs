using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using OpenCaveMap.Api.Data;
using OpenCaveMap.Api.Models;
using static OpenCaveMap.Api.Tests.AdminApiHelpers;
using static OpenCaveMap.Api.Tests.ConnectionApiHelpers;
using static OpenCaveMap.Api.Tests.MnemoApiHelpers;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// What each user has made, as the Admin page's endpoint returns it. Each test has a database of its own, since the
// endpoint reads every user.
public class AdminCountsApiTests(WebApplicationFactory<Program> factory) : IClassFixture<WebApplicationFactory<Program>>
{
    private const string Ann = "Ann";
    private const string AnnToken = "test:Ann";
    private const string ServiceToken = "service-token-for-tests";

    private const string NothingMade =
        """
        { "projects": 0, "segments": 0, "importedSegments": 0, "typedSegments": 0, "stations": 0, "connections": 0,
          "lineMarkers": 0, "unsurveyedLines": 0, "unitSystems": [], "hasSampleProject": true }
        """;

    // The sample is still the sample once it has another name, unit system and segment.
    [Fact]
    public async Task ASampleProject_IsNotCounted_EvenOnceChanged()
    {
        await using var webFactory = TestApi.Configure(factory, ownDatabase: true);
        using var ann = TestApi.CreateClient(webFactory, AnnToken);
        var sampleId = await SampleProjectIdAsync(ann);

        AssertMade(NothingMade, await GetAdminUserAsync(webFactory, Ann));

        await PutJsonAsync(
            ann, $"/api/projects/{sampleId}", new JsonObject { ["name"] = "Ann's cave", ["unitSystem"] = "imperial" });
        await CreateSegmentAsync(ann, sampleId, "2026-11-21", unitSystem: "imperial");

        AssertMade(NothingMade, await GetAdminUserAsync(webFactory, Ann));
    }

    [Fact]
    public async Task WhatAUserMakes_IsCounted_AndStaysSoOnceTheirSampleIsDeleted()
    {
        await using var webFactory = TestApi.Configure(factory, ownDatabase: true);
        using var ann = TestApi.CreateClient(webFactory, AnnToken);
        var sampleId = await SampleProjectIdAsync(ann);
        var projectId = await CreateProjectAsync(ann);
        var emptyProjectId = await CreateProjectAsync(ann);
        await CreateProjectAsync(ann);

        // Three segments typed in, of two stations each, and two imported, of two and three.
        var body = ValidSegmentBody();
        body["shots"]![0]!["lineMarkers"] = new JsonArray(Cookie(0.1), Cookie(0.2), Cookie(0.3), Cookie(0.4));
        body["shots"]![0]!["unsurveyedLines"] = new JsonArray([.. Enumerable.Range(1, 6).Select(UnsurveyedLine)]);
        var main = await PostCreatedAsync(ann, $"/api/projects/{projectId}/segments", body);
        var jump = await CreateSegmentAsync(ann, projectId, "2026-11-21");
        await CreateSegmentAsync(ann, projectId, "2026-11-22");
        await ConnectAsync(ann, projectId, StationId(main, 1), StationId(jump, 0));
        var imported = await ImportAsync(ann, projectId, Excerpt, (1, "2026-11-10"), (2, "2026-11-10"));
        Assert.Equal(HttpStatusCode.OK, imported.StatusCode);

        AssertMade(Made(unitSystems: """["metric"]""", hasSampleProject: "true"), await GetAdminUserAsync(webFactory, Ann));

        await SetUnitSystemAsync(ann, emptyProjectId, "imperial");
        Assert.Equal(HttpStatusCode.NoContent, (await ann.DeleteAsync($"/api/projects/{sampleId}")).StatusCode);

        AssertMade(
            Made(unitSystems: """["imperial", "metric"]""", hasSampleProject: "false"),
            await GetAdminUserAsync(webFactory, Ann));
        AssertMade(NothingMade, await GetAdminUserAsync(webFactory, "admin"));

        static string Made(string unitSystems, string hasSampleProject)
        {
            return $$"""
                { "projects": 3, "segments": 5, "importedSegments": 2, "typedSegments": 3, "stations": 11, "connections": 1,
                  "lineMarkers": 4, "unsurveyedLines": 6, "unitSystems": {{unitSystems}},
                  "hasSampleProject": {{hasSampleProject}} }
                """;
        }
    }

    [Fact]
    public async Task TheTotals_CountEveryUsersProjectsAndSegments_ButNotSamplesOrTheServiceUsers()
    {
        await using var webFactory = TestApi.Configure(factory, serviceToken: ServiceToken, ownDatabase: true);
        foreach (var (token, segments) in new[] { (AnnToken, 2), ("test:Bea", 1), (ServiceToken, 4) })
        {
            using var client = TestApi.CreateClient(webFactory, token);
            var projectId = await CreateProjectAsync(client);
            for (var i = 0; i < segments; i++)
            {
                await CreateSegmentAsync(client, projectId, "2026-11-21");
            }
        }

        var totals = (await GetAdminAsync(webFactory))["totals"]!;

        Assert.Equal(2, (int)totals["projects"]!);
        Assert.Equal(3, (int)totals["segments"]!);
        // All of them, and each user's sample, were added just now.
        Assert.Equal(2, (int)totals["projectsAddedLast30Days"]!);
        Assert.Equal(3, (int)totals["segmentsAddedLast30Days"]!);
    }

    // The last 30 days are today and the 29 UTC days before it, so they start at midnight.
    [Fact]
    public async Task TheTotals_CountTheProjectsAndSegmentsAddedInTheLast30Days_TypedOrImported()
    {
        var now = new DateTimeOffset(2026, 12, 31, 15, 30, 0, TimeSpan.Zero);
        var clock = new TestClock(now);
        await using var webFactory = TestApi.Configure(factory, clock: clock, ownDatabase: true);
        await AddProjectAndSegmentWithNoCreatedTimeAsync(webFactory);
        using var ann = TestApi.CreateClient(webFactory, AnnToken);
        var times = new[]
        {
            new DateTimeOffset(2026, 12, 1, 23, 59, 59, TimeSpan.Zero),
            new DateTimeOffset(2026, 12, 2, 0, 0, 0, TimeSpan.Zero),
            now,
        };
        foreach (var time in times)
        {
            clock.Now = time;
            var projectId = await CreateProjectAsync(ann);
            await CreateSegmentAsync(ann, projectId, "2026-11-21");
            var imported = await ImportAsync(ann, projectId, Excerpt, (1, "2026-11-10"), (2, "2026-11-10"));
            Assert.Equal(HttpStatusCode.OK, imported.StatusCode);
        }

        var totals = (await GetAdminAsync(webFactory))["totals"]!;

        Assert.Equal(4, (int)totals["projects"]!);
        Assert.Equal(10, (int)totals["segments"]!);
        Assert.Equal(2, (int)totals["projectsAddedLast30Days"]!);
        Assert.Equal(6, (int)totals["segmentsAddedLast30Days"]!);
    }

    // As they were before created times were recorded, which is the one thing a request can't set up.
    private static async Task AddProjectAndSegmentWithNoCreatedTimeAsync(WebApplicationFactory<Program> webFactory)
    {
        using var scope = webFactory.Services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<OpenCaveMapDbContext>();
        var project = new Project { Name = "Blue Spring", User = new User { Subject = "test:early" } };
        dbContext.Segments.Add(new Segment { Project = project, Number = 1 });
        await dbContext.SaveChangesAsync();
    }

    private static async Task<int> SampleProjectIdAsync(HttpClient newUser)
    {
        return (int)Assert.Single((await GetJsonAsync(newUser, "/api/projects")).AsArray())!["id"]!;
    }

    // Everything the user's row has about what they have made. The unit systems come in no particular order.
    private static void AssertMade(string expected, JsonNode user)
    {
        string[] others =
        [
            "name", "email", "joinedAt", "lastActiveAt", "activeDaysLast7Days", "activeDaysLast30Days", "activeDaysTotal",
        ];
        var made = user.DeepClone().AsObject();
        foreach (var field in others)
        {
            made.Remove(field);
        }

        made["unitSystems"] = new JsonArray(
            [.. made["unitSystems"]!.AsArray().Select(unit => (string)unit!).Order().Select(unit => JsonValue.Create(unit))]);
        AssertJson(expected, made);
    }

    private static JsonObject Cookie(double position)
    {
        return new JsonObject { ["position"] = position, ["type"] = "cookie", ["color"] = "white" };
    }

    private static JsonNode UnsurveyedLine(int offsetDistance)
    {
        return new JsonObject
        {
            ["position"] = 0.5,
            ["offsetDistance"] = offsetDistance,
            ["offsetDirection"] = 90,
            ["direction"] = 80,
        };
    }
}
