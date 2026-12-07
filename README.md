# Tally — a habit ledger

A production-quality habit tracker: plain HTML, CSS and modern JavaScript (ES modules),
Vite for the build, Supabase for Postgres, Auth and Row Level Security, deploy-ready for
Vercel.

The design is a **ledger**, not a dashboard of cards: hairline rules, one big round stamp
per habit, emerald ink on warm paper, Bricolage Grotesque for the record and IBM Plex Sans
for the interface. Light and dark themes follow the operating system.

---

## File tree

```
habit-tracker/
├── .env.example                 # the two variables the app needs
├── .gitignore
├── README.md
├── index.html                   # single entry document
├── package.json
├── vercel.json                  # SPA rewrites + asset caching
├── vite.config.js
├── supabase/
│   └── migrations/
│       ├── 001_init.sql         # tables, constraints, indexes, RLS policies
│       └── 002_reminders.sql    # reminder columns + format check
└── src/
    ├── main.js                  # boot, auth routing, 2FA gate, recovery flow
    ├── styles.css               # tokens, themes, every component
    ├── glass.css                # frosted surfaces, aurora, scroll progress
    ├── components/
    │   ├── add-habit-form.js    # name + colour + weekday selector
    │   ├── dialog.js            # <dialog> confirm + note editor
    │   ├── fields.js            # colour swatches, weekday chips
    │   ├── habit-item.js        # one ledger row, its detail panel and edit form
    │   ├── heatmap.js           # 7-week CSS-grid heatmap
    │   ├── social-auth.js       # Google / Apple buttons
    │   └── totp-panel.js        # enrol, verify, remove an authenticator
    ├── lib/
    │   ├── api.js               # every database call (UI never imports Supabase)
    │   ├── appearance.js        # theme, accent, motion — saved per browser
    │   ├── dates.js             # local-date helpers
    │   ├── dom.js               # h() element builder
    │   ├── mfa.js               # TOTP wrappers + assurance level
    │   ├── motion.js            # reveal + parallax helpers
    │   ├── reminders.js         # client-side reminder loop
    │   ├── router.js            # history pushState routing
    │   ├── store.js             # optimistic habit state
    │   ├── streaks.js           # pure streak / heatmap maths
    │   ├── streaks.test.js      # Vitest unit tests
    │   ├── suggestions.js       # starter + related habit ideas
    │   ├── supabase.js          # the one client instance
    │   ├── surface.js           # pointer sheen, scroll bar, section reveals
    │   └── toast.js             # success / error notifications
    └── views/
        ├── auth.js              # sign in, sign up, magic link, forgot password
        ├── config-notice.js     # shown when the env vars are missing
        ├── demo.js              # in-memory demo preview
        ├── habits.js            # habit management, archive, related habits
        ├── insights.js          # the whole record in one place
        ├── landing.js           # first-open page with the three ways in
        ├── mfa-gate.js          # sign-in step for accounts with 2FA
        ├── reset-password.js    # sets a new password after a recovery link
        ├── settings.js          # appearance, account, 2FA, reminders
        ├── shell.js             # topbar + page navigation
        └── today.js             # the ledger you stamp
```

---

> **Running it.** `npm install`, copy `.env.example` to `.env`, paste in your own project URL
> and anon key, run both migrations, then `npm run dev`. Steps 1–4 below walk through that.
>
> **Motion:** this computer reports `prefers-reduced-motion: reduce`, so animations are
> correctly suppressed. Append `?motion=1` once per tab to opt in — e.g.
> `http://127.0.0.1:5161/?motion=1` — and the heatmap dots, scroll reveals, parallax and
> page transitions all play.

## 1. Create the Supabase project

1. <https://supabase.com/dashboard> → **New project**. Pick a region close to you and save
   the database password somewhere safe.
2. Wait for provisioning, then open **Project Settings → API** and copy:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon public** key → `VITE_SUPABASE_ANON_KEY`

The anon key is meant to be public: every row is guarded by Row Level Security. Never put
the `service_role` key in this app.

## 2. Run the migration

Open **SQL Editor → New query**, paste the whole of `supabase/migrations/001_init.sql` and
run it. It is safe to re-run.

Or use the Supabase CLI from this folder:

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

With a direct database URL:

```bash
psql "$DATABASE_URL" -f supabase/migrations/001_init.sql
```

What it creates:

| Object | Purpose |
| --- | --- |
| `habits` | one row per habit: name, colour, `target_days int[]` (ISO weekdays), `archived`, `position` |
| `habit_logs` | one row per completed day, `unique (habit_id, log_date)`, optional `note` |
| `habit_logs_user_date_idx`, `habits_user_position_idx` | the two indexes the dashboard reads through |
| RLS policies | select / insert / update / delete only where `user_id = auth.uid()`; a log insert also has to reference a habit the same user owns |

## 3. Enable the email provider

**Authentication → Providers → Email**: enabled by default. Turn **Confirm email** on for a
production app (the sign-up screen tells the user to check their inbox). For local
experiments you can turn it off and sign up instantly.

**Authentication → URL Configuration**:

- **Site URL**: `http://localhost:5161` while developing, your Vercel URL once deployed.
- **Redirect URLs**: add both
  - `http://localhost:5161/**`
  - `https://your-project.vercel.app/**`

Password recovery links go to `/?recovery=1` on whichever origin asked for them, and magic
links return to the site root. Any other origin must be listed here or Supabase will refuse
the redirect.

> Email delivery from the built-in SMTP service is rate-limited and intended for testing.
> For real users, connect Resend/SendGrid/Postmark under **Authentication → SMTP**.

## 4. Add the environment variables

```bash
cp .env.example .env
```

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```

`.env` is gitignored. Vite only reads env files at boot, so restart `npm run dev` after any
change. Without these two values the app shows a setup screen instead of failing silently.

### Look at the app before creating a project

Open <http://127.0.0.1:5161/?demo=1> (or the "Preview the app with demo data" button on the
setup screen). The dashboard runs against in-memory sample habits so you can click through
stamping, streaks, the heatmap, editing, archiving and reordering. Nothing is written
anywhere and every change disappears on reload; the demo never activates once the two
environment variables are set.

## 5. Run it locally

```bash
npm install
npm run dev        # http://127.0.0.1:5161
```

```bash
npm test           # Vitest — streak, completion-rate and heatmap logic
npm run build      # production bundle in dist/
npm run preview    # serve the built bundle
```

## 6. Deploy to Vercel

**Dashboard route**

1. Push this folder to GitHub (or push the repo and set **Root Directory** to
   `habit-tracker` if it lives inside a bigger project).
2. Vercel → **Add New → Project** → import the repo. Framework preset **Vite** is detected;
   `vercel.json` already sets `buildCommand`, `outputDirectory: dist` and the SPA rewrite.
3. **Settings → Environment Variables**: add `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_ANON_KEY` for Production *and* Preview, then redeploy.
4. Copy the deployment URL into Supabase → **Authentication → URL Configuration**:
   add it as the **Site URL**, and add `https://your-app.vercel.app/**` to **Redirect URLs**.

**CLI route**

```bash
npm i -g vercel
vercel            # link, then preview deploy
vercel --prod     # production
```

Remember step 4 of the Supabase setup — a deploy whose URL is not in **Redirect URLs** will
sign users out the moment they follow a magic or recovery link.

---

## How the pieces fit

### Auth and routing

`main.js` resolves the session once with `getSession()` before rendering anything, then
subscribes to `onAuthStateChange`. Nothing habit-shaped is mounted until a session exists, so
no data request can fire unauthenticated. Events handled:

- no session → login page
- `PASSWORD_RECOVERY` (or arriving at `/?recovery=1`) → reset-password page
- session → dashboard, keyed by user id so switching accounts remounts it
- sign out → login page

### Data layer

`src/lib/api.js` is the only module that touches the database. It:
- derives `user_id` from the stored session (never from the UI),
- paginates `habit_logs` past Supabase's 1000-row cap,
- upserts logs on `(habit_id, log_date)` so a double tap cannot duplicate a day,
- converts PostgREST errors into sentences a person can act on, including an explicit
  offline message.

### Streaks (`src/lib/streaks.js`)

Pure functions; `today` is always passed in.

- Only **scheduled** days count: a rest day is skipped, never credited or penalised.
- A scheduled day without a log **breaks** the streak.
- Today is patient: if today is scheduled and not stamped yet, yesterday's run is still
  shown. Once the day is over the miss counts.
- Longest streak is the best run anywhere in the habit's history.
- Completion rate is `completed / scheduled` for the trailing 30 days, counted only from the
  day the habit was created (so a new habit does not open at 3%).
- `buildHeatmap()` returns 7 columns × 7 rows ending in the current week; each cell is
  `done`, `missed`, `off` or `future`.

### Optimistic toggling

The stamp writes local state, re-renders immediately, then calls the API. On failure the
previous map is restored, the row re-renders and an error toast explains why. Focus is
restored by `data-focus-key` so keyboard users stay on the control they just used.

### Dates

`log_date` is a Postgres `date`, sent and received as `YYYY-MM-DD`. All arithmetic happens on
local calendar dates (`new Date(y, m - 1, d)`), so a user in UTC+5:30 and one in UTC-8 each
get their own "today" and never a shifted day.

---

## Manual test steps

Two accounts are needed for the RLS step. Use a second browser profile or a private window.

**Sign-up**
1. Open the app → login page. "Create an account", enter an unregistered email and an
   8-character password → "Create account".
2. With email confirmation on: a "check your inbox" notice appears and you land back on the
   sign-in form. Confirm the email, then sign in.
3. Submit with a 3-character password → inline error, nothing sent.

**Login and session**
4. Sign in. The dashboard shows the header with your email, today's date and a sign-out
   button. Reload the page — you stay signed in (no flash of habit data, no flash of login).
5. Sign out → login page. Reload → still logged out.

**Forgot password**
6. "Forgot password?" → enter the email → notice appears. Open the emailed link: the
   reset-password page loads, not the login page.
7. Mismatched passwords → inline error; valid pair → toast, and you are signed in with the
   new password. Sign out and sign in with it.

**Magic link**
8. "Email me a magic link" → open the link on the same device → dashboard.

**Habit CRUD**
9. "New habit", empty name → "Every habit needs a name". 61 characters → the field stops at
   60. No weekday selected → "Pick at least one day of the week."
10. Add "Read 20 pages", a colour and Mon–Fri. It appears at the end of the ledger. Reload —
    it persists.
11. Expand the row (click the name). Edit → change name and colour → Save. The row, its
    stamp colour and its heatmap colour all update.
12. Archive → the habit moves under "Archived" with its history intact. Restore → back in the
    active list. Delete → confirmation dialog first; cancel keeps it, confirm removes it and
    its logs.

**Toggling**
13. Click the big stamp: it fills immediately, the summary count rises, the streak number
    steps up, and today's cell in the heatmap fills.
14. Click again: it empties and the log row is gone.
15. Turn the network off (DevTools → Network → Offline), then stamp: the toggle rolls back
    and an error toast explains that nothing was saved. Turn it back on and retry.

**Streaks and heatmap**
16. Stamp four days in a row by changing the system clock forward one day at a time (or by
    inserting `habit_logs` rows in the SQL editor for past dates). Current streak reads 4,
    longest 4.
17. Skip yesterday but stamp today: current streak is 1, longest still shows the old run.
18. A habit scheduled Mon–Fri, stamped Mon–Fri: the weekend neither extends nor breaks it.
19. Completion rate over the last 30 days matches `stamped ÷ scheduled` for days since the
    habit was created. Hovering a heatmap cell names the date and its status.

**Notes**
20. Stamp today, "Add a note", save → the note appears under the habit and "has a note" shows
    in the row line. Edit it, clear it (save empty) → the note disappears. With today
    unstamped, the note button is disabled and explains why.

**Reordering**
21. Drag a habit by its grip: the order updates and survives a reload.
22. Focus the grip and press ↓ / ↑ (or use "Move down"/"Move up" in the expanded panel): the
    row moves, focus stays on the grip, the order is saved.

**Keyboard and themes**
23. Tab from the top: wordmark → new habit → stamp → name → grip → the controls inside an
    open row. Every focused control has a visible emerald ring.
24. Switch the OS to dark mode: the whole app re-themes, including the heatmap and the
    dialogs. With "reduce motion" on, no entrance or shimmer animation plays.

**RLS isolation (the important one)**
25. Sign out, create a second account in a private window, add habits and stamp a few days.
26. In the SQL editor (which bypasses RLS) confirm both users' rows exist:
    ```sql
    select user_id, count(*) from habits group by user_id;
    select user_id, count(*) from habit_logs group by user_id;
    ```
27. Back in the first account, only its habits are visible — the second user's habits and
    logs never appear, in the ledger, the heatmap or the streak numbers.
28. Prove it at the API level. With user A's session, try to read user B's rows:
    ```sql
    -- in the browser console of account A
    const { data, error } = await window.supabase
      .from('habits').select('*').eq('user_id', '<user B id>');
    console.log(data, error);   // data: [], no rows — RLS filters them
    ```
    An insert claiming another user's `user_id`, or a `habit_logs` row pointing at another
    user's habit, is rejected by the `with check` clauses.
29. Delete account A (Supabase → Authentication → Users). Its habits and logs disappear with
    it (`on delete cascade`); account B is untouched.

---

## Known limits

- Drag-to-reorder uses the native HTML5 drag API, which does not fire on touch screens. The
  "Move up" / "Move down" buttons and the grip's arrow keys are the accessible path there.
- The email flows assume Supabase's default sender. Swap in real SMTP before inviting people
  who are not you.
- Habit history is loaded from the last 400 days; older days stay in the database and simply
  fall outside every streak and heatmap window.
---

## Pages

| Path | What it does |
| --- | --- |
| `/` | First-open page: what Tally is, plus Google, Apple and email. Signed-in visitors are sent to `/today`. |
| `/login` · `/signup` | Email + password, magic link, Google, Apple, and the forgot-password link. |
| `/today` | The ledger: today's date, a stamp per habit, streaks, drag-to-reorder. |
| `/habits` | Every habit, the add form, archived habits, and "pairs well with" suggestions. |
| `/insights` | Weekly totals, average completion, and a 7-week heatmap per habit. |
| `/settings` | Account email, reminder permissions, the reminder list, sign out. |

The router is 60 lines of `history.pushState` plus link interception (`src/lib/router.js`);
no framework. Every signed-in route is guarded in `main.js`: without a confirmed session you
are redirected to `/login`, and no habit request is made before that.

## Social sign-in (Google and Apple)

The buttons and the `signInWithOAuth` calls are already wired. Each provider needs a
one-time setup on its own side, and the credentials go into Supabase — never into this repo.

**Google**

1. Google Cloud Console → **APIs & Services → OAuth consent screen** → *External* → add the
   app name and your support email. While the app is in *Testing*, add your own Google address
   under **Test users**, or Google will refuse the sign-in with `access_denied`.
2. **APIs & Services → Credentials → Create credentials → OAuth client ID → Web application**.
   - Authorised JavaScript origins: `http://127.0.0.1:5161` and `http://localhost:5161`
   - Authorised redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
     (copy it from Supabase → Authentication → Providers → Google).
   On the Supabase side, set **Site URL** to your dev origin and add it under **Redirect
   URLs** — e.g. `http://127.0.0.1:5161` and `http://127.0.0.1:5161/**`. Add your deployed
   origin before shipping.
3. Supabase → **Authentication → Providers → Google**: paste the Client ID and Client Secret,
   toggle **Enable sign in with Google**, save. The credentials live only in Supabase — never
   in this repo.
4. Reload the app and press **Continue with Google**. Nothing else needs changing: the button
   already calls `signInWithOAuth({ provider: 'google', redirectTo: origin + '/today' })`.

**Apple**

1. Apple Developer → **Certificates, Identifiers & Profiles → Identifiers → Services IDs**,
   create one; tick **Sign In with Apple**; add
   `https://<project-ref>.supabase.co/auth/v1/callback` as a Return URL.
2. Create a **Key** with Sign In with Apple enabled and download the `.p8` once.
3. Supabase → **Authentication → Providers → Apple**: Services ID, Team ID, Key ID, private
   key; add your site's domain; enable it, save. Apple also requires the domain in the
   Services ID configuration.

Until a provider is enabled, pressing its button shows a plain "not enabled for this project
yet" message instead of failing silently.

## Reminders

Each habit can carry a time of day (`reminder_enabled`, `reminder_time` — migration `002`).
While a Tally tab is open, the app checks every 30 seconds and, for a habit that is scheduled
today, is not stamped yet, and whose reminder time passed less than three hours ago, it
shows an in-app toast plus a desktop notification if the browser allows them
(`Settings → Turn on notifications`).

The rule lives in `src/lib/reminders.js` as a pure function with unit tests, so the
three-hour window, the "already nudged" guard and the schedule check are all verifiable
without a timer. A reminder never fires twice for the same habit on the same day.

**Limitation, stated plainly:** this is a client-side reminder. It cannot wake a closed tab.
For reminders that arrive with the browser shut you need something server-side — Supabase
Cron + a Web Push subscription, or a transactional email — which would be a follow-up, not a
setting.

## Related habits

`src/lib/suggestions.js` holds a small curated set of starter habits and the pairs between
them. On **Habits** you get "Pairs well with what you keep", and inside an expanded habit a
"Pairs well with" row; both add the habit with its colour, schedule and reminder in one press.
Someone with nothing yet sees three starters on the empty Today page. The relation is data,
not magic: edit the `related` arrays to change what pairs with what.

## Migrations

Apply both, in order:

```
supabase/migrations/001_init.sql   tables, indexes, RLS policies
supabase/migrations/002_reminders.sql   reminder_enabled, reminder_time
```

`002` is safe to re-run; it only adds a column and a check constraint.

## New in this revision — manual checks

30. Open `/` signed out: the page shows Google, Apple and email. Signed in, `/` redirects to
    `/today`.
31. `/login` → "Create an account" swaps to `/signup` without a reload; the heading changes.
32. With no provider configured, pressing Google shows the "not enabled" message and leaves
    the form usable.
33. Add a habit with "Remind me" on and a time two minutes in the future, leave the day
    unstamped: within 30 seconds a toast and (if allowed) a notification arrive once, not
    repeatedly. Stamp the habit and it stops.
34. `Settings` lists only habits with a reminder, with the time and the weekday schedule.
35. `Habits` shows "Pairs well with what you keep"; pressing a chip adds that habit at once,
    with its reminder time already set.
36. `Insights` totals match the Today page: stamped-this-week counts every habit, and each
    habit's percentage matches its 30-day completion.
37. Navigate with the browser's back and forward buttons: pages change without a reload, and
    `/today` stays the fallback for an unknown path.

## Appearance

Settings → **Appearance** sets the theme (System / Light / Dark), one of six accent
colours, and whether animations play. The choice lives in this browser only
(`localStorage` key `tally:appearance`), is applied before the first paint so a reload
never flashes the wrong theme, and each accent ships a light-theme and a dark-theme ink
so contrast holds in both. `Reset appearance` returns to System + Emerald with motion
following the OS. On a machine that asks for reduced motion, `?motion=1` works once and
then sticks as a saved choice.

## Liquid glass

The app is skinned with frosted panels (`src/glass.css`): habit rows, settings sections,
the add form, dialogs, toasts and the topbar use `backdrop-filter` over a slow ambient
aurora plus a fine dot field, so the blur has something to refract. `src/lib/surface.js`
adds the pointer-following sheen, a 2px scroll-progress hairline and per-route section
reveals. All of it collapses to flat, static surfaces under reduced motion (or when the
Motion switch in Settings is off), and `@supports not (backdrop-filter)` falls back to
solid paper.
## Two-factor authentication (TOTP)

Settings → **Two-factor authentication** enrols an authenticator app:
`mfa.enroll({ factorType: 'totp' })` returns a QR code (SVG data URI) plus a base32 key, and
`mfa.challenge` + `mfa.verify` switches the factor on. Removing it calls `mfa.unenroll` behind
a confirmation.

The project runs with `mfa_allow_low_aal: false`, so an enrolled account reports
`nextLevel: 'aal2'` from `getAuthenticatorAssuranceLevel()` and every table query is refused
until a code is verified. `src/main.js` checks that level before mounting the shell and
renders `src/views/mfa-gate.js` instead, so no page queries the database while the session is
AAL1.

There are no backup codes. If the authenticator is lost, remove the factor from Supabase →
Authentication → Users → the account → Factors, or delete the row from `auth.mfa_factors`.
