using TicTacToe.Api.Domain;
using static TicTacToe.Api.Tests.Domain.GameTestHelpers;

namespace TicTacToe.Api.Tests.Domain;

public class ComputerModeTests
{
    [Fact]
    public void ComputerAnswersAsO_RightAfterTheHumanMove()
    {
        var game = NewComputerGame();

        game.PlayMove(Player.X, 0, Computer, Now);

        Assert.Equal(2, game.Moves.Count);
        Assert.Equal(Player.O, game.Moves[1].Player);
        Assert.Equal(Board.Center, game.Moves[1].CellIndex);
        Assert.Equal([1, 2], game.Moves.Select(move => move.MoveNumber));
        Assert.Equal(Player.X, game.CurrentPlayer);
    }

    [Fact]
    public void ComputerDoesNotMove_WhenTheHumanMoveEndsTheGame()
    {
        // The computer answers 4, 2 and 3; X's fork (0, 8, 6) then wins with 7.
        var game = NewComputerGame().PlayAsHuman(0, 8, 6, 7);

        Assert.Equal(GameStatus.Won, game.Status);
        Assert.Equal(Player.X, game.Winner);
        Assert.Equal([6, 7, 8], game.WinningCells.ToArray());
        Assert.Equal(7, game.Moves.Count);
        Assert.Equal(Player.X, game.Moves[^1].Player);
    }

    [Fact]
    public void ComputerMoveCanWinTheGame_AndTheResultIsReported()
    {
        // X: 1, 3, 5 (never blocking); the computer takes 4 and 0, then wins on 8 (diagonal 0-4-8).
        var game = NewComputerGame().PlayAsHuman(1, 3);

        var result = game.PlayMove(Player.X, 5, Computer, Now);

        Assert.Equal(GameResult.OWon, result);
        Assert.Equal(GameStatus.Won, game.Status);
        Assert.Equal(Player.O, game.Winner);
        Assert.Equal(Player.O, game.Moves[^1].Player);
        Assert.Null(game.CurrentPlayer);
    }

    [Fact]
    public void NoMoveIsAccepted_AfterTheGameIsFinished()
    {
        var game = NewComputerGame().PlayAsHuman(0, 8, 6, 7);

        var exception = Assert.Throws<GameRuleException>(() => game.PlayMove(Player.X, 5, Computer, Now));

        Assert.Equal(GameErrorCode.GameOver, exception.Code);
        Assert.Equal(7, game.Moves.Count);
    }

    [Fact]
    public void TheHumanCannotPlayForTheComputer()
    {
        var game = NewComputerGame();

        var exception = Assert.Throws<GameRuleException>(() => game.PlayMove(Player.O, 0, Computer, Now));

        Assert.Equal(GameErrorCode.NotYourTurn, exception.Code);
        Assert.Empty(game.Moves);
    }

    [Fact]
    public void ComputerOnlyEverPlaysValidMoves_AcrossManyGames()
    {
        var random = new Random(2026);

        for (var gameNumber = 0; gameNumber < 300; gameNumber++)
        {
            var game = NewComputerGame();
            while (game.Status == GameStatus.InProgress)
            {
                var emptyCells = game.Board.EmptyCells;
                game.PlayMove(Player.X, emptyCells[random.Next(emptyCells.Count)], Computer, Now);
            }

            Assert.Equal(game.Moves.Count, game.Moves.Select(move => move.CellIndex).Distinct().Count());
            Assert.All(game.Moves, move => Assert.InRange(move.CellIndex, 0, Board.CellCount - 1));
            Assert.Equal(Enumerable.Range(1, game.Moves.Count), game.Moves.Select(move => move.MoveNumber));
            Assert.All(game.Moves, move => Assert.Equal(move.MoveNumber % 2 == 1 ? Player.X : Player.O, move.Player));

            if (game.Status == GameStatus.Draw)
            {
                Assert.Equal(Player.X, game.Moves[^1].Player);
            }
        }
    }
}
