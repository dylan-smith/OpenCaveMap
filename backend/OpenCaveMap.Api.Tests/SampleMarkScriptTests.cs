extern alias Database;

using Database::OpenCaveMap.Database;
using DbUp;

namespace OpenCaveMap.Api.Tests;

// Script 0017, which marks the projects that started as the sample project, run on a database of its own that has the
// projects of two users saved before it.
[Collection(SqlServerGroup.Name)]
public class SampleMarkScriptTests(SqlServerFixture sql)
{
    private const string FirstScriptAfter = "OpenCaveMap.Database.Scripts.0017";

    [Fact]
    public async Task EveryProjectSavedBeforeTheMark_IsASample_OnlyWhenItHasTheSamplesName()
    {
        var connectionString = await sql.EmptyDatabaseAsync("OpenCaveMapSampleMarkTests");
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
            INSERT INTO Users (Subject, CreatedAt)
            VALUES (N'test:ann', SYSDATETIMEOFFSET()), (N'test:bea', SYSDATETIMEOFFSET());
            INSERT INTO Projects (Name, UserId) SELECT N'Sample: Crystal Cave', Id FROM Users;
            INSERT INTO Projects (Name, UserId)
            SELECT name.Name, Id FROM Users
            CROSS JOIN (VALUES (N'Crystal Cave'), (N'Sample: Crystal Cave resurvey')) AS name (Name)
            WHERE Subject = N'test:ann';
            """);

        DbUpRunner.Run(connectionString);

        Assert.Equal(
            [
                "test:ann | Crystal Cave | False",
                "test:ann | Sample: Crystal Cave | True",
                "test:ann | Sample: Crystal Cave resurvey | False",
                "test:bea | Sample: Crystal Cave | True",
            ],
            await SqlServerFixture.QueryRowsAsync(
                connectionString,
                """
                SELECT Subject, Name, IsSample FROM Projects JOIN Users ON Users.Id = Projects.UserId
                ORDER BY Subject, Name
                """));
    }
}
