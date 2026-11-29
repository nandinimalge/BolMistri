# BolMistri

**Your voice. Your garage.** A mobile-first repair workspace for Indian garage mechanics with Hindi/Hinglish speech, editable prices, WhatsApp estimates, a persistent billing ledger and actual payment tracking.

## Problem and solution

Mechanics work with their hands, often in noisy garages. Writing estimates and remembering customer dues interrupts repairs. BolMistri turns spoken repair requests into an itemized job card and keeps billing separate from money actually received. The original dark-slate garage interface, orange accents and emerald payment states are preserved.

## Features

- Browser Web Speech API, automotive keyword matching, Hindi/Hinglish commands and three repair presets.
- Editable Garage Rate Card, manual item selection, line removal and confirmed Clear Cart.
- WhatsApp estimate preview, duplicate-safe final send, immutable bill snapshots and explicit popup-blocked feedback.
- My Business: daily, Monday–Sunday weekly and calendar-month analytics, including older periods.
- Searchable original bills by customer name or phone; Paid, Pending and Partially Paid filters.
- Confirmed full/partial payments, outstanding balances, validation and timestamped payment timelines.
- Versioned localStorage history, conservative migration and refresh persistence.
- Same application distributed as a static TanStack SPA with Docker, Compose and unprivileged Nginx.

## Technology stack

React 19, TypeScript, TanStack Start / Router, Vite, Tailwind CSS v4, Radix/shadcn controls, Lucide icons, Zod, Vitest and Bun. Docker builds on Node 22 and serves static files with Nginx on port 3000. No paid APIs, authentication service or API keys are required.

## Project structure

```text
src/routes/index.tsx                 Voice workspace and job card
src/routes/business.tsx              Analytics and searchable billing history
src/components/garage-header.tsx     Shared navigation
src/components/business-provider.tsx Shared draft and persistent ledger
src/components/transaction-detail.tsx Original bill and payment timeline
src/lib/garage.ts                    Repair matching and WhatsApp formatting
src/lib/business.ts                  Financial rules, migration and IST periods
src/test/                           Automated regression tests
src/styles.css                      Garage tokens and responsive styling
vite.config.ts                      Existing editor/published configuration
vite.standalone.config.ts            Independent static SPA configuration
Dockerfile / docker-compose.yml / nginx.conf
package.json / bun.lock              Reproducible dependency installation
```

## Prerequisites and local installation

Install Node.js **22.12 or newer**, Bun **1.3.3** (or newer compatible version), and optionally Docker Engine with Docker Compose v2. The lockfile is `bun.lock`; do not replace it with a different package manager's lockfile.

Clone this repository using its actual GitHub URL, then run in the cloned folder:

```sh
bun install --frozen-lockfile
bun run dev:standalone
```

Open **http://localhost:3000**. This configuration uses standard public packages and does not require Lovable services. No `.env` file is needed. Existing `bun run dev` and `bun run build` remain available for the editor's deployment configuration.

Independent production build:

```sh
bun run build:standalone
```

This produces `dist/client/index.html` and bundled static assets from the **same** TanStack routes. The SPA shell hydrates into the real BolMistri interface, including `/business`; it is not a separate starter application. No server functions are required for the core app.

## Docker installation

From the project root:

```sh
# Build and run
docker compose up --build

# Stop
docker compose down
```

**Application: http://localhost:3000**

The `bolmistri` service maps `3000:3000`, restarts unless stopped, and uses a multistage build with a committed lockfile. Nginx listens on `0.0.0.0:3000`, serves `dist/client`, and falls back to `index.html` on route refresh. The runtime image is unprivileged. Dependency installation requires internet during the build; application data never goes to an external database. LocalStorage is in the browser, not in the container, so container restarts do not erase browser history.

## Voice compatibility

Web Speech recognition works best in recent desktop Chrome and Android Chrome; browser/platform support varies. Allow microphone access. Microphone access typically requires HTTPS or localhost. Safari support varies; Firefox generally lacks recognition. If speech is unavailable or fails, a friendly message appears; presets and manual selection remain available. Recognition may use the browser vendor's speech service, but BolMistri requires no speech API key. WhatsApp uses `wa.me` and requires connectivity.

## WhatsApp workflow

1. Add repairs through speech, a preset or the rate card. Repeated line items represent quantity one each.
2. Open **Send Estimate on WhatsApp** to inspect the estimate. Previewing does **not** save a bill.
3. **Send on WhatsApp** first saves an immutable snapshot with a unique ID and timestamp, then attempts to open WhatsApp.
4. New bills have no payments and are Pending (a zero-total bill has nothing outstanding). Opening WhatsApp never counts as collection or confirmed delivery.
5. A successful opening is recorded as **WhatsApp Opened** and the active job card is cleared after storage succeeds. If blocked, the bill is retained as **WhatsApp Blocked**, the job card stays, and retrying the same unchanged estimate reuses its ID. Storage failure leaves the card untouched and does not open WhatsApp.

Popup permissions may be required. Opening WhatsApp does not prove the customer received a message. Editing a saved-but-blocked draft creates a distinct estimate; history is never silently rewritten.

## Billing and payment tracking

Billing is the face value of generated estimates. Collections are **actual recorded payments** by payment receipt date, not WhatsApp shares. Pending Payments is the current outstanding balance of bills generated in the selected period. Period collections can exceed period billing when an older bill is paid later. All dates use **Asia/Kolkata (IST)**, independent of the browser timezone.

Daily selects an Indian calendar day. Weekly runs Monday through Sunday around the selected date. Monthly runs from the first through last day of the selected month. History can show the selected period or all saved bills; customer search and payment filters apply to the chosen scope.

Open an original bill to inspect itemized unit prices, quantities, original subtotal/total, paid amount and balance. Editing today's rate card cannot change older bills. **Mark as Paid** requests the full outstanding balance; **Update Payment** adds an amount to the same bill after explicit confirmation. Zero, negative, non-finite, overprecision and overpayment amounts are rejected. Each accepted payment has a unique ID, date/time and running balance in the timeline. Status derives from actual payments: Pending, Partially Paid or Paid. Paid bills display **Paid in Full** and retain payment details.

## Persistence and privacy

Bills and payments are stored as a versioned document under `bolmistri.transactions` in browser localStorage. Older array/envelope records with the same original bill fields but no payments migrate in memory to an empty ledger: ₹0 paid, full balance pending. Unknown newer versions, malformed records and invalid ledgers are not overwritten. Storage errors are visible and saving fails safely. Each write reads current browser history so it preserves already-stored bills; storage events synchronize sequential changes from another tab. There is no cross-device synchronization or concurrent multi-user database; use one tab for simultaneous financial edits.

The active job card and edited rates are session-only shared React state and survive navigation, not refresh. Clear Cart removes only the active draft and transcript, never saved bills, payments or rates. Browser reopening preserves financial history unless browser data is cleared. Private browsing may discard it. LocalStorage is origin-specific: editor preview, published domain and localhost keep separate histories. Names/phones are personal information stored on that device; avoid shared public browsers. No sensitive payment credentials are collected.

## Tests and deployment verification

```sh
bun run test
```

Financial tests cover matching, immutable snapshots, migration, payment validation, accumulation, status transitions, Indian date boundaries, weekly/monthly periods and collection timing. Browser regression checks cover the actual workspace, bill saving, search, payments and persistence.

Docker is not installed in the upgrade environment, so **Docker image build, Compose execution and the standalone production distribution have not been execution-verified there**. Before deployment run `docker compose up --build`, load `/` and `/business` at port 3000, refresh both, and check all browser assets load. This is a required final verification on a Docker-capable machine, not a claim that it has already passed.

## Public GitHub readiness

Application source, the committed lockfile and deployment configuration are included. Generated output and dependencies are excluded by the existing project ignore rules; `.dockerignore` additionally excludes local files and credentials from the image. No `.env.example` is needed because no environment variables or secrets are required. Original functional BolMistri code exceeds 300 meaningful lines; it is not padded for this requirement.

Change repository visibility to Public in your own GitHub settings and verify the latest commit is pushed. This upgrade does not change or verify GitHub visibility and does not publish automatically. Repository ignore settings are platform-managed; verify secret/local files are excluded before making your repository public.
