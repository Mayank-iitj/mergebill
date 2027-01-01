# MergeBill

**The maintenance bill for AI-written code.**

AI agents now author a large share of merged code. MergeBill reads a repository's own git history and answers one question with arithmetic instead of opinion: *what is the AI-written share of this codebase costing in follow-up work?*

Every number is produced by a deterministic engine with published formulas. There are no LLM calls, embeddings, classifiers or generated copy anywhere in the product. The same repository state always produces the same report, byte for byte.

```
npm install && npm run build
npm run demo:data      # regenerate the demo workspace (deterministic, ~20s)
npm run web            # http://localhost:3000
```

Requires Node.js 20+, git, and npm 10+.

---

## What is in this repository

| Path | Package | What it does |
| --- | --- | --- |
| `packages/engine` | `@mergebill/engine` | Analysis engine: git walk, survival via blame, attribution rules, hygiene, complexity, duplication, MRS scoring, bill arithmetic. 48 Vitest tests. |
| `packages/cli` | `@mergebill/cli` | `mergebill scan` — terminal report, JSON, standalone HTML, CI gate via `--fail-over`. |
| `apps/web` | `@mergebill/web` | Next.js 15 dashboard, marketing site, and JSON API. 19 routes (7 marketing pages, 7 dashboard views, 5 API endpoints). |
| `scripts/gen-demo.mjs` | — | Builds three synthetic git repositories and runs the real engine over them to produce `apps/web/src/data/demo.json`. |

Supporting documents:

- [`DECISIONS.md`](DECISIONS.md) — architecture decisions, trade-offs, and what is deliberately not built.
- [`docs/methodology.md`](docs/methodology.md) — every formula, anchor, weight and attribution rule.
- [`docs/security.md`](docs/security.md) — trust boundaries, what data is read, what is stored, headers, secrets.
- [`docs/runbook.md`](docs/runbook.md) — local development, environment variables, deploy checklist, failure modes.
- [`docs/deploy-amplify.md`](docs/deploy-amplify.md) — deploying the hosted app to AWS Amplify Hosting: build spec, environment variables, custom domain, verification.

---

## Quick start

```bash
npm install
npm run build          # engine → cli → web
npm test               # 48 engine tests
npm run demo:data      # optional: re-run the generator (same output every time)
npm run web            # dev server on :3000
# or a production build:
npm run build && npm run start -w @mergebill/web
```

The hosted app opens with a pre-generated, clearly labelled **demo workspace** (Acme Labs, three synthetic repositories). It works with zero environment variables. Optional integrations are configured in `apps/web/.env.local` (see `.env.example`).

---

## CLI

```bash
# from this repo after `npm run build`
node packages/cli/dist/index.js scan /path/to/any/git/repo
node packages/cli/dist/index.js scan . --months 12 --rate 85 --minutes 4
node packages/cli/dist/index.js scan . --out report.json --html report.html
node packages/cli/dist/index.js scan . --fail-over 60 --json > report.json
```

| Flag | Meaning |
| --- | --- |
| `--months <n>` | Months of first-parent history to analyse (default 12) |
| `--max-units <n>` | Maximum merged changes to analyse, newest first (default 400) |
| `--rate <usd>` | Loaded engineer hourly cost (default 85) |
| `--minutes <n>` | Minutes to rework one line (default 4) |
| `--out <file>` | Write the full JSON report |
| `--html <file>` | Write a standalone, offline HTML report |
| `--json` | Print the JSON report to stdout instead of the terminal report |
| `--fail-over <mrs>` | Exit code 1 when overall Maintenance Risk Score exceeds the threshold (CI gate) |
| `--no-color`, `--quiet`, `--version`, `--help` | Output controls |

The CLI only reads the local clone. It makes no network calls and writes nothing except the files you ask for.

---

## Hosted app

### Marketing site

| Route | Contents |
| --- | --- |
| `/` | Landing page, live preview rendered from the demo report, feature grid, how it works, pricing preview, FAQ |
| `/pricing` | Four plans, comparison table, FAQ, checkout buttons |
| `/docs` | Quickstart, CLI reference, JSON API, GitHub App, billing setup, self-hosting, limits |
| `/security` | Data handling and trust model |
| `/privacy`, `/terms`, `/changelog` | Legal pages and release notes |

Every dashboard page has light and dark themes and a mobile layout.

### Dashboard (`/dashboard`)

| Route | Contents |
| --- | --- |
| `/dashboard` | Org-wide bill, MRS, 30-day rework, revert rate, monthly bill chart, survival curves, agent leaderboard, repository cards, highest-risk changes |
| `/dashboard/repos` | Repository comparison |
| `/dashboard/repos/[slug]` | Repository report: KPIs, chart set, agents, findings breakdown, sortable/filterable/searchable change table |
| `/dashboard/repos/[slug]/changes/[sha]` | Evidence sheet for one change: attribution rules that fired, survival per horizon, hygiene findings with excerpts, files, complexity/duplication, MRS component bars, corrective commits, and the bill derivation line by line |
| `/dashboard/agents` | Leaderboard across agents and the human baseline, rework bars, attribution rules, per-agent profiles |
| `/dashboard/methodology` | Generated from the same `METHODOLOGY` object the engine exports |
| `/dashboard/settings` | Workspace, assumptions simulator (re-prices at any rate/minutes), plan and billing, API access |

### JSON API

| Endpoint | Returns |
| --- | --- |
| `GET /api/health` | Status, engine version, analysis timestamp, whether API key and billing are configured |
| `GET /api/repos` | Repository summaries for the workspace |
| `GET /api/repos/[slug]` | Full report for one repository (404 for unknown slug) |
| `GET /api/methodology` | Weights, anchors, formulas, attribution order |
| `POST /api/checkout` | `{ "plan": "team" \| "scale" }` → `{ "url": "https://checkout.stripe.com/..." }`, or a 503 explaining which environment variables are missing |

```bash
curl http://localhost:3000/api/repos/storefront-web
curl -H "X-API-Key: $MERGEBILL_API_KEY" http://localhost:3000/api/repos
curl -X POST http://localhost:3000/api/checkout -H 'Content-Type: application/json' -d '{"plan":"team"}'
```

---

## Configuration

All variables are optional; see `apps/web/.env.example`.

| Variable | Effect when set | Effect when unset |
| --- | --- | --- |
| `MERGEBILL_API_KEY` | Report endpoints (`/api/repos`, `/api/repos/[slug]`, `/api/methodology`) require a matching `X-API-Key` header (constant-time comparison). `/api/health` stays open; `/api/checkout` is a browser endpoint | Report endpoints are open, read-only demo data |
| `STRIPE_SECRET_KEY` + `STRIPE_PRICE_TEAM` + `STRIPE_PRICE_SCALE` | Checkout buttons create a real Stripe subscription Checkout Session and redirect | Checkout returns HTTP 503 with an explicit message; no fake purchase is ever shown |
| `NEXT_PUBLIC_SITE_URL` | Used for Stripe success/cancel URLs and the API example | Defaults to `http://localhost:3000` |

Secret values are only read on the server. Nothing in the client bundle references them.

---

## How the numbers are made

The engine walks first-parent merges in the analysis window and, for each merged change, records:

- **Attribution** — an ordered list of deterministic rules (commit trailer → author identity → generator signature → branch prefix → integration label → human). Each decision stores the rules that fired and a confidence level. No probabilistic guessing.
- **Line survival** — `git blame -M -C` is run against the repository at `merge + 7/30/90/180/365 days`. Lines still attributed to the change's commits count as surviving; everything else is rework. A horizon stays `null` until it has fully elapsed.
- **Reverts** — a later first-parent commit containing `This reverts commit <sha>` within 30 days.
- **Hygiene findings** — pattern rules on added lines (secrets, `debugger`, empty `catch`, bare `except`, `eval`, `@ts-ignore`, `console.log`, TODO/FIXME, explicit `any`), weighted; test files excluded.
- **Structure** — cyclomatic complexity and 25-token duplication of touched files, before vs after.
- **Maintenance Risk Score (MRS)** — 40% stability, 25% correctness, 20% structure, 15% review, each mapped to 0–100 through a published linear anchor. Components with no data yet are dropped and the remaining weights renormalise; the score stays empty until the 30-day horizon exists.
- **Maintenance bill** — per change, one-time labour: `(rework lines + reverted lines) × minutes per line ÷ 60 × hourly rate`, reported with a 0.75×–1.5× range. A repository's monthly bill is the sum of its matured per-change bills divided by its window length in months; the workspace monthly bill is the sum of the repository bills. Rework lines are measured; rate and minutes are the two assumptions you control.

The full definitions are in [`docs/methodology.md`](docs/methodology.md), on `/dashboard/methodology`, and in `GET /api/methodology`.

---

## Demo workspace

`npm run demo:data` builds three synthetic git repositories (`acme/storefront-web`, `acme/billing-api`, `acme/mobile-gateway`) with realistic agent and human history in a temporary directory, runs the real engine against them, deletes the repositories, and writes the reports to `apps/web/src/data/demo.json`. Generation is seeded and pinned to a fixed analysis date, so re-running it reproduces the same figures.

The figures currently shipped: 120 changes across 3 repositories, 55 agent-authored, **$370/month** maintenance bill (range $277–$555; $4,188 of labour across the 11.3–11.4-month repository windows), agent 30-day rework **18.3%** vs **1.4%** for human-authored code, agent MRS **39.5** vs **20.1**.

The demo is labelled as synthetic everywhere it appears. No real customer data is included.

---

## Tests

```bash
npm test
```

48 tests in `packages/engine/test` cover attribution precedence and human-edit handling, survival/rework/revert arithmetic, hygiene rules and weights, bill math, and MRS component scoring including the maturing and renormalisation cases. The web app and CLI share the engine build.

---

## Status and limits

Working end to end today:

- Engine, CLI (terminal, JSON, HTML, CI gate), demo generator, hosted dashboard, marketing site, JSON API, API-key gate, checkout endpoint with Stripe REST integration.

Configured by environment and not exercised without third-party accounts:

- **Stripe Checkout** — the endpoint builds a real subscription session from `STRIPE_SECRET_KEY` and price IDs. Without keys it returns a clear 503. No test-mode purchase has been run in this sandbox.
- **GitHub App ingestion** — documented as the production ingestion path (`/docs#github`); the code in this repository analyses repositories on disk and does not include a deployed GitHub App or webhook receiver.
- **Multi-tenant accounts and persistence** — the hosted app serves one pre-analysed workspace from `demo.json`. There is no user login, database, or background queue in this build; the reasoning and the upgrade path are in [`DECISIONS.md`](DECISIONS.md).
