namespace TicTacToe.Api.Domain;

/// <summary>Chooses the cell the computer plays. Implementations must only return empty cells.</summary>
public interface IComputerPlayer
{
    int ChooseCell(Board board, Player self);
}

/// <summary>
/// Deterministic strategy following the specified priority: win, block, center, corner, any cell.
/// Corners are tried in the fixed order 0, 2, 6, 8 and "any cell" is the lowest free index, so results are reproducible.
/// </summary>
public sealed class PriorityComputerPlayer : IComputerPlayer
{
    public int ChooseCell(Board board, Player self)
    {
        var emptyCells = board.EmptyCells;
        if (emptyCells.Count == 0)
        {
            throw new InvalidOperationException("The board has no empty cell to play.");
        }

        // 1. Win if possible.
        if (FindWinningCell(board, emptyCells, self) is { } winningCell)
        {
            return winningCell;
        }

        // 2. Block the opponent's winning move.
        if (FindWinningCell(board, emptyCells, self.Opponent()) is { } blockingCell)
        {
            return blockingCell;
        }

        // 3. Take the center.
        if (board.IsEmpty(Board.Center))
        {
            return Board.Center;
        }

        // 4. Take a corner.
        foreach (var corner in Board.Corners)
        {
            if (board.IsEmpty(corner))
            {
                return corner;
            }
        }

        // 5. Take any available cell.
        return emptyCells[0];
    }

    private static int? FindWinningCell(Board board, IReadOnlyList<int> emptyCells, Player player)
    {
        foreach (var cell in emptyCells)
        {
            if (board.WouldWin(cell, player))
            {
                return cell;
            }
        }

        return null;
    }
}
