# Design system and accessibility

## Design intent

DRPI uses a dense institutional-research visual language: high information density, restrained color, compact controls, monospaced numerical emphasis, and visible evidence/provenance. The interface avoids decorative financial imagery and does not present model bands as personalized recommendations.

> For research and educational purposes only. Not investment advice.

## Tokens

Core tokens live in `frontend/src/index.css`.

| Token | Value | Role |
|---|---|---|
| `--bg-0` | `#050b11` | Page foundation |
| `--bg-1` | `#08111b` | Workspace/sidebar |
| `--bg-2` | `#0c1824` | Panels |
| `--line` | `#23384a` | Structural boundaries |
| `--text` | `#f1f6fa` | Primary copy |
| `--text-2` | `#b6c6d6` | Secondary copy |
| `--text-3` | `#8499ac` | Metadata |
| `--cyan` | `#32d6ff` | Focus, links, active navigation |
| `--green` | `#35d39a` | Positive value/state |
| `--amber` | `#f4b860` | Neutral-warning value/state |
| `--red` | `#ff6b6b` | Negative/error value/state |
| `--indigo` | `#7c83ff` | Method/provenance emphasis |

Color is supplemental. Every state also has a label, number, icon, pattern, position, or explanatory copy.

## Typography

- Interface text: Inter Variable with system sans-serif fallback
- Numeric/data text: JetBrains Mono Variable with monospace fallback
- Page heading: responsive high-contrast sans-serif
- Eyebrow labels: uppercase monospaced cyan, used sparingly for hierarchy
- Tables: tabular, compact, and right-aligned where numerical comparison benefits

The application does not depend on a remote font request; system fallbacks preserve operation offline.

## Layout

- Desktop uses a 236 px collapsible sidebar, 64 px top bar, and fluid content workspace.
- Content grids collapse progressively rather than scaling text below accessible sizes.
- At compact widths, nonessential global controls hide while benchmark and export/navigation actions remain available.
- The tested minimum layout is 390 × 844 px; horizontal page overflow is prohibited.
- Tables and heatmaps may scroll within a labeled, keyboard-focusable region instead of expanding the page.

## Components

### Page header and panel

Each analytical route starts with one level-one heading, research purpose, and local controls. Panels use a level-two heading and optional eyebrow, description, and action slot.

### Metric card

A label, formatted value or “Unavailable,” contextual detail, and semantic tone. No metric card contains an unlabeled icon or unexplained number.

### Charts

Every EChart instance has:

- a programmatic accessible label;
- surrounding heading/description;
- a keyboard-reachable textual “Accessible chart summary” disclosure;
- explicit benchmark/units in nearby copy;
- loading and empty states.

The chart canvas is not the sole representation of essential conclusions.

### Tables

Tables have a programmatic name, keyboard-operable sort buttons, filter input, row count, column-visibility menu, and safe CSV export. Narrow layouts retain key columns and hide lower-priority columns by CSS; source data remains available through route context or export.

### Status and feedback

- `demo`, `fresh`, `cache`, and `stale` use distinct text labels.
- Loading has `role=status`; failures have `role=alert` and retry.
- Empty state explains why no output exists and what action can resolve it.
- Stale data never looks like fresh data.

## Accessibility contract

- WCAG 2.2 AA is the target.
- A skip link precedes navigation.
- Visible two-pixel focus rings use cyan and sufficient offset.
- Every button, link, input, menu, chart, and scroll region has an accessible name or role.
- Menus/dialogs use Radix keyboard and focus management.
- The command palette opens with Ctrl/⌘+K and supports search-first navigation.
- Reduced-motion preferences suppress nonessential transitions and ECharts canvas animation.
- Heatmap fills are deliberately darkened so white numbers retain at least 4.5:1 contrast.
- Native date/select/input controls retain browser semantics.
- Automated Axe scans include color contrast on desktop overview and the 390 px Event Lab workflow.

## Content rules

1. Say “Unavailable,” not `0`, `N/A` without context, or a fabricated substitute.
2. Put currency/unit and period next to monetary values.
3. State the active benchmark on benchmark-relative charts and metrics.
4. Use “scenario,” “sensitivity,” or “diagnostic”—not “prediction.”
5. Keep source links descriptive and HTTPS-only.
6. Include “For research and educational purposes only. Not investment advice.” in the persistent shell and exported research.

## Visual regression artifacts

- [Desktop executive overview](../artifacts/screenshots/overview-desktop.png)
- [Desktop Event Lab](../artifacts/screenshots/event-lab-desktop.png)
- [390 px executive overview](../artifacts/screenshots/overview-mobile-390.png)

Refresh them only after the corresponding browser workflow passes and visually inspect clipping, chart completion, data status, benchmark labels, and disclaimer presence.
