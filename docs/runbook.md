# Runbook

How to run MergeBill locally, ship it, and what to do when something breaks. Every command here was run against this repository unless marked otherwise.

## 1. Prerequisites

- Node.js 20 or newer (`engines.node >= 20`; developed on 20.20.2)
- npm 10 (workspaces are used; the lockfile is at the repository root)
- `git` on the `PATH` — the engine shells out to it with fixed argument arrays
- No database, Redis, Docker or external service is required for the demo workspace

## 2. First run

```bash
npm install
npm run build      # engine → cli → web, in that order
npm test           # 48 engine tests
npm run start -w @mergebill/web   # production server on http://localhost:3000
```

While developing, `npm run web` runs `next dev` on port 3000 instead. Do not run both on the same port.

Check that it is up:

```bash
curl -s http://localhost:3000/api/health
# {"status":"ok","engineVersion":"1.0.0","analyzedAt":"2027-01-01T00:00:00.000Z",
#  "workspace":{"name":"Acme Labs","plan":"Scale","repos":3},
#  "apiKeyRequired":false,"billingConfigured":false,"deterministic":true}
```

`apiKeyRequired` reflects whether `MERGEBILL_API_KEY` is set; `billingConfigured` reflects whether the Stripe variables are set.

## 3. What runs where

| Process | Command | Notes |
| --- | --- | --- |
| Production web server | `npm run start -w @mergebill/web` | `next start -p 3000`. Long-running; run under a supervisor (systemd, a container entrypoint, pm2, …) so it restarts on crash and boot. |
| Dev server | `npm run web` | Hot reload. Never expose publicly. |
| CLI scan | `node packages/cli/dist/index.js scan <path> [flags]` | On demand or in CI. Reads git only; no network. |
| Demo data generation | `npm run demo:data` | Rewrites `apps/web/src/data/demo.json`. Takes about 20 seconds. Deterministic: the same commit produces the same file. |
| Tests | `npm test` | Vitest, 48 tests, a few seconds. |

The web app does not analyse repositories at request time. It renders the committed report bundle (`apps/web/src/data/demo.json`) and serves slices of it through the JSON API. Regenerating that bundle requires a rebuild (`npm run build -w @mergebill/web`) because pages are statically rendered at build time.

## 4. Configuration

Copy `apps/web/.env.example` to `apps/web/.env.local` (git-ignored) or set the variables in the process environment. All are optional.

| Variable | Effect when set | Effect when unset |
| --- | --- | --- |
| `MERGEBILL_API_KEY` | `/api/repos`, `/api/repos/[slug]`, `/api/methodology` require `X-API-Key: <key>`; otherwise `401` | Endpoints are open (demo mode) |
| `STRIPE_SECRET_KEY` + `STRIPE_PRICE_TEAM` / `STRIPE_PRICE_SCALE` | `POST /api/checkout` creates a Stripe Checkout Session and returns `{ "url" }` | `503 {"error":"billing_not_configured"}`; the UI shows the message inline |
| `NEXT_PUBLIC_SITE_URL` | Used for Stripe `success_url` / `cancel_url` and metadata base | Request origin / `https://mergebill.dev` |

`NEXT_PUBLIC_SITE_URL` is inlined at build time; rebuild after changing it. The other variables are read from `process.env` per request by the server, so they take effect on restart.

Next.js loads `apps/web/.env.local` automatically, and the workspace scripts (`npm run web`, `npm run start -w @mergebill/web`) run with `apps/web` as their working directory, so that file is picked up. Variables exported in the shell or by a process manager take precedence over `.env.local`.

## 5. Deploy checklist

1. `npm ci` (or `npm install`) at the repository root.
2. `npm test` — expect 48 passed.
3. `npm run build` — expect the route table with `/api/*`, `/dashboard/*`, marketing pages. A type error fails the build here.
4. Set environment variables in the service, not in a committed file.
5. Start with `npm run start -w @mergebill/web` under a supervisor. The server listens on `0.0.0.0:3000` by default; `next start` has no `--hostname` flag in this script, so bind through your platform's networking.
6. Put a TLS-terminating reverse proxy in front and forward to port 3000. The app does not set HSTS or a CSP (see `docs/security.md`).
7. Smoke test: `/api/health` returns `status: ok`; `/` and `/dashboard` return 200; if an API key is set, `curl -H "X-API-Key: …" /api/repos` returns 200 and a request without the header returns 401.
8. If billing is enabled, click a paid plan button on `/pricing` (or `/dashboard/settings`) and confirm you are redirected to a Stripe Checkout page in test mode before switching to live keys.
9. Configure log capture for stdout/stderr. The server logs Stripe errors to stderr; there is no other application logging or metrics endpoint.

After every deploy, state resets: there is no database, so nothing survives a restart except the committed bundle.

### AWS Amplify Hosting

The repository ships an `amplify.yml` build spec for AWS Amplify Hosting (Next.js 15 SSR on the `apps/web` workspace) and a step-by-step guide in [`deploy-amplify.md`](deploy-amplify.md). In short: connect the repository in the Amplify console, tick **My app is a monorepo** with app root `apps/web`, optionally add environment variables, deploy, then set `NEXT_PUBLIC_SITE_URL` to the Amplify or custom domain and redeploy. Amplify runs the build; do not use the supervised `next start` process there.

## 6. Routine tasks

**Regenerate the demo workspace.**

```bash
npm run demo:data
npm run build -w @mergebill/web
# restart the server
```

The generator creates three synthetic git repositories in a temporary directory, runs the real engine with `now = 2027-01-01T00:00:00Z`, and deletes them. Expect `storefront-web`, `billing-api`, `mobile-gateway` in the log, and a file of roughly 230 KB. A second run in a row produces an identical `demo.json`; if it does not, something in the generator or engine has become time- or order-dependent and the determinism claim in `README.md` is broken.

**Scan a real repository.**

```bash
node packages/cli/dist/index.js scan /path/to/repo --out report.json --html report.html
```

The path must be a git repository with at least 30 days of history for MRS and the bill to appear (changes younger than 30 days are reported as maturing). Raise `--months` or `--max-units` for longer histories; both are caps, so a larger value means a slower scan.

**Use it as a CI gate.**

```bash
node packages/cli/dist/index.js scan . --fail-over 60 --quiet
```

`--fail-over` exits 1 when the overall MRS is above the threshold. `--json` prints the report instead of the terminal rendering, so it can be piped to `jq`.

**Rotate keys.** Change the value in the environment and restart the server. There is no key store. Rotating `MERGEBILL_API_KEY` immediately invalidates clients using the old header value.

## 7. Failure modes

| Symptom | Likely cause | What to do |
| --- | --- | --- |
| `EADDRINUSE` on start | Another `next start`/`next dev` holds port 3000 | `pkill -f "next start"` (and stop any dev server), then start again. Check with `ss -ltnp \| grep 3000`. |
| `next start` exits with "Could not find a production build" | `npm run build` not run, or run only for the engine | `npm run build` at the root builds engine → CLI → web. |
| Build fails resolving `@mergebill/engine` | Engine was not built first, or `npm install` was not run at the root | `npm install && npm run build -w @mergebill/engine && npm run build -w @mergebill/web`. |
| `/api/repos` returns `401` | `MERGEBILL_API_KEY` is set and the header is missing or wrong | Send `X-API-Key`, or unset the variable to return to open demo mode. |
| `/api/checkout` returns `503 billing_not_configured` | Stripe variables missing | Set `STRIPE_SECRET_KEY` and the matching `STRIPE_PRICE_*`. The UI shows this message under the button by design. |
| `/api/checkout` returns `502 stripe_error` | Wrong secret key or price ID, or the price is not a recurring subscription price | Check the server log line `stripe checkout error <status>`; fix the key/price in Stripe and retry. |
| `/api/checkout` returns `502 network_error` | The server cannot reach `api.stripe.com` | Check egress/DNS from the host. |
| `/api/checkout` returns `400 bad_request` | Missing/unknown `plan` | Send `{"plan":"team"}` or `{"plan":"scale"}`. |
| Pages render but numbers look stale after `npm run demo:data` | Pages were statically rendered at build time | Rebuild the web app and restart the server. |
| A change shows no MRS and no bill, labelled "Maturing" | Its 30-day horizon has not elapsed relative to the analysis timestamp | Expected. Lower `--months` is not needed; only time (or a later `now`) matures it. |
| Report has no `bill` at all (CLI) | No change in the window is older than 30 days | Scan with a longer history or wait; the bill is never extrapolated from immature changes. |
| `fatal: not a git repository` from the CLI | Path is not a repo, or is outside the working tree | Pass the repository root. Shallow clones give partial history; scan a full clone. |
| CLI scan is slow on a large repository | Blame per horizon dominates | Reduce `--max-units` or `--months`; run in CI rather than interactively. |

## 8. Stopping and cleaning up

```bash
pkill -f "next start"           # stop the production server
rm -rf apps/web/.next           # drop build output; the next build recreates it
```

Nothing else is written by the web app at runtime. The CLI writes only the files you name with `--out` / `--html`.

## 9. Not covered by this runbook

The repository contains no automation for provisioning an AWS account, Amplify app, or DNS records (those are one-time console or CloudFormation steps; see `docs/deploy-amplify.md`), and no automation for Stripe webhooks, GitHub App registration, backups or multi-tenant user management. Those are deliberately out of scope for this build; see `README.md` ("Status and limits") and `DECISIONS.md`.
