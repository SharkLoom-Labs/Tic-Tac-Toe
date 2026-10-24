namespace TicTacToe.Api.Domain;

public enum GameErrorCode
{
    CellOutOfRange,
    CellOccupied,
    GameOver,
    NotYourTurn,
    NothingToUndo,
}

/// <summary>Raised when a request breaks a game rule. The game state is never modified when this is thrown.</summary>
public sealed class GameRuleException(GameErrorCode code, string message) : Exception(message)
{
    public GameErrorCode Code { get; } = code;
}
