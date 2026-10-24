using System.ComponentModel.DataAnnotations;
using TicTacToe.Api.Domain;

namespace TicTacToe.Api.Contracts;

/// <param name="Mode">Optional. Defaults to <see cref="GameMode.TwoPlayer"/>.</param>
public sealed record CreateGameRequest(GameMode? Mode);

/// <param name="Player">The player making the move; it must be the player whose turn it is.</param>
/// <param name="CellIndex">0-8, row by row (0 = Row 1 Column 1, 8 = Row 3 Column 3).</param>
public sealed record MoveRequest([Required] Player? Player, [Required] int? CellIndex);

/// <param name="Row">1-based.</param>
/// <param name="Column">1-based.</param>
public sealed record MoveResponse(int MoveNumber, Player Player, int CellIndex, int Row, int Column);

public sealed record ScoreboardResponse(int XWins, int OWins, int Draws);

/// <param name="Board">Nine cells, row by row; null means empty.</param>
/// <param name="CurrentPlayer">Null once the game is finished.</param>
/// <param name="WinningCells">The three winning cells when the status is Won, otherwise empty.</param>
/// <param name="CanUndo">False when there is no move to undo or the game is finished.</param>
public sealed record GameStateResponse(
    Guid Id,
    GameMode Mode,
    IReadOnlyList<Player?> Board,
    Player? CurrentPlayer,
    GameStatus Status,
    Player? Winner,
    IReadOnlyList<int> WinningCells,
    IReadOnlyList<MoveResponse> Moves,
    bool CanUndo,
    ScoreboardResponse Scoreboard);
