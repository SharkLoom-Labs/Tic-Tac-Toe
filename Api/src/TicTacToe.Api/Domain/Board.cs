using System.Collections.Immutable;

namespace TicTacToe.Api.Domain;

/// <summary>Immutable 3x3 board. Cells are numbered 0-8, row by row.</summary>
public sealed class Board
{
    public const int Size = 3;
    public const int CellCount = Size * Size;
    public const int Center = 4;

    private static readonly ImmutableArray<ImmutableArray<int>> WinLines =
    [
        [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
        [0, 3, 6], [1, 4, 7], [2, 5, 8], // columns
        [0, 4, 8], [2, 4, 6],            // diagonals
    ];

    private readonly Player?[] _cells;

    public Board()
        : this(new Player?[CellCount])
    {
    }

    private Board(Player?[] cells) => _cells = cells;

    public static ImmutableArray<int> Corners { get; } = [0, 2, 6, 8];

    public Player? this[int index] => _cells[index];

    public IReadOnlyList<Player?> Cells => Array.AsReadOnly(_cells);

    public IReadOnlyList<int> EmptyCells => [.. Enumerable.Range(0, CellCount).Where(IsEmpty)];

    public static bool IsValidIndex(int index) => index is >= 0 and < CellCount;

    public bool IsEmpty(int index) => _cells[index] is null;

    public Board With(int index, Player player)
    {
        var cells = (Player?[])_cells.Clone();
        cells[index] = player;
        return new Board(cells);
    }

    public WinLine? FindWin()
    {
        foreach (var line in WinLines)
        {
            if (_cells[line[0]] is { } owner && _cells[line[1]] == owner && _cells[line[2]] == owner)
            {
                return new WinLine(owner, line);
            }
        }

        return null;
    }

    /// <summary>True when <paramref name="player"/> would complete a line by taking the (empty) cell.</summary>
    public bool WouldWin(int index, Player player) =>
        IsEmpty(index) && With(index, player).FindWin() is { } win && win.Winner == player;
}

public sealed record WinLine(Player Winner, ImmutableArray<int> Cells);
