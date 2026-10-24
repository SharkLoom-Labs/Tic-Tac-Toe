namespace TicTacToe.Api.Domain;

public enum GameMode
{
    TwoPlayer,
    VsComputer,
}

public enum GameStatus
{
    InProgress,
    Won,
    Draw,
}

/// <summary>How a finished game ended. Used to update the scoreboard.</summary>
public enum GameResult
{
    XWon,
    OWon,
    Draw,
}
