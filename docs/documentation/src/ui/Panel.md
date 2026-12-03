# src/ui/Panel.tsx
The right-hand panel on desktop and the bottom sheet on a phone. It holds the four tabs and the busy, error and preview states.

## Inputs and outputs
- Default export `Panel(props: PanelProps)`. Exported type `SheetHeight` ('peek' | 'middle' | 'full').
- `PanelProps`: `site`, `envelope`, `designs` (props for each tab), `result`, `busy`, `status`, `onSheet`, `onTab`, `error`, `onRetry`.

## How it works
1. `Sheet` wraps the content. A handle button changes the height. A tap or Enter steps peek, middle, full, peek. A drag of 24 px or more moves one step up or down. `onSheet` reports each change so the map can reframe.
2. A hidden status line (`role="status"`) gives a screen reader the pending work, or `summaryOf(result)`: envelope floors and height and the best passing design.
3. Tabs are Site, Rules, Envelope and Designs (Radix Tabs). Without a result, a tab shows a placeholder or a skeleton while busy.
4. The Envelope tab is force-mounted, so Play a day keeps running on other tabs.
5. The Designs code loads lazily. It starts to load when the first result exists.
6. A zone other than ย.10 shows a "Preview only" callout above the tabs.
7. When a plot exists, `Panel` loads `src/data/ordinances.ts` with a dynamic `import()` and shows one "Special control area" callout for each ordinance area the plot touches, in the same style as "Preview only". It reads "Special control area: <name> ordinance, B.E. <year> (<Thai short name>). This area may have its own height or use limits. The tool does not check them. Check with the BMA." The retail ordinance (2548) has a one-line callout only for the retail and mixed-use types. If the file fails to load, a short note says the tool does not check these areas. The result stays. A new plot keeps the last callouts until its own answer arrives, and a stale answer is ignored. The callouts clear only when the plot is removed.
8. A tab change clears the map highlight (`HoverContext`) and calls `onTab(id)`, so `App` can choose what the map shows.
9. A new plot scrolls the tab body to the top. A sample or an Apply moves focus to the hidden "Plot results" heading.

## Rules and decisions
- Decision 31: full-height map with a tabbed right panel.
- Decision 33, O53: the phone sheet has three heights.
- O61: "Preview only" callout for other zones.
- O62: the error block with Try again.
- Ordinance warning: see the decision log entries for this slice.

## Used by and uses
- Used by: `src/App.tsx`
- Uses: `src/data/ordinances.ts` (loaded on demand), `src/ui/SiteTab.tsx`, `RulesTab.tsx`, `EnvelopeTab.tsx`, `DesignsTab.tsx`, `parts.tsx`, `format.ts`, `hover.ts`, `@radix-ui/react-tabs`, `@radix-ui/react-tooltip`

## Limits and known issues
- `summaryOf` sorts a filtered copy, so it does not change the result.
- Tests: `tests/e2e/smoke.spec.ts` (including the phone sheet test), `tests/e2e/ordinances.spec.ts`.
