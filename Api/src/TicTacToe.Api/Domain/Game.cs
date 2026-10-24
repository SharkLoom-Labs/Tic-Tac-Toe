using System.Collections.Immutable;

namespace TicTacToe.Api.Domain;

/// <summary>
/// A game session. The ordered move list is the single source of truth: board, turn, status, winner and
/// winning cells are always derived from it, so undoing moves can never leave stale state behind.
/// X always moves first. Every rejected request throws <see cref="GameRuleException"/> before anything is changed.
/// </summary>
public sealed class Game
{
    private readonly List<Move> _moves = [];

    private Game()
    {
    }

    public Guid Id { get; private set; }

    public GameMode Mode { get; private set; }

    public DateTimeOffset CreatedAtUtc { get; private set; }

    public DateTimeOffset UpdatedAtUtc { get; private set; }

    /// <summary>Optimistic-concurrency token, incremented on every change.</summary>
    public int Version { get; private set; }

    /// <summary>Moves ordered by <see cref="Move.MoveNumber"/>.</summary>
    public IReadOnlyList<Move> Moves => _moves;

    public Board Board => _moves.Aggregate(new Board(), (board, move) => board.With(move.CellIndex, move.Player));

    /// <summary>The player who moves next if the game is still in progress.</summary>
    public Player NextPlayer => _moves.Count % 2 == 0 ? Player.X : Player.O;

    public WinLine? Win => Board.FindWin();

    public GameStatus Status =>
        Win is not null ? GameStatus.Won
        : _moves.Count == Board.CellCount ? GameStatus.Draw
        : GameStatus.InProgress;

    public Player? Winner => Win?.Winner;

    public ImmutableArray<int> WinningCells => Win?.Cells ?? [];

    /// <summary>The player to move, or null once the game is finished.</summary>
    public Player? CurrentPlayer => Status == GameStatus.InProgress ? NextPlayer : null;

    /// <summary>Undo is available while a game is in progress and has at least one move; a finished result is final.</summary>
    public bool CanUndo => _moves.Count > 0 && Status == GameStatus.InProgress;

    public GameResult? Result => Status switch
    {
        GameStatus.Won => Winner == Player.X ? GameResult.XWon : GameResult.OWon,
        GameStatus.Draw => GameResult.Draw,
        _ => null,
    };

    public static Game Create(GameMode mode, DateTimeOffset nowUtc) => new()
    {
        Id = Guid.CreateVersion7(nowUtc),
        Mode = mode,
        CreatedAtUtc = nowUtc,
        UpdatedAtUtc = nowUtc,
    };

    /// <summary>
    /// Plays <paramref name="player"/> on <paramref name="cellIndex"/>. In computer mode the computer (O) answers
    /// immediately unless the human's move finished the game.
    /// </summary>
    /// <returns>The result if this call finished the game, otherwise null.</returns>
    public GameResult? PlayMove(Player player, int cellIndex, IComputerPlayer computer, DateTimeOffset nowUtc)
    {
        EnsureMoveIsAllowed(player, cellIndex);

        Append(player, cellIndex, nowUtc);

        if (Mode == GameMode.VsComputer && Status == GameStatus.InProgress)
        {
            Append(Player.O, computer.ChooseCell(Board, Player.O), nowUtc);
        }

        Touch(nowUtc);
        return Result;
    }

    /// <summary>
    /// Two-player mode removes the latest move. Computer mode removes the computer's last move together with the
    /// human move before it, so it is the human's turn again.
    /// </summary>
    public void Undo(DateTimeOffset nowUtc)
    {
        if (_moves.Count == 0)
        {
            throw new GameRuleException(GameErrorCode.NothingToUndo, "There is no move to undo.");
        }

        if (Status != GameStatus.InProgress)
        {
            throw new GameRuleException(
                GameErrorCode.GameOver,
                "Undo is not available once a game is finished. Reset the game to play again.");
        }

        _moves.RemoveAt(_moves.Count - 1);

        if (Mode == GameMode.VsComputer && NextPlayer == Player.O && _moves.Count > 0)
        {
            _moves.RemoveAt(_moves.Count - 1);
        }

        Touch(nowUtc);
    }

    /// <summary>Starts a fresh game in place: same id and mode, no moves, X to play.</summary>
    public void Reset(DateTimeOffset nowUtc)
    {
        _moves.Clear();
        Touch(nowUtc);
    }

    private void EnsureMoveIsAllowed(Player player, int cellIndex)
    {
        if (!Board.IsValidIndex(cellIndex))
        {
            throw new GameRuleException(
                GameErrorCode.CellOutOfRange,
                $"Cell {cellIndex} is outside the board. Use a cell from 0 to {Board.CellCount - 1}.");
        }

        if (Status != GameStatus.InProgress)
        {
            throw new GameRuleException(GameErrorCode.GameOver, "The game is already over. Reset the game to play again.");
        }

        if (player != NextPlayer)
        {
            throw new GameRuleException(GameErrorCode.NotYourTurn, $"It is Player {NextPlayer}'s turn.");
        }

        if (!Board.IsEmpty(cellIndex))
        {
            throw new GameRuleException(GameErrorCode.CellOccupied, "That cell is already taken.");
        }
    }

    private void Append(Player player, int cellIndex, DateTimeOffset nowUtc) =>
        _moves.Add(new Move(_moves.Count + 1, player, cellIndex, nowUtc));

    private void Touch(DateTimeOffset nowUtc)
    {
        UpdatedAtUtc = nowUtc;
        Version++;
    }
}
