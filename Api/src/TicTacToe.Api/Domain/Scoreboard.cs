namespace TicTacToe.Api.Domain;

/// <summary>The single, application-wide scoreboard (one row, <see cref="SingletonId"/>).</summary>
public sealed class Scoreboard
{
    public const int SingletonId = 1;

    private Scoreboard()
    {
    }

    public int Id { get; private set; } = SingletonId;

    public int XWins { get; private set; }

    public int OWins { get; private set; }

    public int Draws { get; private set; }

    public DateTimeOffset UpdatedAtUtc { get; private set; }

    /// <summary>Optimistic-concurrency token, incremented on every change.</summary>
    public int Version { get; private set; }

    public static Scoreboard CreateEmpty(DateTimeOffset nowUtc) => new() { UpdatedAtUtc = nowUtc };

    public void Record(GameResult result, DateTimeOffset nowUtc)
    {
        switch (result)
        {
            case GameResult.XWon:
                XWins++;
                break;
            case GameResult.OWon:
                OWins++;
                break;
            case GameResult.Draw:
                Draws++;
                break;
            default:
                throw new ArgumentOutOfRangeException(nameof(result), result, "Unknown game result.");
        }

        Touch(nowUtc);
    }

    public void Reset(DateTimeOffset nowUtc)
    {
        XWins = 0;
        OWins = 0;
        Draws = 0;
        Touch(nowUtc);
    }

    private void Touch(DateTimeOffset nowUtc)
    {
        UpdatedAtUtc = nowUtc;
        Version++;
    }
}
