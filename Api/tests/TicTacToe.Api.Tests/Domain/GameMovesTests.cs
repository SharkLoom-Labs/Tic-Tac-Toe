using TicTacToe.Api.Domain;
using static TicTacToe.Api.Tests.Domain.GameTestHelpers;

namespace TicTacToe.Api.Tests.Domain;

public class GameMovesTests
{
    [Fact]
    public void NewGame_HasAnEmptyBoard_AndXToPlay()
    {
        var game = NewTwoPlayerGame();

        Assert.All(game.Board.Cells, cell => Assert.Null(cell));
        Assert.Empty(game.Moves);
        Assert.Equal(GameStatus.InProgress, game.Status);
        Assert.Equal(Player.X, game.CurrentPlayer);
        Assert.False(game.CanUndo);
    }

    [Fact]
    public void ValidMove_PlacesTheMark_AndRecordsItInTheHistory()
    {
        var game = NewTwoPlayerGame();

        var result = game.PlayMove(Player.X, 4, Computer, Now);

        Assert.Null(result);
        Assert.Equal(Player.X, game.Board[4]);
        var move = Assert.Single(game.Moves);
        Assert.Equal(1, move.MoveNumber);
        Assert.Equal(Player.X, move.Player);
        Assert.Equal(4, move.CellIndex);
        Assert.Equal(2, move.Row);
        Assert.Equal(2, move.Column);
    }

    [Fact]
    public void Turns_AlternateAfterEveryValidMove()
    {
        var game = NewTwoPlayerGame();
        Assert.Equal(Player.X, game.CurrentPlayer);

        game.Play(0);
        Assert.Equal(Player.O, game.CurrentPlayer);

        game.Play(1);
        Assert.Equal(Player.X, game.CurrentPlayer);

        game.Play(2);
        Assert.Equal(Player.O, game.CurrentPlayer);

        Assert.Equal([Player.X, Player.O, Player.X], game.Moves.Select(move => move.Player));
        Assert.Equal([1, 2, 3], game.Moves.Select(move => move.MoveNumber));
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(9)]
    [InlineData(100)]
    public void MoveOutsideTheBoard_IsRejected_AndNothingChanges(int cellIndex)
    {
        var game = NewTwoPlayerGame().Play(4);

        var exception = Assert.Throws<GameRuleException>(() => game.PlayMove(Player.O, cellIndex, Computer, Now));

        Assert.Equal(GameErrorCode.CellOutOfRange, exception.Code);
        Assert.Single(game.Moves);
        Assert.Equal(Player.O, game.CurrentPlayer);
    }

    [Fact]
    public void MoveOnAnOccupiedCell_IsRejected_AndTheTurnDoesNotChange()
    {
        var game = NewTwoPlayerGame().Play(4);

        var exception = Assert.Throws<GameRuleException>(() => game.PlayMove(Player.O, 4, Computer, Now));

        Assert.Equal(GameErrorCode.CellOccupied, exception.Code);
        Assert.Equal(Player.X, game.Board[4]);
        Assert.Single(game.Moves);
        Assert.Equal(Player.O, game.CurrentPlayer);
    }

    [Fact]
    public void MoveByTheWrongPlayer_IsRejected_AndTheTurnDoesNotChange()
    {
        var game = NewTwoPlayerGame();

        var exception = Assert.Throws<GameRuleException>(() => game.PlayMove(Player.O, 0, Computer, Now));

        Assert.Equal(GameErrorCode.NotYourTurn, exception.Code);
        Assert.Empty(game.Moves);
        Assert.Equal(Player.X, game.CurrentPlayer);
    }

    [Fact]
    public void ARejectedMove_CanBeFollowedByAValidOne()
    {
        var game = NewTwoPlayerGame().Play(4);

        Assert.Throws<GameRuleException>(() => game.PlayMove(Player.O, 4, Computer, Now));
        game.PlayMove(Player.O, 0, Computer, Now);

        Assert.Equal(2, game.Moves.Count);
        Assert.Equal(Player.X, game.CurrentPlayer);
    }
}
