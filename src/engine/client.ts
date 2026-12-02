import type { EngineInput, EngineResult } from '../types';

type Reply = EngineResult | { requestId: number; error: string };
interface Pending {
  resolve: (r: EngineResult | null) => void;
  reject: (e: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export const TIMEOUT_MS = 20_000;

let worker: Worker | undefined;
let lastId = 0;
const pending = new Map<number, Pending>();

function rejectAll(error: Error) {
  for (const [id, p] of pending) {
    pending.delete(id);
    clearTimeout(p.timer);
    p.reject(error);
  }
}

/** A busy worker cannot be interrupted, so stop it. The next request starts a new one. */
function stopWorker() {
  worker?.terminate();
  worker = undefined;
}

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<Reply>) => {
      const p = pending.get(e.data.requestId);
      if (!p) return;
      pending.delete(e.data.requestId);
      clearTimeout(p.timer);
      if ('error' in e.data) p.reject(new Error(e.data.error));
      else p.resolve(e.data);
    };
    worker.onerror = (e) => rejectAll(new Error(e.message || 'The engine stopped.'));
  }
  return worker;
}

export function runEngine(input: Omit<EngineInput, 'requestId'>): Promise<EngineResult | null> {
  const requestId = ++lastId;
  if (pending.size > 0) {
    for (const p of pending.values()) {
      clearTimeout(p.timer);
      p.resolve(null);
    }
    pending.clear();
    stopWorker();
  }
  const w = getWorker();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(requestId);
      stopWorker();
      reject(new Error('The engine took more than 20 seconds. Try a simpler plot.'));
    }, TIMEOUT_MS);
    pending.set(requestId, { resolve, reject, timer });
    w.postMessage({ ...input, requestId });
  });
}
