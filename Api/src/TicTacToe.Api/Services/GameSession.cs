using TicTacToe.Api.Domain;

namespace TicTacToe.Api.Services;

/// <summary>A game together with the scoreboard as it is after the operation.</summary>
public sealed record GameSession(Game Game, Scoreboard Scoreboard);

public sealed class GameNotFoundException(Guid gameId) : Exception($"Game '{gameId}' was not found.")
{
    public Guid GameId { get; } = gameId;
}
