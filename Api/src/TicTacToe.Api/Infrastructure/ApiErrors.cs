using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using TicTacToe.Api.Domain;
using TicTacToe.Api.Services;

namespace TicTacToe.Api.Infrastructure;

/// <summary>Machine-readable error codes returned in the "code" field of every problem response.</summary>
internal static class ApiErrorCodes
{
    public const string InvalidRequest = "INVALID_REQUEST";
    public const string CellOutOfRange = "CELL_OUT_OF_RANGE";
    public const string GameNotFound = "GAME_NOT_FOUND";
    public const string CellOccupied = "CELL_OCCUPIED";
    public const string GameOver = "GAME_OVER";
    public const string NotYourTurn = "NOT_YOUR_TURN";
    public const string NothingToUndo = "NOTHING_TO_UNDO";
    public const string ConcurrencyConflict = "CONCURRENCY_CONFLICT";
}

/// <summary>Turns domain and persistence exceptions into RFC 7807 problem responses carrying a stable "code".</summary>
internal sealed class ApiExceptionHandler(IProblemDetailsService problemDetailsService) : IExceptionHandler
{
    private const int SqliteConstraintErrorCode = 19;

    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        if (Map(exception) is not { } error)
        {
            return false;
        }

        httpContext.Response.StatusCode = error.Status;

        var problem = new ProblemDetails { Status = error.Status, Title = error.Title, Detail = error.Detail };
        problem.Extensions["code"] = error.Code;

        return await problemDetailsService.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            Exception = exception,
            ProblemDetails = problem,
        });
    }

    private static ApiError? Map(Exception exception) => exception switch
    {
        GameNotFoundException notFound => new(
            StatusCodes.Status404NotFound, ApiErrorCodes.GameNotFound, "Game not found", notFound.Message),
        GameRuleException rule => FromRule(rule),
        DbUpdateConcurrencyException => ConcurrencyConflict,
        DbUpdateException { InnerException: SqliteException { SqliteErrorCode: SqliteConstraintErrorCode } } => ConcurrencyConflict,
        _ => null,
    };

    private static ApiError FromRule(GameRuleException rule) => rule.Code switch
    {
        GameErrorCode.CellOutOfRange => new(
            StatusCodes.Status400BadRequest, ApiErrorCodes.CellOutOfRange, "Cell is outside the board", rule.Message),
        GameErrorCode.CellOccupied => new(
            StatusCodes.Status409Conflict, ApiErrorCodes.CellOccupied, "Cell is already taken", rule.Message),
        GameErrorCode.GameOver => new(
            StatusCodes.Status409Conflict, ApiErrorCodes.GameOver, "Game is over", rule.Message),
        GameErrorCode.NotYourTurn => new(
            StatusCodes.Status409Conflict, ApiErrorCodes.NotYourTurn, "Not this player's turn", rule.Message),
        GameErrorCode.NothingToUndo => new(
            StatusCodes.Status409Conflict, ApiErrorCodes.NothingToUndo, "Nothing to undo", rule.Message),
        _ => throw new ArgumentOutOfRangeException(nameof(rule), rule.Code, "Unmapped game error code."),
    };

    private static ApiError ConcurrencyConflict { get; } = new(
        StatusCodes.Status409Conflict,
        ApiErrorCodes.ConcurrencyConflict,
        "Game was changed by another request",
        "The game was changed by another request. Reload it and try again.");

    private sealed record ApiError(int Status, string Code, string Title, string Detail);
}

internal static class InvalidRequestResponse
{
    private const string InvalidValueMessage = "The value is invalid.";

    /// <summary>
    /// Model-binding and validation failures use the same problem shape as every other error. JSON deserialization
    /// errors (keyed by a "$.path") carry parser details and CLR type names, so they are replaced by a generic message.
    /// </summary>
    public static IActionResult Create(ActionContext context)
    {
        var errors = context.ModelState
            .Where(entry => entry.Value is { Errors.Count: > 0 })
            .SelectMany(entry => entry.Value!.Errors.Select(error => (Field: ToFieldName(entry.Key), Message: MessageFor(entry.Key, error))))
            .GroupBy(item => item.Field, item => item.Message)
            .ToDictionary(group => group.Key, group => group.Distinct().ToArray());

        var problem = new ProblemDetails
        {
            Status = StatusCodes.Status400BadRequest,
            Title = "The request is invalid",
            Detail = "The request is missing required values or contains invalid ones.",
        };
        problem.Extensions["code"] = ApiErrorCodes.InvalidRequest;
        problem.Extensions["errors"] = errors;

        return new ObjectResult(problem)
        {
            StatusCode = StatusCodes.Status400BadRequest,
            ContentTypes = { "application/problem+json" },
        };
    }

    private static string MessageFor(string key, ModelError error) =>
        key.StartsWith('$') ? InvalidValueMessage : error.ErrorMessage;

    /// <summary>"$.player" and "Player" both become "player".</summary>
    private static string ToFieldName(string key)
    {
        var name = key.StartsWith("$.", StringComparison.Ordinal) ? key[2..] : key;
        return name.Length == 0 ? name : char.ToLowerInvariant(name[0]) + name[1..];
    }
}
