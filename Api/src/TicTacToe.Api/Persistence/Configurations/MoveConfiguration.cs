using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TicTacToe.Api.Domain;

namespace TicTacToe.Api.Persistence.Configurations;

internal sealed class MoveConfiguration : IEntityTypeConfiguration<Move>
{
    public void Configure(EntityTypeBuilder<Move> builder)
    {
        builder.ToTable("Moves", table =>
        {
            table.HasCheckConstraint("CK_Moves_MoveNumber", $"\"MoveNumber\" BETWEEN 1 AND {Board.CellCount}");
            table.HasCheckConstraint("CK_Moves_CellIndex", $"\"CellIndex\" BETWEEN 0 AND {Board.CellCount - 1}");
            table.HasCheckConstraint("CK_Moves_Player", $"\"Player\" IN ('{nameof(Player.X)}', '{nameof(Player.O)}')");
        });

        builder.HasKey(move => move.Id);
        builder.Property(move => move.MoveNumber).IsRequired();
        builder.Property(move => move.Player).HasConversion<string>().HasMaxLength(1).IsRequired();
        builder.Property(move => move.CellIndex).IsRequired();
        builder.Property(move => move.CreatedAtUtc).IsRequired();

        // The database backs up the domain rules: one move per position and one move per cell in a game.
        builder.HasIndex(move => new { move.GameId, move.MoveNumber }).IsUnique();
        builder.HasIndex(move => new { move.GameId, move.CellIndex }).IsUnique();

        builder.Ignore(move => move.Row);
        builder.Ignore(move => move.Column);
    }
}
