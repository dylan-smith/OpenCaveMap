using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.SqlClient;
using OpenCaveMap.Api.Projects;
using static OpenCaveMap.Api.Tests.ConnectionApiHelpers;
using static OpenCaveMap.Api.Tests.MnemoApiHelpers;
using static OpenCaveMap.Api.Tests.SegmentApiHelpers;

namespace OpenCaveMap.Api.Tests;

// What only a real database shows, over HTTP with the API on SQL Server: that the DbUp scripts and the EF model agree,
// that the columns hold what the validator lets through, and what the database itself enforces.
[Collection(SqlServerGroup.Name)]
public class SqlServerTests(SqlServerFixture sql)
{
    // A segment with no survey date shows that the column takes none.
    [Theory]
    [InlineData("metric", "2026-11-21")]
    [InlineData("imperial", null)]
    public async Task ProjectAndSegment_AreReadBackAsSent(string unitSystem, string? surveyDate)
    {
        using var client = TestApi.SignInAsNewUser(sql.Api);
        var project = await PostCreatedAsync(client, "/api/projects", new JsonObject
        {
            ["name"] = "Blue Spring",
            ["unitSystem"] = unitSystem,
        });
        var projectId = (int)project["id"]!;
        var body = SegmentBody(unitSystem, surveyDate, ["3", "12.5"], ["30"], "45", "Main line", "Good visibility", "Line arrow");

        var created = await PostCreatedAsync(client, $"/api/projects/{projectId}/segments", body);

        AssertJson(
            $$"""{ "id": {{projectId}}, "name": "Blue Spring", "unitSystem": "{{unitSystem}}" }""",
            await GetJsonAsync(client, $"/api/projects/{projectId}"));
        AssertJson(
            Expected(body, created).ToJsonString(),
            await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{created["id"]}"));
        // The list's query, which loads only the readings, translates to SQL.
        var listed = Assert.Single((await GetJsonAsync(client, $"/api/projects/{projectId}/segments")).AsArray())!;
        var stations = listed["readings"]!["stations"]!.AsArray();
        Assert.Equal(Depths(created), stations.Select(station => (decimal)station!["depth"]!));
        Assert.Equal([true, false], stations.Select(station => (bool)station!["openWater"]!));
        Assert.Equal(["endOfLine", "t"], stations.Select(station => (string?)station!["stationType"]));
    }

    // The largest readings the validator lets through, the smallest step it keeps, and text at each length limit,
    // in characters the columns must hold as Unicode.
    [Fact]
    public async Task ReadingsAndTextAtTheirLimits_AreStoredExactly()
    {
        using var client = TestApi.SignInAsNewUser(sql.Api);
        var name = new string('é', 200);
        var project = await PostCreatedAsync(client, "/api/projects", new JsonObject { ["name"] = name });
        var projectId = (int)project["id"]!;
        var rowNote = new string('ü', 500);
        var body = SegmentBody(
            "metric", "2026-11-21", ["0.000001", "99999.999999"], ["99999.999999"], "359.999", new string('ñ', 200), new string('ø', 2000), rowNote);

        var created = await PostCreatedAsync(client, $"/api/projects/{projectId}/segments", body);

        Assert.Equal(name, (string?)(await GetJsonAsync(client, $"/api/projects/{projectId}"))["name"]);
        AssertJson(
            Expected(body, created).ToJsonString(),
            await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{created["id"]}"));
    }

    // The scripts that added shot types and open water gave every shot and station already saved the column's default,
    // which must be a permanent shot and a station not in open water. A jump shot and an open water station set back to
    // those defaults show it. (The station type has no default: see StationTypeScriptTests.)
    [Fact]
    public async Task AShotAndAStationGivenTheirColumnsDefaults_AreAPermanentShotAndNotInOpenWater()
    {
        using var client = TestApi.SignInAsNewUser(sql.Api);
        var projectId = await CreateProjectAsync(client);
        var segment = await PostCreatedAsync(
            client,
            $"/api/projects/{projectId}/segments",
            SegmentBody("metric", "2026-11-21", ["3", "12.5"], ["30"], "45", "Main line", "Good visibility", "Line arrow"));
        Assert.Equal("jump", (string?)segment["shots"]![0]!["type"]);
        Assert.True((bool)segment["stations"]![0]!["openWater"]!);
        Assert.Equal(1, await sql.QueryScalarAsync<int>(
            "UPDATE Shots SET Type = DEFAULT WHERE Id = @id; SELECT @@ROWCOUNT;",
            new SqlParameter("id", (int)segment["shots"]![0]!["id"]!)));
        Assert.Equal(1, await sql.QueryScalarAsync<int>(
            "UPDATE Stations SET OpenWater = DEFAULT WHERE Id = @id; SELECT @@ROWCOUNT;",
            new SqlParameter("id", (int)segment["stations"]![0]!["id"]!)));

        var saved = await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{segment["id"]}");

        Assert.Equal("permanent", (string?)saved["shots"]![0]!["type"]);
        Assert.False((bool)saved["stations"]![0]!["openWater"]!);
    }

    // The fingerprint an import stores is read back whole, so the recording is listed as already imported. The
    // excerpt's B03 is at position 1.
    [Fact]
    public async Task ImportedSegment_KeepsItsRecordingsFingerprint()
    {
        using var client = TestApi.SignInAsNewUser(sql.Api);
        var projectId = await CreateProjectAsync(client);

        var imported = await ImportAsync(client, projectId, Excerpt, (1, "2026-03-06"));

        Assert.Equal(HttpStatusCode.OK, imported.StatusCode);
        var listed = await ListAsync(client, projectId, Excerpt);
        var recordings = (await listed.Content.ReadFromJsonAsync<JsonNode>())!.AsArray();
        Assert.Equal([false, true, false], recordings.Select(recording => (bool)recording!["alreadyImported"]!));
    }

    // The new user and their sample project are inserted in one transaction, through the retrying execution strategy,
    // in two saves: the rows, then the sample's connections, which the real schema's keys and check constraint must
    // allow. This is the one test that runs them on a real database: if any row were refused, the user's first request
    // would fail. What the sample holds is the API tests' to check.
    [Fact]
    public async Task ANewUser_IsGivenTheSampleProject()
    {
        using var client = TestApi.SignInAsNewUser(sql.Api);

        var projects = await GetJsonAsync(client, "/api/projects");

        Assert.Equal(SampleProject.Name, (string?)Assert.Single(projects.AsArray())!["name"]);
    }

    // On SQL Server the duplicate check leaves case to the column's collation.
    [Fact]
    public async Task ProjectName_DifferingOnlyInCaseFromAnother_IsAConflict()
    {
        using var client = TestApi.SignInAsNewUser(sql.Api);
        await PostCreatedAsync(client, "/api/projects", new JsonObject { ["name"] = "Blue Spring" });

        var response = await client.PostAsJsonAsync("/api/projects", new { name = "BLUE spring" });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    // Requests that read the project's last number together each try the next one. The unique index turns all but
    // one away, and the API saves those again with the numbers after it.
    [Fact]
    public async Task SegmentsCreatedAtOnce_GetDifferentNumbers()
    {
        using var client = TestApi.SignInAsNewUser(sql.Api);
        var projectId = await CreateProjectAsync(client);

        var created = await Task.WhenAll(
            Enumerable.Range(0, 4).Select(_ => CreateSegmentAsync(client, projectId, "2026-11-21")));

        Assert.Equal([1, 2, 3, 4], created.Select(segment => (int)segment["number"]!).Order());
    }

    // The API's query filters would hide rows left behind, so the tables are read directly.
    [Fact]
    public async Task DeletingAProject_RemovesItsSegmentsStationsAndShots()
    {
        using var client = TestApi.SignInAsNewUser(sql.Api);
        var projectId = await CreateProjectAsync(client);
        var first = (int)(await CreateSegmentAsync(client, projectId, "2026-11-21", distances: [5, 6]))["id"]!;
        var second = (int)(await CreateSegmentAsync(client, projectId, "2026-11-22"))["id"]!;
        Assert.Equal(5, await CountRowsAsync("Stations", first, second));

        var response = await client.DeleteAsync($"/api/projects/{projectId}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(0, await sql.QueryScalarAsync<int>(
            "SELECT COUNT(*) FROM Segments WHERE ProjectId = @projectId", new SqlParameter("projectId", projectId)));
        Assert.Equal(0, await CountRowsAsync("Stations", first, second));
        Assert.Equal(0, await CountRowsAsync("Shots", first, second));
    }

    // Values with every digit a double holds, a distance past what a reading may be, and notes at their limit in
    // characters that must be held as Unicode, are read back exactly, and so are a cookie and a REM, which have no
    // direction. Deleting the project leaves the deletion of the shots' line markers and unsurveyed lines to the
    // database's cascade, since the API doesn't load them.
    [Fact]
    public async Task LineMarkerAndUnsurveyedLine_AreReadBackAsSent_AndAreDeletedWithTheirShot()
    {
        using var client = TestApi.SignInAsNewUser(sql.Api);
        var projectId = await CreateProjectAsync(client);
        var body = SegmentBody("metric", "2026-11-21", ["3", "12.5"], ["30"], "45", "Main line", "Good visibility", "Tie-off");
        body["shots"]![0]!["lineMarkers"] = new JsonArray(
            new JsonObject
            {
                ["id"] = null,
                ["position"] = 0.12345678901234568,
                ["type"] = "arrow",
                ["direction"] = "towardsTo",
                ["color"] = "pink",
                ["note"] = new string('ß', 500),
            },
            new JsonObject { ["id"] = null, ["position"] = 0.5, ["type"] = "cookie", ["direction"] = null, ["color"] = "red", ["note"] = null },
            new JsonObject { ["id"] = null, ["position"] = 0.75, ["type"] = "rem", ["direction"] = null, ["color"] = "white", ["note"] = null });
        body["shots"]![0]!["unsurveyedLines"] = new JsonArray(new JsonObject
        {
            ["id"] = null,
            ["position"] = 0.12345678901234568,
            ["offsetDistance"] = 123456.78901234567,
            ["offsetDirection"] = 359.99999999999994,
            ["direction"] = 0.30000000000000004,
            ["note"] = new string('ß', 500),
        });

        var created = await PostCreatedAsync(client, $"/api/projects/{projectId}/segments", body);

        var expected = Expected(body, created);
        for (var index = 0; index < 3; index++)
        {
            expected["shots"]![0]!["lineMarkers"]![index]!["id"] = created["shots"]![0]!["lineMarkers"]![index]!["id"]!.DeepClone();
        }

        expected["shots"]![0]!["unsurveyedLines"]![0]!["id"] = created["shots"]![0]!["unsurveyedLines"]![0]!["id"]!.DeepClone();

        AssertJson(expected.ToJsonString(), await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{created["id"]}"));
        var shotId = (int)created["shots"]![0]!["id"]!;
        Assert.Equal(3, await CountLineMarkersAsync(shotId));
        Assert.Equal(1, await CountUnsurveyedLinesAsync(shotId));

        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/api/projects/{projectId}")).StatusCode);

        Assert.Equal(0, await CountLineMarkersAsync(shotId));
        Assert.Equal(0, await CountUnsurveyedLinesAsync(shotId));
    }

    // Shot 1.2's line marker and unsurveyed line are sent under shot 1.3 in the same replacement that removes shot 1.2.
    // The database deletes a removed shot's line markers and unsurveyed lines by its cascade, so each survives only if
    // it is moved off the shot first.
    [Fact]
    public async Task LineMarkerAndUnsurveyedLine_MovedOffAShotRemovedInTheSameSave_AreKept()
    {
        using var client = TestApi.SignInAsNewUser(sql.Api);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateSegmentAsync(client, projectId, "2026-11-21", distances: [5, 6, 7]);
        var url = $"/api/projects/{projectId}/segments/{segment["id"]}";
        var body = segment.DeepClone();
        body["shots"]![1]!["lineMarkers"] = new JsonArray(new JsonObject
        {
            ["id"] = null,
            ["position"] = 0.5,
            ["type"] = "arrow",
            ["direction"] = "towardsFrom",
            ["color"] = "red",
            ["note"] = null,
        });
        body["shots"]![1]!["unsurveyedLines"] = new JsonArray(new JsonObject
        {
            ["id"] = null,
            ["position"] = 0.5,
            ["offsetDistance"] = 3,
            ["offsetDirection"] = 0,
            ["direction"] = 45,
            ["note"] = null,
        });
        var withBoth = await PutJsonAsync(client, url, body);
        body = withBoth.DeepClone();
        foreach (var list in new[] { "lineMarkers", "unsurveyedLines" })
        {
            body["shots"]![2]![list] = withBoth["shots"]![1]![list]!.DeepClone();
        }

        body["stations"]!.AsArray().RemoveAt(2);
        body["shots"]!.AsArray().RemoveAt(1);

        await PutJsonAsync(client, url, body);

        var shots = (await GetJsonAsync(client, url))["shots"]!.AsArray();
        foreach (var list in new[] { "lineMarkers", "unsurveyedLines" })
        {
            AssertJson(
                $"[[], {withBoth["shots"]![1]![list]!.ToJsonString()}]",
                new JsonArray([.. shots.Select(shot => shot![list]!.DeepClone())]));
        }
    }

    // A station's keys in Connections don't cascade, since SQL Server refuses a second cascade path to the table, so a
    // connected station can only go if its connections go in the same save: when its segment is saved without it, and
    // when its segment is deleted. The project's own key does cascade, so deleting the project takes the rest. The
    // save's response gives the kept station its connection, so the query that finds it is run on SQL Server too.
    [Fact]
    public async Task ConnectedStations_CanBeRemoved_TakingTheirConnections_AndAProjectWithConnectionsCanBeDeleted()
    {
        using var client = TestApi.SignInAsNewUser(sql.Api);
        var projectId = await CreateProjectAsync(client);
        var segment = await CreateSegmentAsync(client, projectId, "2026-11-21", distances: [5, 6]);
        var two = await CreateSegmentAsync(client, projectId, "2026-11-21");
        var three = await CreateSegmentAsync(client, projectId, "2026-11-21");
        var four = await CreateSegmentAsync(client, projectId, "2026-11-21");
        await ConnectAsync(client, projectId, StationId(segment, 1), StationId(two, 0));
        await ConnectAsync(client, projectId, StationId(segment, 2), StationId(three, 0));
        var kept = await ConnectAsync(client, projectId, StationId(segment, 0), StationId(four, 0));
        var body = segment.DeepClone();
        body["stations"]!.AsArray().RemoveAt(1);
        body["shots"]!.AsArray().RemoveAt(0);

        var saved = await PutJsonAsync(client, $"/api/projects/{projectId}/segments/{segment["id"]}", body);
        AssertJson(
            $$"""[{ "stationId": {{StationId(four, 0)}}, "segmentNumber": 4, "position": 0 }]""",
            saved["stations"]![0]!["connections"]);
        Assert.Equal(
            HttpStatusCode.NoContent,
            (await client.DeleteAsync($"/api/projects/{projectId}/segments/{three["id"]}")).StatusCode);

        AssertJson($"[{kept.ToJsonString()}]", await ConnectionsAsync(client, projectId));
        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/api/projects/{projectId}")).StatusCode);
        Assert.Equal(0, await sql.QueryScalarAsync<int>(
            "SELECT COUNT(*) FROM Connections WHERE ProjectId = @projectId", new SqlParameter("projectId", projectId)));
    }

    // A page's first requests of a day arrive together. One API lets them record the day one at a time, so there are
    // two here, as when it runs on two instances, and only the primary key stops both adding it. Over several days,
    // since the two don't meet on every one. Nothing in the app deletes a user, so that is done directly.
    [Fact]
    public async Task FirstRequestsOfADayArrivingTogether_LeaveOneActiveDay_WhichGoesWithTheUser()
    {
        var clock = new TestClock(new DateTimeOffset(2026, 12, 1, 9, 0, 0, TimeSpan.Zero));
        await using var oneApi = TestApi.Configure(sql.Api, sqlConnectionString: sql.ConnectionString, clock: clock);
        await using var otherApi = TestApi.Configure(sql.Api, sqlConnectionString: sql.ConnectionString, clock: clock);
        var name = $"Active {Guid.NewGuid()}";
        using var client = TestApi.CreateClient(oneApi, $"test:{name}");
        using var otherClient = TestApi.CreateClient(otherApi, $"test:{name}");
        await GetJsonAsync(client, "/api/me");

        for (var day = 2; day <= 10; day++)
        {
            clock.Now = clock.Now.AddDays(1);
            var responses = await Task.WhenAll(
                new[] { client, otherClient, client, otherClient }.Select(item => item.GetAsync("/api/me")));
            Assert.All(responses, response => Assert.Equal(HttpStatusCode.OK, response.StatusCode));
        }

        var user = await AdminApiHelpers.GetAdminUserAsync(oneApi, name);
        Assert.Equal(7, (int)user["activeDaysLast7Days"]!);
        Assert.Equal(10, (int)user["activeDaysTotal"]!);
        Assert.Equal(clock.Now, user["lastActiveAt"]!.GetValue<DateTimeOffset>());

        Assert.Equal(0, await sql.QueryScalarAsync<int>(
            """
            DECLARE @userId INT = (SELECT Id FROM Users WHERE DisplayName = @name);
            DELETE FROM Users WHERE Id = @userId;
            SELECT COUNT(*) FROM ActiveDays WHERE UserId = @userId;
            """,
            new SqlParameter("name", name)));
    }

    [Fact]
    public async Task RunningTheMigrationsAgain_ChangesNothing()
    {
        using var client = TestApi.SignInAsNewUser(sql.Api);
        await CreateSegmentAsync(client, await CreateProjectAsync(client), "2026-11-21");
        var before = await SnapshotAsync();

        sql.RunMigrations();

        Assert.Equal(before, await SnapshotAsync());
    }

    // Two stations or more, joined by shots, with every name and note given. The first station is in open water and
    // an end of line, and the last is a T.
    private static JsonObject SegmentBody(
        string unitSystem, string? surveyDate, string[] depths, string[] distances, string azimuth, string name, string note, string rowNote)
    {
        return new JsonObject
        {
            ["surveyDate"] = surveyDate,
            ["unitSystem"] = unitSystem,
            ["name"] = name,
            ["note"] = note,
            ["stations"] = new JsonArray([.. depths.Select((depth, index) =>
                new JsonObject
                {
                    ["id"] = null,
                    ["depth"] = Number(depth),
                    ["note"] = rowNote,
                    ["openWater"] = index == 0,
                    ["stationType"] = index == 0 ? "endOfLine" : index == depths.Length - 1 ? "t" : "none",
                })]),
            ["shots"] = new JsonArray([.. distances.Select(distance =>
                new JsonObject { ["id"] = null, ["distance"] = Number(distance), ["azimuth"] = Number(azimuth), ["type"] = "jump", ["note"] = rowNote })]),
        };
    }

    // The request as it should be read back: with the saved segment's number and the ids it was given.
    private static JsonObject Expected(JsonObject body, JsonNode created)
    {
        var expected = body.DeepClone().AsObject();
        expected["id"] = created["id"]!.DeepClone();
        expected["number"] = created["number"]!.DeepClone();
        foreach (var list in new[] { "stations", "shots" })
        {
            var rows = expected[list]!.AsArray();
            for (var index = 0; index < rows.Count; index++)
            {
                rows[index]!["id"] = created[list]![index]!["id"]!.DeepClone();
            }
        }

        // A shot sent without line markers or unsurveyed lines has none, and a new segment's stations have no connections.
        foreach (var shot in expected["shots"]!.AsArray())
        {
            shot!["lineMarkers"] ??= new JsonArray();
            shot["unsurveyedLines"] ??= new JsonArray();
        }

        foreach (var station in expected["stations"]!.AsArray())
        {
            station!["connections"] = new JsonArray();
        }

        return expected;
    }

    private Task<int> CountRowsAsync(string table, int firstSegmentId, int secondSegmentId)
    {
        var sqlText = table switch
        {
            "Stations" => "SELECT COUNT(*) FROM Stations WHERE SegmentId IN (@first, @second)",
            "Shots" => "SELECT COUNT(*) FROM Shots WHERE SegmentId IN (@first, @second)",
            _ => throw new ArgumentOutOfRangeException(nameof(table)),
        };

        return sql.QueryScalarAsync<int>(
            sqlText, new SqlParameter("first", firstSegmentId), new SqlParameter("second", secondSegmentId));
    }

    private Task<int> CountLineMarkersAsync(int shotId)
    {
        return sql.QueryScalarAsync<int>(
            "SELECT COUNT(*) FROM LineMarkers WHERE ShotId = @shotId", new SqlParameter("shotId", shotId));
    }

    private Task<int> CountUnsurveyedLinesAsync(int shotId)
    {
        return sql.QueryScalarAsync<int>(
            "SELECT COUNT(*) FROM UnsurveyedLines WHERE ShotId = @shotId", new SqlParameter("shotId", shotId));
    }

    // The schema, down to each column's type, size and constraints, the scripts DbUp has run, and how many rows each
    // table has.
    private async Task<List<string>> SnapshotAsync()
    {
        string[] queries =
        [
            """
            SELECT TABLE_NAME, COLUMN_NAME, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH, NUMERIC_PRECISION, NUMERIC_SCALE,
                IS_NULLABLE, COLUMN_DEFAULT
            FROM INFORMATION_SCHEMA.COLUMNS ORDER BY TABLE_NAME, COLUMN_NAME
            """,
            "SELECT name, type, OBJECT_NAME(parent_object_id) FROM sys.objects WHERE is_ms_shipped = 0 ORDER BY name",
            """
            SELECT OBJECT_NAME(object_id), name, is_unique FROM sys.indexes
            WHERE OBJECTPROPERTY(object_id, 'IsMsShipped') = 0 AND name IS NOT NULL ORDER BY name
            """,
            "SELECT ScriptName, Applied FROM SchemaVersions ORDER BY ScriptName",
            """
            SELECT (SELECT COUNT(*) FROM Users), (SELECT COUNT(*) FROM Projects), (SELECT COUNT(*) FROM Segments),
                (SELECT COUNT(*) FROM Stations), (SELECT COUNT(*) FROM Shots), (SELECT COUNT(*) FROM LineMarkers),
                (SELECT COUNT(*) FROM UnsurveyedLines), (SELECT COUNT(*) FROM Connections),
                (SELECT COUNT(*) FROM ActiveDays)
            """,
        ];

        var snapshot = new List<string>();
        foreach (var query in queries)
        {
            snapshot.AddRange(await sql.QueryRowsAsync(query));
        }

        return snapshot;
    }
}
