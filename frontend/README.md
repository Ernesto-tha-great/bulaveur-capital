# Bulaveur Console (frontend)

A standalone **Next.js** app — the console for Bulaveur Capital. It surfaces every
capability of the backend API in one place:

- **Dashboard** — portfolio overview.
- **Fixed-Income Research** — run a per-market EM desk, browse notes + ranked recommendations.
- **Treasury Advisory** — request reserves/allocation guidance, browse advisory notes.
- **Fundraising** — scout funders, create opportunities, intake a funder's form, build a tailored application, and design a bespoke deck per opportunity.

It talks to the Bulaveur API (the Hono backend in the parent repo) over HTTP — no
shared code, fully standalone.

## Run
```bash
cp .env.local.example .env.local      # set NEXT_PUBLIC_API_URL (default :8080)
pnpm install
pnpm dev                              # http://localhost:3000
```
The backend must be running (`pnpm dev` in the parent repo) with CORS allowing this
origin (`FRONTEND_ORIGIN=http://localhost:3000`). The generative actions (run desk,
build application, design deck, advise, scout) need the backend's model keys + DB.

## Stack
Next.js 15 (App Router) · React 19 · TypeScript · plain CSS (no build-time CSS deps).
The API client is [`lib/api.ts`](lib/api.ts).
