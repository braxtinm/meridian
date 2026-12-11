# Meridian — Development Plan

*A private, offline-first personal OS for iPhone, installed from the Home Screen.*

**Working name:** Meridian. A meridian is the line the sun crosses at the high point of the day. The app's visual signature is the **Day Orb**: a glass core circled by three orbit rings for **Body**, **Mind & habits** and **Money**. The rings fill as the day's goals get done.

---

## 1. Platform decision: an installable PWA

You asked for a PWA, and it fits the requirements well:

| Requirement | PWA on iOS (16.4+, Home Screen install) |
|---|---|
| Opens from the Home Screen, full screen, own icon | ✅ "Add to Home Screen". Runs standalone with no Safari UI |
| Works offline | ✅ Service worker precaches the app. All data stays on the device |
| Private, persistent storage | ✅ IndexedDB. Installed apps are exempt from Safari's 7-day data eviction. `navigator.storage.persist()` is requested too |
| Three.js / WebGL visuals | ✅ WebGL 2 is fully supported |
| Push notifications | ⚠️ Supported on iOS 16.4+ for installed PWAs only. **Reminders that fire while the app is closed need a push sender** (see §6) |
| Camera barcode scan | ✅ `getUserMedia` works in installed PWAs (with ZXing-wasm, since Safari lacks `BarcodeDetector`) |
| Haptics | ❌ Safari has no Vibration API. Visual and motion feedback is used instead |
| App Store / Apple fees | ✅ Not needed |

**Hosting:** free static hosting on **GitHub Pages** or **Cloudflare Pages**. HTTPS is required for PWAs and both provide it. The host only serves the app's code. Your data never leaves your phone.

---

## 2. Data entry: manual by design

As you asked, **there is no Apple Health or Garmin integration**. Everything is entered by hand, so logging has to be fast:

- **Steps / walking distance:** one tap on the Steps card opens a number pad. You type the number from your phone or watch.
- **Workouts:** the live logger pre-fills each set with last session's weight × reps. Usually you just tap ✓.
- **Body weight / sleep:** a single-field entry, with the last value pre-filled.
- **Food:** saved meals, recents and favorites first. Search and barcode lookup come second.
- **Spending:** the amount pad opens with the keyboard already up, and the category is remembered from last time.

Target: **any common log in ≤ 3 taps** from the Home screen through the quick-add button (+).

---

## 3. Architecture

```
meridian/
├─ index.html            app shell (safe-area aware, standalone meta)
├─ manifest.webmanifest  install metadata + icons
├─ sw.js                 service worker (Workbox via vite-plugin-pwa in Phase 1)
├─ src/
│  ├─ app/               router, layout, theme, bottom nav, FAB, sheets, toasts
│  ├─ db/                Dexie (IndexedDB) schema, migrations, repositories
│  ├─ domains/           health · habits · meds · fitness · nutrition · hydration
│  │                     wellness · calendar · finance · goals · review
│  ├─ engine/            scoring, streaks, XP/levels, insights, recurrence (RRULE)
│  ├─ three/             Day Orb, water glass, goal constellation (lazy-loaded)
│  ├─ charts/            lightweight SVG charts (line, bar, ring, heatmap)
│  └─ sync/              backup/export/import, .ics import/export, push subscription
└─ worker/               optional Cloudflare Worker for push reminders (§6)
```

- **Build:** Vite + TypeScript + **Svelte 5**. Svelte has a small runtime and fast startup, which helps battery and load time on a phone.
- **Storage:** IndexedDB through **Dexie**. Each domain has its own tables, and the schema is versioned with migrations, so updates never lose data. History is stored as **daily entries** (one row per day, per metric), which makes trends and reports cheap to compute.
- **State:** Svelte stores over Dexie live queries. The UI updates the moment a record is saved.
- **Three.js:** loaded only where it adds meaning: the Day Orb, the hydration glass, and the goals "constellation". Each scene is capped at 30 fps, pauses when off-screen or when the app is in the background, and renders one static frame when iOS *Reduce Motion* is on.
- **Charts:** hand-built SVG, so they stay themeable, accessible and tiny. No heavy chart library.

### Data model (core tables)
`settings`, `habits` + `habitLogs`, `meds` + `medSchedules` + `doseLogs`, `waterLogs`, `steps`, `bodyMetrics`, `exercises`, `routines`, `workouts` + `sets`, `foods` + `meals` + `foodLogs`, `checkins` (mood, energy, stress, motivation, sleep), `journal`, `events` (with RRULE), `reminders`, `accounts`, `transactions`, `categories`, `budgets`, `bills`/`subscriptions`, `debts`, `savingsGoals`, `goals` + `milestones`, `achievements`, `reviews`.

---

## 4. Main dashboard: layout and interaction

The order follows a mobile F-pattern: the widest, most important line at the top, then a strong left edge you scan down.

1. **Greeting + date** (top left, largest text). **Customize** and **light/dark** controls on the top right.
2. **Weather strip:** current conditions, high/low, chance of rain and **UV index** (colored by risk). Tap it for the hourly forecast.
3. **Day Orb hero:** overall completion % plus Body, Mind & habits and Money progress bars.
4. **Customizable cards** (reorder or hide, saved on the device): Next up · Medications · Hydration · Steps & workout · Spending · Habits · Mood & energy · Daily quote.
5. **Bottom nav:** Home · Health · Calendar · Finances · Progress. The quick-add **+** opens a sheet for Water, Food, Expense, Medication, Workout, Habit, Event and Steps.

Every card is actionable in place: tap to take a medication, add water, tick a habit, rate mood and energy, add an expense or update steps. The card's header link opens its full section.

---

## 5. Feature notes and integration decisions

| Area | Approach | External service? |
|---|---|---|
| Weather + UV | **Open-Meteo** API. No API key, no account, cached for offline use | Free API. Location is sent only as rounded lat/long |
| Daily quote | Curated public-domain/attributed set bundled in the app (target 366) | None |
| Food database | **Open Food Facts** (free, open) for barcodes and packaged foods; **USDA FoodData Central** (free key) for whole foods. Results are cached locally | Free APIs. Only the search term or barcode is sent |
| Barcode scan | Camera + ZXing-wasm, on-device | None |
| Apple Calendar | A PWA cannot read iOS Calendar directly. Options: **import .ics files**, **subscribe to a calendar's public .ics link** (read-only, refreshed when the app is open), and **export events as .ics** to add them to Apple Calendar | Optional |
| Push reminders | Web Push with a free Cloudflare Worker scheduler (see §6) | Optional, free tier |
| Banking | Not used. Manual tracking, as requested | None |
| Backups | Export/import of a JSON file, **optionally encrypted with a passphrase** (AES-GCM via Web Crypto). CSV export for finances. Save to Files/iCloud Drive through the share sheet | None |

---

## 6. Notifications: the one real limitation

iOS gives web apps **no local scheduled notifications**. A web app cannot say "notify me at 12:30" and then close. Reminders can only arrive while closed if a server sends a Web Push at that time.

**Plan:**
- **Tier 1 (no server):** in-app reminders. Due and missed states on the dashboard, a badge on the app icon (`setAppBadge`), and banners when the app is opened.
- **Tier 2 (recommended):** a tiny **Cloudflare Worker** (free tier) holds *only* the reminder schedule: the time, a generic title like "Medication reminder" and your push subscription. No health or finance details are sent. A cron trigger delivers the pushes, so they work when the app is closed. You need to allow notifications once, from inside the installed app.
- If you ever decide reminders must be 100% reliable with zero server, the fallback is native (a Capacitor wrapper and local notifications). The PWA codebase would carry over.

---

## 7. Gamification (mature)

- **XP** for consistency (completed days, streaks, PRs, logged reviews), not for volume.
- **Levels** use quiet names (*Foundation → Momentum → Discipline → Mastery*), with a thin progress line in the Progress tab.
- **Achievements** are understated badges such as "30-day sunscreen streak", "Under budget 4 weeks running" or "First 300 lb deadlift".
- **Streaks are forgiving:** each habit has a current streak, a best streak and a *consistency %*. Missing a day resets the current streak only, never the totals. Optional "rest days" don't break streaks.

---

## 8. Insights (non-medical)

Once there are about 14 days of data, the insights engine computes simple correlations and comparisons, for example: *"On days you slept 7+ hours, your average energy was 3.8 vs 2.9."* It runs entirely on the device. Wording is always observational ("tends to", "on days when"), with sample sizes shown, and never diagnostic.

---

## 9. Development phases

| Phase | Scope | Result |
|---|---|---|
| **0: Prototype** ✅ | Home dashboard, Day Orb (Three.js), working quick logs, customization, light/dark, offline shell, installable | Review the design direction *(this delivery)* |
| **1: Foundation** | Vite/Svelte/TS port, Dexie schema and migrations, navigation and routing, onboarding (name, goals, units), settings, backup/restore/export, deploy to GitHub Pages | Installable app that stores real data |
| **2: Health & Fitness** | Meds (schedules: daily, weekly, custom; taken/skipped/missed; history; refills; notes), habits (custom schedules, calendar heatmap, weekly/monthly rates), workout center (routines and splits, exercise library, live logger with previous performance, rest timer, PRs, progressive overload, cardio, steps, body weight, progress photos stored on the device), hydration with the **3D water glass** | Daily health tracking complete |
| **3: Nutrition & Wellness** | Food logging (saved meals, custom foods, macros and fiber, Open Food Facts and USDA, barcode scan), weekly/monthly averages, wellness check-in (sliders and icons), journal, gratitude | Full body + mind logging |
| **4: Calendar & Finance** | Calendar (day/week/month, recurring events, categories, birthdays, deadlines, .ics import/subscribe/export), finance center (income, expenses, budgets, bills, subscriptions, debts, balances, net worth, savings goals, reports and charts) | Time + money management |
| **5: Goals, Review & Insights** | Goals and milestones, XP/levels/achievements, end-of-day review, weekly/monthly/yearly reports, insights engine, goals constellation (Three.js) | The app becomes more useful over time |
| **6: Reminders & Polish** | Web Push worker, notification settings, accessibility audit (VoiceOver, Dynamic Type, contrast), performance and battery pass, final QA on iPhone | Release |

Each phase ships a working, installable build. Nothing is left as a placeholder in the finished app.

---

## 10. What needs permission, setup or a service

- **Location** (once, optional): for weather.
- **Camera** (optional): barcode scanning and progress photos.
- **Notifications** (optional): allowed from inside the installed app. Push while closed needs the free Worker from §6.
- **USDA FoodData Central key** (free, optional): for whole-food search.
- **Free static host** (GitHub Pages or Cloudflare Pages): to install the app on your iPhone.
- **Not used:** Apple Health, Garmin, bank connections, paid APIs, accounts or subscriptions.
