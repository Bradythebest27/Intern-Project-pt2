# DRPI frontend

React/Vite client for Defense Risk Premium Intelligence. The canonical setup, methodology, and operations guide is the [project README](../README.md).

## Boundaries

- The browser renders typed FastAPI responses; it does not contact market-data providers or calculate research scores.
- TanStack Query owns remote state, Zustand owns persisted global filters, and route pages compose shared controls, tables, feedback, and chart primitives.
- Unknown and missing values remain explicit rather than becoming zero.
- Every research route and export preserves source status and the required disclaimer.

## Local commands

Run these from the repository root:

- `npm run dev:web` — Vite development server
- `npm run test:frontend` — Vitest and coverage thresholds
- `npm run test:e2e` — desktop/mobile Playwright workflows
- `npm run screenshots` — reviewed release screenshots
- `npm run build` — strict TypeScript production build

Accessibility requirements and validated interaction patterns are documented in [DESIGN_SYSTEM.md](../docs/DESIGN_SYSTEM.md).

> For research and educational purposes only. Not investment advice.
