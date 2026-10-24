namespace TicTacToe.Api.Domain;

public sealed class Move
{
    private Move()
    {
    }

    internal Move(int moveNumber, Player player, int cellIndex, DateTimeOffset createdAtUtc)
    {
        MoveNumber = moveNumber;
        Player = player;
        CellIndex = cellIndex;
        CreatedAtUtc = createdAtUtc;
    }

    public int Id { get; private set; }

    public Guid GameId { get; private set; }

    /// <summary>1-based position in the game's move history.</summary>
    public int MoveNumber { get; private set; }

    public Player Player { get; private set; }

    /// <summary>0-8, row by row.</summary>
    public int CellIndex { get; private set; }

    public DateTimeOffset CreatedAtUtc { get; private set; }

    /// <summary>1-based, for display.</summary>
    public int Row => (CellIndex / Board.Size) + 1;

    /// <summary>1-based, for display.</summary>
    public int Column => (CellIndex % Board.Size) + 1;
}
