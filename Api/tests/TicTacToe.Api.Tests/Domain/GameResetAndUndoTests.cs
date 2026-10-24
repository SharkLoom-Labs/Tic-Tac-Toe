using TicTacToe.Api.Domain;
using static TicTacToe.Api.Tests.Domain.GameTestHelpers;

namespace TicTacToe.Api.Tests.Domain;

public class GameResetTests
{
    [Fact]
    public void Reset_AfterAWin_ClearsEverything_AndGivesXTheTurn()
    {
        var game = NewTwoPlayerGame().PlayXWin(0, 1, 2);
        var id = game.Id;

        game.Reset(Now);

        Assert.Equal(id, game.Id);
        Assert.Equal(GameMode.TwoPlayer, game.Mode);
        Assert.Empty(game.Moves);
        Assert.All(game.Board.Cells, cell => Assert.Null(cell));
        Assert.Equal(GameStatus.InProgress, game.Status);
        Assert.Null(game.Winner);
        Assert.True(game.WinningCells.IsEmpty);
        Assert.Equal(Player.X, game.CurrentPlayer);
        Assert.False(game.CanUndo);
    }

    [Fact]
    public void Reset_InTheMiddleOfAGame_ClearsTheBoardAndHistory()
    {
        var game = NewTwoPlayerGame().Play(0, 4, 8);

        game.Reset(Now);

        Assert.Empty(game.Moves);
        Assert.Equal(Player.X, game.CurrentPlayer);
    }

    [Fact]
    public void Reset_InComputerMode_KeepsTheModeAndLetsTheHumanStart()
    {
        var game = NewComputerGame().PlayAsHuman(0, 8);

        game.Reset(Now);

        Assert.Equal(GameMode.VsComputer, game.Mode);
        Assert.Empty(game.Moves);
        Assert.Equal(Player.X, game.CurrentPlayer);
    }

    [Fact]
    public void AfterAReset_TheGameIsPlayableAgain()
    {
        var game = NewTwoPlayerGame().PlayXWin(0, 1, 2);
        game.Reset(Now);

        game.PlayMove(Player.X, 2, Computer, Now);

        Assert.Single(game.Moves);
        Assert.Equal(Player.X, game.Board[2]);
    }
}

public class GameUndoTests
{
    [Fact]
    public void TwoPlayerMode_RemovesOnlyTheMostRecentMove()
    {
        var game = NewTwoPlayerGame().Play(0, 4); // X plays, O plays

        game.Undo(Now);

        var remaining = Assert.Single(game.Moves);
        Assert.Equal(0, remaining.CellIndex);
        Assert.Null(game.Board[4]);
        Assert.Equal(Player.O, game.CurrentPlayer); // it is O's turn again
        Assert.True(game.CanUndo);
    }

    [Fact]
    public void TwoPlayerMode_CanUndoOneMoveAtATime_BackToAnEmptyBoard()
    {
        var game = NewTwoPlayerGame().Play(0, 4, 8);

        game.Undo(Now);
        game.Undo(Now);
        game.Undo(Now);

        Assert.Empty(game.Moves);
        Assert.Equal(Player.X, game.CurrentPlayer);
        Assert.False(game.CanUndo);
    }

    [Fact]
    public void ComputerMode_RemovesTheComputersMoveAndTheHumansPreviousMoveTogether()
    {
        var game = NewComputerGame().PlayAsHuman(0); // X plays, the computer answers O
        Assert.Equal(2, game.Moves.Count);

        game.Undo(Now);

        Assert.Empty(game.Moves);
        Assert.All(game.Board.Cells, cell => Assert.Null(cell));
        Assert.Equal(Player.X, game.CurrentPlayer);
        Assert.False(game.CanUndo);
    }

    [Fact]
    public void ComputerMode_OnlyRemovesTheLastPair()
    {
        var game = NewComputerGame().PlayAsHuman(0, 8); // X0 O4 X8 O2
        Assert.Equal(4, game.Moves.Count);

        game.Undo(Now);

        Assert.Equal(2, game.Moves.Count);
        Assert.Equal([0, 4], game.Moves.Select(move => move.CellIndex));
        Assert.Equal(Player.X, game.CurrentPlayer);
        Assert.True(game.CanUndo);
    }

    [Fact]
    public void RestoresTheBoardAndTurn_SoTheSameCellCanBePlayedAgain()
    {
        var game = NewTwoPlayerGame().Play(0, 4);
        game.Undo(Now);

        game.PlayMove(Player.O, 4, Computer, Now);

        Assert.Equal(Player.O, game.Board[4]);
        Assert.Equal([1, 2], game.Moves.Select(move => move.MoveNumber));
    }

    [Fact]
    public void WithoutMoves_IsRejected()
    {
        var game = NewTwoPlayerGame();

        var exception = Assert.Throws<GameRuleException>(() => game.Undo(Now));

        Assert.Equal(GameErrorCode.NothingToUndo, exception.Code);
    }

    [Fact]
    public void AfterTheGameIsFinished_IsRejected_AndTheResultStaysFinal()
    {
        var game = NewTwoPlayerGame().PlayXWin(0, 1, 2);

        var exception = Assert.Throws<GameRuleException>(() => game.Undo(Now));

        Assert.Equal(GameErrorCode.GameOver, exception.Code);
        Assert.False(game.CanUndo);
        Assert.Equal(GameStatus.Won, game.Status);
        Assert.Equal(5, game.Moves.Count);
    }

    [Fact]
    public void AfterADraw_IsRejected()
    {
        var game = NewTwoPlayerGame().Play(0, 1, 2, 4, 3, 5, 7, 6, 8);

        var exception = Assert.Throws<GameRuleException>(() => game.Undo(Now));

        Assert.Equal(GameErrorCode.GameOver, exception.Code);
        Assert.Equal(GameStatus.Draw, game.Status);
    }
}
