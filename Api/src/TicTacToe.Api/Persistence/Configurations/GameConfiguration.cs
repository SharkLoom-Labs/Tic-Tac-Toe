using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TicTacToe.Api.Domain;

namespace TicTacToe.Api.Persistence.Configurations;

internal sealed class GameConfiguration : IEntityTypeConfiguration<Game>
{
    public void Configure(EntityTypeBuilder<Game> builder)
    {
        builder.ToTable("Games", table => table.HasCheckConstraint(
            "CK_Games_Mode",
            $"\"Mode\" IN ('{nameof(GameMode.TwoPlayer)}', '{nameof(GameMode.VsComputer)}')"));

        builder.HasKey(game => game.Id);
        builder.Property(game => game.Id).ValueGeneratedNever();
        builder.Property(game => game.Mode).HasConversion<string>().HasMaxLength(16).IsRequired();
        builder.Property(game => game.CreatedAtUtc).IsRequired();
        builder.Property(game => game.UpdatedAtUtc).IsRequired();
        builder.Property(game => game.Version).IsConcurrencyToken();

        builder.HasMany(game => game.Moves)
            .WithOne()
            .HasForeignKey(move => move.GameId)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(game => game.Moves).UsePropertyAccessMode(PropertyAccessMode.Field);

        // Everything below is derived from the moves and deliberately not persisted.
        builder.Ignore(game => game.Board);
        builder.Ignore(game => game.NextPlayer);
        builder.Ignore(game => game.Win);
        builder.Ignore(game => game.Status);
        builder.Ignore(game => game.Winner);
        builder.Ignore(game => game.WinningCells);
        builder.Ignore(game => game.CurrentPlayer);
        builder.Ignore(game => game.CanUndo);
        builder.Ignore(game => game.Result);
    }
}
