# Fundraising API & architecture

The surface the fundraising **frontend** consumes. Bulaveur's job through this API:
take a funder's form (a link + screenshots), guide the whole application, and
**design a new deck for each application** — grounded in the Piron knowledgebase,
policed by the messaging guardrails, and gated by human approval before anything
is sent.

## Data model
```
FundingOpportunity ──< FundingApplication   (per-field `answers` + full `content`)
        │
        └──────────< Deck                   (structured, versioned slides)

DeckAsset          the team's uploaded current deck / brand kit (reference, grounding)
AdvisoryNote       reserves / allocation / treasury guidance
```
- **FundingOpportunity** — funder, kind (grant/ecosystem/investment/accelerator/angel), amount, deadline, `priorities`, and `fields` (parsed from the link + screenshots). Lifecycle `scouted → drafting → in_review → approved → submitted → won/rejected`.
- **Deck.slides** — `[{ n, title, body, notes, visual }]` so the frontend renders + edits each slide; `version` bumps on regenerate.
- **DeckAsset** — the uploaded current deck; `extractedText` grounds the new design in the team's existing story/brand.

## API (Hono, prefix `/api`, CORS for the frontend)
| Method | Path | Does |
|--------|------|------|
| `GET` | `/api/opportunities` | list |
| `POST` | `/api/opportunities` | create (name, funder, kind, url, deadline, priorities) |
| `GET` | `/api/opportunities/:id` | detail (+ applications, decks) |
| `POST` | `/api/opportunities/:id/intake` | parse a form (link + screenshot text / field list) → structured `fields` |
| `POST` | `/api/opportunities/:id/application` | build a tailored, field-by-field application (multi-team + guardrail) |
| `GET` | `/api/opportunities/:id/deck` · `POST` `/deck` | get / design (or regenerate) a deck for this opportunity |
| `POST` | `/api/decks/upload` | register the current deck / brand asset (reference grounding) |
| `GET`/`POST` | `/api/advisory` | reserves / allocation / treasury advisory |
| `POST` | `/api/approvals/:id/:decision` | existing human-in-the-loop gate (publish/submit on approve) |
| `GET` | `/health` | liveness |

Everything generative flows: **generate → messaging guardrail → human approval → send.** Nothing auto-submits.

## Cache (`src/core/cache/`)
**Postgres-backed** (`CacheEntry` table — we already run Postgres as the system of
record; Redis stays for BullMQ queues only), with an in-memory fallback for
tests/no-DB (`CACHE_DRIVER=memory`). Memoize the expensive and stable: knowledgebase
context, deck/application drafts (keyed by opportunity + inputs hash), and external
data pulls. `cached(key, ttlSec, fn)` is the one helper most call sites need.

## Agents behind the endpoints
- **intake** — link + screenshots → structured fields (vision-capable).
- **application-builder** — the multi-team pass: storyteller (copy) + product (fact-check vs. `traction-and-tech.md`) + critic (guardrails), field by field.
- **deck-designer** — a new deck per application, grounded in the KB + any uploaded `DeckAsset`, following the playbook's slide structure.
- **treasury-advisory** — reserves/allocation guidance, informed by the EM fixed-income desks.

## Frontend flow (what the UI does)
1. Upload the current deck → `POST /api/decks/upload` (reference).
2. Create an opportunity, paste the form link + field screenshots → `intake`.
3. Generate the tailored application + a bespoke deck → review inline.
4. Approve → the artifact is finalized for submission.
