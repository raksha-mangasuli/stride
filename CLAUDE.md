# Stride conventions

Stack: Vite, React 19, TypeScript (strict), react-router (HashRouter), idb, @supabase/supabase-js, vite-plugin-pwa, Vitest.

## Rules
- Local first. IndexedDB is the source of truth for the user's own activities. Supabase is an optional copy plus the friends feed. The app must keep working with no env keys.
- Pure logic lives in `src/lib/geo` and has tests. No React, no browser APIs there except `DOMParser` in the GPX parser.
- Features own their screens and hooks under `src/features/<name>`. Shared UI goes in `src/components`. Do not import one feature from another, lift shared code into `lib` or `components`.
- Supabase calls only through `src/lib/supabase`. Screens never call the client directly.
- Time inside recorded tracks is moving time: the recorder subtracts paused time from each point timestamp.
- Route storage: full route as `[lat, lon, seconds, ele?]` rows, plus a ~120 point `preview` for the feed.
- Styles: tokens in `styles/tokens.css`, everything else in `styles/app.css`. Oat, plum and peach palette, Fraunces for display, DM Sans for text. Touch targets at least 44px.
- Copy: plain and specific. No em dashes anywhere (code, comments, UI, docs). No emoji icons.
- Never put a service role key in the client. Keys go in `.env`, never committed.

## Commands
`npm run dev`, `npm test`, `npm run typecheck`, `npm run build`.

## Debugging
Stop after 2 failed attempts on one problem and write down what was tried.
