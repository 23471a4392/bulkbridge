# Contributing to BulkBridge

Thank you for contributing to BulkBridge. This guide outlines our workflow, coding standards, and verification expectations before opening a Pull Request against `main`.

## Development Workflow

1. **Create a scoped feature branch from `main`:**
   Use concise branch prefixes matching your change scope:
   - `feat/<short-topic>` for new capabilities or domain helpers
   - `fix/<short-topic>` for bug fixes and validation hardening
   - `ui/<short-topic>` for component accessibility and UI refinements
   - `test/<short-topic>` for unit and PGlite database integration tests
   - `docs/<short-topic>` for documentation updates
2. **Keep commits and Pull Requests focused:**
   Each PR should address one logical task and include tests or verification notes covering the change.
3. **Preserve Next.js App Router conventions:**
   - Read `AGENTS.md` and check `node_modules/next/dist/docs/` before changing Next.js 16 conventions.
   - Never export arbitrary helper functions from Next.js `page.tsx`, `layout.tsx`, or `route.ts` files — keep shared logic under `src/lib/`.
   - Do not wrap async state/params inconsistently with React 19 / Next 16 requirements.

## Coding Standards

- **Domain separation:** Put pure validation, math, filtering, formatting, and workflow logic in `src/lib/*.ts` without importing `src/db` or `next/headers` at module evaluation time so Node's native test runner (`npm test`) can execute directly.
- **API validation:** Parse and validate all request bodies with `zod`, validate query IDs cleanly (`parsePositiveIntParam`, `parseRecordId`), and return `ApiError` inside `wrap(...)`.
- **UI accessibility & links:** Include `aria-label` on standalone inputs/filters, `aria-hidden="true"` on decorative icons, `role="alert"` on error banners, and `"noopener,noreferrer"` on any `window.open(..., "_blank")` or external `target="_blank"` links.

## Required Verification Before Merging

Run all checks locally before opening a Pull Request:

```cmd
npm run lint
npm run typecheck
npm test
npm run build
```

See [docs/TESTING.md](docs/TESTING.md) for PGlite integration test conventions and end-to-end test execution against PostgreSQL.
