import { chooseMove } from "./engine";

self.onmessage = (e: MessageEvent<{ id: number; fen: string; level: string }>) => {
  const { id, fen, level } = e.data;
  let move = null;
  try {
    move = chooseMove(fen, level);
  } catch {
    move = null;
  }
  (self as unknown as Worker).postMessage({ id, move });
};
