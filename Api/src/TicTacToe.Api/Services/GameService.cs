using Microsoft.EntityFrameworkCore;
using TicTacToe.Api.Domain;
using TicTacToe.Api.Persistence;

namespace TicTacToe.Api.Services;

public sealed class GameService(
    TicTacToeDbContext db,
    ScoreboardService scoreboards,
    IComputerPlayer computer,
    TimeProvider clock)
{
    public async Task<GameSession> CreateAsync(GameMode mode, CancellationToken cancellationToken)
    {
        var scoreboard = await scoreboards.GetOrCreateAsync(cancellationToken);
        var game = Game.Create(mode, clock.GetUtcNow());

        db.Games.Add(game);
        await db.SaveChangesAsync(cancellationToken);

        return new GameSession(game, scoreboard);
    }

    public async Task<GameSession> GetAsync(Guid id, CancellationToken cancellationToken)
    {
        var game = await LoadAsync(id, cancellationToken);
        return new GameSession(game, await scoreboards.GetOrCreateAsync(cancellationToken));
    }

    public Task<GameSession> PlayMoveAsync(Guid id, Player player, int cellIndex, CancellationToken cancellationToken) =>
        ChangeAsync(
            id,
            (game, scoreboard, now) =>
            {
                // Saved in the same transaction as the move that finishes the game. A finished game accepts no
                // further moves and no undo, so its result can only be recorded once.
                if (game.PlayMove(player, cellIndex, computer, now) is { } result)
                {
                    scoreboard.Record(result, now);
                }
            },
            cancellationToken);

    public Task<GameSession> UndoAsync(Guid id, CancellationToken cancellationToken) =>
        ChangeAsync(id, (game, _, now) => game.Undo(now), cancellationToken);

    /// <summary>Starts a fresh game in place. The scoreboard is left exactly as it was.</summary>
    public Task<GameSession> ResetAsync(Guid id, CancellationToken cancellationToken) =>
        ChangeAsync(id, (game, _, now) => game.Reset(now), cancellationToken);

    private async Task<GameSession> ChangeAsync(
        Guid id,
        Action<Game, Scoreboard, DateTimeOffset> change,
        CancellationToken cancellationToken)
    {
        var game = await LoadAsync(id, cancellationToken);
        var scoreboard = await scoreboards.GetOrCreateAsync(cancellationToken);

        change(game, scoreboard, clock.GetUtcNow());
        await db.SaveChangesAsync(cancellationToken);

        return new GameSession(game, scoreboard);
    }

    private async Task<Game> LoadAsync(Guid id, CancellationToken cancellationToken) =>
        await db.Games
            .Include(game => game.Moves.OrderBy(move => move.MoveNumber))
            .SingleOrDefaultAsync(game => game.Id == id, cancellationToken)
        ?? throw new GameNotFoundException(id);
}
