<div align="center">

# بيتنا · Our Home

**A shared home app for a family: groceries, shopping, spending, warranties, to-dos and chat, in Arabic and English.**

<div dir="rtl">

تطبيق بيت مشترك للعائلة: قائمة المقاضي، وضع التسوق، المشتريات والفواتير، الضمانات، المهام، والدردشة. يدعم العربية والإنجليزية، ويعمل على الآيفون والأندرويد كتطبيق ويب يُثبَّت على الشاشة الرئيسية، مع مزامنة فورية بين كل أفراد البيت.

</div>

Next.js · Supabase · Tailwind CSS · shadcn/ui · installable PWA

</div>

---

## Screenshots

| Home | Groceries | Shopping mode |
| :---: | :---: | :---: |
| <img src="docs/screenshots/home-en.webp" width="250" alt="Home screen with today's tasks and monthly spending"> | <img src="docs/screenshots/groceries-en.webp" width="250" alt="Grocery list with photos, brands and prices"> | <img src="docs/screenshots/shopping-en.webp" width="250" alt="Shopping mode grouped by aisle"> |

| Purchases | Household chat | Monthly report |
| :---: | :---: | :---: |
| <img src="docs/screenshots/purchases-en.webp" width="250" alt="Purchases with monthly total"> | <img src="docs/screenshots/chat-en.webp" width="250" alt="Household chat with a grocery approval card"> | <img src="docs/screenshots/report-en.webp" width="250" alt="Monthly spending report by category"> |

<details>
<summary><b>بالعربي (Arabic, right to left)</b></summary>

| الرئيسية | المقاضي | وضع التسوق |
| :---: | :---: | :---: |
| <img src="docs/screenshots/home-ar.webp" width="250" alt="الشاشة الرئيسية"> | <img src="docs/screenshots/groceries-ar.webp" width="250" alt="قائمة المقاضي"> | <img src="docs/screenshots/shopping-ar.webp" width="250" alt="وضع التسوق"> |

| المشتريات | دردشة البيت | التقرير الشهري |
| :---: | :---: | :---: |
| <img src="docs/screenshots/purchases-ar.webp" width="250" alt="المشتريات"> | <img src="docs/screenshots/chat-ar.webp" width="250" alt="دردشة البيت"> | <img src="docs/screenshots/report-ar.webp" width="250" alt="التقرير الشهري"> |

</details>

Screenshots use demo data (`scripts/landing-shots.mjs`).

## Features

**Groceries and shopping**
- Shared grocery list with quantities, notes, priority (urgent / normal / whenever), brands and product photos. Changes show up on every phone instantly.
- A catalog of about 300 common Saudi grocery items with Arabic and English names, search and categories.
- Shopping mode: items grouped by aisle, a progress bar, and "Finish shopping" saves the trip as a purchase so it counts toward the budget.
- Recurring groceries on custom schedules, and pantry items that run low go back on the list.
- Ticked catalog foods go into the pantry with an estimated expiry date.
- Price comparison across Saudi supermarkets (Panda, Danube, Tamimi, Al Amer and more), with a basket total per store.

**Money**
- Purchases with amount, store, category, notes and any number of receipt photos or PDFs.
- Receipt scanning that reads the store, total and line items (Gemini, or Claude as a fallback), plus barcode scanning.
- Apple Pay auto-logging through an iPhone Shortcuts automation, with automatic category by merchant.
- Money calendar: bills, subscriptions (with their logos) and daily spending on one month view.
- Monthly budget, bills and subscriptions, and a monthly report by category against last month.
- Amounts in SAR using the new Saudi riyal sign.

**Running the home**
- To-dos with assignees, due dates, priority and repeating schedules, plus a catalog of common household chores.
- Warranties with start date and 1 year, 2 years or a custom duration, with days left.
- Documents and renewals (passports, IDs, car registration) with expiry reminders.
- Maintenance tasks, pantry with expiry dates, and a weekly meal planner.
- Today card on Home with what's due, urgent, expiring and new in chat.

**Together**
- Household chat with photos, grocery approval cards ("Is this the right one?"), edit and delete.
- Web push notifications on iPhone (Home Screen app) and Android, an in-app notifications inbox, and an app icon badge.
- Several reminder times per item.
- Share messages, links and photos into the app from the share sheet; Siri and a Home Screen widget for the grocery list.

**Look and feel**
- Full Arabic (RTL) and English, switchable at any time.
- Built-in themes (Warm, Honey, Blossom, Reef, Night and more) and a theme editor for your own.
- Short tips the first time a new person opens each screen, and Home Screen steps matched to their phone, in both languages.
- Installable PWA with splash screens, offline-friendly caching and a new-version alert.
- Google sign-in or email and password; one person creates a home and the other joins with a 6-letter code.

## How it is built

[![Watch the system design video: a plan of the phones, Supabase, Vercel and outside services](docs/video/system-design-poster.webp)](docs/video/system-design.mp4)

A 3-minute narrated video (English, with captions) on how the phones, the database and the server routes work together. The written version, with every table and route, is in [docs/system-design.md](docs/system-design.md).

## Tech stack

- [Next.js](https://nextjs.org) 16 (App Router) + React 19 + TypeScript
- [Tailwind CSS v4](https://tailwindcss.com) + [shadcn/ui](https://ui.shadcn.com) (Radix, lucide icons), components in `src/components/ui`
- [Supabase](https://supabase.com): auth, Postgres with row level security, storage for receipts and photos, realtime
- [TanStack Query](https://tanstack.com/query) for server state (`src/lib/queries.ts`), with realtime events invalidating queries
- [Zustand](https://zustand.docs.pmnd.rs) for client state, [i18next](https://www.i18next.com) for translations (`src/lib/i18n/{ar,en}.json`)
- [web-push](https://github.com/web-push-libs/web-push) for notifications, a daily [Vercel Cron](https://vercel.com/docs/cron-jobs) job for reminders
- [Vitest](https://vitest.dev) for unit tests

```
src/app/            pages (one folder per screen) and API routes (src/app/api)
src/components/     screens' building blocks and shadcn/ui components
src/lib/            data hooks, i18n, prices, push, receipt scanning, helpers
supabase/migrations SQL migrations, applied in order
public/             icons, splash screens, fonts, service worker
scripts/            screenshot and splash image generators
```

## Getting started

### 1. Supabase

1. Create a free project at [supabase.com](https://supabase.com).
2. Apply the migrations in `supabase/migrations` in order. With the [Supabase CLI](https://supabase.com/docs/guides/cli):
   ```bash
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```
   Or paste each file into the SQL Editor, oldest first.
3. **Authentication → URL Configuration**: set the Site URL to your deployed URL and add `http://localhost:3000/**` to the redirect URLs.
4. Optional: **Authentication → Providers → Google** for Google sign-in.

### 2. Environment variables

Copy `.env.example` to `.env.local` and fill in what you need:

| Variable | Needed for |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Required. Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Required. Anon or publishable key (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` also works). |
| `NEXT_PUBLIC_SITE_URL` | Public https address shown in the Shortcuts, Siri and share setup screens. |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Push notifications. Generate with `npx web-push generate-vapid-keys`; the subject is a `mailto:` address. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only: the reminders job and push delivery. Never expose it to the browser. |
| `CRON_SECRET` | Protects `/api/cron/reminders`. Any long random string. |
| `GEMINI_API_KEY` (and optional `GEMINI_MODEL`) | Receipt scanning with Google Gemini (free tier). |
| `ANTHROPIC_API_KEY` | Receipt scanning with Claude, used when no Gemini key is set. |

### 3. Run locally

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # unit tests
```

### 4. Deploy on Vercel

Import the repo in [Vercel](https://vercel.com/new), add the environment variables above and deploy. `vercel.json` schedules the daily reminders job.

### Releases

Every deploy shows the in-app "New version available" toast. To also send everyone a notification, bump `version` in `package.json` and describe the change in `src/lib/releases.ts`. Once that version is live, `.github/workflows/announce-release.yml` calls `/api/version/announce`, which notifies each version only once (the daily job is the backup). If your site isn't at the address in the workflow, set the `PRODUCTION_URL` repository variable.

### 5. Set up your home

1. Everyone signs up in the app.
2. The first person taps **Create a new home**; the join code is in **Settings**.
3. The others enter the code under **Join my family’s home**.
4. On iPhone, open the site in Safari, tap Share → **Add to Home Screen**, then turn on notifications from inside the installed app.

## Note on store prices

The price comparison reads the public websites and search endpoints of Saudi supermarkets. It is meant for personal use, can break when a store changes its site, and each store's terms apply.

## License

[MIT](LICENSE)
