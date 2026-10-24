using TicTacToe.Api.Domain;
using static TicTacToe.Api.Tests.Domain.GameTestHelpers;

namespace TicTacToe.Api.Tests.Domain;

public class GameOutcomeTests
{
    [Theory]
    [InlineData(0, 1, 2)]
    [InlineData(3, 4, 5)]
    [InlineData(6, 7, 8)]
    public void CompletingARow_WinsTheGame(int a, int b, int c) => AssertXWinsWith(a, b, c);

    [Theory]
    [InlineData(0, 3, 6)]
    [InlineData(1, 4, 7)]
    [InlineData(2, 5, 8)]
    public void CompletingAColumn_WinsTheGame(int a, int b, int c) => AssertXWinsWith(a, b, c);

    [Theory]
    [InlineData(0, 4, 8)]
    [InlineData(2, 4, 6)]
    public void CompletingADiagonal_WinsTheGame(int a, int b, int c) => AssertXWinsWith(a, b, c);

    [Fact]
    public void PlayerO_CanWinToo()
    {
        // X: 0, 1, 8   O: 3, 4, 5 (completes the middle row before X can finish the top row)
        var game = NewTwoPlayerGame().Play(0, 3, 1, 4, 8, 5);

        Assert.Equal(GameStatus.Won, game.Status);
        Assert.Equal(Player.O, game.Winner);
        Assert.Equal([3, 4, 5], game.WinningCells.ToArray());
        Assert.Equal(GameResult.OWon, game.Result);
    }

    [Fact]
    public void TheMoveThatFinishesTheGame_ReportsTheResult()
    {
        var game = NewTwoPlayerGame().Play(0, 3, 1, 4);

        var result = game.PlayMove(Player.X, 2, Computer, Now);

        Assert.Equal(GameResult.XWon, result);
    }

    [Fact]
    public void FullBoardWithoutAWinner_IsADraw()
    {
        // X O X
        // X O O
        // O X X
        var game = NewTwoPlayerGame().Play(0, 1, 2, 4, 3, 5, 7, 6);

        var result = game.PlayMove(Player.X, 8, Computer, Now);

        Assert.Equal(GameResult.Draw, result);
        Assert.Equal(GameStatus.Draw, game.Status);
        Assert.Null(game.Winner);
        Assert.True(game.WinningCells.IsEmpty);
        Assert.Null(game.CurrentPlayer);
        Assert.Equal(Board.CellCount, game.Moves.Count);
    }

    [Fact]
    public void MoveAfterAWin_IsRejected_AndNothingChanges()
    {
        var game = NewTwoPlayerGame().PlayXWin(0, 1, 2);

        var exception = Assert.Throws<GameRuleException>(() => game.PlayMove(Player.O, 8, Computer, Now));

        Assert.Equal(GameErrorCode.GameOver, exception.Code);
        Assert.Equal(5, game.Moves.Count);
        Assert.Null(game.Board[8]);
        Assert.Equal(GameStatus.Won, game.Status);
    }

    [Fact]
    public void MoveAfterADraw_IsRejected_AndNothingChanges()
    {
        var game = NewTwoPlayerGame().Play(0, 1, 2, 4, 3, 5, 7, 6, 8);

        var exception = Assert.Throws<GameRuleException>(() => game.PlayMove(Player.O, 4, Computer, Now));

        Assert.Equal(GameErrorCode.GameOver, exception.Code);
        Assert.Equal(Board.CellCount, game.Moves.Count);
        Assert.Equal(GameStatus.Draw, game.Status);
    }

    private static void AssertXWinsWith(params int[] line)
    {
        var game = NewTwoPlayerGame().PlayXWin(line);

        Assert.Equal(GameStatus.Won, game.Status);
        Assert.Equal(Player.X, game.Winner);
        Assert.Equal(line, game.WinningCells.ToArray());
        Assert.Equal(GameResult.XWon, game.Result);
        Assert.Null(game.CurrentPlayer);
        Assert.False(game.CanUndo);
    }
}
