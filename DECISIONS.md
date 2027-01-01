# Decisions

Architecture decisions behind MergeBill, with the trade-offs and the reasoning. Written so a new engineer can tell what was chosen on purpose, what was forced by the environment, and what is simply not built yet.

---

## D1. One monorepo, npm workspaces

The engine, CLI and web app share types and formulas, so they live in one repository with three workspaces: `packages/engine`, `packages/cli`, `apps/web`.

`npm` workspaces were used instead of pnpm or Turborepo because the build is small (three packages, one dependency graph) and npm ships with Node. Adding a second package manager or a task runner would add configuration without removing any work.

Consequence: `packages/engine` must be built before `apps/web` type-checks against it. The root `npm run build` enforces that order.

## D2. No AI anywhere in the product

This is the product thesis, not a cost decision. The buyer is a CTO or platform lead who has to defend a number to their own leadership. "An LLM estimated that 18% of code is rework" is not defensible; "git blame at day 30 attributes 81 of 92 added lines to other commits" is.

Therefore:

- Attribution is an ordered list of literal rules over commit metadata. Every classification returns the rules that fired and a confidence level, and the UI shows them on the change page.
- Metrics are closed-form formulas over git and source text with fixed anchors and weights. The `METHODOLOGY` object is exported by the engine, embedded in every report, served at `/api/methodology`, and rendered on `/dashboard/methodology`, so the documentation cannot drift from the numbers.
- No chat, summarisation, embeddings, vector search, or generated copy exists in the codebase. The "What stands out" insights are computed comparisons, not prose.

Trade-off: rules miss agents that leave no signal at all. That is why unattributed changes are labelled "human (medium confidence; absence-based)" rather than silently assumed.

## D3. Read git directly; never keep customer source

The engine shells out to the local `git` binary (`log`, `diff`, `blame -M -C`, `show`, `rev-list`) on a clone that already exists on the machine. It runs `git blame` against historical snapshots to measure survival, which is only possible with the full history locally.

Only derived metrics leave the engine: line counts, rates, scores, rule findings (rule id, file, line, excerpt) and commit metadata. The hosted product does not receive repositories, and there is no code path that uploads source files.

Trade-off: shallow or partial clones cannot be analysed accurately, because survival needs commits and trees that exist after the merge. This is stated as a requirement on `/docs#limits`; run the scan against a full clone.

## D4. The bill is measured labour, not a forecast

`bill = (rework lines + reverted lines) × minutes per line ÷ 60 × hourly rate`, with a 0.75×–1.5× range. Rework lines are measured from blame; the two assumptions (rate, minutes) are explicit, editable in the dashboard and CLI, and never hidden inside a score.

This keeps the metric honest. A team that disagrees with $85/hour can re-price the same measured lines at their own number in the settings simulator without changing what was measured.

## D5. Maturing data is null, never zero

A change merged 12 days ago has no 30-day survival measurement yet. The engine stores `null` for that horizon, for the bill and for MRS. Aggregates skip nulls; MRS renormalises weights over the components that do exist.

A 12-day-old change is shown as "Maturing" rather than 100% survival. The alternative — treating missing data as clean — would systematically flatter whoever merged most recently.

## D6. Demo data is produced by the real engine

The sandbox has no Docker, Postgres or Redis, and shipping a curated JSON fixture would let the UI drift away from what the engine actually emits. Instead, `scripts/gen-demo.mjs` generates three synthetic git repositories with realistic agent and human history, runs the unmodified engine over them, and deletes the repositories.

The generator is seeded and pinned to a fixed analysis date (`2027-01-01T00:00:00Z`), so `npm run demo:data` is reproducible: the same 120 changes, the same $370/month workspace bill ($4,188 of labour over the repository windows). The demo is labelled "Synthetic data" in the nav, the workspace card, the footer and the settings page.

## D7. Hosted app ships as a static demo workspace, not multi-tenant SaaS

The requested brief expects real multi-tenant auth and billing. What is implemented is the complete analysis, presentation and API surface over one real analysed workspace, plus the wiring points where tenancy plugs in. What is not implemented is a database, user accounts, background refresh jobs, and live GitHub App installation.

Reasons:

- The sandbox has no Postgres, Redis or Docker, so a "real" multi-tenant backend could not be run, tested or demonstrated here. Shipping untested auth and billing persistence would violate the quality bar more than scoping it out honestly.
- Everything that could be built and verified against real inputs was: the engine, CLI, generator, all pages, all API routes, API-key gating, and the Stripe Checkout call.

The upgrade path is concrete: replace `apps/web/src/lib/data.ts` (currently importing `demo.json`) with a repository that loads workspace reports from Postgres; put an auth provider in front of `/dashboard` and `/api`; run `analyzeRepo` in a worker on a schedule. The page components take `RepoReport` objects and need no changes.

## D8. Stripe over REST, env-gated

`POST /api/checkout` calls `https://api.stripe.com/v1/checkout/sessions` with `fetch` and form encoding. A full SDK would add weight for one endpoint. When `STRIPE_SECRET_KEY` or the plan's price ID is missing, the endpoint returns 503 with a message naming the missing variables, and the button shows that message. It never simulates a successful purchase.

No live or test-mode purchase has been executed here because no Stripe account is connected. The request construction follows the documented Checkout Sessions API; the first run with real keys should be done in test mode.

## D9. API key gate is optional and server-side

`requireApiKey` compares `X-API-Key` against `MERGEBILL_API_KEY` with `crypto.timingSafeEqual`. Unset means open, so the demo works out of the box; set means the report endpoints require the header. `/api/health` stays open for uptime checks and exposes only booleans and versions.

Trade-off: a single shared key is adequate for a read-only demo API and for server-to-server use, not for per-customer quotas. Per-key issuance belongs with the tenancy work in D7.

## D10. Next.js App Router with static generation, Tailwind v4, Recharts

- Pages that depend only on the analysed workspace are statically generated (`generateStaticParams` for repos and API repo routes); the change detail page resolves SHA prefixes at request time.
- Tailwind v4 with CSS variables for semantic tokens gives one place to define the light and dark palettes. Dark mode is a `.dark` class set before first paint by a small inline script to avoid a flash.
- Recharts is used only in three client chart components; everything else is server-rendered.

## D11. Testing scope

48 Vitest tests target the engine, because that is where a wrong formula silently corrupts every surface. They cover attribution precedence, human-edit handling, survival and rework arithmetic, revert detection, hygiene weights and test-file exclusion, bill range math, MRS component mapping, renormalisation when components are missing, and the maturing rule.

The CLI and web app are verified by building, running, and exercising them (API responses, checkout error path, simulator arithmetic, table sort/search/filter, light/dark, mobile width). There is no browser-automation suite checked in.

## D12. Limits of the metric

MergeBill measures follow-up work caused by code that did not survive 30 days. It does not measure the value created by the code that did survive, developer satisfaction, or time saved at authoring. The bill is a cost estimate built on two explicit assumptions and is presented as a range. The product says this on the landing page, the methodology page and in the CLI footer, because a tool that overstates its precision stops being trusted.
