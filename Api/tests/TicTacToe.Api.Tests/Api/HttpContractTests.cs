using System.Net;
using System.Net.Http.Json;

namespace TicTacToe.Api.Tests.Api;

public sealed class HttpContractTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string AngularDevOrigin = "http://localhost:4200";

    private readonly ApiTestClient _api = new(factory.CreateClient());

    [Fact]
    public async Task FreshDatabase_IsMigratedAutomatically_AndStartsWithAZeroScoreboard()
    {
        await using var isolated = new ApiFactory();
        var api = new ApiTestClient(isolated.CreateClient());

        Assert.Equal(new ScoreboardDto(0, 0, 0), await api.GetScoreboardAsync());
    }

    [Fact]
    public async Task EnumsAreSerializedAsStrings_AndFieldsAreCamelCase()
    {
        var response = await _api.Http.PostAsJsonAsync("/api/games", new { mode = "VsComputer" });

        var json = await response.Content.ReadAsStringAsync();
        Assert.Contains("\"mode\":\"VsComputer\"", json, StringComparison.Ordinal);
        Assert.Contains("\"status\":\"InProgress\"", json, StringComparison.Ordinal);
        Assert.Contains("\"currentPlayer\":\"X\"", json, StringComparison.Ordinal);
        Assert.Contains("\"winningCells\":[]", json, StringComparison.Ordinal);
        Assert.Contains("\"canUndo\":false", json, StringComparison.Ordinal);
        Assert.Contains("\"scoreboard\":{\"xWins\":", json, StringComparison.Ordinal);
    }

    [Fact]
    public async Task GameState_AndScoreboard_AreNeverCacheable()
    {
        var game = await _api.CreateAsync();

        foreach (var url in new[] { $"/api/games/{game.Id}", "/api/scoreboard" })
        {
            var response = await _api.Http.GetAsync(url);

            Assert.True(response.Headers.CacheControl?.NoStore, $"{url} must send Cache-Control: no-store");
        }
    }

    [Fact]
    public async Task CorsPreflight_FromTheAngularDevServer_IsAllowed()
    {
        var response = await Preflight(AngularDevOrigin);

        Assert.True(response.IsSuccessStatusCode);
        Assert.Equal(AngularDevOrigin, response.Headers.GetValues("Access-Control-Allow-Origin").Single());
    }

    [Fact]
    public async Task CorsPreflight_FromAnotherOrigin_IsNotAllowed()
    {
        var response = await Preflight("http://evil.example");

        Assert.False(response.Headers.Contains("Access-Control-Allow-Origin"));
    }

    [Fact]
    public async Task ErrorResponses_StillCarryTheCorsHeaders()
    {
        var game = await _api.CreateAsync();

        using var request = new HttpRequestMessage(HttpMethod.Post, $"/api/games/{game.Id}/moves")
        {
            Content = JsonContent.Create(new { player = "O", cellIndex = 0 }),
        };
        request.Headers.Add("Origin", AngularDevOrigin);
        var response = await _api.Http.SendAsync(request);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal(AngularDevOrigin, response.Headers.GetValues("Access-Control-Allow-Origin").Single());
    }

    [Fact]
    public async Task OpenApiDocument_DescribesEveryEndpoint()
    {
        var json = await _api.Http.GetStringAsync("/openapi/v1.json");

        foreach (var path in new[]
        {
            "/api/games", "/api/games/{id}", "/api/games/{id}/moves", "/api/games/{id}/undo",
            "/api/games/{id}/reset", "/api/scoreboard", "/api/scoreboard/reset",
        })
        {
            Assert.Contains($"\"{path}\"", json, StringComparison.Ordinal);
        }

        // Enums are documented as the strings that travel on the wire, not as integers.
        Assert.Contains("\"VsComputer\"", json, StringComparison.Ordinal);
        Assert.Contains("\"InProgress\"", json, StringComparison.Ordinal);
    }

    private async Task<HttpResponseMessage> Preflight(string origin)
    {
        using var request = new HttpRequestMessage(HttpMethod.Options, "/api/games");
        request.Headers.Add("Origin", origin);
        request.Headers.Add("Access-Control-Request-Method", "POST");
        request.Headers.Add("Access-Control-Request-Headers", "content-type");
        return await _api.Http.SendAsync(request);
    }
}
