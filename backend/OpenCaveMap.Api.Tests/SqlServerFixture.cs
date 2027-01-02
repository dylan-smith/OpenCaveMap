extern alias Database;

using Database::OpenCaveMap.Database;
using DbUp;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.SqlClient;
using Testcontainers.MsSql;

namespace OpenCaveMap.Api.Tests;

// One SQL Server for the whole run, migrated by the DbUp scripts, with the API running on it. The server is a container,
// unless SqlTests__ConnectionString names one: the dev container has SQL Server but no Docker. Either way the tests get
// a database of their own, and never the app's.
public sealed class SqlServerFixture : IAsyncLifetime, IDisposable
{
    private const string DatabaseName = "OpenCaveMapTests";

    // The image the dev container runs.
    private const string Image = "mcr.microsoft.com/mssql/server:2022-latest";

    // Api is built from this one. xUnit calls Dispose after DisposeAsync.
    private readonly WebApplicationFactory<Program> factory = new();

    private MsSqlContainer? container;

    public string ConnectionString { get; private set; } = string.Empty;

    // The server, with no database named.
    private string Server { get; set; } = string.Empty;

    public WebApplicationFactory<Program> Api { get; private set; } = null!;

    public async Task InitializeAsync()
    {
        var server = Environment.GetEnvironmentVariable("SqlTests__ConnectionString");

        if (string.IsNullOrWhiteSpace(server))
        {
            container = new MsSqlBuilder(Image).Build();
            await container.StartAsync();
            server = container.GetConnectionString();
        }

        Server = server;

        // A server that outlives the run keeps the last run's database, so start again from no tables.
        ConnectionString = await EmptyDatabaseAsync(DatabaseName);
        RunMigrations();

        Api = TestApi.Configure(factory, sqlConnectionString: ConnectionString);
    }

    public async Task DisposeAsync()
    {
        await Api.DisposeAsync();

        if (container is not null)
        {
            await container.DisposeAsync();
        }
    }

    public void Dispose()
    {
        factory.Dispose();
    }

    public void RunMigrations()
    {
        DbUpRunner.Run(ConnectionString);
    }

    // The first column of the query's first row.
    public async Task<T> QueryScalarAsync<T>(string sql, params SqlParameter[] parameters)
    {
        await using var connection = new SqlConnection(ConnectionString);
        await connection.OpenAsync();
        await using var command = new SqlCommand(sql, connection);
        command.Parameters.AddRange(parameters);
        return (T)(await command.ExecuteScalarAsync())!;
    }

    // Every row of the query, each as its columns' values joined into one line.
    public Task<List<string>> QueryRowsAsync(string sql)
    {
        return QueryRowsAsync(ConnectionString, sql);
    }

    // The same, on another database.
    public static async Task<List<string>> QueryRowsAsync(string connectionString, string sql)
    {
        await using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync();
        await using var command = new SqlCommand(sql, connection);
        await using var reader = await command.ExecuteReaderAsync();

        var rows = new List<string>();
        while (await reader.ReadAsync())
        {
            rows.Add(string.Join(" | ", Enumerable.Range(0, reader.FieldCount).Select(reader.GetValue)));
        }

        return rows;
    }

    // Runs SQL that returns no rows, on the database given.
    public static async Task ExecuteAsync(string connectionString, string sql)
    {
        await using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync();
        await using var command = new SqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync();
    }

    // The connection string of a database on the server, which has no tables: it is dropped if it's there, and DbUp
    // creates it again when it first runs on it.
    public async Task<string> EmptyDatabaseAsync(string name)
    {
        await DropDatabaseAsync(name);
        return new SqlConnectionStringBuilder(Server) { InitialCatalog = name }.ConnectionString;
    }

    // The connection string of a database on the server with every script before the given one run on it, such as "0014",
    // for a test of what that script does to rows saved before it. DbUpRunner then runs it and the later ones.
    public async Task<string> DatabaseBeforeScriptAsync(string name, string script)
    {
        var connectionString = await EmptyDatabaseAsync(name);
        EnsureDatabase.For.SqlDatabase(connectionString);
        var result = DeployChanges.To
            .SqlDatabase(connectionString)
            .WithScriptsEmbeddedInAssembly(
                typeof(DbUpRunner).Assembly,
                resource => string.CompareOrdinal(resource, $"OpenCaveMap.Database.Scripts.{script}") < 0)
            .Build()
            .PerformUpgrade();
        Assert.True(result.Successful);
        return connectionString;
    }

    private async Task DropDatabaseAsync(string name)
    {
        var master = new SqlConnectionStringBuilder(Server) { InitialCatalog = "master" }.ConnectionString;
        await using var connection = new SqlConnection(master);
        await connection.OpenAsync();
        await using var command = new SqlCommand(
            $"""
            IF DB_ID(N'{name}') IS NOT NULL
            BEGIN
                ALTER DATABASE [{name}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
                DROP DATABASE [{name}];
            END
            """,
            connection);
        await command.ExecuteNonQueryAsync();
    }
}

[CollectionDefinition(Name)]
public sealed class SqlServerGroup : ICollectionFixture<SqlServerFixture>
{
    public const string Name = "SQL Server";
}
