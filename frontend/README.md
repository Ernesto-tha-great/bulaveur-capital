# Bulaveur Console (frontend)

A standalone **Next.js** app — the console for Bulaveur Capital. It surfaces every
capability of the backend API in one place:

- **Dashboard** — portfolio overview.
- **Fixed-Income Research** — run a per-market EM desk, browse notes + ranked recommendations.
- **Treasury Advisory** — request reserves/allocation guidance, browse advisory notes.
- **Fundraising** — scout funders, create opportunities, intake a funder's form, build a tailored application, and design a bespoke deck per opportunity.

It talks to the Bulaveur API through a same-origin Next.js Route Handler. The
browser never receives the upstream address; in Railway, the server-side proxy
uses the project's private network.

## Run
```bash
cp .env.local.example .env.local      # API_INTERNAL_URL defaults to localhost:8000
pnpm install
pnpm dev                              # http://localhost:8001
```
The backend must be running (`pnpm serve` in the parent repo, or `pnpm dev` when
the scheduler/worker is also needed). The generative actions (run desk, build
application, design deck, advise, scout) need the backend's model keys + DB.

## Stack
Next.js 15 (App Router) · React 19 · TypeScript · plain CSS (no build-time CSS deps).
The API client is [`lib/api.ts`](lib/api.ts).
