---
name: visual-style-recipes
description: Use when generating chart and data grid visuals. Provides guidance for consistent, polished data visualizations.

---
# Visual Style Recipes

Styling guidance for chart and data grid visuals — theming, dark mode, layout, and chart-specific patterns.

---

## Theming

### Chart typography alignment

Align chart text styling with the app's current theme and typography direction. Use chart font family, weight, and size settings consistent with the app's token-driven type system.

- Keep chart font family aligned with the primary app font choice.
- Adjust axis labels, legend labels, and chart titles to match the visual density of the layout.
- Re-check label legibility after changing theme colors, since typography and color contrast must work together.

### Axis and label color consistency

Axis labels and titles follow `foregroundSecondary` and `foreground` from the theme object. Data-label text can also derive from `foregroundSecondary`. Keep those token mappings consistent across all charts to avoid mismatched label colors.

---

## Layout

### Chart container sizing

Every single or layered Vega-Lite spec should set `width: "container"` and `height: "container"` — including pie/donut charts. Multi-view specs (`facet`, a row/column `repeat`, `concat`/`hconcat`/`vconcat`, or a `facet`/`row`/`column` encoding) can't fit a container; set an explicit numeric `width` and `height` for each panel instead.

### Chart container height chain

Charts must fill their cell's visible height — no dead space, no cropping. This requires a **complete height chain** from the grid/flex cell down to the chart:

1. **Grid/flex cell** → provides a definite height, not just `min-height`
2. **VegaVisual / DataGrid root** → `containerRootClassName` controls grid/flex placement and whole-frame sizing
3. **VisualContainer card and body** → fill the root and size the visual

For React, place self-framing visuals directly in the grid and put span and height utilities on `containerRootClassName`. Card chrome belongs on `containerClassName`, which styles the inner card surface, not the grid item. A hand-authored `VisualContainer` uses `rootClassName` for layout and `className` for card chrome.

If a chart appears squished, trace the height chain upward — typically a missing `h-full` on an intermediate wrapper.

Do not wrap `<VegaVisual>` in an extra fixed-height container; it crops the visual. Put the height on the grid/flex cell or `containerRootClassName` instead.

### `minHeight` vs `height` for chart containers

Give containers in the height chain a definite height when charts rely on `h-full`.

- `height` creates a definite height and allows `h-full` chart wrappers to resolve correctly.
- `minHeight` alone does not create a definite height for flex/grid children and can lead to squished charts in standalone sections.

Use layout-aware checks:

- Grid layouts: `minHeight` on the grid container is generally acceptable because grid tracks provide definite row heights.
- Standalone full-width chart sections: prefer explicit `height` on the section/container when using `h-full` card/chart wrappers.
- Virtualized `DataGrid` components: provide a definite height, such as `containerRootClassName="h-96"`; minimum height alone does not constrain the scrolling viewport.

### Chart titles

- **Self-framing visual:** use `header={{ title, subtitle }}`, not a Vega-Lite spec `title` or a separate heading.
- **Hand-authored `VisualContainer`:** put `header` on the container and set `chromeless` on the inner visual (see [container framing](../../visuals/references/visual-container.md#wrapping-a-visual-yourself)).

- The title should summarize what the chart shows in plain language (e.g., "Monthly Revenue by Region", "Top 10 Products by Units Sold").
- Derive the title from the data fields and the intent of the visualization — do not use generic titles like "Chart" or "Bar Chart".
- If the user provides a title, use it as-is. Otherwise, infer a good title from the query and encodings.

For standalone charts (no card wrapper), set the `chromeless` prop on the visual and use the spec `title` with anchor `start`, semibold weight, and primary text color.

> **Layout creativity**: Consider mixed card spans, a full-width hero row, asymmetric column ratios, or generous negative space between sections. The layout should reinforce the aesthetic direction.

---

## Named Styles

The base theme includes named styles that marks can opt into via the `style` property in the spec. See [label styles](../../visuals/references/formatting.md#named-styles) for `labelCallout`, `labelSubtitle`, `labelVertical`, and `labelHorizontal`.

Additional mark-type styles:

| Style | Use case | Effect |
|---|---|---|
| `scatter` | Scatter plot points | `opacity: 0.7` — reveals overlapping points |
| `bubble` | Bubble chart points | `opacity: 0.6` — softer fill for sized circles |
| `densityArea` | Density/distribution areas | `fillOpacity: 0.35` — more transparent than standard area |

Usage in a spec:
```json
{ "mark": { "type": "point", "style": "scatter" } }
```

---

## Soft Guidance

These produce good results. Deviate when the design calls for it.

### Card content spacing

Content areas inside a card should use consistent horizontal padding that matches the card header. Don't let content sit flush against card edges while the header has padding.

### Bar corner radius

The default `cornerRadiusEnd` is `4` (from `--radius-md`). Use `0` for sharp aesthetics or higher for rounder feels. Whatever value you pick, use it consistently across **all** bar charts.

### Grouped bar charts

- Set `paddingInner: 0` on the `xOffset` scale so sub-bars sit flush. The stroke already provides visual separation between bars in a group.

### Heatmaps

- Set `paddingInner: 0.02` on the x and y band scales so cells have a thin gap between them for accessibility.

### Bubble charts

- **Always hide the size legend** — set `legend: null` on the `size` encoding.

### Waterfall charts

- Color-encode by type with a fixed domain/range: increase (green), decrease (red), subtotal (primary).

---

## Workarounds

Known VegaVisual limitations that require spec-level fixes.

### Mixed positive/negative bar corner radius

A single `cornerRadiusEnd` rounds corners on the wrong side for negative values. Use a two-layer approach:

1. Reset `cornerRadiusEnd` to `0` in spec-level config.
2. **Layer 1**: filter to `datum.value >= 0`, apply top corner radii (vertical) or right (horizontal).
3. **Layer 2**: filter to `datum.value < 0`, apply bottom corner radii (vertical) or left (horizontal).

---

## DataGrid

`DataGrid` scrolls its own rows — it needs a definite height from the layout around it (`flex-1 min-h-0` in a flex column), never `overflow-auto`.
