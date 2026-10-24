using System.Net;

namespace TicTacToe.Api.Tests.Api;

public sealed class ScoreboardApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private readonly ApiTestClient _api = new(factory.CreateClient());

    [Fact]
    public async Task AWin_UpdatesTheScoreboard_ExactlyOnce()
    {
        await _api.ResetScoreboardAsync();
        var game = await _api.CreateAsync();

        var finished = await _api.PlayAsync(game.Id, [.. ApiTestClient.XWinsTopRowSetup, ("X", 2)]);

        Assert.Equal(new ScoreboardDto(1, 0, 0), finished.Scoreboard);

        // Reading the game again, and rejected requests on the finished game, must never count it again.
        await _api.GetAsync(game.Id);
        await _api.MoveRawAsync(game.Id, "O", 8);
        await _api.UndoRawAsync(game.Id);
        Assert.Equal(new ScoreboardDto(1, 0, 0), (await _api.GetAsync(game.Id)).Scoreboard);
        Assert.Equal(new ScoreboardDto(1, 0, 0), await _api.GetScoreboardAsync());
    }

    [Fact]
    public async Task PlayerOWin_IncrementsOWins()
    {
        await _api.ResetScoreboardAsync();
        var game = await _api.CreateAsync();

        var finished = await _api.PlayAsync(game.Id, ("X", 0), ("O", 3), ("X", 1), ("O", 4), ("X", 8), ("O", 5));

        Assert.Equal("O", finished.Winner);
        Assert.Equal(new ScoreboardDto(0, 1, 0), finished.Scoreboard);
    }

    [Fact]
    public async Task ADraw_IncrementsDraws()
    {
        await _api.ResetScoreboardAsync();
        var game = await _api.CreateAsync();

        var finished = await _api.PlayAsync(game.Id, ApiTestClient.DrawMoves);

        Assert.Equal("Draw", finished.Status);
        Assert.Equal(new ScoreboardDto(0, 0, 1), finished.Scoreboard);
    }

    [Fact]
    public async Task TheScoreboard_AccumulatesAcrossGames()
    {
        await _api.ResetScoreboardAsync();
        var first = await _api.CreateAsync();
        await _api.PlayAsync(first.Id, [.. ApiTestClient.XWinsTopRowSetup, ("X", 2)]);
        var second = await _api.CreateAsync();
        await _api.PlayAsync(second.Id, ApiTestClient.DrawMoves);

        Assert.Equal(new ScoreboardDto(1, 0, 1), await _api.GetScoreboardAsync());
    }

    [Fact]
    public async Task ResetGame_KeepsTheScoreboard_EvenForAFinishedGame()
    {
        await _api.ResetScoreboardAsync();
        var game = await _api.CreateAsync();
        await _api.PlayAsync(game.Id, [.. ApiTestClient.XWinsTopRowSetup, ("X", 2)]);

        var reset = await _api.ResetAsync(game.Id);

        Assert.Equal(new ScoreboardDto(1, 0, 0), reset.Scoreboard);
        Assert.Equal(new ScoreboardDto(1, 0, 0), await _api.GetScoreboardAsync());
    }

    [Fact]
    public async Task AbandonedGames_AreNotCounted()
    {
        await _api.ResetScoreboardAsync();
        var game = await _api.CreateAsync();
        await _api.PlayAsync(game.Id, ("X", 0), ("O", 4));

        await _api.ResetAsync(game.Id);

        Assert.Equal(new ScoreboardDto(0, 0, 0), await _api.GetScoreboardAsync());
    }

    [Fact]
    public async Task ResetScoreboard_ZeroesTheCounters_ButKeepsTheCurrentGame()
    {
        await _api.ResetScoreboardAsync();
        var finishedGame = await _api.CreateAsync();
        await _api.PlayAsync(finishedGame.Id, [.. ApiTestClient.XWinsTopRowSetup, ("X", 2)]);
        var runningGame = await _api.CreateAsync();
        await _api.PlayAsync(runningGame.Id, ("X", 4));

        var scoreboard = await _api.ResetScoreboardAsync();

        Assert.Equal(new ScoreboardDto(0, 0, 0), scoreboard);
        var running = await _api.GetAsync(runningGame.Id);
        Assert.Equal("X", running.Board[4]);
        Assert.Equal(scoreboard, running.Scoreboard);
        Assert.Equal("Won", (await _api.GetAsync(finishedGame.Id)).Status);
    }

    [Fact]
    public async Task ConcurrentWinningMoves_CountTheResultExactlyOnce()
    {
        await _api.ResetScoreboardAsync();
        var game = await _api.CreateAsync();
        await _api.PlayAsync(game.Id, ApiTestClient.XWinsTopRowSetup);

        var responses = await Task.WhenAll(
            Enumerable.Range(0, 8).Select(_ => _api.MoveRawAsync(game.Id, "X", 2)));

        Assert.Equal(1, responses.Count(response => response.StatusCode == HttpStatusCode.OK));
        Assert.All(
            responses.Where(response => response.StatusCode != HttpStatusCode.OK),
            response => Assert.Equal(HttpStatusCode.Conflict, response.StatusCode));
        Assert.Equal(new ScoreboardDto(1, 0, 0), await _api.GetScoreboardAsync());
        Assert.Equal(5, (await _api.GetAsync(game.Id)).Moves.Length);
    }
}
