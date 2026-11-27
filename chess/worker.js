import { Chess } from './vendor/chess.js';
import { chooseMove } from './ai.js';

self.onmessage = ({ data }) => {
  try {
    const game = new Chess();
    if (data.pgn) game.loadPgn(data.pgn);
    const move = chooseMove(game, data.level);
    self.postMessage({ id: data.id, fen: data.fen, move });
  } catch {
    self.postMessage({ id: data.id, fen: data.fen, error: true });
  }
};
