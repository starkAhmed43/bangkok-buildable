import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EngineInput, EngineResult } from '../types';

class FakeWorker {
  static all: FakeWorker[] = [];
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: ((e: { message: string }) => void) | null = null;
  sent: number[] = [];
  terminated = false;
  constructor() {
    FakeWorker.all.push(this);
  }
  postMessage(m: { requestId: number }) {
    this.sent.push(m.requestId);
  }
  terminate() {
    this.terminated = true;
  }
}

const input = {} as Omit<EngineInput, 'requestId'>;

beforeEach(() => {
  FakeWorker.all = [];
  vi.stubGlobal('Worker', FakeWorker);
  vi.useFakeTimers();
  vi.resetModules();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('runEngine', () => {
  it('resolves with the reply', async () => {
    const { runEngine } = await import('./client');
    const result = runEngine(input);
    const [w] = FakeWorker.all;
    const reply = { requestId: w.sent[0] } as EngineResult;
    w.onmessage?.({ data: reply });
    expect(await result).toBe(reply);
    expect(w.terminated).toBe(false);
  });

  it('stops the busy worker and starts a new one when a request replaces a pending one', async () => {
    const { runEngine } = await import('./client');
    const first = runEngine(input);
    const second = runEngine(input);
    expect(await first).toBeNull();
    const [old, fresh] = FakeWorker.all;
    expect(old.terminated).toBe(true);
    expect(fresh.sent).toHaveLength(1);
    const reply = { requestId: fresh.sent[0] } as EngineResult;
    fresh.onmessage?.({ data: reply });
    expect(await second).toBe(reply);
  });

  it('rejects after 20 s and uses a new worker for the next request', async () => {
    const { runEngine, TIMEOUT_MS } = await import('./client');
    const slow = runEngine(input);
    const caught = slow.catch((e: Error) => e.message);
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS);
    expect(await caught).toMatch(/more than 20 seconds/);
    expect(FakeWorker.all[0].terminated).toBe(true);
    runEngine(input);
    expect(FakeWorker.all).toHaveLength(2);
  });

  it('does not time out after a reply', async () => {
    const { runEngine, TIMEOUT_MS } = await import('./client');
    const result = runEngine(input);
    const [w] = FakeWorker.all;
    w.onmessage?.({ data: { requestId: w.sent[0] } });
    await result;
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS);
    expect(w.terminated).toBe(false);
  });
});
