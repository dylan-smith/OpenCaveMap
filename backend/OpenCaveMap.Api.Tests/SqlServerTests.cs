using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.SqlClient;
using OpenCaveMap.Api.Projects;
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
        Assert.Equal([false, true], stations.Select(station => (bool)station!["endOfLine"]!));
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

    // The scripts that added shot types, open water and end of line gave every shot and station already saved the
    // column's default, which must be a permanent shot and a station neither in open water nor an end of line. A jump
    // shot, an open water station and an end of line set back to those defaults show it.
    [Fact]
    public async Task AShotAndAStationGivenTheirColumnsDefaults_AreAPermanentShotAndNotInOpenWaterNorAnEndOfLine()
    {
        using var client = TestApi.SignInAsNewUser(sql.Api);
        var projectId = await CreateProjectAsync(client);
        var segment = await PostCreatedAsync(
            client,
            $"/api/projects/{projectId}/segments",
            SegmentBody("metric", "2026-11-21", ["3", "12.5"], ["30"], "45", "Main line", "Good visibility", "Line arrow"));
        Assert.Equal("jump", (string?)segment["shots"]![0]!["type"]);
        Assert.True((bool)segment["stations"]![0]!["openWater"]!);
        Assert.True((bool)segment["stations"]![1]!["endOfLine"]!);
        Assert.Equal(1, await sql.QueryScalarAsync<int>(
            "UPDATE Shots SET Type = DEFAULT WHERE Id = @id; SELECT @@ROWCOUNT;",
            new SqlParameter("id", (int)segment["shots"]![0]!["id"]!)));
        Assert.Equal(1, await sql.QueryScalarAsync<int>(
            "UPDATE Stations SET OpenWater = DEFAULT WHERE Id = @id; SELECT @@ROWCOUNT;",
            new SqlParameter("id", (int)segment["stations"]![0]!["id"]!)));
        Assert.Equal(1, await sql.QueryScalarAsync<int>(
            "UPDATE Stations SET EndOfLine = DEFAULT WHERE Id = @id; SELECT @@ROWCOUNT;",
            new SqlParameter("id", (int)segment["stations"]![1]!["id"]!)));

        var saved = await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{segment["id"]}");

        Assert.Equal("permanent", (string?)saved["shots"]![0]!["type"]);
        Assert.False((bool)saved["stations"]![0]!["openWater"]!);
        Assert.False((bool)saved["stations"]![1]!["endOfLine"]!);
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

    // The new user and their sample project are inserted in one save, which the real schema's keys and constraints
    // must allow: if any row were refused, the user's first request would fail. What the sample holds is the API
    // tests' to check.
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

    // A position with every digit a double holds, and a note at its limit in characters that must be held as Unicode,
    // are read back exactly, and so are a cookie and a REM, which have no direction. Deleting the project leaves the
    // deletion of the shots' line markers to the database's cascade, since the API doesn't load them.
    [Fact]
    public async Task LineMarker_IsReadBackAsSent_AndIsDeletedWithItsShot()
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

        var created = await PostCreatedAsync(client, $"/api/projects/{projectId}/segments", body);

        var expected = Expected(body, created);
        for (var index = 0; index < 3; index++)
        {
            expected["shots"]![0]!["lineMarkers"]![index]!["id"] = created["shots"]![0]!["lineMarkers"]![index]!["id"]!.DeepClone();
        }

        AssertJson(expected.ToJsonString(), await GetJsonAsync(client, $"/api/projects/{projectId}/segments/{created["id"]}"));
        var shotId = new SqlParameter("shotId", (int)created["shots"]![0]!["id"]!);
        Assert.Equal(3, await sql.QueryScalarAsync<int>("SELECT COUNT(*) FROM LineMarkers WHERE ShotId = @shotId", shotId));

        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/api/projects/{projectId}")).StatusCode);

        Assert.Equal(0, await sql.QueryScalarAsync<int>(
            "SELECT COUNT(*) FROM LineMarkers WHERE ShotId = @shotId", new SqlParameter("shotId", shotId.Value)));
    }

    // Shot 1.2's line marker is sent under shot 1.3 in the same replacement that removes shot 1.2. The database deletes a
    // removed shot's line markers by its cascade, so the line marker survives only if it is moved off the shot first.
    [Fact]
    public async Task LineMarker_MovedOffAShotRemovedInTheSameSave_IsKept()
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
        var withLineMarker = await PutJsonAsync(client, url, body);
        var lineMarker = withLineMarker["shots"]![1]!["lineMarkers"]![0]!;
        body = withLineMarker.DeepClone();
        body["shots"]![2]!["lineMarkers"] = new JsonArray(lineMarker.DeepClone());
        body["stations"]!.AsArray().RemoveAt(2);
        body["shots"]!.AsArray().RemoveAt(1);

        await PutJsonAsync(client, url, body);

        var shots = (await GetJsonAsync(client, url))["shots"]!.AsArray();
        AssertJson($"[[], [{lineMarker.ToJsonString()}]]", new JsonArray([.. shots.Select(shot => shot!["lineMarkers"]!.DeepClone())]));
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

    // Two stations or more, joined by shots, with every name and note given. The first station is in open water, and
    // the last is an end of line.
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
                    ["endOfLine"] = index == depths.Length - 1,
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

        // A shot sent without line markers has none.
        foreach (var shot in expected["shots"]!.AsArray())
        {
            shot!["lineMarkers"] ??= new JsonArray();
        }

        return expected;
    }

    private static async Task<JsonNode> PostCreatedAsync(HttpClient client, string url, JsonNode body)
    {
        var response = await client.PostAsJsonAsync(url, body);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonNode>())!;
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
                (SELECT COUNT(*) FROM Stations), (SELECT COUNT(*) FROM Shots), (SELECT COUNT(*) FROM LineMarkers)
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
