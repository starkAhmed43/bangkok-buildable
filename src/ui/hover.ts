import { createContext, type PointerEvent, useContext } from 'react';
import type { Hover } from '../map/highlight';

/** The panel sets what the map highlights. App provides it. */
export const HoverContext = createContext<(h: Hover | null) => void>(() => undefined);

/**
 * Props that highlight `h` on mouse over and on keyboard or touch focus, and clear it on leave and blur.
 * Touch has no hover, so only a mouse pointer counts. A mouse leave keeps the highlight while focus is
 * inside the row. A null `h` gives no props.
 */
export function useHoverProps() {
  const set = useContext(HoverContext);
  const props = (h: Hover | null) =>
    h
      ? {
          onPointerEnter: (e: PointerEvent<HTMLElement>) => {
            if (e.pointerType === 'mouse') set(h);
          },
          onPointerLeave: (e: PointerEvent<HTMLElement>) => {
            if (e.pointerType === 'mouse' && !e.currentTarget.contains(document.activeElement))
              set(null);
          },
          onFocus: () => set(h),
          onBlur: () => set(null),
        }
      : {};
  return { set, props };
}
