using TicTacToe.Api.Domain;
using TicTacToe.Api.Services;

namespace TicTacToe.Api.Contracts;

internal static class ResponseMapping
{
    public static GameStateResponse ToResponse(this GameSession session)
    {
        var (game, scoreboard) = session;

        return new GameStateResponse(
            game.Id,
            game.Mode,
            game.Board.Cells,
            game.CurrentPlayer,
            game.Status,
            game.Winner,
            game.WinningCells,
            [.. game.Moves.Select(move => new MoveResponse(move.MoveNumber, move.Player, move.CellIndex, move.Row, move.Column))],
            game.CanUndo,
            scoreboard.ToResponse());
    }

    public static ScoreboardResponse ToResponse(this Scoreboard scoreboard) =>
        new(scoreboard.XWins, scoreboard.OWins, scoreboard.Draws);
}
