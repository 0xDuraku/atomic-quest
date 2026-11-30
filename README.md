# Atomic Quest

**v1.0.0-beta “Starter Camp”**: the first public release.
[Play](https://atomic-quest.vercel.app) · [Changelog](CHANGELOG.md) · [Feedback](#feedback)

A 2.5D RPG habit tracker. Getting 1% better every day becomes grinding levels for your own main character.
Inspired by the book *Atomic Habits* by James Clear. This project is not affiliated with the author or publisher.

Built by **Duraku** out of a personal struggle to become better. Follow [@0xDuraku on X](https://x.com/0xDuraku).

![Game screenshot](docs/screenshot.jpg)

## Start playing

1. Open https://atomic-quest.vercel.app on a phone or computer and sign in with Google. Use Chrome or Safari:
   Google often blocks sign-in inside the browsers built into social apps.
2. Create your character and follow the tutorial. The **Tutorial** button brings it back at any time.
3. Fill in your scorecard: a **+** habit becomes a quest, a **−** habit becomes a monster.
4. Check in every day. After your first day, new or changed habits count from the next day.
5. Optional: open **Social** to add friends and join the ranking.

## Feedback

This is a beta, so bug reports and ideas are welcome:
[open an issue](https://github.com/0xDuraku/atomic-quest/issues), or send a message to
[@0xDuraku on X](https://x.com/0xDuraku) or [@duraku on Telegram](https://t.me/duraku).
For a bug, please include your device, browser and what you did just before it happened.
Never include passwords or other private data.

The game runs on free hosting plans. Use **Hero > Back up data** now and then to keep your own copy.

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
| Accountability partner | Opt-in friends with mutual approval, per-habit sharing, a shared timeline and ❤️ / 💔 reactions |
| Consistency over intensity | An opt-in leaderboard ranked by the last 30 days, not by level |

Also: levels, a cosmetic inventory, trophies, a reward shop, Google sign-in, sync across devices,
an **English / Indonesian** interface and classic 8-bit sound effects.

## Learning the game

- A step-by-step spotlight tutorial starts after the first sign-in: the screen dims, the part being explained stays lit.
  It covers the ideas behind the app (identity, the four laws), every screen and every feature, and suggests reading
  *Atomic Habits* from a bookstore or as an official ebook. The **Tutorial** button stays on screen so it can be reopened any time.
- **How challenging is this quest?** Three questions (how often you already do it, how much effort it takes, how sure you
  are on your most tired day) suggest a difficulty. After two weeks, the check-ins show whether the target fits.
- **Which attribute?** One question (“if this became routine for three months, what would grow most?”), examples and
  effects for each attribute, and a suggestion from the habit's name. The player always decides.

## Friends and ranking

- **Timeline**: shared check-ins, weekly reviews and milestones (level ups, trophies, items, attribute ranks) of friends,
  with ❤️ / 💔. Milestones can be switched off.
- **Ranking**: join to be listed. Each day is worth at most 1 point: the share of quests done (a mini version counts half)
  minus the share of monsters slipped; lists shorter than three are measured against three. The database computes the
  points and accepts only today and yesterday. Check-ins are self-reported, so a faked score can at most equal a perfect one.
- **Friends**: found by name, player ID or exact email, or added from the ranking; always with the other side's approval.
  The ranking marks who is already a friend, who is waiting and who sent an invitation.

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
| `src/tour.js` | The spotlight tutorial, unit tested |
| `src/quest-help.js` | Suggests a quest's difficulty and attribute, unit tested |
| `src/i18n.js`, `src/lang/` | Translations and language preference |
| `src/sync.js` | Offline-friendly sync: logs merge per entry, the profile takes the newest version |
| `src/store.js` | Access to the `saves` table |
| `src/partner.js` | The Social tab: friends, timeline and ranking |
| `src/share.js` | Decides what friends and the ranking may receive (pure, unit tested) |
| `src/social.js` | Access to the social tables |
| `supabase/migrations/` | Schema and Row Level Security |

A save is only readable and writable by its owner, enforced in the database by RLS.
Friends never read saves. The app copies shared check-ins, reviews and milestones into separate tables, which
accepted friends can read. In the database a shared check-in is final (only "resisted" can become
"slipped"); the owner can hide a habit from friends but cannot rewrite it.
The ranking receives daily counts only, never habit names.
Database triggers cap what one account can store (240 documents and 8 MB of saves, 200 shared check-ins a day,
600 reviews, 1500 milestones) and keep at most 50 friend requests waiting. Real play stays far below these.
The browser uses the *publishable key*, which is safe to be public.
Never commit a secret or `service_role` key, and never put one in a `VITE_*` variable.

Five callable functions are deliberately `security definer`, and the Supabase Security Advisor reports them as warnings:
`delete_my_account()` and `clear_my_shared_data()` only touch the caller's rows; `find_players()`
returns just the ID and name of players who turned Social on (it compares emails but never returns them);
`report_day()` writes only the caller's daily counts, for today or yesterday; and `leaderboard()` shows the public
fields of joined players to other joined players.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in the URL and publishable key
npm run dev
```

Add `http://localhost:5173` in Supabase under Authentication > URL Configuration > Redirect URLs.

## Tests

```bash
npm test          # check-in rules, sharing rules, sync logic, tutorial layout, quest help, translations, sounds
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
6. Put your own contact details in the Contact section of `public/privacy.html`.
7. Point the `og:` addresses in `index.html` to your domain, and replace `public/og.jpg` if you like.

## Add a language

Copy `src/lang/en.js`, translate the values, and register it in `DICTS` and `LANGS` in `src/i18n.js`.
Then add its button in `index.html` and its text in `public/privacy.html`.

## Limitations

- XP is calculated in the browser, so the ranking ignores XP and level and counts consistency only.
- If the same profile is edited on two offline devices, profile fields take the newest version (habit lists are combined, and sharing follows the latest switch).
- Check-ins are self-reported. The database keeps shared ones from being rewritten, but cannot know whether they are true,
  so the ranking is a friendly one, not a competition with prizes.
- Check-ins reach friends when the app is online; ones older than a week are not sent.
- The ranking only accepts today and yesterday; days reported later than that do not count.
- The free Vercel plan (Hobby) is for non-commercial use only. Upgrade before monetizing.
- Free Supabase projects are paused after about a week without activity.
