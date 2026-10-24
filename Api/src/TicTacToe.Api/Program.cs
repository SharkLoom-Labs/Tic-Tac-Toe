using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TicTacToe.Api.Domain;
using TicTacToe.Api.Infrastructure;
using TicTacToe.Api.Persistence;
using TicTacToe.Api.Services;

const string ClientCorsPolicy = "Client";

var builder = WebApplication.CreateBuilder(args);

// Enums travel as strings ("X", "VsComputer", ...); numbers are rejected. MVC serializes with the first options
// and the OpenAPI generator describes the contract from the second, so both get the same converter.
static void UseStringEnums(JsonSerializerOptions options) =>
    options.Converters.Add(new JsonStringEnumConverter(allowIntegerValues: false));

builder.Services
    .AddControllers(options =>
        // Game state changes with every request and the client re-fetches it to resync, so it must never be served from a cache.
        options.Filters.Add(new ResponseCacheAttribute { NoStore = true, Location = ResponseCacheLocation.None }))
    .AddJsonOptions(options => UseStringEnums(options.JsonSerializerOptions))
    .ConfigureApiBehaviorOptions(options => options.InvalidModelStateResponseFactory = InvalidRequestResponse.Create);
builder.Services.ConfigureHttpJsonOptions(options => UseStringEnums(options.SerializerOptions));

builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<ApiExceptionHandler>();

// The Angular dev server proxies /api, so CORS is only needed when the client calls the API cross-origin.
builder.Services.AddCors(options => options.AddPolicy(ClientCorsPolicy, policy => policy
    .WithOrigins(builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [])
    .AllowAnyHeader()
    .AllowAnyMethod()));

builder.Services.AddDbContext<TicTacToeDbContext>((services, options) =>
{
    // Resolved lazily so a host (e.g. the integration tests) can override the connection string.
    var configuration = services.GetRequiredService<IConfiguration>();
    var environment = services.GetRequiredService<IHostEnvironment>();
    var connectionString = configuration.GetConnectionString("TicTacToe") ?? "Data Source=App_Data/tictactoe.db";
    options.UseSqlite(SqliteConnectionString.Resolve(connectionString, environment.ContentRootPath));
});

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton<IComputerPlayer, PriorityComputerPlayer>();
builder.Services.AddScoped<ScoreboardService>();
builder.Services.AddScoped<GameService>();

var app = builder.Build();

await app.MigrateDatabaseAsync();

app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseCors(ClientCorsPolicy);

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.MapControllers();

await app.RunAsync();

// Makes the entry point visible to WebApplicationFactory in the integration tests.
public partial class Program;
