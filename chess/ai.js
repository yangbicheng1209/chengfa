import { Chess } from './vendor/chess.js';

const VALUE = { p: 100, n: 320, b: 335, r: 500, q: 900, k: 0 };
const MATE = 100000;
const TIMEOUT = Symbol('search timeout');
const now = () => typeof performance !== 'undefined' ? performance.now() : Date.now();

function moveData(move) {
  const result = { from: move.from, to: move.to };
  if (move.promotion) result.promotion = move.promotion;
  return result;
}

// Replaying the starting position also preserves repetition history. The supplied
// game's board, undo stack, turn and move history are never used for searching.
function copyGame(game) {
  const history = game.history({ verbose: true });
  const copy = new Chess(history.length ? history[0].before : game.fen());
  for (const move of history) copy.move(moveData(move));
  return copy;
}

function priority(move) {
  if (move.san.endsWith('#')) return MATE;
  return (move.captured ? 10 * VALUE[move.captured] - VALUE[move.piece] : 0)
    + (move.promotion ? VALUE[move.promotion] + 600 : 0)
    + (move.san.includes('+') ? 35 : 0)
    + (move.flags.includes('k') || move.flags.includes('q') ? 20 : 0);
}

function orderedMoves(game) {
  return game.moves({ verbose: true }).sort((a, b) => priority(b) - priority(a));
}

function evaluate(game) {
  const board = game.board();
  let white = 0;
  let black = 0;
  let material = 0;
  for (const row of board) for (const piece of row) {
    if (piece) material += VALUE[piece.type];
  }
  for (let row = 0; row < 8; row++) for (let file = 0; file < 8; file++) {
    const piece = board[row][file];
    if (!piece) continue;
    const advance = piece.color === 'w' ? 6 - row : row - 1;
    const center = 7 - Math.abs(file - 3.5) - Math.abs(row - 3.5);
    let position = 0;
    if (piece.type === 'p') position = Math.max(0, advance) * 9 + center * 2;
    if (piece.type === 'n') position = center * 12;
    if (piece.type === 'b') position = center * 6;
    if (piece.type === 'r') position = Math.max(0, advance) * 2;
    if (piece.type === 'q') position = center * 2;
    if (piece.type === 'k') {
      const home = piece.color === 'w' ? row === 7 : row === 0;
      position = material > 2500 ? (home ? 15 : -15) - center * 5 : center * 8;
    }
    const score = VALUE[piece.type] + position;
    if (piece.color === 'w') white += score; else black += score;
  }
  return (white - black) * (game.turn() === 'w' ? 1 : -1);
}

/** Return a legal move, or null after the game ends. Run this in a Worker. */
export function chooseMove(game, level = 'easy') {
  if (game.isGameOver()) return null;
  const deadline = now() + (level === 'normal' ? 500 : 100);
  const copy = copyGame(game);
  const rootMoves = orderedMoves(copy);
  if (!rootMoves.length) return null;
  const mate = rootMoves.find(move => move.san.endsWith('#'));
  if (mate) return moveData(mate);

  let completed = [{ move: rootMoves[0], score: -Infinity }];

  function checkTime() {
    if (now() >= deadline) throw TIMEOUT;
  }

  function search(depth, alpha, beta, ply) {
    checkTime();
    if (copy.isCheckmate()) return -MATE + ply;
    if (copy.isDraw()) return 0;
    if (depth === 0) return evaluate(copy);
    const moves = orderedMoves(copy);
    let best = -Infinity;
    for (const move of moves) {
      checkTime();
      copy.move(moveData(move));
      let score;
      try { score = -search(depth - 1, -beta, -alpha, ply + 1); }
      finally { copy.undo(); }
      best = Math.max(best, score);
      alpha = Math.max(alpha, score);
      if (alpha >= beta) break;
    }
    return best;
  }

  const maxDepth = level === 'normal' ? 3 : 2;
  for (let depth = 1; depth <= maxDepth; depth++) {
    const scores = [];
    try {
      for (const move of rootMoves) {
        checkTime();
        copy.move(moveData(move));
        let score;
        try { score = -search(depth - 1, -Infinity, Infinity, 1); }
        finally { copy.undo(); }
        // Prefer promoting now when a later promotion has the same searched
        // value. This also makes the computer's intention easier to follow.
        scores.push({ move, score: score + (move.promotion ? 20 : 0) });
      }
      scores.sort((a, b) => b.score - a.score);
      completed = scores;
      rootMoves.sort((a, b) => scores.find(item => item.move === b).score
        - scores.find(item => item.move === a).score);
      if (scores[0].score > MATE - 100) break;
    } catch (error) {
      if (error !== TIMEOUT) throw error;
      // Keep only a fully searched depth, so early moves have no unfair edge.
      break;
    }
  }
  const best = completed[0].score;
  const margin = level === 'normal' ? 3 : 20;
  const candidates = completed.filter(item => item.score >= best - margin);
  return moveData(candidates[Math.floor(Math.random() * candidates.length)].move);
}
