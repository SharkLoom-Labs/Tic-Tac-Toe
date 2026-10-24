using TicTacToe.Api.Domain;
using static TicTacToe.Api.Tests.Domain.GameTestHelpers;

namespace TicTacToe.Api.Tests.Domain;

public class PriorityComputerPlayerTests
{
    private readonly PriorityComputerPlayer _computer = new();

    [Fact]
    public void WinsWhenItCan()
    {
        // O holds 0 and 2 and completes the top row at 1; X has no threat.
        Assert.Equal(1, _computer.ChooseCell(BoardFrom("O.O.X.X.."), Player.O));
    }

    [Fact]
    public void PrefersWinningOverBlocking()
    {
        // X threatens to win at 2, but O can win right now at 5.
        Assert.Equal(5, _computer.ChooseCell(BoardFrom("XX.OO...."), Player.O));
    }

    [Theory]
    [InlineData("XX..O....", 2)] // row
    [InlineData("X..X.....", 6)] // column
    [InlineData("X...X....", 8)] // diagonal
    [InlineData("..X.X....", 6)] // anti-diagonal
    public void BlocksTheOpponentsWinningMove(string layout, int expectedCell)
    {
        Assert.Equal(expectedCell, _computer.ChooseCell(BoardFrom(layout), Player.O));
    }

    [Theory]
    [InlineData(".........")]
    [InlineData("X........")]
    public void TakesTheCenter_WhenNothingIsUrgent(string layout)
    {
        Assert.Equal(Board.Center, _computer.ChooseCell(BoardFrom(layout), Player.O));
    }

    [Theory]
    [InlineData("....X....", 0)] // first corner
    [InlineData("X...O....", 2)] // next free corner
    [InlineData("O...X....", 2)]
    [InlineData("X...O...X", 2)] // human opened with opposite corners
    public void TakesACorner_WhenTheCenterIsTaken(string layout, int expectedCell)
    {
        Assert.Equal(expectedCell, _computer.ChooseCell(BoardFrom(layout), Player.O));
    }

    [Fact]
    public void TakesAnyAvailableCell_WhenCenterAndCornersAreGone_AndNothingIsUrgent()
    {
        // X O X
        // . X .
        // O X O   -> cells 3 and 5 are free and neither player wins by taking them.
        Assert.Equal(3, _computer.ChooseCell(BoardFrom("XOX.X.OXO"), Player.O));
    }

    [Fact]
    public void ThrowsWhenTheBoardIsFull()
    {
        var fullBoard = BoardFrom("XOXXOOOXX");

        Assert.Throws<InvalidOperationException>(() => _computer.ChooseCell(fullBoard, Player.O));
    }

    [Fact]
    public void FollowsThePriorityOrder_OnEveryReachablePosition()
    {
        var visited = new HashSet<string>();
        var pending = new Stack<Board>();
        pending.Push(new Board());
        var checkedPositions = 0;

        while (pending.TryPop(out var board))
        {
            var key = string.Concat(board.Cells.Select(cell => cell?.ToString() ?? "."));
            if (!visited.Add(key) || board.FindWin() is not null || board.EmptyCells.Count == 0)
            {
                continue;
            }

            var self = board.Cells.Count(cell => cell is not null) % 2 == 0 ? Player.X : Player.O;
            AssertChoiceFollowsPriorities(board, self);
            checkedPositions++;

            foreach (var cell in board.EmptyCells)
            {
                pending.Push(board.With(cell, self));
            }
        }

        Assert.True(checkedPositions > 4000, $"Expected to check every reachable position, checked {checkedPositions}.");
    }

    private void AssertChoiceFollowsPriorities(Board board, Player self)
    {
        var choice = _computer.ChooseCell(board, self);
        var empty = board.EmptyCells;
        var winning = empty.Where(cell => board.WouldWin(cell, self)).ToArray();
        var blocking = empty.Where(cell => board.WouldWin(cell, self.Opponent())).ToArray();

        Assert.True(board.IsEmpty(choice), $"Chose occupied cell {choice}.");

        if (winning.Length > 0)
        {
            Assert.Contains(choice, winning);
        }
        else if (blocking.Length > 0)
        {
            Assert.Contains(choice, blocking);
        }
        else if (board.IsEmpty(Board.Center))
        {
            Assert.Equal(Board.Center, choice);
        }
        else if (Board.Corners.Any(board.IsEmpty))
        {
            Assert.Contains(choice, Board.Corners);
        }
        else
        {
            Assert.Equal(empty[0], choice);
        }
    }
}
