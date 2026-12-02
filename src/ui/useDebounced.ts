import { useEffect, useRef, useState } from 'react';

/**
 * A local copy of `prop` that follows it, except while a change waits for `delayMs`.
 * Values that arrive in that time are ignored, so a late result cannot undo the user's input.
 * Returns the local value and a setter that sends the value to `commit` after the delay.
 */
export function useDebounced<T>(
  prop: T,
  delayMs: number,
  commit: (v: T) => void,
): [T, (v: T) => void] {
  const [value, setValue] = useState(prop);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const latest = useRef(commit);
  latest.current = commit;
  useEffect(() => {
    if (timer.current === undefined) setValue(prop);
  }, [prop]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return [
    value,
    (v) => {
      setValue(v);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        timer.current = undefined;
        latest.current(v);
      }, delayMs);
    },
  ];
}
