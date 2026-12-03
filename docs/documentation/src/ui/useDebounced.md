# src/ui/useDebounced.ts
A React hook for inputs that send a value to the engine after a pause.

## Inputs and outputs
- `useDebounced<T>(prop, delayMs, commit): [value, setValue]`.
- `prop` is the value from the parent. `commit(v)` receives the final value. The setter updates the local value at once.

## How it works
1. The local value follows `prop` when no change is waiting.
2. A call to the setter sets the local value and restarts a timer. When it ends, `commit` runs with the latest value.
3. While a change waits, new `prop` values are ignored. A late result cannot undo what the user typed.
4. The timer is cleared on unmount. `commit` is read from a ref, so a new function does not restart the timer.

## Used by and uses
- Used by: `src/ui/BonusPanel.tsx` (300 ms), `src/ui/DesignsTab.tsx` (150 ms)
- Uses: React.

## Limits and known issues
- After the commit, the local value stays until `prop` changes. If the parent rejects the value, the local value does not return to `prop`.
- No unit test.
