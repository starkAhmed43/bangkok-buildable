import type { EngineInput } from '../types';
import { compute } from './compute';

self.onmessage = (e: MessageEvent<EngineInput>) => {
  try {
    self.postMessage(compute(e.data));
  } catch (err) {
    self.postMessage({
      requestId: e.data.requestId,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
