# src/engine/client.ts
Main-thread side of the engine. It sends each request to the Web Worker, drops stale replies and stops a run that takes too long.

## Inputs and outputs
| Name | Takes | Gives |
|---|---|---|
| `TIMEOUT_MS` | none | `20_000`. The longest run time in ms. |
| `runEngine` | `EngineInput` without `requestId` | `Promise<EngineResult \| null>`. `null` means a newer request replaced this one. |

## How it works
1. `runEngine` gives the request a new id.
2. If a request is still pending, it resolves that one with `null`, clears its timer, and stops the worker. A busy worker cannot be interrupted, so it is ended with `terminate()`.
3. `getWorker` starts a worker from `worker.ts` on first use, or again after a stop.
4. The request is posted with its id and a 20 s timer starts.
5. A reply with a known id clears the timer. An `error` field rejects the promise. Otherwise the promise resolves with the result.
6. On timeout the worker stops and the promise rejects with "The engine took more than 20 seconds. Try a simpler plot."
7. A worker error rejects every pending request.

## Rules and decisions
| Decision | Use |
|---|---|
| Decision 36 | The engine runs in a Web Worker. Stale results are dropped. |
| O56 | 20 s timeout. A new request stops the busy worker and starts a new one. |

## Used by and uses
- Used by: `src/App.tsx`
- Uses: `src/engine/worker.ts` (loaded with `new URL`), `src/types.ts`

## Limits and known issues
- Tested by `src/engine/client.test.ts`.
- Only one request runs at a time. A new request always ends the one before it.
