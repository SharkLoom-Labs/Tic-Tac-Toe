using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace TicTacToe.Api.Persistence;

internal static class SqliteConnectionString
{
    /// <summary>
    /// Makes a relative "Data Source" absolute (relative to the content root, so it does not depend on the
    /// directory the app was started from) and makes sure its folder exists.
    /// </summary>
    public static string Resolve(string connectionString, string contentRootPath)
    {
        var builder = new SqliteConnectionStringBuilder(connectionString);
        var dataSource = builder.DataSource;

        var isFile = !string.IsNullOrWhiteSpace(dataSource)
            && dataSource != ":memory:"
            && !dataSource.StartsWith("file:", StringComparison.OrdinalIgnoreCase);
        if (!isFile)
        {
            return connectionString;
        }

        var path = Path.IsPathRooted(dataSource) ? dataSource : Path.Combine(contentRootPath, dataSource);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        builder.DataSource = path;
        return builder.ToString();
    }
}

internal static class DatabaseInitializer
{
    /// <summary>Applies pending migrations so a fresh checkout runs without any database setup.</summary>
    public static async Task MigrateDatabaseAsync(this WebApplication app)
    {
        await using var scope = app.Services.CreateAsyncScope();
        var database = scope.ServiceProvider.GetRequiredService<TicTacToeDbContext>().Database;
        await database.MigrateAsync();
    }
}
