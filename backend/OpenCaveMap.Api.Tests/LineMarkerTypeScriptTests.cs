extern alias Database;

using Database::OpenCaveMap.Database;
using DbUp;
using Microsoft.Data.SqlClient;

namespace OpenCaveMap.Api.Tests;

// Script 0011, which gives line markers a type, run on a database of its own that has a line marker saved before it.
[Collection(SqlServerGroup.Name)]
public class LineMarkerTypeScriptTests(SqlServerFixture sql)
{
    private const string FirstScriptAfter = "OpenCaveMap.Database.Scripts.0011";

    [Fact]
    public async Task ALineMarkerSavedBeforeTypes_IsAnArrow_AndOnlyAnArrowHasADirection()
    {
        var connectionString = await sql.EmptyDatabaseAsync("OpenCaveMapLineMarkerTypeTests");
        EnsureDatabase.For.SqlDatabase(connectionString);
        var before = DeployChanges.To
            .SqlDatabase(connectionString)
            .WithScriptsEmbeddedInAssembly(
                typeof(DbUpRunner).Assembly, name => string.CompareOrdinal(name, FirstScriptAfter) < 0)
            .Build()
            .PerformUpgrade();
        Assert.True(before.Successful);
        await ExecuteAsync(
            connectionString,
            """
            INSERT INTO Users (Subject, CreatedAt) VALUES (N'test:before', SYSDATETIMEOFFSET());
            INSERT INTO Projects (Name, UserId) VALUES (N'Blue Spring', SCOPE_IDENTITY());
            INSERT INTO Segments (ProjectId, Number) VALUES (SCOPE_IDENTITY(), 1);
            INSERT INTO Shots (SegmentId, Position, Distance, Azimuth) VALUES (SCOPE_IDENTITY(), 1, 5, 90);
            INSERT INTO LineMarkers (ShotId, Position, Direction, Color) VALUES (SCOPE_IDENTITY(), 0.5, N'TowardsTo', N'Red');
            """);

        DbUpRunner.Run(connectionString);

        Assert.Equal(
            ["Arrow | TowardsTo | Red"],
            await SqlServerFixture.QueryRowsAsync(connectionString, "SELECT Type, Direction, Color FROM LineMarkers"));
        await Assert.ThrowsAsync<SqlException>(() => InsertAsync(connectionString, "N'Cookie'", "N'TowardsTo'"));
        await Assert.ThrowsAsync<SqlException>(() => InsertAsync(connectionString, "N'Arrow'", "NULL"));
        await InsertAsync(connectionString, "N'REM'", "NULL");
    }

    // A line marker of the type and direction given, both as SQL, on the shot already saved.
    private static Task InsertAsync(string connectionString, string type, string direction)
    {
        return ExecuteAsync(
            connectionString,
            $"""
            INSERT INTO LineMarkers (ShotId, Position, Type, Direction, Color)
            SELECT Id, 0.5, {type}, {direction}, N'Red' FROM Shots
            """);
    }

    private static async Task ExecuteAsync(string connectionString, string sqlText)
    {
        await using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync();
        await using var command = new SqlCommand(sqlText, connection);
        await command.ExecuteNonQueryAsync();
    }
}
