using Microsoft.EntityFrameworkCore;
using TicTacToe.Api.Domain;

namespace TicTacToe.Api.Persistence;

public sealed class TicTacToeDbContext(DbContextOptions<TicTacToeDbContext> options) : DbContext(options)
{
    public DbSet<Game> Games => Set<Game>();

    public DbSet<Move> Moves => Set<Move>();

    public DbSet<Scoreboard> Scoreboards => Set<Scoreboard>();

    protected override void OnModelCreating(ModelBuilder modelBuilder) =>
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(TicTacToeDbContext).Assembly);
}
