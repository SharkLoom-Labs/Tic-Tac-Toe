using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using TicTacToe.Api.Contracts;
using TicTacToe.Api.Domain;
using TicTacToe.Api.Services;

namespace TicTacToe.Api.Controllers;

[ApiController]
[Route("api/games")]
public sealed class GamesController(GameService games) : ControllerBase
{
    /// <summary>Creates a new game session. The body is optional; the mode defaults to TwoPlayer.</summary>
    [HttpPost]
    [ProducesResponseType<GameStateResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest, "application/problem+json")]
    public async Task<ActionResult<GameStateResponse>> Create(
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] CreateGameRequest? request,
        CancellationToken cancellationToken)
    {
        var session = await games.CreateAsync(request?.Mode ?? GameMode.TwoPlayer, cancellationToken);
        var response = session.ToResponse();

        return CreatedAtAction(nameof(Get), new { id = response.Id }, response);
    }

    /// <summary>Gets the current state of a game.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType<GameStateResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, "application/problem+json")]
    public async Task<ActionResult<GameStateResponse>> Get(Guid id, CancellationToken cancellationToken) =>
        (await games.GetAsync(id, cancellationToken)).ToResponse();

    /// <summary>
    /// Plays a move. In computer mode the response already contains the computer's answer.
    /// Rejected with 400 when the cell is outside the board and 409 when the cell is taken,
    /// the game is over or it is not that player's turn.
    /// </summary>
    [HttpPost("{id:guid}/moves")]
    [ProducesResponseType<GameStateResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest, "application/problem+json")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, "application/problem+json")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, "application/problem+json")]
    public async Task<ActionResult<GameStateResponse>> PlayMove(
        Guid id,
        [FromBody] MoveRequest request,
        CancellationToken cancellationToken) =>
        (await games.PlayMoveAsync(id, request.Player!.Value, request.CellIndex!.Value, cancellationToken)).ToResponse();

    /// <summary>
    /// Undoes the last move (two-player mode) or the computer's last move together with the human move before it
    /// (computer mode). Not available once a game is finished.
    /// </summary>
    [HttpPost("{id:guid}/undo")]
    [ProducesResponseType<GameStateResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, "application/problem+json")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict, "application/problem+json")]
    public async Task<ActionResult<GameStateResponse>> Undo(Guid id, CancellationToken cancellationToken) =>
        (await games.UndoAsync(id, cancellationToken)).ToResponse();

    /// <summary>Starts a fresh game in place (same id and mode). The scoreboard is unchanged.</summary>
    [HttpPost("{id:guid}/reset")]
    [ProducesResponseType<GameStateResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound, "application/problem+json")]
    public async Task<ActionResult<GameStateResponse>> Reset(Guid id, CancellationToken cancellationToken) =>
        (await games.ResetAsync(id, cancellationToken)).ToResponse();
}
