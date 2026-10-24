using System.Net;
using System.Text;

namespace TicTacToe.Api.Tests.Api;

public sealed class MoveRulesApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private readonly ApiTestClient _api = new(factory.CreateClient());

    [Fact]
    public async Task ValidMove_PlacesTheMark_SwitchesTheTurn_AndRecordsTheHistory()
    {
        var game = await _api.CreateAsync();

        var afterX = await _api.MoveAsync(game.Id, "X", 4);
        var afterO = await _api.MoveAsync(game.Id, "O", 2);

        Assert.Equal("X", afterX.Board[4]);
        Assert.Equal("O", afterX.CurrentPlayer);
        Assert.True(afterX.CanUndo);
        Assert.Equal("O", afterO.Board[2]);
        Assert.Equal("X", afterO.CurrentPlayer);
        Assert.Collection(
            afterO.Moves,
            first => Assert.Equal(new MoveDto(1, "X", 4, 2, 2), first),
            second => Assert.Equal(new MoveDto(2, "O", 2, 1, 3), second));
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(9)]
    [InlineData(1000)]
    public async Task MoveOutsideTheBoard_Returns400_AndChangesNothing(int cellIndex)
    {
        var game = await _api.CreateAsync();

        var problem = await ApiTestClient.ReadProblemAsync(
            await _api.MoveRawAsync(game.Id, "X", cellIndex), HttpStatusCode.BadRequest);

        Assert.Equal("CELL_OUT_OF_RANGE", problem.Code);
        ApiTestClient.AssertSameState(game, await _api.GetAsync(game.Id));
    }

    [Fact]
    public async Task MoveOnAnOccupiedCell_Returns409_AndTheTurnDoesNotChange()
    {
        var game = await _api.CreateAsync();
        await _api.MoveAsync(game.Id, "X", 4);

        var problem = await ApiTestClient.ReadProblemAsync(
            await _api.MoveRawAsync(game.Id, "O", 4), HttpStatusCode.Conflict);

        var current = await _api.GetAsync(game.Id);
        Assert.Equal("CELL_OCCUPIED", problem.Code);
        Assert.Equal("O", current.CurrentPlayer);
        Assert.Single(current.Moves);
    }

    [Fact]
    public async Task MoveByTheWrongPlayer_Returns409_AndTheTurnDoesNotChange()
    {
        var game = await _api.CreateAsync();

        var problem = await ApiTestClient.ReadProblemAsync(
            await _api.MoveRawAsync(game.Id, "O", 0), HttpStatusCode.Conflict);

        var current = await _api.GetAsync(game.Id);
        Assert.Equal("NOT_YOUR_TURN", problem.Code);
        Assert.Equal("X", current.CurrentPlayer);
        Assert.Empty(current.Moves);
    }

    [Fact]
    public async Task MoveAfterTheGameIsWon_Returns409_GameOver()
    {
        var game = await _api.CreateAsync();
        await _api.PlayAsync(game.Id, [.. ApiTestClient.XWinsTopRowSetup, ("X", 2)]);

        var problem = await ApiTestClient.ReadProblemAsync(
            await _api.MoveRawAsync(game.Id, "O", 8), HttpStatusCode.Conflict);

        Assert.Equal("GAME_OVER", problem.Code);
        Assert.Equal(5, (await _api.GetAsync(game.Id)).Moves.Length);
    }

    [Fact]
    public async Task MoveAfterADraw_Returns409_GameOver()
    {
        var game = await _api.CreateAsync();
        await _api.PlayAsync(game.Id, ApiTestClient.DrawMoves);

        var problem = await ApiTestClient.ReadProblemAsync(
            await _api.MoveRawAsync(game.Id, "O", 4), HttpStatusCode.Conflict);

        Assert.Equal("GAME_OVER", problem.Code);
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("""{"player":"X"}""")]
    [InlineData("""{"cellIndex":3}""")]
    [InlineData("""{"player":"Z","cellIndex":3}""")]
    [InlineData("""{"player":1,"cellIndex":3}""")]
    [InlineData("""{"player":"X","cellIndex":"three"}""")]
    [InlineData("not json")]
    public async Task MalformedMoveRequests_Return400_WithoutLeakingInternals(string body)
    {
        var game = await _api.CreateAsync();

        using var content = new StringContent(body, Encoding.UTF8, "application/json");
        var response = await _api.Http.PostAsync($"/api/games/{game.Id}/moves", content);

        var problem = await ApiTestClient.ReadProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal("INVALID_REQUEST", problem.Code);
        var raw = await response.Content.ReadAsStringAsync();
        Assert.DoesNotContain("TicTacToe.Api", raw, StringComparison.Ordinal);
        Assert.Empty((await _api.GetAsync(game.Id)).Moves);
    }
}
