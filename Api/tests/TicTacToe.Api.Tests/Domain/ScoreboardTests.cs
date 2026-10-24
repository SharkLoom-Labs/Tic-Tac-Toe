using TicTacToe.Api.Domain;
using static TicTacToe.Api.Tests.Domain.GameTestHelpers;

namespace TicTacToe.Api.Tests.Domain;

public class ScoreboardTests
{
    [Fact]
    public void NewScoreboard_StartsAtZero()
    {
        var scoreboard = Scoreboard.CreateEmpty(Now);

        Assert.Equal(Scoreboard.SingletonId, scoreboard.Id);
        Assert.Equal((0, 0, 0), (scoreboard.XWins, scoreboard.OWins, scoreboard.Draws));
    }

    [Fact]
    public void Record_CountsEachKindOfResult()
    {
        var scoreboard = Scoreboard.CreateEmpty(Now);

        scoreboard.Record(GameResult.XWon, Now);
        scoreboard.Record(GameResult.XWon, Now);
        scoreboard.Record(GameResult.OWon, Now);
        scoreboard.Record(GameResult.Draw, Now);

        Assert.Equal((2, 1, 1), (scoreboard.XWins, scoreboard.OWins, scoreboard.Draws));
    }

    [Fact]
    public void Reset_ZeroesEveryCounter()
    {
        var scoreboard = Scoreboard.CreateEmpty(Now);
        scoreboard.Record(GameResult.XWon, Now);
        scoreboard.Record(GameResult.Draw, Now);

        scoreboard.Reset(Now);

        Assert.Equal((0, 0, 0), (scoreboard.XWins, scoreboard.OWins, scoreboard.Draws));
    }

    [Fact]
    public void EveryChange_BumpsTheConcurrencyToken()
    {
        var scoreboard = Scoreboard.CreateEmpty(Now);

        scoreboard.Record(GameResult.Draw, Now);
        scoreboard.Reset(Now);

        Assert.Equal(2, scoreboard.Version);
    }

    [Fact]
    public void AGame_ReportsItsResultExactlyOnce_WhenItIsFinished()
    {
        var game = NewTwoPlayerGame().Play(0, 3, 1, 4);

        var finishingResult = game.PlayMove(Player.X, 2, Computer, Now);

        Assert.Equal(GameResult.XWon, finishingResult);
        Assert.Throws<GameRuleException>(() => game.PlayMove(Player.O, 8, Computer, Now));
        Assert.Throws<GameRuleException>(() => game.Undo(Now));
    }
}
