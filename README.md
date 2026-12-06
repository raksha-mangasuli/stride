# Stride

A free run and walk tracker for you, your family and your friends. It is a PWA, so you install it from the browser and it works like an app. Your activities are stored on your own device first, you can export them any time as GPX, and an optional free Supabase project lets friends follow each other and give kudos.

No Strava API is used. Strava charges for it now, so Stride records its own data and can import your old Strava activities from their free bulk export.

## What it does

- Record a run or a walk with the phone GPS, with live distance, time, pace and route.
- Activity page with route, time, pace, climb and kilometre splits.
- Export any activity as GPX. Download a JSON backup of everything.
- Import GPX files, including the ones from a Strava bulk export, and Stride backups. Duplicates are skipped.
- Feed with your own activities. With Supabase connected: friends' activities, follow by private code, kudos.
- Works fully offline and without any account.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests for distance, pace, splits, GPX
npm run build      # production build into dist/
```

On a desktop there is no GPS. Open Me and tap "Add a sample activity to try the app" to see the screens with data. To test recording on a phone, deploy it (below), because browsers only allow location on https.

## Turn on friends and sync (Supabase, free tier)

1. Create a free project at supabase.com.
2. Open SQL Editor, paste the whole of `supabase/schema.sql`, run it. This creates the tables and the privacy rules.
3. Authentication, Emails, Templates, "Magic Link": make sure the email body contains `{{ .Token }}` so people receive a 6 digit code. Example body: `Your Stride code is {{ .Token }}`. Stride signs in with that code, not a link, so it works inside the installed app.
4. Project Settings, API: copy the Project URL and the anon public key.
5. Copy `.env.example` to `.env` and fill both values. Restart `npm run dev`.

The anon key is meant to be public. The privacy comes from the row level security rules in the schema, not from hiding the key. Never put the service role key in this app.

How privacy works: you see your own activities and those of people you follow, nothing else. To follow someone you need their friend code (Me, Friends). Codes are not searchable. If a code leaks, make a new one and the old one stops working. Following is one way, so if two people want to see each other, both enter the other's code.

Free tier limits to know about: Supabase sends only a few sign in emails per hour with its built in sender. That is fine for a handful of people. If several friends sign up at once, add a custom SMTP sender under Authentication, SMTP settings (many providers have a free tier). Free projects also pause after a week without use, and you can resume them from the dashboard. Your data stays safe on your device either way.

## Deploy

The app uses hash routes, so it works on any static host without special redirect rules.

GitHub Pages:
1. Push the repo to GitHub.
2. Settings, Pages, Source: GitHub Actions.
3. Settings, Secrets and variables, Actions: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (skip them to deploy in local only mode).
4. Push to master. The workflow in `.github/workflows/deploy.yml` builds with the right base path and publishes.

Cloudflare Pages: connect the repo, build command `npm run build`, output directory `dist`, add the two environment variables. Leave `BASE_PATH` unset.

## Install on iPhone

Open the site in Safari, tap Share, then "Zum Home-Bildschirm" (Add to Home Screen).

## GPS on iPhone, read this

A web app can only track while it is open and the screen is on. Stride asks the browser to keep the screen awake while recording. If you lock the phone or switch to another app, tracking pauses until you come back. An unfinished recording is saved every 15 seconds, so a reload or a crash lets you resume it. For tracking with the screen off you would need a native wrapper such as Capacitor, which is a possible next step.

## Folder map

```
src/
  types/            shared types
  lib/
    geo/            pure logic: distance, filter, pace, splits, GPX, route codec (tested)
    db/             IndexedDB (idb): activities and the recording draft
    activity/       build, import, backup
    supabase/       client, sync, feed, friends
  hooks/            small reusable hooks
  components/       RouteMap, ActivityCard, BottomNav, Avatar
  features/
    record/         recorder state and screen
    feed/           feed screen and friends feed hook
    activity/       detail screen and splits
    auth/ friends/ import/   cards used on the Me screen
  styles/           design tokens and app styles
supabase/schema.sql database and row level security
```
