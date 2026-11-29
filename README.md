# Atomic Quest

A 2.5D RPG habit tracker. Getting 1% better every day becomes grinding levels for your own main character.
Inspired by the book *Atomic Habits* by James Clear. This project is not affiliated with the author or publisher.

**Live:** https://atomic-quest.vercel.app

Built by **Duraku** out of a personal struggle to become better. Follow [@0xDuraku on X](https://x.com/0xDuraku).

![Game screenshot](docs/screenshot.jpg)

## Features

| Concept | In the game |
|---|---|
| Habit Scorecard (+ − =) | **+** becomes a Quest, **−** becomes a Monster, **=** is just recorded |
| Identity | Every completed good habit is one vote for your identity |
| The 4 laws and their inversions | "Equipment" on every quest and monster |
| Two-Minute Rule | A mini version of each quest, measured as an action, a count or a timed session |
| Honest tracking | Every check-in is confirmed first and final. The daily list is locked: new, deleted or re-rated habits take effect the next day (except on a player's first day) |
| Progression | Every quest and monster on the day's list is worth XP, so there is no fixed daily limit |
| 1% improvement | A compounding curve (a motivational scoring model) |
| Regular reflection | Weekly review and a 12-week habit tracker |
| Accountability partner | Opt-in partners with mutual approval, per-habit sharing, a shared timeline and ❤️ / 💔 reactions |

Also: levels, a cosmetic inventory, trophies, a reward shop, Google sign-in, sync across devices,
an **English / Indonesian** interface and classic 8-bit sound effects.

## Your character

Male or female, with a sword, a bow or a magic staff — each with its own attack animation and sound.
Everyone starts in leaves or rags with a wooden weapon; the rest is earned and then stays yours.
Items are cosmetic only. The inventory shows one kind of item at a time, and the fabric colour applies to every outfit.

| Earned by | Unlocks |
|---|---|
| Level 3 / 5 / 10 / 20 | Tunic, leather, iron and knight armor |
| Level 7 / 15 | Iron and crystal weapons |
| 7-day streak / 7 perfect days in a row / 30-day streak | Red cape, butterfly wings, wings of light |
| First quest / first weekly review / 5 monsters defeated | Headband, wizard hat, crown |

## Attributes

Each good habit trains one attribute with the XP it earns. Ranks start at 0 (E), 100 (D), 300 (C), 700 (B), 1500 (A) and 3000 XP (S).

| Attribute | Effect | E → S |
|---|---|---|
| Vitality | Maximum HP; below 55% the character looks worn out | 100, 115, 130, 150, 175, 200 |
| Focus | Critical hit when resisting a monster (2 damage) | 0, 10, 15, 20, 25, 35% |
| Wisdom | Weapon skill after the attack (two levels per weapon) | from C, bigger from A |
| Spirit | Shield: a slip costs no HP and the monster does not heal | 0, 1, 1, 1, 2, 2 per 7 days |
| Craft | Bonus gold | 0, 10, 20, 30, 40, 50% |

From rank D an aura in the colour of the strongest attribute surrounds the hero.
Luck and rank are decided at check-in time and stored on that entry, so ranking up never rewrites history.

## The world

Pixel sprites stand in a small 3D diorama with dynamic light, depth of field, bloom and particles.

- Four places that unlock with your level: Starter Camp, Consistency Village (Lv 5), Crystal Forest (Lv 10) and Sky Fortress (Lv 20).
- Night, dawn, day and dusk follow the clock on your device.
- Completing a quest, resisting or slipping, and levelling up each have their own animation, as do critical hits, weapon skills and the shield.
- Weak devices switch to a **Light** graphics mode (also selectable in Hero settings). Without WebGL the game
  still works and shows a still picture of your character.

## Tech

Vanilla JavaScript, three.js (loaded only when the scene is shown) and Canvas, Vite, Supabase (Auth + Postgres + RLS), Vercel.
All sprites and textures are original and drawn in code, and all sounds are synthesized with the Web Audio API,
so there are no image or audio assets in the game. Fonts come from Google Fonts.

## Architecture

| Path | Role |
|---|---|
| `src/stage/hero.js`, `sprites.js`, `pix.js` | Characters, monsters and icons, painted pixel by pixel in code |
| `src/stage/places.js`, `textures.js`, `mood.js` | The four places, their textures and the time of day |
| `src/stage/engine.js`, `attacks.js`, `post.js`, `kit.js` | The 3D scene: camera, weapon animations, particles and camera effects |
| `src/stage/world.js` | What the game talks to; loads the 3D engine or draws the fallback |
| `src/audio.js` | 8-bit sound effects |
| `src/game.js` | Game rules and screens |
| `src/items.js` | The cosmetic inventory and what unlocks it, unit tested |
| `src/attrs.js` | Attribute ranks and their effects, unit tested |
| `src/rules.js` | The daily list, check-in locking, XP totals and mini versions, unit tested |
| `src/i18n.js`, `src/lang/` | Translations and language preference |
| `src/sync.js` | Offline-friendly sync: logs merge per entry, the profile takes the newest version |
| `src/store.js` | Access to the `saves` table |
| `src/partner.js` | The Partner tab |
| `src/share.js` | Decides what partners may receive (pure, unit tested) |
| `src/social.js` | Access to the partner tables |
| `supabase/migrations/` | Schema and Row Level Security |

A save is only readable and writable by its owner, enforced in the database by RLS.
Partners never read saves. The app copies shared check-ins and reviews into separate tables, which
accepted partners can read. In the database a shared check-in is final (only "resisted" can become
"slipped"); the owner can hide a habit from partners but cannot rewrite it.
The browser uses the *publishable key*, which is safe to be public.
Never commit a secret or `service_role` key, and never put one in a `VITE_*` variable.

Three functions are deliberately `security definer`, and the Supabase Security Advisor reports them as warnings:
`delete_my_account()` and `clear_my_shared_data()` only remove the caller's rows, and `find_players()`
returns just the ID and name of players who turned partners on (it compares emails but never returns them).

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in the URL and publishable key
npm run dev
```

Add `http://localhost:5173` in Supabase under Authentication > URL Configuration > Redirect URLs.

## Tests

```bash
npm test          # check-in rules, sharing rules, sync logic, translations, sound definitions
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
- If the same profile is edited on two offline devices, profile fields take the newest version (habit lists are combined, and sharing follows the latest switch).
- Check-ins are self-reported. The database keeps shared ones from being rewritten, but cannot know whether they are true.
- Check-ins reach partners when the app is online; ones older than a week are not sent.
- The free Vercel plan (Hobby) is for non-commercial use only. Upgrade before monetizing.
- Free Supabase projects are paused after about a week without activity.
