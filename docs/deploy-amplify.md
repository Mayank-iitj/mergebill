# Deploying MergeBill to AWS Amplify Hosting

MergeBill's web app is a Next.js 15 App Router application with server-rendered pages and API route handlers, inside an npm workspace monorepo. AWS Amplify Hosting's compute SSR provider supports Next.js 12 through 15, so the app deploys as a standard Next.js SSR app with no adapter.

Everything Amplify needs is committed:

| File | Purpose |
| --- | --- |
| `amplify.yml` | Build spec for the monorepo app at `apps/web`: Node 22, `npm ci`, env generation, engine + web build, `.next` artifacts. |
| `scripts/write-amplify-env.mjs` | Copies the deployment variables from the Amplify build environment into `apps/web/.env.production` so the SSR runtime can read them. |
| `apps/web/src/lib/site.ts` | Resolves the public origin from `NEXT_PUBLIC_SITE_URL` or Amplify's `X-Forwarded-*` headers. |

## 1. Push the repository to GitHub

Amplify Hosting deploys from a connected Git provider. This repository is expected to live at `Mayank-iitj/mergebill` on branch `main`.

```bash
git push -u origin main
```

## 2. Create the Amplify app

1. Open the AWS Amplify console in the region you want the app in (for example `us-east-1`), then choose **Create new app**.
2. Choose **GitHub**, authorize Amplify if prompted (on GitHub, grant the AWS Amplify app access to the private `Mayank-iitj/mergebill` repository), and select the `mergebill` repository and the `main` branch.
3. Tick **My app is a monorepo** and set the app root to `apps/web`.

   This makes Amplify set `AMPLIFY_MONOREPO_APP_ROOT=apps/web`, which must match `appRoot` in `amplify.yml`.
4. On **App settings**, leave the build image on **Amazon Linux 2023**. The `amplify.yml` in the repository overrides anything in the console's build settings.
5. Add the environment variables you want (all are optional on the first deploy; see section 3).
6. Choose **Save and deploy**.

If you create the app with CloudFormation or the CLI instead of the console, set `AMPLIFY_MONOREPO_APP_ROOT=apps/web` manually in the app's environment variables.

The first build runs roughly: `nvm use 22`, `npm ci`, the env script, engine build, `next build`, then uploads `apps/web/.next` as the SSR artifact.

## 3. Environment variables

Set these under **Hosting → Environment variables** (or **App settings → Environment variables**, depending on console version) and then trigger a redeploy. They are read at build time and copied into `apps/web/.env.production` by `scripts/write-amplify-env.mjs`.

| Variable | Required | Effect when set | Effect when unset |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Public origin used for page metadata, Stripe redirect URLs, and the API example on `/dashboard/settings`. Set it to `https://<your-domain>` with no trailing slash. | Origin is derived from the request's `X-Forwarded-Host`/`X-Forwarded-Proto` headers at runtime; metadata falls back to `https://mergebill.dev`. |
| `MERGEBILL_API_KEY` | No | `/api/repos`, `/api/repos/[slug]`, and `/api/methodology` require `X-API-Key: <key>`; otherwise they return `401`. | API is open, read-only demo mode. |
| `STRIPE_SECRET_KEY` + `STRIPE_PRICE_TEAM` / `STRIPE_PRICE_SCALE` | No | `POST /api/checkout` creates a Stripe Checkout Session and returns `{ "url" }`. | `POST /api/checkout` returns `503 {"error":"billing_not_configured"}`; the UI shows the message inline. |

`NEXT_PUBLIC_SITE_URL` is inlined into the client bundle at build time, so changing it requires a redeploy, not just a restart.

### Set the site URL after the first deploy

The Amplify domain is only known after the app exists:

1. Copy the branch URL shown on the app's branch tile (it looks like `https://main.<app-id>.amplifyapp.com`).
2. Add `NEXT_PUBLIC_SITE_URL` with that value (or your custom domain) under Environment variables.
3. Choose **Redeploy this version**.

### Secret handling note

Amplify's documented way to expose variables to an SSR runtime is to write them into `<appRoot>/.env.production` at build time, which is what the build spec does. AWS notes that deployment artifacts can contain these values, so anyone with access to the Amplify app's artifacts can read them. Keep access to the Amplify app and its AWS account restricted, and leave the Stripe and API key variables unset if you do not need billing or API-key protection on this deployment. There is no Stripe webhook verification or persistent subscription state in this build (see `docs/security.md`).

## 4. Custom domain (optional)

1. Open the branch's **Domain management** page in the Amplify console.
2. Choose **Add domain**, enter your domain, and follow the DNS instructions (Amplify provisions and renews the certificate through ACM).
3. Once the domain is live, set `NEXT_PUBLIC_SITE_URL` to `https://<your-domain>` and redeploy.

## 5. Verify the deployment

Replace `$SITE` with the Amplify or custom domain.

```bash
SITE=https://main.<app-id>.amplifyapp.com

curl -s "$SITE/api/health"
# {"status":"ok","engineVersion":"1.0.0","analyzedAt":"2027-01-01T00:00:00.000Z",
#  "workspace":{"name":"Acme Labs","plan":"Scale","repos":3},
#  "apiKeyRequired":false,"billingConfigured":false,"deterministic":true}

curl -s -o /dev/null -w "%{http_code}\n" "$SITE/"                 # 200
curl -s -o /dev/null -w "%{http_code}\n" "$SITE/dashboard"        # 200
curl -s -o /dev/null -w "%{http_code}\n" "$SITE/pricing"          # 200
curl -s "$SITE/api/repos" | head -c 200                           # JSON unless MERGEBILL_API_KEY is set

# Only when MERGEBILL_API_KEY is set:
curl -s -o /dev/null -w "%{http_code}\n" "$SITE/api/repos"                          # 401
curl -s -o /dev/null -w "%{http_code}\n" -H "X-API-Key: $KEY" "$SITE/api/repos"    # 200

# Only when Stripe is configured: returns {"url":"https://checkout.stripe.com/..."}
curl -s -X POST "$SITE/api/checkout" -H "Content-Type: application/json" -d '{"plan":"team"}'
```

`apiKeyRequired` and `billingConfigured` in `/api/health` reflect the variables the running SSR compute sees. If they show `false` after you set the variables, the build did not include `apps/web/.env.production`; check the build log for the `[amplify-env]` line.

## 6. Deploying changes

Every push to `main` triggers a build and deploy. For a branch that is not connected, use **Redeploy this version** or connect it under **Branch settings**. Environment variable changes also require a redeploy.

If a deploy is broken, use **Revert** on a previous successful job in the branch's build history.

Build and runtime logs are in the Amplify console under the branch's build activity and **Hosting → Logs** (SSR compute logs include `console.error` lines from the checkout route).

## 7. What this deployment is and is not

- Pages and API responses render from the committed `apps/web/src/data/demo.json` bundle; nothing is written to disk at runtime and there is no database. Each SSR compute instance is stateless and disposable.
- Repository analysis does not run on Amplify. It runs locally or in your own CI through `packages/cli`.
- There is no authentication layer, GitHub App, or Stripe webhook endpoint in this build. `/dashboard` and `/dashboard/settings` show the synthetic demo workspace. See `docs/security.md` and `DECISIONS.md`.
- `next.config.mjs` keeps the default `.next` output (no `output: 'standalone'` or `output: 'export'`), which is what Amplify's Next.js SSR provider expects.

## 8. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Build fails with "No lockfile found" or cannot resolve `@mergebill/engine` | Monorepo settings missing, so commands ran from `apps/web` instead of the repo root | Tick **My app is a monorepo** with app root `apps/web`, or set `AMPLIFY_MONOREPO_APP_ROOT=apps/web`; confirm `amplify.yml` is at the repository root. |
| Build fails with "next: not found" or a TypeScript error resolving `@mergebill/engine` | Engine was not built before `next build`, or dev dependencies were skipped | Keep the build commands from `amplify.yml`: `npm ci --include=dev`, engine build, then web build. |
| `appRoot` validation error in the build log | `appRoot` in `amplify.yml` does not match `AMPLIFY_MONOREPO_APP_ROOT` | Both must be `apps/web`. |
| `/api/health` shows `apiKeyRequired: false` / `billingConfigured: false` after setting variables | Variables were added without a redeploy, or the env script did not see them | Redeploy, then check the build log for `[amplify-env] Wrote apps/web/.env.production with: ...`. |
| `/api/checkout` returns `503 billing_not_configured` | Stripe variables are not configured (expected by default) | Set `STRIPE_SECRET_KEY`, `STRIPE_PRICE_TEAM`, and `STRIPE_PRICE_SCALE`, then redeploy. |
| `/api/checkout` returns `502 stripe_error` | Wrong key or price ID, or a non-recurring price | Check the compute log line `stripe checkout error <status>` and fix the Stripe values. |
| Stripe redirects to `http://localhost:3000/...` or the wrong host | `NEXT_PUBLIC_SITE_URL` was unset at build time and the request headers were not forwarded | Set `NEXT_PUBLIC_SITE_URL` to the Amplify/custom domain and redeploy. |
| Pages render but numbers look stale | `demo.json` changed on a branch that was not redeployed | Push to the connected branch or choose **Redeploy this version**. |
| Build fails on `nvm use 22` | The build image does not have Node 22 preinstalled | The spec runs `nvm install 22` as a fallback automatically; if nvm is unavailable, switch the app's build image to Amazon Linux 2023. |

For local development, the full runbook is in `docs/runbook.md`.
