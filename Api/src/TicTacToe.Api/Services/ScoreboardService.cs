using Microsoft.EntityFrameworkCore;
using TicTacToe.Api.Domain;
using TicTacToe.Api.Persistence;

namespace TicTacToe.Api.Services;

public sealed class ScoreboardService(TicTacToeDbContext db, TimeProvider clock)
{
    public Task<Scoreboard> GetAsync(CancellationToken cancellationToken) => GetOrCreateAsync(cancellationToken);

    public async Task<Scoreboard> ResetAsync(CancellationToken cancellationToken)
    {
        var scoreboard = await GetOrCreateAsync(cancellationToken);
        scoreboard.Reset(clock.GetUtcNow());
        await db.SaveChangesAsync(cancellationToken);
        return scoreboard;
    }

    /// <summary>The migration seeds the row; creating it here only covers a manually emptied table.</summary>
    internal async Task<Scoreboard> GetOrCreateAsync(CancellationToken cancellationToken)
    {
        var scoreboard = await db.Scoreboards
            .SingleOrDefaultAsync(row => row.Id == Scoreboard.SingletonId, cancellationToken);
        if (scoreboard is not null)
        {
            return scoreboard;
        }

        scoreboard = Scoreboard.CreateEmpty(clock.GetUtcNow());
        db.Scoreboards.Add(scoreboard);
        await db.SaveChangesAsync(cancellationToken);
        return scoreboard;
    }
}
