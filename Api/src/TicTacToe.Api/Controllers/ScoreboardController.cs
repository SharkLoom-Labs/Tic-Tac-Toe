using Microsoft.AspNetCore.Mvc;
using TicTacToe.Api.Contracts;
using TicTacToe.Api.Services;

namespace TicTacToe.Api.Controllers;

[ApiController]
[Route("api/scoreboard")]
public sealed class ScoreboardController(ScoreboardService scoreboards) : ControllerBase
{
    /// <summary>Gets the application-wide scoreboard.</summary>
    [HttpGet]
    [ProducesResponseType<ScoreboardResponse>(StatusCodes.Status200OK)]
    public async Task<ActionResult<ScoreboardResponse>> Get(CancellationToken cancellationToken) =>
        (await scoreboards.GetAsync(cancellationToken)).ToResponse();

    /// <summary>Sets every counter back to zero.</summary>
    [HttpPost("reset")]
    [ProducesResponseType<ScoreboardResponse>(StatusCodes.Status200OK)]
    public async Task<ActionResult<ScoreboardResponse>> Reset(CancellationToken cancellationToken) =>
        (await scoreboards.ResetAsync(cancellationToken)).ToResponse();
}
