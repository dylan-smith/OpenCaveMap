extern alias Database;

using Database::OpenCaveMap.Database;
using DbUp;
using Microsoft.Data.SqlClient;

namespace OpenCaveMap.Api.Tests;

// Script 0014, which replaces a station's end-of-line flag with its station type, run on a database of its own that has
// an end of line and a station that isn't one saved before it.
[Collection(SqlServerGroup.Name)]
public class StationTypeScriptTests(SqlServerFixture sql)
{
    private const string FirstScriptAfter = "OpenCaveMap.Database.Scripts.0014";

    [Fact]
    public async Task AnEndOfLineSavedBeforeStationTypes_IsAnEndOfLine_AndAnyOtherStationIsNeither()
    {
        var connectionString = await sql.EmptyDatabaseAsync("OpenCaveMapStationTypeTests");
        EnsureDatabase.For.SqlDatabase(connectionString);
        var before = DeployChanges.To
            .SqlDatabase(connectionString)
            .WithScriptsEmbeddedInAssembly(
                typeof(DbUpRunner).Assembly, name => string.CompareOrdinal(name, FirstScriptAfter) < 0)
            .Build()
            .PerformUpgrade();
        Assert.True(before.Successful);
        await SqlServerFixture.ExecuteAsync(
            connectionString,
            """
            INSERT INTO Users (Subject, CreatedAt) VALUES (N'test:before', SYSDATETIMEOFFSET());
            INSERT INTO Projects (Name, UserId) VALUES (N'Blue Spring', SCOPE_IDENTITY());
            INSERT INTO Segments (ProjectId, Number) VALUES (SCOPE_IDENTITY(), 1);
            INSERT INTO Stations (SegmentId, Position, Depth, OpenWater, EndOfLine)
            VALUES (SCOPE_IDENTITY(), 0, 3, 1, 0), (SCOPE_IDENTITY(), 1, 5, 1, 1);
            """);

        DbUpRunner.Run(connectionString);

        // Stored by name, which the EF model reads as the station type of that name.
        Assert.Equal(
            ["0 | None | True", "1 | EndOfLine | True"],
            await SqlServerFixture.QueryRowsAsync(
                connectionString, "SELECT Position, StationType, OpenWater FROM Stations ORDER BY Position"));
        await Assert.ThrowsAsync<SqlException>(() => SqlServerFixture.ExecuteAsync(
            connectionString,
            """
            INSERT INTO Stations (SegmentId, Position, Depth, StationType)
            SELECT SegmentId, 2, 7, N'Junction' FROM Stations WHERE Position = 0
            """));
    }
}
