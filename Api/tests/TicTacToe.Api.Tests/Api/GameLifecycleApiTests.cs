using System.Net;
using System.Net.Http.Json;

namespace TicTacToe.Api.Tests.Api;

public sealed class GameLifecycleApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private readonly ApiTestClient _api = new(factory.CreateClient());

    [Fact]
    public async Task CreateGame_ReturnsAnEmptyBoard_WithXToPlay_AndALocationHeader()
    {
        var response = await _api.CreateRawAsync(new { mode = "TwoPlayer" });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var game = await response.Content.ReadFromJsonAsync<GameDto>();
        Assert.NotNull(game);
        Assert.EndsWith($"/api/games/{game.Id}", response.Headers.Location?.AbsolutePath);
        Assert.Equal("TwoPlayer", game.Mode);
        Assert.Equal(9, game.Board.Length);
        Assert.All(game.Board, cell => Assert.Null(cell));
        Assert.Equal("X", game.CurrentPlayer);
        Assert.Equal("InProgress", game.Status);
        Assert.Null(game.Winner);
        Assert.Empty(game.WinningCells);
        Assert.Empty(game.Moves);
        Assert.False(game.CanUndo);
        Assert.NotNull(game.Scoreboard);
    }

    [Fact]
    public async Task CreateGame_WithoutABody_DefaultsToTwoPlayerMode()
    {
        var response = await _api.CreateRawAsync(body: null);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.Equal("TwoPlayer", (await response.Content.ReadFromJsonAsync<GameDto>())!.Mode);
    }

    [Fact]
    public async Task CreateGame_InComputerMode_ReportsTheMode()
    {
        var game = await _api.CreateAsync("VsComputer");

        Assert.Equal("VsComputer", game.Mode);
    }

    [Theory]
    [InlineData("Robot")]
    [InlineData("2")]
    public async Task CreateGame_WithAnUnknownMode_IsRejected(string mode)
    {
        var response = await _api.CreateRawAsync(new { mode });

        var problem = await ApiTestClient.ReadProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal("INVALID_REQUEST", problem.Code);
    }

    [Fact]
    public async Task GetGame_ReturnsTheLatestState()
    {
        var created = await _api.CreateAsync();
        await _api.MoveAsync(created.Id, "X", 4);

        var game = await _api.GetAsync(created.Id);

        Assert.Equal(created.Id, game.Id);
        Assert.Equal("X", game.Board[4]);
        Assert.Equal("O", game.CurrentPlayer);
    }

    [Theory]
    [InlineData("00000000-0000-0000-0000-000000000000")]
    [InlineData("not-a-guid")]
    public async Task GetGame_ThatDoesNotExist_Returns404AsAProblem(string id)
    {
        var response = await _api.Http.GetAsync($"/api/games/{id}");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task UnknownGameIds_AreReportedWithAStableErrorCode_OnEveryEndpoint()
    {
        var id = Guid.NewGuid();

        var problem = await ApiTestClient.ReadProblemAsync(await _api.MoveRawAsync(id, "X", 0), HttpStatusCode.NotFound);
        Assert.Equal("GAME_NOT_FOUND", problem.Code);

        problem = await ApiTestClient.ReadProblemAsync(await _api.UndoRawAsync(id), HttpStatusCode.NotFound);
        Assert.Equal("GAME_NOT_FOUND", problem.Code);

        var reset = await _api.Http.PostAsync($"/api/games/{id}/reset", content: null);
        problem = await ApiTestClient.ReadProblemAsync(reset, HttpStatusCode.NotFound);
        Assert.Equal("GAME_NOT_FOUND", problem.Code);
    }

    [Fact]
    public async Task ResetGame_ClearsBoardAndHistory_KeepsTheIdAndMode_AndGivesXTheTurn()
    {
        var game = await _api.CreateAsync("TwoPlayer");
        await _api.PlayAsync(game.Id, ("X", 0), ("O", 4), ("X", 8));

        var reset = await _api.ResetAsync(game.Id);

        Assert.Equal(game.Id, reset.Id);
        Assert.Equal("TwoPlayer", reset.Mode);
        Assert.All(reset.Board, cell => Assert.Null(cell));
        Assert.Empty(reset.Moves);
        Assert.Equal("InProgress", reset.Status);
        Assert.Equal("X", reset.CurrentPlayer);
        Assert.False(reset.CanUndo);
        ApiTestClient.AssertSameState(reset, await _api.GetAsync(game.Id));
    }

    [Fact]
    public async Task ResetGame_AfterAFinishedGame_MakesTheGamePlayableAgain()
    {
        var game = await _api.CreateAsync();
        await _api.PlayAsync(game.Id, [.. ApiTestClient.XWinsTopRowSetup, ("X", 2)]);

        await _api.ResetAsync(game.Id);
        var next = await _api.MoveAsync(game.Id, "X", 2);

        Assert.Single(next.Moves);
        Assert.Equal("InProgress", next.Status);
    }

    [Fact]
    public async Task Undo_InTwoPlayerMode_RemovesOnlyTheLatestMove_AndRestoresTheTurn()
    {
        var game = await _api.CreateAsync();
        await _api.PlayAsync(game.Id, ("X", 0), ("O", 4));

        var undone = await _api.UndoAsync(game.Id);

        var remaining = Assert.Single(undone.Moves);
        Assert.Equal(0, remaining.CellIndex);
        Assert.Null(undone.Board[4]);
        Assert.Equal("O", undone.CurrentPlayer);
        Assert.True(undone.CanUndo);
    }

    [Fact]
    public async Task Undo_WithoutMoves_Returns409_NothingToUndo()
    {
        var game = await _api.CreateAsync();

        var problem = await ApiTestClient.ReadProblemAsync(await _api.UndoRawAsync(game.Id), HttpStatusCode.Conflict);

        Assert.Equal("NOTHING_TO_UNDO", problem.Code);
    }

    [Fact]
    public async Task Undo_AfterTheGameIsFinished_Returns409_AndTheResultStays()
    {
        var game = await _api.CreateAsync();
        var finished = await _api.PlayAsync(game.Id, [.. ApiTestClient.XWinsTopRowSetup, ("X", 2)]);
        Assert.False(finished.CanUndo);

        var problem = await ApiTestClient.ReadProblemAsync(await _api.UndoRawAsync(game.Id), HttpStatusCode.Conflict);

        Assert.Equal("GAME_OVER", problem.Code);
        Assert.Equal("Won", (await _api.GetAsync(game.Id)).Status);
    }
}
