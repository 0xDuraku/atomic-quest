# Atomic Quest

A pixel art RPG habit tracker. Getting 1% better every day becomes grinding levels for your own main character.
Inspired by the book *Atomic Habits* by James Clear. This project is not affiliated with the author or publisher.

**Live:** https://atomic-quest.vercel.app

![Game screenshot](docs/screenshot.png)

## Features

| Concept | In the game |
|---|---|
| Habit Scorecard (+ − =) | **+** becomes a Quest, **−** becomes a Monster, **=** is just recorded |
| Identity | Every completed good habit is one vote for your identity |
| The 4 laws and their inversions | "Equipment" on every quest and monster |
| Two-minute rule | A mini version of each quest, with a timer |
| Honest tracking | Every check-in is confirmed first and final for the day; at most 150 XP counts per day |
| 1% improvement | A compounding curve (a motivational scoring model) |
| Regular reflection | Weekly review and a 12-week habit tracker |

Also: levels, character gear, trophies, a reward shop, Google sign-in, sync across devices,
an **English / Indonesian** interface and classic 8-bit sound effects.

## Tech

Vanilla JavaScript + Canvas, Vite, Supabase (Auth + Postgres + RLS), Vercel.
All pixel art is drawn in code and all sounds are synthesized with the Web Audio API, so there are no image or audio assets in the game.

## Architecture

| Path | Role |
|---|---|
| `src/art.js` | Sprites and the pixel art world |
| `src/audio.js` | 8-bit sound effects |
| `src/game.js` | Game rules and screens |
| `src/rules.js` | Check-in rules (locking, daily XP cap), unit tested |
| `src/i18n.js`, `src/lang/` | Translations and language preference |
| `src/sync.js` | Offline-friendly sync: logs merge per entry, the profile takes the newest version |
| `src/store.js` | Access to the `saves` table |
| `supabase/migrations/` | Schema and Row Level Security |

Every user can only read and change their own rows, enforced in the database by RLS.
The browser uses the *publishable key*, which is safe to be public.
Never commit a secret or `service_role` key, and never put one in a `VITE_*` variable.

`delete_my_account()` is deliberately `security definer` so users can delete their own account.
It only removes the caller's rows. The Supabase Security Advisor reports it as a warning.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in the URL and publishable key
npm run dev
```

Add `http://localhost:5173` in Supabase under Authentication > URL Configuration > Redirect URLs.

## Tests

```bash
npm test          # check-in rules, sync logic, translations, sound definitions
npm run test:db   # RLS, needs an empty local Postgres server
```

## Deploy

1. **Supabase**: create a project and run the files in `supabase/migrations/` in the SQL Editor.
2. **Vercel**: import this repository and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`
   (or edit `.env.production`).
3. **Google Cloud Console** (Google Auth Platform): create an OAuth client of type *Web application*.
   - Authorized JavaScript origins: your Vercel domain
   - Authorized redirect URIs: `https://<ref>.supabase.co/auth/v1/callback`
   - Audience: *External*, then *Publish app* so that more than test users can sign in
4. **Supabase** > Authentication > Sign In / Providers > Google: paste the Client ID and Client Secret.
5. **Supabase** > Authentication > URL Configuration: set Site URL and Redirect URL to the Vercel domain.
6. Add a contact email to `public/privacy.html`.

## Add a language

Copy `src/lang/en.js`, translate the values, and register it in `DICTS` and `LANGS` in `src/i18n.js`.
Then add its button in `index.html` and its text in `public/privacy.html`.

## Limitations

- XP is calculated in the browser, so it is not suited for a competitive leaderboard.
- If the same profile is edited on two offline devices, profile fields take the newest version (habit lists are combined).
- The free Vercel plan (Hobby) is for non-commercial use only. Upgrade before monetizing.
- Free Supabase projects are paused after about a week without activity.
