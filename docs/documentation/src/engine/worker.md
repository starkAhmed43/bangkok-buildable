# src/engine/worker.ts
Web Worker entry. It receives an `EngineInput`, runs `compute` and posts the result back.

## Inputs and outputs
The file exports nothing. It sets `self.onmessage`.

- In: `MessageEvent<EngineInput>`.
- Out: the `EngineResult` from `compute`, or `{ requestId, error }` when `compute` throws.

## How it works
1. The handler calls `compute(e.data)` inside a `try`.
2. On success it posts the result.
3. On an error it posts the request id and the error message. `src/engine/client.ts` turns this into a rejected promise.

## Rules and decisions
- Decision 36: the engine stays pure TypeScript so tests call `compute` directly. This file is the only worker code.

## Used by and uses
- Used by: `src/engine/client.ts`
- Uses: `src/engine/compute.ts`, `src/types.ts`

## Limits and known issues
- No test file. `src/engine/client.test.ts` uses a fake worker.
- The worker keeps no state between requests.
