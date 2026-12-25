# بيتنا · Our Home: system design

This document explains how the app is built: the big picture, the database, the server pieces, and every feature with the screens, tables and code behind it. It reflects `main` as of 25/12/2026 (version 1.6.0, migrations up to `0140`, PRs up to #66).

Prefer to watch? [A 3-minute video](video/system-design.mp4) covers the main ideas.

**Contents**

1. [The big picture](#1-the-big-picture)
2. [Tech stack and folders](#2-tech-stack-and-folders)
3. [Accounts, households and security](#3-accounts-households-and-security)
4. [How data moves in the app](#4-how-data-moves-in-the-app)
5. [Server pieces (API routes and the daily job)](#5-server-pieces)
6. [Database](#6-database)
7. [Features, one by one](#7-features-one-by-one)
8. [Notifications, badge and inbox](#8-notifications-badge-and-inbox)
9. [Installable app (PWA), speed and updates](#9-installable-app-pwa-speed-and-updates)
10. [Language, direction and themes](#10-language-direction-and-themes)
11. [Outside services](#11-outside-services)
12. [Configuration, deploy and tests](#12-configuration-deploy-and-tests)

---

## 1. The big picture

The app is a **Next.js web app** installed on the phones' Home Screens as a PWA. Almost everything runs **in the browser**: the page talks straight to **Supabase** (database, sign-in, file storage, live updates). Postgres **row level security** makes sure each person only ever sees their own household's rows, so the browser can safely hold the public key.

A small set of **server routes on Vercel** handles the jobs a browser can't or shouldn't do: sending push notifications, reading receipts with AI, fetching supermarket prices, accepting data from iPhone Shortcuts and Siri, and a **daily reminders job**.

```mermaid
flowchart LR
  subgraph Phones["iPhone / Android (Home Screen PWA)"]
    UI["Next.js pages<br/>React + TanStack Query + Zustand"]
    SW["Service worker<br/>public/sw.js<br/>cache, push, share target"]
  end

  subgraph Vercel
    API["API routes<br/>src/app/api/*"]
    CRON["Vercel Cron<br/>05:00 UTC = 8 AM Riyadh"]
  end

  subgraph Supabase
    AUTH["Auth<br/>email + Google"]
    DB[("Postgres<br/>RLS per household")]
    RT["Realtime<br/>live changes + presence"]
    ST["Storage<br/>bucket: receipts"]
  end

  subgraph Outside["Outside services"]
    STORES["Store sites<br/>Panda, Danube, Tamimi, Al Amer, Ninja"]
    AI["Gemini / Claude<br/>receipt reading"]
    OFF["Open Food Facts<br/>barcodes"]
    PUSH["Apple / Google<br/>push services"]
  end

  SHORT["iPhone Shortcuts, Siri,<br/>Scriptable widget + share sheet"]

  UI <--> AUTH
  UI <--> DB
  UI <--> RT
  UI <--> ST
  UI --> API
  UI --> OFF
  SHORT --> API
  CRON --> API
  API --> DB
  API --> STORES
  API --> AI
  API --> PUSH
  PUSH --> SW
```

---

## 2. Tech stack and folders

| Layer | What is used | Where |
| --- | --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript | `src/app` |
| UI | Tailwind CSS 4, shadcn/ui (Radix + lucide icons), sonner toasts | `src/components`, `src/components/ui` |
| Server state | TanStack Query, saved to the phone (localStorage) so screens open instantly | `src/lib/*-queries.ts`, `src/components/Providers.tsx` |
| Client state | Zustand (language, theme, custom themes) | `src/lib/store.ts` |
| Translations | i18next, Arabic + English | `src/lib/i18n/ar.json`, `en.json` |
| Backend | Supabase: Auth, Postgres, Realtime, Storage | `src/lib/supabase.ts`, `supabase/migrations` |
| Push | `web-push` with VAPID keys | `src/lib/push/*` |
| AI | Google Gemini (default), Anthropic Claude (fallback) | `src/lib/receipt/*` |
| Barcodes | ZXing in the browser | `src/components/BarcodeScanner.tsx` |
| Validation | zod | receipt schema, API inputs |
| Hosting | Vercel (app + cron), Supabase free tier | `vercel.json` |
| Tests | Vitest | `src/lib/*.test.ts` |

```
src/app/              one folder per screen (page.tsx + the screen component) and API routes in src/app/api
src/components/       shared building blocks: AppShell (tabs + header), dialogs, pickers, settings panels
src/lib/              data hooks, business rules (pure, tested), prices, push, receipt, i18n, themes
supabase/migrations/  SQL migrations, applied in number order
public/               icons, splash images, fonts (riyal sign), service worker sw.js
scripts/              screenshot and splash image generators
docs/                 roadmap, screenshots, this file
```

A common pattern: business rules live in **pure files in `src/lib`** with no browser or Supabase imports (e.g. `warranty.ts`, `reminders.ts`, `today.ts`, `badge-count.ts`, `schedule.ts`), so they can be unit tested and shared between the browser and the server.

---

## 3. Accounts, households and security

### Sign-in

- **Google sign-in** or **email + password** through Supabase Auth (`src/components/AuthScreen.tsx`, `src/lib/auth.ts`).
- "Stay signed in": when off, the session is kept in `sessionStorage` and ends when the app closes (`src/lib/supabase.ts`).
- Before sign-in, visitors see a landing page (`src/components/Landing.tsx`). The privacy page (`/privacy`) is public because Google requires it.

### Households

Everything belongs to a **household**. One person creates it, the others join with a **6-letter code**.

```mermaid
sequenceDiagram
  participant A as First person
  participant W as Second person
  participant DB as Supabase
  A->>DB: sign up / Google
  A->>DB: create_household("home name", "display name")
  DB-->>A: household + 6-letter join code
  A-->>W: shares the code (Settings shows it; /join link)
  W->>DB: sign up / Google
  W->>DB: join_household(code, "display name")
  DB-->>W: same household, same data
```

- `create_household`, `join_household`, `regenerate_join_code` are Postgres functions (`0001`, `0020`).
- A user belongs to exactly **one** household (`unique (user_id)` on `members`).
- **Home admins** (`members.role` is `admin` or `member`, migration `0121`). The creator is the admin. Admins can make others admins, remove someone from the home (`set_member_role`, `remove_member`) and make a new join code. A home always keeps at least one admin. Removing someone only ends their membership: their account and everything they added stay, and their push devices, Shortcuts keys and inbox for that home are cleared.
- Screens: `HouseholdSetup.tsx`, `Onboarding.tsx`, `/join`, Settings → Home (`HomeSettings.tsx`), Account (`AccountSettings.tsx`, name + avatar photo). Settings → Home shows an Admin badge and a ⋯ menu per member for admins.

### Security model

- Every household table has `household_id` and the same RLS policy: **you can read and write a row only if `is_member(household_id)`** is true for you.
- **Personal to-dos**: a to-do or repeating to-do marked private (`is_private`) is only visible to the person who made it. This is enforced by RLS (`not is_private or created_by = auth.uid()`), not just hidden in the UI.
- Some tables are **personal** instead: `push_subscriptions`, `api_tokens`, `notifications` (only your own rows), and `chat_reads`.
- `reminder_log` has RLS with no policies, so only the server (service role) can touch it.
- **Files**: one private bucket, `receipts`. Every file path starts with the household id (`<household_id>/...`), and storage policies check `is_member` on that first folder. Receipts, warranty/document files, avatars (`/avatars`), chat photos (`/chat`), the home's chat stickers (`/stickers`) and grocery photos all live there.
- The **service role key** is only used on the server (API routes and cron). The browser uses the public anon key.
- iPhone Shortcuts, Siri and Scriptable use a **personal key** (`api_tokens`). Only its SHA-256 hash is stored; the key is shown once in Settings and can be revoked.

---

## 4. How data moves in the app

```mermaid
flowchart TB
  subgraph Browser
    C["Screen component"] --> Q["TanStack Query hook<br/>useGroceries, useTodos, ..."]
    Q -->|cache saved to localStorage| LS[(Phone storage)]
    Q -->|select / insert / update / rpc| SB["Supabase client"]
    RTC["Realtime channel<br/>household-home / household-kitchen / chat / notifications"] -->|row changed| INV["invalidate query"]
    INV --> Q
  end
  SB --> DB[(Postgres)]
  DB -->|publication supabase_realtime| RTC
```

1. A screen calls a hook (`src/lib/queries.ts`, `home-queries.ts`, `kitchen-queries.ts`, `scan-queries.ts`, `chat.ts`, `notifications.ts`).
2. The hook reads or writes Supabase directly; RLS filters to the household.
3. The query cache is **persisted** to the phone, so the app shows the last data immediately on launch, then refreshes.
4. **Live sync**: realtime channels listen for row changes on the household's tables. When the other person changes something, the matching queries refresh, so both phones stay in step within a second.
5. After some actions the browser also calls `POST /api/push/notify` so the other person gets a push (e.g. "Sara added Milk"). Grocery-added pushes are batched for 3 seconds and sent straight away when the app is hidden or closed, so iOS freezing the page can't swallow them (`src/lib/queries.ts`).
6. **Saving feedback**: buttons have a `loading` state that blocks double taps, a small "Saving…" pill shows while any change is still on its way (`SavingIndicator.tsx`, `src/lib/pending.ts`), and new or changing grocery and to-do rows show a spinner.

**Realtime is on for:** members, grocery_items, purchases, warranties, todos, budgets, bills, maintenance_tasks, recurring_groceries, pantry_items, meals, meal_plan, documents, chat_messages, chat_reads, chat_stickers, recurring_todos, notifications (plus Supabase **presence** for "who is shopping now" and "who is typing" in chat; these use no table).

---

## 5. Server pieces

All in `src/app/api` (plus `src/app/share-target`). Each route checks who is calling.

| Route | Who calls it | Auth | What it does |
| --- | --- | --- | --- |
| `GET /api/cron/reminders` | Vercel Cron, daily 05:00 UTC | `Bearer CRON_SECRET` | Adds due recurring groceries and to-dos, then sends reminders (see below) |
| `POST /api/push/notify` | The app after an action | Supabase access token | Pushes household events: grocery added, to-do assigned/done, shopping started, chat message, chat approval, chat call (rings repeatedly, `src/lib/push/call.ts`), test |
| `POST /api/scan/receipt` | Purchase dialog | Supabase access token | Sends the receipt image/PDF to Gemini (or Claude), returns store, date, total, line items |
| `GET /api/prices` | Compare screen | none (public data) | Live search across supermarkets, or reads one Tamimi product link |
| `POST /api/shortcut/purchase` | iPhone Wallet automation (Apple Pay) | personal key | Logs a purchase via `ingest_purchase` (duplicates ignored) |
| `GET/POST /api/shortcut/grocery` | Siri, Scriptable widget | personal key | Lists the grocery list / adds items by voice |
| `POST /api/shortcut/share` | Scriptable share-sheet script | personal key | Adds shared text/photos as groceries, a to-do, a document or chat stickers |
| `POST /share-target` | Android/desktop share sheet (fallback) | session | Receives shared text when the service worker isn't running |
| `GET /api/version` | Open copies of the app, release workflow | none | Returns the deploy id and app version, so the app can offer "new version, reload" |
| `POST /api/version/announce` | GitHub workflow `announce-release.yml`, daily job as backup | none (fixed text, once per version) | Sends everyone a "what's new" push and inbox note when a new version goes live |

### The daily job (`/api/cron/reminders`)

```mermaid
flowchart TD
  T["08:00 Riyadh, Vercel Cron"] --> R1["restock_all_recurring_groceries()"]
  R1 --> R2["restock_all_recurring_todos()"]
  R2 --> READ["Read items due within the longest reminder window:<br/>warranties, todos, bills, maintenance, documents, pantry"]
  READ --> CHECK{"days left is one of<br/>the item's remind_offsets?"}
  CHECK -- no --> SKIP[skip]
  CHECK -- yes --> CLAIM{"claim key in reminder_log<br/>(sent already today?)"}
  CLAIM -- already --> SKIP
  CLAIM -- new --> SEND["notify(): save to notifications inbox<br/>+ web push to each device<br/>(with app badge number, in the device's language)"]
```

- Each item has its own list of lead times (`remind_offsets`, e.g. 30, 7 and 1 days before). Overdue to-dos remind every morning.
- `reminder_log` keys like `warranty:<id>:<end_date>:<days>` stop the same reminder going out twice.
- To-dos go only to the assignee (or everyone when unassigned) and are grouped into one push per person. Private to-dos only ever remind their owner.
- At the end, the job announces a new app version if the release workflow hasn't already.
- Per-device switches decide which kinds a phone receives (`notify_groceries`, `notify_todos`, `notify_warranties`, `notify_home`, `notify_chat`).

---

## 6. Database

Postgres on Supabase: 25 tables, built by 28 migration files in `supabase/migrations`, applied in order (numbers were reserved in blocks per feature, so there are gaps).

### 6.1 Relationship diagram

```mermaid
erDiagram
  households ||--o{ members : has
  households ||--o{ grocery_items : has
  households ||--o{ purchases : has
  households ||--o{ warranties : has
  households ||--o{ todos : has
  households ||--o{ documents : has
  households ||--o{ bills : has
  households ||--o{ budgets : has
  households ||--o{ maintenance_tasks : has
  households ||--o{ recurring_groceries : has
  households ||--o{ recurring_todos : has
  households ||--o{ pantry_items : has
  households ||--o{ meals : has
  households ||--o{ meal_plan : has
  households ||--o{ product_barcodes : has
  households ||--o{ chat_messages : has
  households ||--o{ chat_reads : has
  households ||--o{ chat_stickers : has
  households ||--o{ push_subscriptions : has
  households ||--o{ api_tokens : has
  households ||--o{ notifications : has

  purchases ||--o{ purchase_items : "line items"
  purchases ||--o{ attachments : "receipt files"
  purchases ||--o{ warranties : "bought in"
  warranties ||--o{ attachments : files
  documents ||--o{ attachments : files
  meals ||--o{ meal_plan : "planned as"
  grocery_items ||--o| pantry_items : "bought into"
  grocery_items ||--o{ chat_messages : "asked about"
  todos ||--o{ chat_messages : "talked about"

  households {
    uuid id PK
    text name
    text join_code UK
    text currency
    smallint month_start_day
  }
  members {
    uuid household_id PK
    uuid user_id PK
    text display_name
    text avatar_path
    text role
  }
  grocery_items {
    uuid id PK
    text name
    numeric quantity
    numeric price
    smallint priority
    text brand
    text photo_path
    bool checked
    timestamptz archived_at
  }
  purchases {
    uuid id PK
    text title
    text store
    date purchased_on
    numeric amount
    text category
    text source
    text external_ref
  }
  warranties {
    uuid id PK
    text product
    date start_date
    int duration_months
    date end_date
    int_array remind_offsets
  }
  todos {
    uuid id PK
    text title
    date due_date
    uuid assignee
    smallint priority
    bool done
    bool is_private
  }
  chat_messages {
    uuid id PK
    uuid sender
    text body
    text image_path
    text sticker
    text call_status
    bool needs_approval
    text approval
  }
```

`users` here means Supabase's built-in `auth.users`; `added_by`, `created_by`, `assignee`, `sender` etc. point at it.

### 6.2 Tables

**Core**

| Table | Purpose | Key columns |
| --- | --- | --- |
| `households` | One home | `name`, `join_code` (6 letters, unique), `currency` (SAR), `month_start_day` (salary day, 1 to 31) |
| `members` | Who is in which home | `household_id`, `user_id` (one home per user), `display_name`, `avatar_path`, `role` (admin/member) |

**Groceries and shopping**

| Table | Purpose | Key columns |
| --- | --- | --- |
| `grocery_items` | The shared list | `name` (any language), `quantity`, `unit`, `category`, `note`, `priority` (0 whenever, 1 normal, 2 urgent), `price`, `brand`, `photo_path`, `checked`/`checked_by`/`checked_at`, `archived_at` (bought items are hidden, not deleted, so History keeps them) |
| `recurring_groceries` | Items that come back on a schedule | `name`, `quantity`, `every_days`, `next_on`, `active` |
| `product_barcodes` | Barcodes this home has named | `barcode` + `household_id` (PK), `name`, `brand` |

**Money**

| Table | Purpose | Key columns |
| --- | --- | --- |
| `purchases` | Every spend | `title`, `store`, `purchased_on`, `amount`, `category`, `notes`, `source` (`manual`, `apple_pay`, ...), `external_ref` (unique per home, stops duplicate Apple Pay logs), `location_name`, `latitude`, `longitude` |
| `purchase_items` | Receipt line items | `purchase_id`, `position`, `name`, `quantity`, `unit_price`, `total` |
| `attachments` | Files on a purchase, warranty or document | `purchase_id` / `warranty_id` / `document_id`, `storage_path`, `file_name`, `mime_type` |
| `budgets` | Monthly budget, total or per category | `category` (null = whole month), `monthly_amount` |
| `bills` | Bills and subscriptions | `name`, `provider`, `amount` (null if it varies), `cycle` (weekly/monthly/quarterly/yearly/once), `next_due`, `last_paid`, `active`, `remind_offsets` |

**Running the home**

| Table | Purpose | Key columns |
| --- | --- | --- |
| `todos` | To-dos | `title`, `notes`, `due_date`, `assignee` (null = anyone), `priority`, `done`/`done_by`/`done_at`, `is_private`, `remind_offsets` |
| `recurring_todos` | Repeating chores | `title`, `assignee`, `priority`, `every_days`, `next_on`, `active`, `is_private` |
| `warranties` | Warranties | `product`, `brand`, `serial_number`, `start_date`, `duration_months` (12/24/custom), `end_date` (always stored), `provider`, `purchase_id`, `remind_offsets` |
| `documents` | IDs, passports, car papers, insurance, contracts | `title`, `kind`, `holder`, `number`, `issue_date`, `expiry_date`, `remind_offsets` |
| `maintenance_tasks` | Home upkeep (AC filter, car service) | `title`, `area`, `every_count` + `every_unit` (day/week/month/year), `last_done`, `next_due`, `remind_offsets` |
| `pantry_items` | What's in the fridge, freezer, cupboard | `name`, `quantity`, `unit`, `location`, `expires_on`, `auto_list` + `low_at` (running low → back on list), `grocery_item_id` (came from a ticked grocery), `remind_offsets` |
| `meals` | Home recipes | `name`, `emoji`, `ingredients` (JSON), `notes` |
| `meal_plan` | Weekly plan | `day`, `slot` (breakfast/lunch/dinner), `dish_key` (built-in dish) or `meal_id` |

**Together**

| Table | Purpose | Key columns |
| --- | --- | --- |
| `chat_messages` | Household chat | `sender`, `body`, `image_path`, `grocery_id`/`todo_id` + `ref_label` (linked item), `needs_approval` + `approval` (approved/rejected), `sticker` (built-in `b:<id>` or a file path), `call_status` (ringing/answered/declined/missed), `edited_at`, `deleted_at` |
| `chat_stickers` | The home's own sticker pack, shared by everyone | `image_path` (`<household>/stickers/...`), `created_by` |
| `chat_reads` | Where each person stopped reading | `household_id`, `user_id`, `last_read_at` |
| `notifications` | Personal inbox (bell) | `user_id`, `kind`, `title_ar/en`, `body_ar/en`, `url`, `read_at` |
| `push_subscriptions` | Each phone that allowed notifications | `endpoint`, keys, `locale`, `notify_*` switches |
| `api_tokens` | Personal keys for Shortcuts/Siri/Scriptable | `token_hash`, `name`, `last_used_at`, `revoked_at` |
| `reminder_log` | Which reminders were already sent | `key`, `sent_at` (server only) |

### 6.3 Database functions and triggers

| Function | Called by | Does |
| --- | --- | --- |
| `is_member(h)` | every RLS policy | True when the signed-in user belongs to home `h` |
| `create_household`, `join_household`, `regenerate_join_code` | setup screens, Settings | Make / join a home (the creator becomes admin), new join code (admins only) |
| `is_admin(h)`, `set_member_role(user, role)`, `remove_member(user)` | Settings → Home | Admin checks, make admin/member (never the last admin), remove someone from the home |
| `save_push_subscription(...)` | Notification settings | Saves this phone's push address under the user's home |
| `parse_amount(text)` | `ingest_purchase` | Reads amounts like "٢٣٫٥٠ ر.س" or "1,234.50" |
| `merchant_category(text)` | `ingest_purchase` | Guesses the category from the merchant (Panda → Groceries, Jarir → Electronics, Albaik → Food, Aldrees → Fuel, Nahdi → Pharmacy) |
| `ingest_purchase(token, amount, merchant, ...)` | `/api/shortcut/purchase` | Checks the personal key, logs an Apple Pay purchase once (dedupe by amount + merchant + minute) |
| `token_owner`, `shortcut_household` | shortcut routes | Turn a personal key into a user / home |
| `shortcut_add_groceries`, `shortcut_list_groceries` | `/api/shortcut/grocery` | Siri and widget list access |
| `shortcut_add_todo`, `shortcut_add_document` | `/api/shortcut/share` | Share-sheet inbox |
| `restock_household_groceries(h)` (+ `restock_recurring_groceries()`, `restock_all_recurring_groceries()`) | app on open, daily job | Puts due recurring items on the list unless already there, moves `next_on` forward |
| `restock_household_todos(h)` (+ `restock_recurring_todos()`, `restock_all_recurring_todos()`) | app on open, daily job | Same for repeating chores, keeping private ones private |
| `answer_chat_approval(message, verdict)` | Chat approval card | The *other* person approves or rejects "is this the right one?" |
| `edit_chat_message`, `delete_chat_message` | Chat | Only the sender can edit or delete for everyone |
| `end_chat_call(message, result)` | Chat calls | Ends a ringing call: the caller can only hang up, the other person answers or says "later", the first answer wins, and after 60 s it counts as missed |
| `shortcut_add_stickers(token, paths)` | `/api/shortcut/share` | Adds stickers from the iPhone share sheet |
| trigger `chat_reads_clear_notifications` | reading the chat | Marks chat notifications in the inbox as read |
| trigger `notifications_chat_already_read` | new inbox row | Saves a chat notification as read if the chat was already open |

### 6.4 Migration history

| File | Adds |
| --- | --- |
| `0001_init` | households, members, grocery_items, purchases, attachments, warranties, RLS, `receipts` bucket |
| `0002_grants` | table grants for signed-in users |
| `0003_grocery_price` | price on grocery items |
| `0005_grocery_history` | `archived_at` (hide bought items, keep history) |
| `0006_apple_pay_ingest` | api_tokens, Apple Pay ingest, merchant categories, location on purchases |
| `0007_todos_and_push` | todos, push_subscriptions, reminder_log |
| `0020_account` | avatars, new join code |
| `0021_home_management` | budgets, bills, maintenance_tasks, recurring_groceries |
| `0022_home_reminders` | `notify_home` switch |
| `0040_grocery_priority` | grocery priority |
| `0045_receipt_items_and_barcodes` | purchase_items, product_barcodes |
| `0050_pantry_and_meals` | pantry_items, meals, meal_plan |
| `0055_shortcut_groceries` | Siri / widget functions |
| `0060_documents` | documents (+ attachments link) |
| `0070_grocery_brand_photo` | brand and photo on grocery items |
| `0075_chat` | chat_messages, chat_reads, approvals, `notify_chat` |
| `0076_chat_edit_delete` | edit and delete chat messages |
| `0085_reminder_offsets` | `remind_offsets` on six tables |
| `0090_recurring_and_running_low` | restock functions, pantry `auto_list` / `low_at` |
| `0095_shortcut_share` | share-sheet functions |
| `0100_pantry_from_groceries` | pantry ↔ grocery link |
| `0105_recurring_todos` | recurring_todos + restock |
| `0110_notifications` | notifications inbox + chat read triggers |
| `0120_private_todos` | `is_private` on to-dos and repeating to-dos, owner-only RLS |
| `0121_household_admin` | `members.role`, admin functions, admin-only join codes |
| `0130_chat_stickers` | chat stickers: `chat_messages.sticker`, `chat_stickers` table |
| `0135_chat_calls` | chat attention calls: `call_status`, `end_chat_call` |
| `0140_month_start_day` | `households.month_start_day` (salary day) |

---

## 7. Features, one by one

Bottom tabs: **Home · Groceries · To-dos · Purchases · More** (`src/components/AppShell.tsx`). The header has the **chat** and **notifications** buttons. More is grouped into Kitchen, Money, Home and App sections (`src/app/more/more.tsx`).

### Home (`/home`)
- **Today card**: one list of what needs attention now: overdue/due to-dos, urgent groceries, bills due, expiring warranties/documents/pantry, unread chat. Built from the same rules as the app icon badge, so both always agree (`src/lib/today.ts`, `badge-count.ts`, `TodayCard.tsx`).
- This month's spending against the budget.
- Shopping banner when someone is in the store (`ShoppingBanner.tsx`).

### Groceries (`/groceries`)
- Shared list, live on both phones. Each row: name (Arabic or English), quantity stepper, note, **priority** (urgent first), **price**, **brand**, **photo** (`GroceryRow.tsx`, `Priority.tsx`, `QtyStepper.tsx`).
- ⋯ menu to edit, swipe to delete. Long names are cut with "…". Each row shows who added it and when ("Added by Sara · Today, 8:04 PM"); a new item shows as a dashed "Adding…" row until it's saved.
- **Common items catalog**: ~300 Saudi grocery items in 19 categories, Arabic + English names, aliases (ماي/موية → water), emoji pictures, typical SAR price (`src/lib/grocery-catalog.ts`, `catalog-emoji.ts`, `CommonItemsSheet.tsx`, `GrocerySuggestions.tsx`).
- Ticking an item asks for the price; **Clear bought items** archives them. If prices were entered, **Finish shopping** saves the trip as one Groceries purchase so it counts toward the budget (`FinishShoppingDialog.tsx`). Unpriced items get the catalog price as an estimate.
- Ticked **catalog foods go to the pantry** with an estimated expiry (milk ~7 days, rice months...); unticking removes them again (`src/lib/kitchen.ts`, `pantry_items.grocery_item_id`).
- Pushes "X added Milk, Eggs" to the other person.

### Shopping mode (`/shopping`)
- The list grouped **by aisle** (produce, dairy, bakery...) with a progress bar (`src/lib/shopping.ts`, `AISLE_ORDER`).
- Shows who else is shopping right now (realtime presence, `shopping-presence.ts`), and pushes "X started shopping" (at most once per 30 min).

### Recurring groceries (`/recurring`)
- Items that come back every N days (`recurring_groceries`). Added when the app opens or by the 8 AM job, never doubled if already on the list (`src/lib/schedule.ts`, `RepeatPicker.tsx`).
- **Running low**: pantry items with `auto_list` go back on the list when the quantity drops to `low_at` (`src/lib/restock.ts`).

### Price comparison (`/compare`)
- Pick list items (all or some) and see each store's price and a **basket total per store**.
- **Search anything**: a box at the top of Compare (also shown when the list is empty) searches any product across all live stores, sorted cheapest first or by best match, with a store filter, a link to the product and "add to list" (`src/app/compare/free-search.tsx`).
- **Live** stores: Panda, Danube, Tamimi, Al Amer (Al Ahsa) and Ninja. **Links only**: Amazon and noon open the same search in their own site or app, because they block servers from reading prices. **Typed price / flyers**: Carrefour, LuLu, Othaim, Al Mazraa (their sites block servers or have no web shop).
- Server side: `src/lib/prices/server.ts` calls one parser per store (`panda.ts`, `danube.ts`, `tamimi.ts`, `alamer.ts`, `ninja.ts`, ...; Ninja's search page carries its results as `searchedProducts`, with prices in halalas); `match.ts` ranks results and drops look-alikes (eggs ≠ chocolate eggs); the chosen product per item is remembered on the device (`client.ts`, `compare.ts`).

### To-dos (`/todos`)
- Title, notes, **assignee** (anyone or a person), **due date**, **priority**, reminder times. Sorted by priority, then due date (`src/lib/todos.ts`, `todo-sort.ts`).
- **Who can see it**: Household or **Only me** (`TodoVisibility.tsx`). Personal to-dos have a lock, their own tab, stay out of the chat picker and send no pushes to others.
- Pushes when a to-do is assigned to you or someone finishes one.
- **Repeating to-dos** (`/todos/repeating`, `recurring_todos`) and a catalog of **55 common household chores** like watering plants or cleaning the AC filter (`src/lib/task-catalog.ts`, `CommonTasksSheet.tsx`).

### Purchases (`/purchases`)
- Amount, store, date, category, notes, any number of receipt photos/PDFs (`Attachments.tsx`, `src/lib/categories.ts`).
- **Receipt scanning**: take a photo → `/api/scan/receipt` → store, date, total and line items filled in (`ReceiptItems.tsx`, `src/lib/receipt/*`). Gemini first with time-boxed retries and a lighter fallback model, Claude if no Gemini key.
- **Barcode scanning**: camera reads the barcode; the name comes from the home's saved barcodes, else Open Food Facts; you can save a name for next time (`BarcodeScanner.tsx`, `product_barcodes`).
- **Apple Pay auto-log**: an iPhone Shortcuts Wallet automation posts each Apple Pay payment (amount, merchant, card, optional location) with your personal key. The category is guessed from the merchant (`ApplePaySettings.tsx`, `ingest_purchase`).
- Monthly total at the top. Amounts use the new **Saudi riyal sign** (U+20C1, with a bundled font).

### Budgets (`/budgets`) and Bills (`/bills`)
- A monthly budget for the whole home and/or per category, compared with this month's purchases.
- Bills and subscriptions with a cycle, next due date and reminders; marking one paid moves it to the next cycle and can log it as a purchase.
- Known subscriptions and home bills get their logo, emoji or first letter (`src/lib/brands.ts`, `brand-paths.ts`, `BrandTile.tsx`) and are quick picks in the new-bill dialog (`BillDialogs.tsx`).

### Spending months and the salary day
- A home can start its spending month on its salary day (`households.month_start_day`, 1 to 31, default 1; 29 to 31 fall on the last day of shorter months). Every monthly total uses it: Home, purchases, budgets, the report, history and the money calendar.
- The rules live in `src/lib/month.ts`. A month is named by the calendar month it starts in, so with 27 the key `2026-12` runs from 27 December to 26 January. The picker is `MonthStart.tsx`, shown on the calendar, Budgets and Settings.

### Money calendar (`/calendar`)
- Opened from More, Home and Bills. One month view of bills due, bills paid and daily spending, with the month total split into spent and still to pay (bills with no fixed amount are counted separately). Filter by bills or spending; mark a bill paid, edit it, or add one on the tapped day (`src/app/calendar/calendar.tsx`).
- Days are tinted by how much was spent; tap a day for its details, swipe or use the arrows to change month. `?day=YYYY-MM-DD` opens a day.
- Nothing extra is stored: future bill dates are worked out from `next_due` and `cycle`, and paid ones come from purchases with source `bill` (`src/lib/money-calendar.ts`). Unpaid bills from earlier months are carried into the current month's total.

### Monthly report (`/report`)
- Spending by category for a month, against last month (percent change) and budgets (`src/lib/report.ts`).

### History (`/history`)
- Bought groceries and purchases over time with filters (this month, last month, 3 months, year, custom) and grouped by month (`src/lib/history.ts`). Export to CSV from More (`ExportDialog.tsx`, `src/lib/csv.ts`).

### Warranties (`/warranties`)
- Product, brand, serial, provider, start date and **1 year / 2 years / custom** duration; the end date is computed and stored. Shows days left, attach the receipt (`src/lib/warranty.ts`). Reminders default to 30, 7 and 1 days before.

### Documents (`/documents`)
- Passports, national ID, iqama, driving licence, car registration and insurance, health insurance, contracts. Holder, number, issue/expiry date, files, expiry reminders (`src/lib/documents.ts`).

### Maintenance (`/maintenance`)
- Repeating home upkeep ("every 3 months"), with last done and next due; marking done schedules the next one.

### Pantry (`/pantry`) and Meals (`/meals`)
- Pantry by location (fridge, freezer, cupboard) with expiry colours (fresh, soon, expired) and reminders (`expiryState` in `src/lib/kitchen.ts`).
- Weekly meal planner (breakfast/lunch/dinner) with built-in Saudi dishes and your own recipes; missing ingredients can go straight to the grocery list (`src/lib/kitchen.ts`, `kitchen-queries.ts`).

### Household chat (`/chat`)
- Live chat with photos, "is typing", read state, edit, delete for everyone / for me, copy (`src/lib/chat.ts`).
- **Approval cards**: send a grocery item or photo asking "Is this the right one?"; the other person taps approve or reject (`answer_chat_approval`).
- **Stickers** like WhatsApp: a tray with Recent and **Home stickers**, one pack shared by the whole home. Add them from photos (WebP stays animated, others become 512px PNG with transparency), a WhatsApp chat export .zip, paste, "Save as sticker" on a chat photo, or the iPhone share sheet (`src/app/chat/stickers.tsx`, `src/lib/stickers.ts`, `sticker-packs.ts`).
- **Attention calls**: a phone button rings the other person (no voice or video). With the app open, a full-screen ring with sound on any page (`CallLayer.tsx`, `src/lib/ringtone.ts`, `src/lib/calls.ts`); with it closed, the notification repeats every 5 seconds for up to 40 seconds, then "Missed call". Each call stays in the chat as answered, later or missed.
- Unread count on the chat button and in the app icon badge; push to the other person.

### Search (`/search`)
- One search box over the grocery list and bought history, purchases, warranties, bills, maintenance and documents, Arabic-aware (ignores diacritics and letter forms) (`src/lib/search.ts`).

### Share into the app (`/share`)
- Paste or share WhatsApp messages, links, photos: lines become grocery items (bullets and "[date] Name:" stripped), or open a new to-do or document with the text filled in (`src/lib/share.ts`).
- Android/desktop: the PWA is a real share target. iPhone: a Scriptable script runs from the share sheet and posts to `/api/shortcut/share` (`ShareSettings.tsx`).

### Siri and Home Screen widget
- "Hey Siri, add milk" through a Shortcut calling `/api/shortcut/grocery`; a Scriptable widget shows the list on the Home Screen (iOS doesn't allow native widgets for web apps) (`SiriWidgetSettings.tsx`).

### App guide and Home Screen steps
- **Screen tips**: the first time a new person opens a screen, it explains itself in one to three highlighted tips, in Arabic or English (`ScreenGuide.tsx` decides, `AppGuide.tsx` draws them). The tips per screen are in `src/lib/guide.ts`; highlighted parts carry a `data-guide` attribute. The screens a person has seen are kept on their account (`guides_seen` in the Supabase user metadata, `src/lib/guide-seen.ts`), so they don't repeat on another phone. The list starts when someone creates or joins a home, so earlier members see none; More → App guide starts it again, and "Turn off tips" ends it. Built on react-joyride, which only loads when there is a tip to show.
- **Install card**: until the app is installed, the top of Home and of the landing page offers adding it to the Home Screen (`InstallCard.tsx`). It shows on phone browsers, and on computers whose browser can install the app. "Not now" hides it only until the app is opened again. On Android the button opens the browser's own install window when it's offered; Safari has no such thing, so on iPhone it opens the steps.
- **Add to Home Screen steps for each phone**: the app works out the device and shows the matching steps for iOS 27, iOS 26, iOS 18, iPad, and Chrome, Samsung Internet or Firefox on Android. If the guess is wrong, you can pick another device (`src/components/InstallGuide.tsx`, detection in `src/lib/install.ts`). From iOS 26, Safari reports a frozen iOS version, so the version is read from Safari's own version number; on Android it comes from Chrome's client hints. The recognized phone and version are shown. On Android, the browser's one-tap install prompt is used when it's offered (`src/lib/install-prompt.ts`). The steps show from the card on Home, on the landing page and near the top of Settings.

### Settings (`/settings`)
- Account (name, avatar, password), Add to Home Screen steps (just under Account), Home (name, join code, members, admins, salary day), language, theme + theme editor, notifications per device, Apple Pay key, Siri/widget, share setup, stay signed in. App version shown in More.

---

## 8. Notifications, badge and inbox

```mermaid
flowchart LR
  EVT["Something happens<br/>(app action or daily job)"] --> N["notify()<br/>src/lib/push/notify.ts"]
  N --> INBOX[("notifications table<br/>per person, ar + en text")]
  N --> SUBS["push_subscriptions<br/>filtered by notify_* switch"]
  SUBS --> WP["web-push (VAPID)"] --> SWP["sw.js 'push' event<br/>show notification + set icon badge"]
  INBOX --> BELL["Bell + /notifications<br/>(live via realtime)"]
```

- **Push** works on Android and on iPhone when the app is added to the Home Screen (iOS 16.4+). Texts come in the phone's language (`src/lib/push/messages.ts`).
- **App icon badge** = everything needing attention + unread chat, sent with each push and updated in the app (`src/lib/push/badge.ts`, `src/lib/badge-count.ts`, `src/lib/app-badge.ts`, `use-reminder-badge.ts`).
- **Reminder times** per item: pick several lead times (on the day, 1, 3, 7, 30 days before...) (`RemindPicker.tsx`, `src/lib/reminders.ts`).
- **New version notes**: when the version in `package.json` changes, everyone gets one "what's new" push in their language (`src/lib/releases.ts`, `src/lib/push/release.ts`, logged in `reminder_log` so it's sent once).
- **Inbox**: every push is also saved as a notification you can read later; reading the chat clears chat notifications automatically (triggers in `0110`).

---

## 9. Installable app (PWA), speed and updates

- `src/app/manifest.ts` describes the app (name بيتنا, icons, share target); `public/` holds icons and **splash images** for every iPhone size.
- **Service worker** (`public/sw.js`):
  - pages: served from the saved copy at once and refreshed in the background for next time (network when nothing is saved yet);
  - static files: cache first;
  - API and Supabase data: always network (data caching is done by TanStack Query);
  - receives **push** and **notification clicks** (opens the right screen);
  - keeps **shared files** in a `share-inbox` cache and opens `/share`.
- **Fast launch**: the saved query cache and saved session mean the app shows data right away instead of a loading shimmer; a launch screen covers the first paint.
- **Update alert**: the app polls `/api/version`; when a new deploy is live it offers to reload (`UpdateNotice.tsx`). A release push also clears the saved pages so the next open loads the new version.

---

## 10. Language, direction and themes

- **Arabic (RTL) and English**, switch any time; all text in `src/lib/i18n/ar.json` and `en.json`. The page `dir` flips; layouts use logical (start/end) spacing. Dates show as **dd/mm/yyyy** everywhere (`src/lib/dates.ts`, `format.ts`). Inputs are at least 16px so iPhone doesn't zoom.
- **Themes** (per device, `src/lib/themes.ts`, `ThemeDecor.tsx`): Warm (default), Beagle, Honey, Blossom, Reef, Night (dark), plus a **theme editor** to make your own colours (`ThemeEditor.tsx`, `theme-colors.ts`, contrast checked).

---

## 11. Outside services

| Service | Used for | Notes |
| --- | --- | --- |
| Supabase | Auth, database, storage, realtime | Free tier, project linked from the developer PC for migrations |
| Vercel | Hosting, API routes, daily cron | Free tier; API routes time out at 60 s |
| Google OAuth | Google sign-in | Google Cloud OAuth client, published to all users |
| Google Gemini | Receipt reading | `GEMINI_API_KEY`, free tier, fallback model when busy |
| Anthropic Claude | Receipt reading fallback | `ANTHROPIC_API_KEY`, used only when no Gemini key |
| Open Food Facts | Barcode → product name | Called from the browser |
| Panda, Danube, Tamimi, Al Amer, Ninja | Live prices | Public web pages / search endpoints; can break when a store changes its site |
| Apple / Google push services | Delivering web push | Through the `web-push` library |
| iPhone Shortcuts, Scriptable | Apple Pay log, Siri, widget, share sheet | Use the personal key from Settings |

---

## 12. Configuration, deploy and tests

**Environment variables** (Vercel → Settings → Environment Variables):

| Variable | For |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Required, browser access to Supabase |
| `NEXT_PUBLIC_SITE_URL` | Address shown in the Shortcuts / Siri / share setup screens |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Push notifications |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only: push, cron, receipt auth, shortcut uploads |
| `CRON_SECRET` | Protects the daily job |
| `GEMINI_API_KEY` (+ `GEMINI_MODEL`), `ANTHROPIC_API_KEY` | Receipt scanning |

**Deploy flow**

```mermaid
flowchart LR
  BR["feature branch"] --> PR["Pull request<br/>Vercel preview deploy"] --> M["squash-merge to main"] --> PROD["Vercel production"]
  MIG["new file in supabase/migrations"] --> PUSHDB["npx supabase db push --remote<br/>(from the developer PC)"] --> DB[(Supabase)]
```

When a merge changes the version in `package.json`, the GitHub workflow `.github/workflows/announce-release.yml` waits for that version to be live and calls `/api/version/announce`.

Database changes are not applied by Vercel: each new migration is pushed with the Supabase CLI.

**Tests**: `npm test` runs Vitest over the pure rules in `src/lib` (warranty dates, reminders, badge count, Today card, schedules, priority, search, share parsing, CSV, receipt schema, price matching, report, history, theme colours, stickers, chat calls, release notes, and more).
