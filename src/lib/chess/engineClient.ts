import { chooseMove, type EngineMove } from "./engine";

let worker: Worker | null = null;
let failed = false;
let nextId = 1;
const pending = new Map<number, (m: EngineMove | null) => void>();

function getWorker(): Worker | null {
  if (failed || typeof Worker === "undefined") return null;
  if (worker) return worker;
  try {
    worker = new Worker(new URL("./engine.worker.ts", import.meta.url));
    worker.onmessage = (e: MessageEvent<{ id: number; move: EngineMove | null }>) => {
      const cb = pending.get(e.data.id);
      pending.delete(e.data.id);
      cb?.(e.data.move);
    };
    worker.onerror = () => {
      failed = true;
      worker = null;
      const cbs = [...pending.entries()];
      pending.clear();
      cbs.forEach(([, cb]) => cb(null));
    };
    return worker;
  } catch {
    failed = true;
    return null;
  }
}

/** Ask the engine for a move off the main thread (falls back to inline search). */
export function requestMove(fen: string, level: string): Promise<EngineMove | null> {
  const w = getWorker();
  if (!w) return new Promise((res) => setTimeout(() => res(chooseMove(fen, level)), 30));
  return new Promise((resolve) => {
    const id = nextId++;
    pending.set(id, (m) => resolve(m ?? chooseMove(fen, level)));
    w.postMessage({ id, fen, level });
  });
}
