<p align="center">
  <img src="docs/assets/banner.svg" alt="MergeBill — the maintenance bill for AI-written code" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-15-000000?style=flat-square&amp;logo=nextdotjs&amp;logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/React-19-149ECA?style=flat-square&amp;logo=react&amp;logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&amp;logo=typescript&amp;logoColor=white" alt="TypeScript 5.7" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&amp;logo=tailwindcss&amp;logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Node.js-20%2B-5FA04E?style=flat-square&amp;logo=nodedotjs&amp;logoColor=white" alt="Node.js 20+" />
  <img src="https://img.shields.io/badge/tests-48_passing-0B8F62?style=flat-square&amp;logo=vitest&amp;logoColor=white" alt="48 tests passing" />
  <img src="https://img.shields.io/badge/LLMs-zero-2447F5?style=flat-square" alt="No LLMs" />
  <img src="https://img.shields.io/badge/AWS_Amplify-ready-FF9900?style=flat-square&amp;logo=awsamplify&amp;logoColor=white" alt="AWS Amplify ready" />
</p>

<p align="center"><strong>The maintenance bill for AI-written code.</strong></p>

<p align="center">
  MergeBill reads a repository's own git history and answers one question with arithmetic instead of opinion:<br />
  <em>what is the AI-written share of this codebase costing in follow-up work?</em>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#the-math">The math</a> ·
  <a href="docs/methodology.md">Methodology</a> ·
  <a href="docs/deploy-amplify.md">Deploy to AWS</a>
</p>

---

## Why MergeBill

AI agents now author a growing share of merged code. Review happens at authoring time; the cost shows up weeks later as lines that were rewritten or reverted. Most tools answer that question with an LLM estimate, which is impossible to defend in a budget review.

MergeBill answers it from evidence that already exists in git:

| Question | How MergeBill answers it |
| --- | --- |
| Which changes came from an agent? | Ordered attribution rules over commit trailers, bot identities, generator signatures, branch prefixes and integration labels. Every rule that fired is stored on the change. |
| Did the code survive? | `git blame -M -C` run against the repository at 7, 30, 90, 180 and 365 days after each merge. A horizon is `null` until it has actually elapsed. |
| What did the follow-up work cost? | `(rework lines + reverted lines) × minutes per line ÷ 60 × hourly rate`, shown with a 0.75×–1.5× range. Rate and minutes are the only two assumptions, and both are editable. |
| Can the number be explained? | Every metric is a closed-form formula over git and source text. The same `METHODOLOGY` object that produces the numbers is served by the API and rendered in the dashboard. |
| Where does the source code go? | Nowhere. The engine runs against a local clone, makes no network calls, and emits only derived metrics. |

There are **no LLM calls, embeddings, classifiers or generated copy anywhere in the product**. The same repository state always produces the same report, byte for byte.

---

## Table of contents

- [Screenshots](#screenshots)
- [Features](#features)
- [Architecture](#architecture)
- [How a scan works](#how-a-scan-works)
- [Attribution](#attribution)
- [The math](#the-math)
- [Demo workspace](#demo-workspace)
- [Quick start](#quick-start)
- [Repository layout](#repository-layout)
- [CLI](#cli)
- [JSON API](#json-api)
- [Web app](#web-app)
- [Configuration](#configuration)
- [Testing](#testing)
- [Deployment](#deployment)
- [Design principles](#design-principles)
- [Status and roadmap](#status-and-roadmap)
- [FAQ](#faq)
- [Documentation](#documentation)

---

## Screenshots

All screenshots show the hosted app running against the committed **synthetic demo workspace** (Acme Labs, three generated repositories). No customer data is included anywhere in this repository.

| Landing page | Dashboard, dark theme |
| --- | --- |
| ![Landing page with the maintenance statement](docs/assets/screenshots/landing-light.png) | ![Dashboard overview in dark theme](docs/assets/screenshots/dashboard-dark.png) |

**Change evidence sheet** — one merged change, every rule that fired, survival per horizon, and the bill derived line by line:

![Change evidence sheet for a reverted GitHub Copilot change](docs/assets/screenshots/change-evidence-light.png)

---

## Features

### Measurement engine (`@mergebill/engine`)

- **Rule-based attribution** with an evidence trail: commit trailers (`Co-authored-by`, `Generated-by`), bot/agent author identities, generator signatures, merged-branch prefixes and integration labels, evaluated in a fixed order.
- **Versioned agent registry** of literal patterns covering GitHub Copilot, Claude Code, Cursor, OpenAI Codex, Devin, Windsurf, Aider, OpenHands, Google Jules, Gemini, Amazon Q, Sourcegraph Cody and Tabnine. Adding an agent is a pull request to the registry, not a model update.
- **Line survival** at 7 / 30 / 90 / 180 / 365 days via historical `git blame -M -C`, with renames and copies followed.
- **Reverts and corrective maintenance**: detects `This reverts commit <sha>` within 30 days and classifies follow-up `fix`, `refactor`, `revert` and chore commits on the same files.
- **Hygiene findings** on added lines (hardcoded secrets, `debugger`, empty `catch`, bare `except`, `eval`, `@ts-ignore`, `console.log`, TODO/FIXME, explicit `any`), weighted, with test files excluded.
- **Structure**: cyclomatic complexity and 25-token duplication, before vs after, for every touched file.
- **Maintenance Risk Score (MRS)**: a 0–100 risk score from stability (40%), correctness (25%), structure (20%) and review load (15%), with published anchors and weight renormalisation when a component is missing.
- **Maintenance bill**: one-time labour per change and a monthly run rate per repository, with low/mid/high range and an assumptions simulator.

### Interfaces

- **CLI (`@mergebill/cli`)** — terminal report, JSON, a standalone offline HTML report, and a CI gate via `--fail-over <mrs>`. Reads only a local clone; makes no network calls.
- **Web app (`@mergebill/web`)** — Next.js 15 App Router dashboard, marketing site and JSON API. Light and dark themes, mobile layouts, charts, sortable/filterable change tables, and drill-down evidence for every change.
- **JSON API** — repository summaries, full repository reports, the methodology object and a health endpoint, optionally protected by an API key.
- **Checkout wiring** — `POST /api/checkout` creates a real Stripe subscription Checkout Session when keys are configured and returns an explicit `503` when they are not. It never simulates a purchase.

### Engineering

- **Deterministic demo data**: `npm run demo:data` generates three synthetic git repositories, runs the real engine over them, and writes `apps/web/src/data/demo.json` — seeded and pinned to a fixed analysis date.
- **48 Vitest tests** covering attribution, survival, reverts, hygiene weights, bill math, MRS scoring, renormalisation and the maturing rule.
- **Explainable by construction**: formulas live in one exported `METHODOLOGY` object that the docs, API and UI all read from.
- **Deployment ready**: configuration for both AWS Amplify (Gen 3, `amplify.jsonc`) and Amplify Hosting (`amplify.yml`), a production build verified from a clean clone, and a documented environment-variable path.

---

## Architecture

```mermaid
flowchart TB
    subgraph local["Your machine or CI - source code never uploaded"]
        direction TB
        git[("Local git clone<br/>full history")]
        subgraph engine["@mergebill/engine - deterministic, zero network"]
            direction LR
            attr["Attribution rules"]
            surv["Line survival<br/>git blame -M -C"]
            hyg["Hygiene, complexity, duplication"]
            score["MRS and bill arithmetic"]
            attr --> score
            surv --> score
            hyg --> score
        end
        git --> attr
        git --> surv
        git --> hyg
    end

    cli["@mergebill/cli<br/>terminal, JSON, HTML, CI gate"]
    demo["scripts/gen-demo.mjs<br/>synthetic repos to demo.json"]
    web["@mergebill/web - Next.js 15<br/>dashboard, marketing site, JSON API"]

    engine --> cli
    engine --> demo
    demo -->|"committed report bundle"| web
```

The web app never analyses repositories at request time. It renders the committed report bundle (`apps/web/src/data/demo.json`) and serves slices of it through the JSON API. Pages that depend only on that bundle are statically generated; the change detail page resolves SHA prefixes at request time.

### Monorepo packages

| Path | Package | Responsibility |
| --- | --- | --- |
| `packages/engine` | `@mergebill/engine` | Git walk, attribution, survival, reverts, hygiene, complexity, duplication, MRS, bill arithmetic, `METHODOLOGY`. 48 Vitest tests. |
| `packages/cli` | `@mergebill/cli` | `mergebill scan` — terminal, JSON and standalone HTML reports; CI gate. |
| `apps/web` | `@mergebill/web` | Next.js 15 dashboard, marketing pages, JSON API. 19 routes (7 marketing, 7 dashboard, 5 API). |
| `scripts/gen-demo.mjs` | — | Builds the synthetic demo workspace with the real engine. |
| `scripts/write-amplify-env.mjs` | — | Copies Amplify Hosting console variables into `apps/web/.env.production` at build time (legacy Hosting only). |

---

## How a scan works

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Developer or CI
    participant CLI as mergebill scan
    participant Engine as @mergebill/engine
    participant Git as Local git

    Dev->>CLI: scan /path/to/repo --months 12 --rate 85 --minutes 4
    CLI->>Engine: analyzeRepo(path, options, now)
    Engine->>Git: log / rev-list over first-parent history
    Git-->>Engine: merged change units in the window

    loop Each merged change
        Engine->>Engine: attribute (ordered rules)
        Engine->>Git: diff, then blame -M -C at merge + 7/30/90/180/365 days
        Git-->>Engine: surviving lines per horizon, or null if not matured
        Engine->>Engine: quality, MRS, bill
    end

    Engine-->>CLI: RepoReport with every rule that fired and every input value
    CLI-->>Dev: terminal report, JSON, HTML, exit code
```

A **change unit** is one first-parent commit that modified files: a merge commit together with its second-parent ancestors back to the merge base, or a single squash/direct-push commit. Shallow clones cannot be analysed reliably because survival and reverts need commits that come after the merge. Inside the loop, each change is attributed to an agent or a human, line survival is sampled at every elapsed horizon, hygiene, complexity and duplication are measured, and the change bill and MRS are derived from those measurements.

---

## Attribution

```mermaid
flowchart TD
    S(["Merged change"]) --> R1{"Commit trailer matches<br/>the agent registry?"}
    R1 -- "yes" --> HIGH["Agent - high confidence"]
    R1 -- "no" --> R2{"Author identity is<br/>a known bot or agent?"}
    R2 -- "yes" --> HIGH
    R2 -- "no" --> R3{"Generator signature<br/>in the commit message?"}
    R3 -- "yes" --> HIGH
    R3 -- "no" --> R4{"Merged branch prefix<br/>copilot/ cursor/ claude/ ..."}
    R4 -- "yes" --> MED["Agent - medium confidence"]
    R4 -- "no" --> R5{"GitHub integration<br/>label?"}
    R5 -- "yes" --> MED
    R5 -- "no" --> HUMAN["Human - medium confidence<br/>absence-based"]
```

- Every rule that fires is recorded with its confidence, and the change page shows the actual evidence (author header, branch name, trailer, signature or label).
- A human committing into an agent-authored branch keeps the unit attributed to the agent and sets `humanTouched = true`, shown as **Human edited**.
- When no signal exists, the change is classified human at medium confidence and labelled **absence-based**. The reported agent bill is therefore a **lower bound** on agent-written code, and the unattributed rate is displayed so signal quality is visible.

---

## The math

Nothing here is a model output. Each line below is implemented in `packages/engine/src` and published in [`docs/methodology.md`](docs/methodology.md).

| Quantity | Formula | Measured or assumed |
| --- | --- | --- |
| Line survival `S(t)` | lines added by the change still present and unmodified at `t` days ÷ lines added by the change | Measured with `git blame -M -C` at the first-parent snapshot at `merge + t` days |
| Rework `R(t)` | `1 − S(t)` | Measured; `null` until the horizon has elapsed |
| Revert | a later first-parent commit within 30 days containing `This reverts commit <sha>` | Measured |
| Findings per KLOC | `Σ weight of findings introduced × 1000 ÷ lines added` | Measured (pattern rules, test files excluded) |
| Complexity | `1 + decision points` per touched file, before vs after | Measured |
| Duplication | 25-token windows occurring at two or more distinct locations | Measured |
| Maintenance Risk Score | `0.40 × stability + 0.25 × correctness + 0.20 × structure + 0.15 × review`, each component mapped to 0–100 through a linear anchor | Derived; `null` until the 30-day horizon exists, weights renormalise when a component is missing |
| Change bill | `(rework lines + reverted lines) × minutes per line ÷ 60 × hourly rate` | Rework lines measured; rate and minutes are explicit assumptions |
| Change bill range | `0.75 × mid` to `1.5 × mid` | Derived |
| Repository monthly bill | `Σ matured change bills ÷ windowMonths` | Derived |
| Workspace monthly bill | `Σ repository monthly bills` | Derived; the repository cards add up exactly |

**MRS bands:** 0–34 low, 35–54 moderate, 55–74 high, 75–100 critical.

### Worked example from the demo

Change `a790596` (`storefront-web`, GitHub Copilot, 92 added lines, 2 commits, 24 h to merge, reverted, 88.0% 30-day rework):

```
stability   = min(100, 0.7 × anchor(0.88, 0.50) + 0.3 × 100)       = 100.0  → 40.0 pts
correctness = anchor(21.7 findings / KLOC, 20)                      = 100.0  → 25.0 pts
structure   = anchor over duplication and complexity deltas         = 100.0  → 20.0 pts
review      = 0.5 × anchor(92, 1000) + 0.25 × anchor(2, 20)
            + 0.25 × anchor(24, 168)                                 =  10.7  →  1.6 pts
MRS         = 86.6  (critical)

billed lines = 92 × 0.880 (rework) + 92 (reverted)                   = 173.0
change bill  = 173.0 × 4 min ÷ 60 × $85                              ≈ $980  (range $735–$1,470)
```

The change page shows this derivation line by line, plus every attribution rule, finding and survival horizon behind it.

### From changes to a monthly bill

```mermaid
flowchart LR
    A["Added lines × 30-day rework<br/>(git blame)"] --> B["Rework lines + reverted lines<br/>= billed lines"]
    C["Assumptions<br/>$85/h, 4 min/line"] --> D["Change bill<br/>billed lines × minutes ÷ 60 × rate<br/>range 0.75×–1.5×"]
    B --> D
    D --> E["Repository monthly bill<br/>Σ matured change bills ÷ window months"]
    E --> F["Workspace monthly bill<br/>Σ repository bills"]
```

---

## Demo workspace

`npm run demo:data` builds three synthetic git repositories (`acme/storefront-web`, `acme/billing-api`, `acme/mobile-gateway`) with realistic agent and human history in a temporary directory, runs the unmodified engine over them, deletes the repositories, and writes the reports to `apps/web/src/data/demo.json`. Generation is seeded and pinned to the analysis date `2027-01-01T00:00:00Z`, so re-running reproduces the same figures.

| Metric | Agent-authored | Human-authored | Workspace |
| --- | ---: | ---: | ---: |
| Merged changes | 55 | 65 | **120** |
| Added lines | 3,101 (73%) | 1,141 (27%) | **4,242** |
| 30-day rework | 18.3% | 1.4% | 13.6% |
| Revert rate | 7.7% | 0.0% | 3.6% |
| Maintenance Risk Score | 39.5 | 20.1 | 34.1 |
| Hygiene findings per 1,000 lines | 15.5 | 2.6 | — |
| Monthly maintenance bill (mid) | $362 / mo | $8 / mo | **$370 / mo** |

- **Workspace bill:** $369.71/month rounded to **$370/month**, range **$277–$555**. That is **$4,188** of measured labour across the 11.3–11.4 month repository windows, re-priced at $85/h and 4 minutes per line.
- **Agent share:** agent-attributed changes account for **98%** of the bill ($361.71/month), and agent-authored lines are reworked **12.8×** as often as human-authored lines within 30 days.
- **Agent tools in the demo:** 6 distinct agents (GitHub Copilot, Cursor, Claude Code, OpenAI Codex, OpenHands, Devin) across 11 per-repository agent rows.
- **Maturing data:** 111 of 120 changes have a mature 30-day horizon. The other 9 are labelled **Maturing** and carry `null` — never zero, never 100% survival.

The demo is labelled synthetic in the navigation, workspace card, footer and settings. See [`docs/methodology.md`](docs/methodology.md) for every formula and worked derivation.

---

## Quick start

**Requirements:** Node.js 20+ (with npm) and `git` on the `PATH`. No database, Redis, Docker or third-party account is required for the demo workspace.

```bash
git clone https://github.com/Mayank-iitj/mergebill.git
cd mergebill

npm install
npm run build      # engine → cli → web
npm test           # 48 engine tests

npm run web        # dev server on http://localhost:3000
# or a production build:
npm run start -w @mergebill/web
```

The hosted app opens with the pre-generated demo workspace and needs **zero environment variables**. Optional integrations are read from `apps/web/.env.local` (see [`apps/web/.env.example`](apps/web/.env.example)).

Regenerate the synthetic workspace at any time (takes about 20 seconds and produces an identical file):

```bash
npm run demo:data
npm run build -w @mergebill/web
```

---

## Repository layout

```text
mergebill/
├── apps/web/                       Next.js 15 app (dashboard, marketing, JSON API)
│   ├── src/app/(marketing)/        /, /pricing, /docs, /security, /privacy, /terms, /changelog
│   ├── src/app/dashboard/          overview, repos, repo report, change evidence, agents, methodology, settings
│   ├── src/app/api/                health, repos, repos/[slug], methodology, checkout
│   ├── src/components/             charts, tables, sidebar, metric cards, theme toggle, simulator
│   ├── src/lib/                    aggregation, formatting, API auth, site origin, data access
│   └── src/data/demo.json          committed synthetic report bundle
├── packages/engine/                @mergebill/engine — deterministic analysis + 48 Vitest tests
│   └── src/                        analysis, attribution, survival, hygiene, complexity, duplication, score, methodology, git
├── packages/cli/                   @mergebill/cli — terminal, JSON, HTML reports and CI gate
├── scripts/gen-demo.mjs            synthetic repositories → demo.json via the real engine
├── scripts/write-amplify-env.mjs   Amplify Hosting variables → apps/web/.env.production
├── docs/                           methodology, security, runbook, Amplify deployment, assets
├── amplify.jsonc                   AWS Amplify (Gen 3) build configuration
├── amplify.yml                     Amplify Hosting (legacy) build spec
├── DECISIONS.md                    architecture decisions and trade-offs
└── README.md
```

---

## CLI

```bash
# from this repository after `npm run build`
node packages/cli/dist/index.js scan /path/to/any/git/repo
node packages/cli/dist/index.js scan . --months 12 --rate 85 --minutes 4
node packages/cli/dist/index.js scan . --out report.json --html report.html
node packages/cli/dist/index.js scan . --fail-over 60 --json > report.json
```

| Flag | Meaning |
| --- | --- |
| `--months <n>` | Months of first-parent history to analyse (default `12`) |
| `--max-units <n>` | Maximum merged changes to analyse, newest first (default `400`) |
| `--rate <usd>` | Loaded engineer hourly cost (default `85`) |
| `--minutes <n>` | Minutes to rework one line (default `4`) |
| `--out <file>` | Write the full JSON report |
| `--html <file>` | Write a standalone, offline HTML report |
| `--json` | Print the JSON report to stdout instead of the terminal report |
| `--fail-over <mrs>` | Exit with code 1 when overall MRS exceeds the threshold (CI gate) |
| `--no-color`, `--quiet`, `--version`, `--help` | Output controls |

The CLI reads the local clone only. It makes no network calls and writes nothing except the files you name with `--out` / `--html`. Run it against a **full clone**, not a shallow one.

---

## JSON API

| Endpoint | Returns |
| --- | --- |
| `GET /api/health` | Status, engine version, analysis timestamp, workspace summary, and whether the API key and billing are configured |
| `GET /api/repos` | Repository summaries for the workspace, with links to full reports |
| `GET /api/repos/[slug]` | Full report for one repository: units, survival, monthly cohorts, agents, methodology. `404` for unknown slugs |
| `GET /api/methodology` | Weights, anchors, formulas and attribution order — the same object the engine uses |
| `POST /api/checkout` | `{ "plan": "team" \| "scale" }` → `{ "url": "https://checkout.stripe.com/..." }`, or `503` explaining which variables are missing |

```bash
curl http://localhost:3000/api/repos/storefront-web
curl -H "X-API-Key: $MERGEBILL_API_KEY" http://localhost:3000/api/repos
curl -X POST http://localhost:3000/api/checkout \
  -H 'Content-Type: application/json' -d '{"plan":"team"}'
```

When `MERGEBILL_API_KEY` is set, the report endpoints require a matching `X-API-Key` header (constant-time comparison). `/api/health` stays open for uptime checks and exposes only booleans and version info.

---

## Web app

### Marketing site

| Route | Contents |
| --- | --- |
| `/` | Landing page with a live maintenance statement rendered from the demo report, feature grid, how it works, pricing preview, FAQ |
| `/pricing` | Four plans (Free, Team $99, Scale $399, Enterprise), comparison table, FAQ, checkout buttons |
| `/docs` | Quickstart, CLI reference, JSON API, GitHub App ingestion path, billing setup, self-hosting, limits |
| `/security` | Data handling and trust model |
| `/privacy`, `/terms`, `/changelog` | Legal pages and release notes |

### Dashboard

| Route | Contents |
| --- | --- |
| `/dashboard` | Org-wide bill, MRS, 30-day rework, revert rate, monthly bill chart, survival curves, agent leaderboard, repository cards, highest-risk changes |
| `/dashboard/repos` | Repository comparison |
| `/dashboard/repos/[slug]` | Repository report: KPIs, chart set, agents, findings breakdown, sortable/filterable/searchable change table |
| `/dashboard/repos/[slug]/changes/[sha]` | Evidence sheet for one change: attribution rules, survival per horizon, hygiene findings with excerpts, files, complexity/duplication, MRS component bars, corrective commits, bill derivation |
| `/dashboard/agents` | Leaderboard across agents and the human baseline, rework bars, attribution rules, per-agent profiles |
| `/dashboard/methodology` | Rendered from the same `METHODOLOGY` object the engine exports |
| `/dashboard/settings` | Workspace, assumptions simulator (re-prices at any rate/minutes), plan and billing, API access |

Every page supports light and dark themes and a mobile layout.

---

## Configuration

All variables are optional. The demo workspace runs with none of them set.

| Variable | Effect when set | Effect when unset |
| --- | --- | --- |
| `MERGEBILL_API_KEY` | Report endpoints (`/api/repos`, `/api/repos/[slug]`, `/api/methodology`) require `X-API-Key` (constant-time comparison). `/api/health` stays open; `/api/checkout` is a browser endpoint | Report endpoints are open, read-only demo data |
| `STRIPE_SECRET_KEY` + `STRIPE_PRICE_TEAM` + `STRIPE_PRICE_SCALE` | `POST /api/checkout` creates a real Stripe subscription Checkout Session and returns its URL | Checkout returns HTTP `503` with an explicit message; no fake purchase is ever shown |
| `NEXT_PUBLIC_SITE_URL` | Public origin for metadata, Stripe success/cancel URLs and the API example | Request origin via `X-Forwarded-Host`/`X-Forwarded-Proto` (or `Host`), then `http://localhost:3000` for local display; static metadata falls back to `https://mergebill.dev` |

`NEXT_PUBLIC_SITE_URL` is inlined at build time; the other variables are read per request on the server. Secret values never enter the client bundle.

On AWS Amplify, set these in the Amplify console (Amplify Hosting) or with `aws amplifygen3 var set` (Gen 3) rather than committing a file. For Amplify Hosting, `scripts/write-amplify-env.mjs` copies them into `apps/web/.env.production` during the build so the SSR compute runtime can read them; Gen 3 delivers variables to the build and runtime natively. See [`docs/deploy-amplify.md`](docs/deploy-amplify.md) for details.

---

## Testing

```bash
npm test
```

**48 Vitest tests** in `packages/engine/test` cover:

- attribution precedence and human-edit handling inside agent branches,
- survival, rework and revert arithmetic at each horizon,
- hygiene rule weights and test-file exclusion,
- bill range math and re-pricing at custom rates/minutes,
- MRS component mapping, weight renormalisation when components are missing, and the maturing rule,
- byte-for-byte deterministic analysis on a fixture repository.

The CLI and web app share the engine build and are verified by building, running and exercising them (API responses, API-key gate, checkout error path, simulator arithmetic, table sort/search/filter, light/dark, mobile width). There is no browser-automation suite checked in.

---

## Deployment

### AWS Amplify

Both Amplify platforms are supported from the same repository. The app ARN tells you which one you have: an ARN containing `amplifygen3` is AWS Amplify (Gen 3); an ARN containing `amplify` is Amplify Hosting (legacy).

**AWS Amplify (Gen 3)** reads `amplify.jsonc` at the repository root and ignores `amplify.yml`:

- [`amplify.jsonc`](amplify.jsonc) — installs with `npm ci --include=dev`, builds the engine, runs the Amplify Next.js adapter in `apps/web`, and outputs `apps/web/.amplify`.
- Deploy with `aws amplifygen3 deploy --app mergebill --env production`; pushing to the connected `main` branch also deploys production.
- [`docs/deploy-amplify.md`](docs/deploy-amplify.md) — CLI walkthrough, environment variables and secrets, verification and troubleshooting.

**Amplify Hosting (legacy)** reads `amplify.yml`:

- [`amplify.yml`](amplify.yml) — monorepo app at `apps/web`: Node 22, `npm ci`, env generation, engine build, `next build`, `.next` artifacts and build cache.
- [`scripts/write-amplify-env.mjs`](scripts/write-amplify-env.mjs) — writes the console variables to `apps/web/.env.production` at build time.
- In short: connect the GitHub repository, tick **My app is a monorepo** with app root `apps/web`, add optional environment variables, deploy, then set `NEXT_PUBLIC_SITE_URL` to your Amplify or custom domain and redeploy.

### Any Node host

```bash
npm ci
npm run build
npm run start -w @mergebill/web     # next start on 0.0.0.0:3000
```

Run the server under a process supervisor and put a TLS-terminating proxy in front of it. [`docs/runbook.md`](docs/runbook.md) covers the deploy checklist, failure modes and routine tasks.

---

## Design principles

- **No AI in the product.** No LLM APIs, embeddings, vector search, classifiers, chat or generated copy. Insights are computed comparisons, not prose.
- **Every number has a formula.** Metrics are closed-form expressions over git and source text; the methodology is exported by the engine and served by the API, so docs and numbers cannot drift apart.
- **Evidence over verdicts.** Attribution returns the rules that fired and a confidence level. A change page shows the exact commit header, branch, trailer or signature behind the decision.
- **Maturing data is `null`, never zero.** A change merged 12 days ago has no 30-day survival measurement yet; pretending otherwise would flatter whoever merged most recently.
- **Measured labour, not a forecast.** The bill is follow-up work already spent, built on two explicit assumptions the user can change. Rework lines never change when the rate changes.
- **Source code stays local.** The engine shells out to local `git` and emits derived metrics only. There is no code path that uploads source files.
- **Deterministic by construction.** No randomness, no network, no clock dependence beyond the supplied `now`. The same input produces the same report byte for byte.
- **Honest limits.** A rule-based lower bound on agent share, a range instead of a point estimate, and an explicit list of what is not built.

---

## Status and roadmap

**Working end to end today**

- Engine, CLI (terminal, JSON, HTML, CI gate), deterministic demo generator, hosted dashboard, marketing site, JSON API, API-key gate, and the Stripe Checkout request path.
- Light and dark themes, responsive layouts, assumptions simulator, change-level evidence sheets.

**Configured by environment, not exercised without third-party accounts**

- **Stripe Checkout** — the endpoint builds a real subscription session from `STRIPE_SECRET_KEY` and price IDs; without keys it returns a clear `503`. No test-mode purchase has been run in this sandbox.
- **GitHub App ingestion** — documented as the production ingestion path (`/docs#github`); this repository analyses repositories on disk and does not include a deployed GitHub App or webhook receiver.
- **Multi-tenant accounts and persistence** — the hosted app serves one pre-analysed workspace from `demo.json`. There is no login, database or background queue in this build.

**Not built yet (the upgrade path is in [`DECISIONS.md`](DECISIONS.md))**

| Area | Current state | Next step |
| --- | --- | --- |
| Workspace storage | Committed `demo.json`; no database | Replace `apps/web/src/lib/data.ts` with a Postgres-backed repository; page components already take `RepoReport` objects |
| Accounts | Open dashboard, single workspace | Add an auth provider in front of `/dashboard` and `/api` |
| Scheduled analysis | Manual `mergebill scan` or `npm run demo:data` | Run `analyzeRepo` in a worker on a schedule |
| GitHub App | Documented ingestion path | Deploy the GitHub App and webhook receiver |
| Billing lifecycle | Checkout session creation only | Add Stripe webhooks and subscription/entitlement records |
| API auth | One shared API key | Per-workspace keys and quotas |

---

## FAQ

<details>
<summary><strong>Is any of this generated by an LLM?</strong></summary>
<br />
No. There are no LLM calls, embeddings, classifiers or generated text in the engine, CLI, API or web app. Attribution is an ordered list of literal rules; metrics are closed-form formulas. The "What stands out" lines on the dashboard are computed comparisons, not prose.
</details>

<details>
<summary><strong>How accurate is the agent attribution?</strong></summary>
<br />
It is a lower bound. High-confidence signals are commit trailers, bot author identities and generator signatures; medium-confidence signals are merged-branch prefixes, integration labels and the absence of any signal. Agents that leave no signal are counted as human, and every classification shows the rules that fired and its confidence.
</details>

<details>
<summary><strong>Does MergeBill store or upload my source code?</strong></summary>
<br />
No. The engine runs against a local clone with the local <code>git</code> binary and makes no network calls. Only derived metrics are written: line counts, rates, scores, rule findings and commit metadata. The hosted app in this repository serves a synthetic demo workspace. See <a href="docs/security.md">docs/security.md</a>.
</details>

<details>
<summary><strong>Why is a change labelled "Maturing"?</strong></summary>
<br />
A change has no 30-day survival measurement until 30 days have passed after its merge. Until then its 30-day survival, MRS and bill are <code>null</code>, and aggregates skip it. In the demo, 111 of 120 changes are mature and 9 are maturing.
</details>

<details>
<summary><strong>Can I use our own hourly rate and minutes per line?</strong></summary>
<br />
Yes. Pass <code>--rate</code> and <code>--minutes</code> to the CLI, or use the assumptions simulator on <code>/dashboard/settings</code>. This re-prices the same measured lines; survival, reverts and MRS do not change.
</details>

<details>
<summary><strong>Does it work on a shallow clone?</strong></summary>
<br />
No, not reliably. Survival and revert detection need commits and trees that exist after each merge. Run the scan against a full clone.
</details>

<details>
<summary><strong>What does the bill leave out?</strong></summary>
<br />
It measures follow-up work caused by code that did not survive 30 days: lines rewritten or removed, plus reverted lines. It does not measure the value created by code that survived, developer satisfaction, or time saved at authoring. See <a href="DECISIONS.md">DECISIONS.md</a> (D12).
</details>

---

## Documentation

| Document | What it covers |
| --- | --- |
| [`docs/methodology.md`](docs/methodology.md) | Every formula, anchor, weight, attribution rule and worked derivation |
| [`docs/security.md`](docs/security.md) | Trust boundaries, what is read, what is stored, headers, secrets |
| [`docs/runbook.md`](docs/runbook.md) | Local development, environment variables, deploy checklist, failure modes |
| [`docs/deploy-amplify.md`](docs/deploy-amplify.md) | AWS Amplify (Gen 3) and Amplify Hosting setup, environment variables, custom domain, verification |
| [`DECISIONS.md`](DECISIONS.md) | Architecture decisions, trade-offs and what is deliberately not built |
| [`apps/web/.env.example`](apps/web/.env.example) | Environment variables with local defaults |

---

## License

No license file is included in this repository. Unless the repository owner adds one, all rights are reserved.
