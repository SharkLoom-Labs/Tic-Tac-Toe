using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TicTacToe.Api.Domain;

namespace TicTacToe.Api.Persistence.Configurations;

internal sealed class ScoreboardConfiguration : IEntityTypeConfiguration<Scoreboard>
{
    private static readonly DateTimeOffset SeedTimestamp = new(2026, 1, 1, 0, 0, 0, TimeSpan.Zero);

    public void Configure(EntityTypeBuilder<Scoreboard> builder)
    {
        builder.ToTable("Scoreboards", table =>
        {
            table.HasCheckConstraint("CK_Scoreboards_Singleton", $"\"Id\" = {Scoreboard.SingletonId}");
            table.HasCheckConstraint("CK_Scoreboards_NonNegative", "\"XWins\" >= 0 AND \"OWins\" >= 0 AND \"Draws\" >= 0");
        });

        builder.HasKey(scoreboard => scoreboard.Id);
        builder.Property(scoreboard => scoreboard.Id).ValueGeneratedNever();
        builder.Property(scoreboard => scoreboard.UpdatedAtUtc).IsRequired();
        builder.Property(scoreboard => scoreboard.Version).IsConcurrencyToken();

        // The single scoreboard row exists from the first migration on.
        builder.HasData(new
        {
            Id = Scoreboard.SingletonId,
            XWins = 0,
            OWins = 0,
            Draws = 0,
            UpdatedAtUtc = SeedTimestamp,
            Version = 0,
        });
    }
}
