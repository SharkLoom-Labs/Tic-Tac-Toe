using System.Net;

namespace TicTacToe.Api.Tests.Api;

public sealed class ComputerModeApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private readonly ApiTestClient _api = new(factory.CreateClient());

    [Fact]
    public async Task ComputerAnswersAsO_InTheSameResponse_AsTheHumanMove()
    {
        var game = await _api.CreateAsync("VsComputer");

        var state = await _api.MoveAsync(game.Id, "X", 0);

        Assert.Equal("X", state.Board[0]);
        Assert.Equal("O", state.Board[4]); // center is the computer's first choice
        Assert.Equal("X", state.CurrentPlayer);
        Assert.Collection(
            state.Moves,
            first => Assert.Equal(new MoveDto(1, "X", 0, 1, 1), first),
            second => Assert.Equal(new MoveDto(2, "O", 4, 2, 2), second));
    }

    [Fact]
    public async Task ComputerBlocksAndWinsAccordingToThePriorities()
    {
        var game = await _api.CreateAsync("VsComputer");

        await _api.MoveAsync(game.Id, "X", 0); // O takes the center
        var afterSecond = await _api.MoveAsync(game.Id, "X", 1); // X threatens 2 -> O must block

        Assert.Equal("O", afterSecond.Board[2]);
    }

    [Fact]
    public async Task APlayerOMove_IsRejected_BecauseTheComputerOwnsO()
    {
        var game = await _api.CreateAsync("VsComputer");

        var problem = await ApiTestClient.ReadProblemAsync(
            await _api.MoveRawAsync(game.Id, "O", 0), HttpStatusCode.Conflict);

        Assert.Equal("NOT_YOUR_TURN", problem.Code);
        Assert.Empty((await _api.GetAsync(game.Id)).Moves);
    }

    [Fact]
    public async Task ComputerDoesNotMove_WhenTheHumanWins()
    {
        var game = await _api.CreateAsync("VsComputer");
        await _api.ResetScoreboardAsync();

        // The computer answers 4, 2 and 3; X's fork (0, 8, 6) then wins with 7.
        var state = await _api.PlayAsync(game.Id, ("X", 0), ("X", 8), ("X", 6), ("X", 7));

        Assert.Equal("Won", state.Status);
        Assert.Equal("X", state.Winner);
        Assert.Equal([6, 7, 8], state.WinningCells);
        Assert.Equal(7, state.Moves.Length);
        Assert.Equal("X", state.Moves[^1].Player);
        Assert.Null(state.CurrentPlayer);
        Assert.Equal(new ScoreboardDto(1, 0, 0), state.Scoreboard);
    }

    [Fact]
    public async Task ComputerWin_IsReported_AndCountedOnce()
    {
        var game = await _api.CreateAsync("VsComputer");
        await _api.ResetScoreboardAsync();

        // X never blocks; the computer takes 4 and 0 and wins on 8 (diagonal).
        var state = await _api.PlayAsync(game.Id, ("X", 1), ("X", 3), ("X", 5));

        Assert.Equal("Won", state.Status);
        Assert.Equal("O", state.Winner);
        Assert.Equal([0, 4, 8], state.WinningCells);
        Assert.Equal(new ScoreboardDto(0, 1, 0), state.Scoreboard);
        Assert.Equal(new ScoreboardDto(0, 1, 0), await _api.GetScoreboardAsync());
    }

    [Fact]
    public async Task Undo_RemovesTheComputersMoveAndTheHumansPreviousMove_Together()
    {
        var game = await _api.CreateAsync("VsComputer");
        await _api.PlayAsync(game.Id, ("X", 0), ("X", 8)); // X0 O4 X8 O2

        var undone = await _api.UndoAsync(game.Id);

        Assert.Equal([0, 4], undone.Moves.Select(move => move.CellIndex));
        Assert.Equal("X", undone.CurrentPlayer);
        Assert.Null(undone.Board[8]);
        Assert.Null(undone.Board[2]);

        var empty = await _api.UndoAsync(game.Id);
        Assert.Empty(empty.Moves);
        Assert.False(empty.CanUndo);
    }
}
