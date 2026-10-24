using TicTacToe.Api.Domain;

namespace TicTacToe.Api.Tests.Domain;

internal static class GameTestHelpers
{
    public static readonly DateTimeOffset Now = new(2026, 1, 1, 12, 0, 0, TimeSpan.Zero);

    public static readonly IComputerPlayer Computer = new PriorityComputerPlayer();

    public static Game NewTwoPlayerGame() => Game.Create(GameMode.TwoPlayer, Now);

    public static Game NewComputerGame() => Game.Create(GameMode.VsComputer, Now);

    /// <summary>Plays each cell for whichever player is next (two-player mode).</summary>
    public static Game Play(this Game game, params int[] cells)
    {
        foreach (var cell in cells)
        {
            game.PlayMove(game.NextPlayer, cell, Computer, Now);
        }

        return game;
    }

    /// <summary>Plays each cell as the human player X; in computer mode the computer answers after every move.</summary>
    public static Game PlayAsHuman(this Game game, params int[] cells)
    {
        foreach (var cell in cells)
        {
            game.PlayMove(Player.X, cell, Computer, Now);
        }

        return game;
    }

    /// <summary>X completes <paramref name="line"/> while O plays two harmless cells elsewhere (X wins on move 5).</summary>
    public static Game PlayXWin(this Game game, params int[] line)
    {
        var otherCells = Enumerable.Range(0, Board.CellCount).Except(line).Take(2).ToArray();
        return game.Play(line[0], otherCells[0], line[1], otherCells[1], line[2]);
    }

    /// <summary>Builds a board from nine characters: X, O or . for an empty cell.</summary>
    public static Board BoardFrom(string layout)
    {
        Assert.Equal(Board.CellCount, layout.Length);

        var board = new Board();
        for (var index = 0; index < layout.Length; index++)
        {
            if (layout[index] != '.')
            {
                board = board.With(index, layout[index] == 'X' ? Player.X : Player.O);
            }
        }

        return board;
    }
}
