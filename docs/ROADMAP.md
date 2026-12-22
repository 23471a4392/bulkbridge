# BULKBRIDGE Development Roadmap (105+ Engineering Tasks)

This roadmap tracks genuine, independently implementable improvements across code quality, automated testing, API validation, security, core utilities, UI/UX accessibility, and documentation for the BULKBRIDGE B2B Wholesale Marketplace (`23471a4392/bulkbridge`).

## Phase 1 Findings Summary
- **Lint baseline (`eslint .`)**: 23 errors across 18 files (`react-hooks/immutability` in `src/components/charts.tsx`, `react-hooks/set-state-in-effect` across storefront, auth, dashboard, and admin pages).
- **Testing gap**: No `npm test` script or unit/integration test suite (only `scripts/e2e-test.mjs` against a running server).
- **Validation & edge-case gaps**:
  - Query numeric parsing in `src/app/api/products/route.ts` can produce `NaN` for malformed `page`/`limit` query params.
  - `profileSchema` in `src/app/api/auth/[action]/route.ts` lacks strict GSTIN, URL, and phone validation compared to `registerSchema`.
  - `nextOrderNumber` in `src/lib/orders.ts` relies on `count(*)` instead of max/sequence protection and leaves unused imports; negative total isn't clamped when discount exceeds subtotal + GST + shipping.
  - Utility edge cases in `src/lib/utils.ts` (`timeAgo`, `effectivePrice`, `shippingCostFor`, `gstForLine`).
  - Missing security headers in `next.config.ts` and missing CI workflow.

---

## Track A — React Hooks & ESLint Fixes (Tasks 1–19)
1. **T001** — Create `docs/ROADMAP.md` with phased 105-task backlog.
2. **T002** — Fix `react-hooks/immutability` in `src/components/charts.tsx` (`DonutChart` segment offset calculation + unique gradient IDs).
3. **T003** — Fix `react-hooks/set-state-in-effect` in `src/components/site-header.tsx` without cascading renders.
4. **T004** — Fix `react-hooks/set-state-in-effect` in `src/components/product-detail.tsx` (load hook & quote modal reset).
5. **T005** — Fix `react-hooks/set-state-in-effect` in `src/app/(site)/login/page.tsx` (`next` query param initialization).
6. **T006** — Fix `react-hooks/set-state-in-effect` in `src/app/(site)/reset-password/page.tsx` (`token` query param initialization).
7. **T007** — Fix `react-hooks/set-state-in-effect` in `src/app/(site)/notifications/page.tsx`.
8. **T008** — Fix `react-hooks/set-state-in-effect` in `src/app/(site)/cart/page.tsx`.
9. **T009** — Fix `react-hooks/set-state-in-effect` in `src/app/(site)/compare/page.tsx`.
10. **T010** — Fix `react-hooks/set-state-in-effect` in `src/app/(site)/products/page.tsx`.
11. **T011** — Fix `react-hooks/set-state-in-effect` in `src/app/(site)/manufacturers/page.tsx`.
12. **T012** — Fix `react-hooks/set-state-in-effect` in `src/app/(site)/orders/[id]/page.tsx`.
13. **T013** — Fix `react-hooks/set-state-in-effect` in `src/app/(site)/support/page.tsx`.
14. **T014** — Fix `react-hooks/set-state-in-effect` in `src/app/(site)/account/page.tsx` (tabs, addresses, wishlist).
15. **T015** — Fix `react-hooks/set-state-in-effect` in `src/app/admin/page.tsx`.
16. **T016** — Fix `react-hooks/set-state-in-effect` in `src/app/dashboard/inquiries/page.tsx`.
17. **T017** — Fix `react-hooks/set-state-in-effect` in `src/app/dashboard/inventory/page.tsx`.
18. **T018** — Fix `react-hooks/set-state-in-effect` in `src/app/dashboard/invoices/page.tsx`.
19. **T019** — Fix `react-hooks/set-state-in-effect` in `src/app/dashboard/quotations/page.tsx`.

## Track B — Automated Testing Infrastructure & Unit/Integration Tests (Tasks 20–38)
20. **T020** — Add Node built-in test runner setup (`scripts/ts-alias-loader.mjs`, `npm test` in `package.json`).
21. **T021** — Add unit tests for `money`, `num`, and `round2` in `tests/utils-math.test.ts`.
22. **T022** — Add unit tests for `gstForLine`, `effectivePrice`, and `shippingCostFor` in `tests/pricing.test.ts`.
23. **T023** — Add unit tests for `slugify`, `ref`, `roleLabel`, `formatDate`, and `timeAgo` in `tests/formatting.test.ts`.
24. **T024** — Add unit tests for `parseTimeline`, `pushTimeline`, and `parseThread` in `tests/notify.test.ts`.
25. **T025** — Add unit tests for JWT session creation and verification in `tests/auth-session.test.ts`.
26. **T026** — Add unit tests for `ApiError`, `ok`, `fail`, and `paramId` in `tests/api-helpers.test.ts`.
27. **T027** — Add unit tests for Drizzle schema table/enum definitions in `tests/schema.test.ts`.
28. **T028** — Add unit tests for GSTIN, URL, and password validation helpers in `tests/validators.test.ts`.
29. **T029** — Add unit tests for order line & discount clamping math in `tests/orders-calc.test.ts`.
30. **T030** — Add unit tests for pagination & query integer parsing helpers in `tests/query-params.test.ts`.
31. **T031** — Add unit tests for cart grouping by supplier logic in `tests/cart-grouping.test.ts`.
32. **T032** — Add unit tests for quotation state transition guards in `tests/quotation-state.test.ts`.
33. **T033** — Add unit tests for order status transition & stock restoration guards in `tests/order-transitions.test.ts`.
34. **T034** — Add unit tests for invoice HTML/CSV sanitization helpers in `tests/invoice-format.test.ts`.
35. **T035** — Add unit tests for upload MIME/size/filename validation in `tests/upload-validation.test.ts`.
36. **T036** — Add unit tests for `client-api` URL building & query serialization in `tests/client-api.test.ts`.
37. **T037** — Add integration smoke test script for PGlite migrations and seeding in `tests/db-seed-smoke.test.ts`.
38. **T038** — Add npm script `test:e2e` and document test execution in `package.json`.

## Track C — Core Library & Bug Fixes (Tasks 39–56)
39. **T039** — Harden `src/lib/utils.ts` math/date edge cases (`effectivePrice`, `shippingCostFor`, `gstForLine`, `timeAgo`).
40. **T040** — Extract shared JSON-array parser and harden `src/lib/notify.ts` (`parseTimeline`, `parseThread`).
41. **T041** — Add `src/lib/validators.ts` with reusable GSTIN, Indian phone, safe HTTP URL, and query param parsers.
42. **T042** — Harden `src/lib/auth.ts` (`getCurrentUser` positive integer guard, production JWT warning, role validation).
43. **T043** — Remove unused imports and clamp order totals in `src/lib/orders.ts`; improve `nextOrderNumber`.
44. **T044** — Extract reusable order calculation helpers to `src/lib/order-calc.ts` (line totals, discount clamping).
45. **T045** — Extract safe `parsePagination` and `parsePositiveInt` helpers into `src/lib/api.ts`.
46. **T046** — Improve error boundary detail & malformed JSON handling in `src/lib/api.ts` (`readBody`, `wrap`).
47. **T047** — Add request timeout & abort support in `src/lib/client-api.ts`.
48. **T048** — Add typed session refresh & error handling in `src/lib/session-store.ts`.
49. **T049** — Improve `src/app/api/health/route.ts` with DB latency and runtime metadata check.
50. **T050** — Add configurable `PGLITE_DATA_DIR` support and clean shutdown handling in `src/db/index.ts`.
51. **T051** — Guard `src/app/api/seed/route.ts` against unauthorized/accidental re-seeding in production.
52. **T052** — Add shared `src/lib/workflows.ts` for order and quotation allowed state transitions.
53. **T053** — Add shared `src/lib/sanitize.ts` for HTML escaping (invoices/exports) and safe filename sanitization.
54. **T054** — Add `src/lib/rate-limit.ts` in-memory sliding-window rate limiter utility for auth endpoints.
55. **T055** — Add unit tests for `src/lib/rate-limit.ts` in `tests/rate-limit.test.ts`.
56. **T056** — Fix Next.js security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`) in `next.config.ts`.

## Track D — API Validation, Error Handling & Hardening (Tasks 57–80)
57. **T057** — Harden `src/app/api/products/route.ts` GET query parsing (`NaN` page/limit/filter protection).
58. **T058** — Harden `src/app/api/products/route.ts` POST validation (`mrp >= price`, unique tier `minQty`, URL validation).
59. **T059** — Harden `src/app/api/products/[id]/route.ts` ownership, status transition, and tier validation.
60. **T060** — Harden `src/app/api/auth/[action]/route.ts` profile schema (GSTIN regex, safe website URL, trimmed email).
61. **T061** — Apply rate limiting to login/register/forgot-password in `src/app/api/auth/[action]/route.ts`.
62. **T062** — Harden `src/app/api/upload/route.ts` magic-byte signature verification and filename sanitization.
63. **T063** — Harden `src/app/api/cart/route.ts` MOQ enforcement, stock cap validation, and inactive product checks.
64. **T064** — Harden `src/app/api/orders/route.ts` stock validation, self-order prevention, and address validation.
65. **T065** — Harden `src/app/api/orders/[id]/route.ts` state transition matrix and tracking number validation.
66. **T066** — Escape user-supplied fields in HTML invoice output in `src/app/api/orders/[id]/invoice/route.ts`.
67. **T067** — Harden `src/app/api/payments/route.ts` idempotent double-payment guard and amount checks.
68. **T068** — Harden `src/app/api/quotations/route.ts` self-RFQ prevention, validity clamping, and price checks.
69. **T069** — Harden `src/app/api/quotations/[id]/route.ts` state transition & participant authorization checks.
70. **T070** — Harden `src/app/api/addresses/route.ts` postal code and phone validation.
71. **T071** — Harden `src/app/api/inquiries/route.ts` message length, product existence, and reply auth checks.
72. **T072** — Harden `src/app/api/reviews/route.ts` rating range (`1..5`), verified purchase check, and duplicate guard.
73. **T073** — Harden `src/app/api/tickets/route.ts` ticket status/priority validation and reply ownership.
74. **T074** — Harden `src/app/api/notifications/route.ts` mark-read validation and pagination bounds.
75. **T075** — Harden `src/app/api/wishlist/route.ts` product status check and idempotent toggle.
76. **T076** — Harden `src/app/api/compare/route.ts` ID list cap (max 4 products) and numeric parsing.
77. **T077** — Harden `src/app/api/suppliers/route.ts` search sanitization and verified filter logic.
78. **T078** — Harden `src/app/api/categories/route.ts` slug uniqueness and admin validation.
79. **T079** — Harden `src/app/api/admin/users/route.ts` and `[id]/route.ts` self-suspension/self-delete prevention.
80. **T080** — Harden `src/app/api/admin/stats/route.ts` safe numeric aggregation and date range handling.

## Track E — UI/UX, Accessibility & Storefront/Dashboard Polish (Tasks 81–96)
81. **T081** — Add global `src/app/error.tsx` and `src/app/not-found.tsx` branded error/404 pages.
82. **T082** — Add loading state skeleton `src/app/loading.tsx` and `src/app/dashboard/loading.tsx`.
83. **T083** — Improve `src/components/ui.tsx` modal keyboard escape handling & `aria-modal` attributes.
84. **T084** — Improve `src/components/site-header.tsx` keyboard accessibility (`aria-expanded`, `Escape` close).
85. **T085** — Improve `src/components/site-footer.tsx` semantic landmarks and navigation links.
86. **T086** — Improve `src/components/product-card.tsx` alt text, stock badge clarity, and compare toggle state.
87. **T087** — Improve `src/components/dashboard-shell.tsx` active route `aria-current="page"` and mobile drawer focus.
88. **T088** — Improve `src/app/(site)/products/page.tsx` empty-state reset filters and URL query sync.
89. **T089** — Improve `src/app/(site)/cart/page.tsx` MOQ adjustment feedback and supplier subtotal breakdown.
90. **T090** — Improve `src/app/(site)/checkout/page.tsx` validation feedback and order summary clarity.
91. **T091** — Improve `src/app/(site)/orders/[id]/page.tsx` printable invoice button & tracking copy feedback.
92. **T092** — Improve `src/app/dashboard/products/page.tsx` tier validation feedback in product form.
93. **T093** — Improve `src/app/dashboard/orders/page.tsx` dispatch modal validation for tracking number & carrier.
94. **T094** — Improve `src/app/dashboard/analytics/page.tsx` empty-state and GST summary metrics.
95. **T095** — Improve `src/app/admin/page.tsx` confirmation feedback and audit log filter.
96. **T096** — Improve SEO metadata in `src/app/layout.tsx` and key storefront pages.

## Track F — Documentation, CI/CD & Developer Experience (Tasks 97–108)
97. **T097** — Add GitHub Actions CI workflow (`.github/workflows/ci.yml`) running typecheck, lint, and tests.
98. **T098** — Add `CONTRIBUTING.md` documenting branch naming, PR checklist, and verification commands.
99. **T099** — Add `SECURITY.md` documenting vulnerability reporting, auth model, and environment secrets.
100. **T100** — Add `docs/ARCHITECTURE.md` covering App Router layers, DB adapters (PostgreSQL & PGlite), and RBAC.
101. **T101** — Add `docs/API.md` documenting all REST endpoints, auth guards, and response envelopes.
102. **T102** — Add `docs/DATABASE.md` documenting all 17 Drizzle tables, enums, and migration workflow.
103. **T103** — Add `docs/TESTING.md` documenting unit tests, integration checks, and `scripts/e2e-test.mjs`.
104. **T104** — Add `docs/DEPLOYMENT.md` covering production PostgreSQL, env variables, and reverse proxy setup.
105. **T105** — Update `README.md` with PGlite quickstart, CI badge/status, test suite docs, and docs index.
106. **T106** — Add `.editorconfig` and `.prettierrc` / formatting conventions for consistent cross-OS line endings.
107. **T107** — Add PR template `.github/pull_request_template.md` and issue templates under `.github/ISSUE_TEMPLATE/`.
108. **T108** — Final verification pass: run full `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` check.

---

## Delivery Status
- **Tracks A–E (T001–T096) & Docs/DX (T098–T108):** Delivered across merged Pull Requests `#1`–`#109`, covering React hook compliance, 29 Node & in-memory `PGlite` unit/integration suites (`tests/*.test.ts`), security headers & upload/sanitization helpers, API route hardening, GST invoicing & CSV exports, accessibility upgrades, `.editorconfig`/`.prettierrc`, and GitHub PR/issue templates.
- **Deferred Item (`T097`):** Pushing `.github/workflows/ci.yml` requires the `workflow` OAuth scope on the GitHub token (`repo` scope intentionally preserved without modifying workflow permissions).
