# Roadmap: next enhancements

Planned 2026-12-17. Built on the `claude/project-thread-exyp0e` branch (draft PR to `main`),
in batches. Items owned by other work streams are listed at the end so nothing is built twice.

Legend: **P1** build now, **P2** build next, **P3** later / needs an outside service.

## Batch 1: Sign in, sign up and account (P1)

| # | Item | Notes |
|---|------|-------|
| 1.1 | Redesigned bilingual welcome screen | Sign in / Create account tabs, show-password eye, password strength hint, clear Arabic and English error messages instead of raw Supabase errors |
| 1.2 | ~~Email code sign-in~~ | Dropped: it needs custom Supabase email templates, which Abdullah doesn't want. Google is the main sign-in instead |
| 1.3 | Forgot password and reset | Emails a reset link (Supabase's default template), then set a new password inside the app |
| 1.4 | Sign in with Google | The main button on the welcome screen. Needs a Google OAuth client added in Supabase Auth → Providers |
| 1.5 | Stay signed in (remember me) | On by default. Off keeps the session only until the app is closed |
| 1.6 | Profile | Name and avatar (photo upload or initials), shown next to "added by" |
| 1.7 | Account settings | Change password, change email, sign out everywhere |
| 1.8 | Invite link | Share a `/join/CODE` link with the share sheet; opening it pre-fills the code. Members list shows avatars; the home creator can rename the home and regenerate the code |
| 1.9 | Sign in with Apple | **P3**: needs a paid Apple Developer account and a Services ID |

## Batch 2: Feel and polish (P1)

| # | Item | Notes |
|---|------|-------|
| 2.1 | Auto light / dark | New "Auto" theme choice that follows the phone (Warm by day, Night by night) |
| 2.2 | Skeleton loading | Lists show shaped placeholders instead of a spinner |
| 2.3 | Toasts and undo | "Deleted · Undo" after deletes; success toasts after saves |
| 2.4 | Haptic-feel taps | Short vibration on Android plus press animations on buttons and checkboxes (iPhone web apps can't vibrate) |
| 2.5 | Offline cache | Last loaded data is kept on the phone, so lists open instantly and work read-only without signal |
| 2.6 | App guide | A step-by-step tour of the real screens after creating or joining a home, and any time from More |
| 2.7 | Friendlier empty states | Each empty page explains what it's for with one action button |

## Batch 3: Money (P1)

| # | Item | Notes |
|---|------|-------|
| 3.1 | Home dashboard (new first tab) | This month's spending vs last month, by category and by store, upcoming bills, warranties ending soon, grocery list count |
| 3.2 | Monthly budgets | A budget per category (and an overall one) with progress bars; turns amber at 80% and red over 100% |
| 3.3 | Export | Purchases, groceries history, warranties, bills as CSV (opens in Excel/Numbers with Arabic intact) |
| 3.4 | Global search | One search box across groceries, purchases, warranties, bills and maintenance |

## Batch 4: Running the home (P2)

| # | Item | Notes |
|---|------|-------|
| 4.1 | Bills and subscriptions | Electricity (SEC), water (NWC), internet, phone, Netflix, etc. Amount, cycle (monthly / quarterly / yearly), next due date, "Mark paid" logs a purchase and moves the date forward |
| 4.2 | Home maintenance | AC filter cleaning, water filter, pest control, car service. Every N days/months, last done, next due, "Done today" |
| 4.3 | Recurring grocery items | Mark an item as "every week" or "every 2 weeks"; it comes back on the list by itself |
| 4.4 | Pantry and expiry | Items at home with an expiry date; "use soon" list. **P3** |

## Batch 5: Needs an outside service (P3)

| # | Item | Notes |
|---|------|-------|
| 5.1 | Receipt OCR | Read the total, store and date from a receipt photo. Options: on-device Tesseract (free, slow, weak on Arabic) or a vision API (better, small cost) |
| 5.2 | Reminders by push | Warranty reminders are built in the push notifications work (daily cron). Bills due in 3 days and maintenance due get added to that same cron once it is on `main` |
| 5.3 | Sign in with Apple | See 1.9 |

## Navigation after these changes

Bottom bar: **Home** (dashboard) · **Groceries** · **To-do** · **Purchases** · **More**.
More holds Warranties, Bills, Maintenance, Budgets, History, Search, Export and Settings.

## Owned elsewhere (not built here)

- Grocery list UI, riyal symbol, Apple Pay settings: the main app work stream.
- Store catalog, product search matching, Compare screen: the price comparison work stream.
- Web Push, service worker push handling, the To-do tab: the push notifications work stream.

## Database changes

New migrations use numbers 0020–0039. They only add tables and columns, so the live app keeps
working before and after they run. Apply with `npx supabase db push --remote` from the PC.
