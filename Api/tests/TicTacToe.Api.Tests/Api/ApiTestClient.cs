using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace TicTacToe.Api.Tests.Api;

// These records describe the JSON wire format independently of the API's own types (enums are plain strings),
// so the tests fail if the contract changes.
public sealed record MoveDto(int MoveNumber, string Player, int CellIndex, int Row, int Column);

public sealed record ScoreboardDto(int XWins, int OWins, int Draws);

public sealed record GameDto(
    Guid Id,
    string Mode,
    string?[] Board,
    string? CurrentPlayer,
    string Status,
    string? Winner,
    int[] WinningCells,
    MoveDto[] Moves,
    bool CanUndo,
    ScoreboardDto Scoreboard);

public sealed record ProblemDto(int Status, string Title, string Detail, string Code);

/// <summary>Thin typed wrapper over the REST endpoints. Methods without "Raw" assert a successful response.</summary>
public sealed class ApiTestClient(HttpClient http)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public HttpClient Http { get; } = http;

    public static readonly (string Player, int Cell)[] XWinsTopRowSetup = [("X", 0), ("O", 3), ("X", 1), ("O", 4)];

    public static readonly (string Player, int Cell)[] DrawMoves =
        [("X", 0), ("O", 1), ("X", 2), ("O", 4), ("X", 3), ("O", 5), ("X", 7), ("O", 6), ("X", 8)];

    public async Task<GameDto> CreateAsync(string mode = "TwoPlayer")
    {
        var response = await Http.PostAsJsonAsync("/api/games", new { mode });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return await ReadAsync<GameDto>(response);
    }

    public Task<HttpResponseMessage> CreateRawAsync(object? body) =>
        body is null ? Http.PostAsync("/api/games", content: null) : Http.PostAsJsonAsync("/api/games", body);

    public async Task<GameDto> GetAsync(Guid id) => await ReadOkAsync<GameDto>(await Http.GetAsync($"/api/games/{id}"));

    public Task<HttpResponseMessage> MoveRawAsync(Guid id, string player, int cellIndex) =>
        Http.PostAsJsonAsync($"/api/games/{id}/moves", new { player, cellIndex });

    public async Task<GameDto> MoveAsync(Guid id, string player, int cellIndex) =>
        await ReadOkAsync<GameDto>(await MoveRawAsync(id, player, cellIndex));

    public async Task<GameDto> PlayAsync(Guid id, params (string Player, int Cell)[] moves)
    {
        GameDto? latest = null;
        foreach (var (player, cell) in moves)
        {
            latest = await MoveAsync(id, player, cell);
        }

        return latest ?? await GetAsync(id);
    }

    public Task<HttpResponseMessage> UndoRawAsync(Guid id) => Http.PostAsync($"/api/games/{id}/undo", content: null);

    public async Task<GameDto> UndoAsync(Guid id) => await ReadOkAsync<GameDto>(await UndoRawAsync(id));

    public async Task<GameDto> ResetAsync(Guid id) =>
        await ReadOkAsync<GameDto>(await Http.PostAsync($"/api/games/{id}/reset", content: null));

    public async Task<ScoreboardDto> GetScoreboardAsync() =>
        await ReadOkAsync<ScoreboardDto>(await Http.GetAsync("/api/scoreboard"));

    public async Task<ScoreboardDto> ResetScoreboardAsync() =>
        await ReadOkAsync<ScoreboardDto>(await Http.PostAsync("/api/scoreboard/reset", content: null));

    public static async Task<T> ReadOkAsync<T>(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await ReadAsync<T>(response);
    }

    public static async Task<ProblemDto> ReadProblemAsync(HttpResponseMessage response, HttpStatusCode expectedStatus)
    {
        Assert.Equal(expectedStatus, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        var problem = await ReadAsync<ProblemDto>(response);
        Assert.Equal((int)expectedStatus, problem.Status);
        Assert.False(string.IsNullOrWhiteSpace(problem.Detail));
        return problem;
    }

    /// <summary>Records compare their array members by reference, so states are compared by their JSON.</summary>
    public static void AssertSameState(GameDto expected, GameDto actual) =>
        Assert.Equal(JsonSerializer.Serialize(expected, Json), JsonSerializer.Serialize(actual, Json));

    private static async Task<T> ReadAsync<T>(HttpResponseMessage response) =>
        await response.Content.ReadFromJsonAsync<T>() ?? throw new InvalidOperationException("Empty response body.");
}
