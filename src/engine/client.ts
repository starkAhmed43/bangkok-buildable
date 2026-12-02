import type { EngineInput, EngineResult } from '../types';

type Reply = EngineResult | { requestId: number; error: string };
interface Pending {
  resolve: (r: EngineResult | null) => void;
  reject: (e: Error) => void;
}

let worker: Worker | undefined;
let lastId = 0;
const pending = new Map<number, Pending>();

function rejectAll(error: Error) {
  for (const [id, p] of pending) {
    pending.delete(id);
    p.reject(error);
  }
}

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<Reply>) => {
      const p = pending.get(e.data.requestId);
      if (!p) return;
      pending.delete(e.data.requestId);
      if ('error' in e.data) p.reject(new Error(e.data.error));
      else p.resolve(e.data);
    };
    worker.onerror = (e) => rejectAll(new Error(e.message || 'The engine stopped.'));
  }
  return worker;
}

export function runEngine(input: Omit<EngineInput, 'requestId'>): Promise<EngineResult | null> {
  const requestId = ++lastId;
  const w = getWorker();
  for (const [id, p] of pending) {
    pending.delete(id);
    p.resolve(null);
  }
  return new Promise((resolve, reject) => {
    pending.set(requestId, { resolve, reject });
    w.postMessage({ ...input, requestId });
  });
}
