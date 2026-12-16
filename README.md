# بيتنا · Our Home

A shared home app for the family: grocery list, purchases with receipt photos, and warranties. Arabic (RTL) and English, installable on iPhone and Android as a web app, with live sync between everyone in the home.

## Features (v1)

- **Groceries** – add items in Arabic or English, tick them off, see who added what. Changes appear instantly on every phone.
- **Purchases** – title, amount (SAR), date, store, category, notes and any number of receipt photos or PDFs. Monthly total and search.
- **Warranties** – product, brand, serial, start date and duration (1 year, 2 years or a custom end date). The end date is computed and each warranty shows days left / expired. Create one straight from a purchase so it reuses the receipt.
- **Home sharing** – one person creates the home, the other joins with the 6-letter code shown in Settings.

## Tech stack

Same choices as my other projects:

- [Next.js](https://nextjs.org) (App Router) + TypeScript
- [Tailwind CSS v4](https://tailwindcss.com) + [shadcn/ui](https://ui.shadcn.com) (new-york, Radix, lucide icons) – components in `src/components/ui`
- [Supabase](https://supabase.com) – auth, Postgres with row level security, receipt storage, realtime (`supabase/migrations`)
- [TanStack Query](https://tanstack.com/query) for all server state (`src/lib/queries.ts`, central `qk` query keys); realtime events invalidate queries
- [Zustand](https://zustand.docs.pmnd.rs) for client state: language (`src/lib/store.ts`) and auth session (`src/lib/auth.ts`)
- [i18next](https://www.i18next.com) + react-i18next – `src/lib/i18n/{ar,en}.json`; `<html dir>` flips for Arabic and layouts use logical Tailwind classes (`ms-`, `pe-`, `start-`, `end-`)
- [Vitest](https://vitest.dev) for unit tests

## Setup

### 1. Supabase (free)

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste all of `supabase/migrations/0001_init.sql` and run it, then do the same with `0002_grants.sql`. This creates the tables, the sharing rules, the private `receipts` storage bucket and turns on live sync.
3. **Authentication → URL Configuration**: set *Site URL* to your Vercel URL (and add `http://localhost:3000` to redirect URLs for local dev).
4. **Project Settings → API**: copy the project URL and the anon / publishable key.

### 2. Run locally

```bash
cp .env.example .env.local   # paste the URL and key
npm install
npm run dev                  # http://localhost:3000
```

### 3. Deploy on Vercel (free)

Import the GitHub repo in [Vercel](https://vercel.com/new), add the two `NEXT_PUBLIC_SUPABASE_*` environment variables, and deploy.

### 4. Create your accounts

1. Both of you sign up in the app (confirm the email Supabase sends).
2. The first person taps **Create a new home**. The join code is in **Settings**.
3. The second person enters the code under **Join my family’s home**.
4. Then in Supabase **Authentication → Providers → Email**, turn off **Allow new users to sign up**, so nobody else can create an account.

### Push notifications (iPhone and Android)

Notifications go to phones that turned them on in **Settings → Notifications**: groceries your family adds, to-dos given to you or finished, to-dos due today, and warranties ending in 30, 7 and 1 days (a daily job at 8 AM Riyadh time, `vercel.json`).

1. Run `npx web-push generate-vapid-keys` once.
2. In Vercel → Project → Settings → Environment Variables, add:
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY` – the public key
   - `VAPID_PRIVATE_KEY` – the private key
   - `VAPID_SUBJECT` – `mailto:` plus your email
   - `SUPABASE_SERVICE_ROLE_KEY` – Supabase → Project Settings → API → `service_role` key (server only, never `NEXT_PUBLIC_`)
   - `CRON_SECRET` – any long random string (Vercel sends it to the daily job)
3. Redeploy.
4. On iPhone (iOS 16.4+), add the app to the Home Screen first, open it from there, then turn notifications on in Settings. Do it on each phone.

### Install on your phone

- **iPhone:** open the site in Safari → Share → *Add to Home Screen*.
- **Android:** Chrome menu → *Install app*.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests |

## Ideas for later

The data model leaves room for these: warranty expiry push notifications (iOS 16.4+ for Home Screen apps), receipt OCR, monthly spending charts, recurring grocery items, bills and subscriptions, home maintenance reminders, pantry expiry tracking.
