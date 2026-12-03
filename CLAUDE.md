# CLAUDE.md

Read this before doing anything in this repo.

## The project

A Tottenham Hotspur recruitment-research website. It's a resume/portfolio project, and I use it myself, so it also has to be genuinely usable by other people (Spurs fans, people interested in scouting).

Visitors can:
- find players by role and statistical profile (Player discovery)
- keep notes on players (Investigations)
- group needs and shortlists into recruitment cases (Research cases)
- read a squad review of where Spurs should strengthen (local only, see below)

## The stack

- Python 3.12, Flask
- Plain HTML and CSS in Jinja templates, plain JavaScript files in `public/`. No React, no Tailwind, no build step.
- Deployed on Vercel (`app.main:app`, see `pyproject.toml`).
- TiDB Cloud (MySQL-compatible) via PyMySQL is set up in `app/db.py` but no page uses it yet.

Do not suggest Django, FastAPI, SQLite, Postgres, or an ORM unless I ask.

## The structure

- `app/main.py`: Flask routes, one per page. The nav menu is defined once here (`navigation()`).
- `app/templates/`: every page extends `base.html`.
- `app/scouting.py`, `app/squad_analysis.py`: load and shape the local FotMob squad data.
- `app/db.py`: the only file that opens a database connection.
- `public/`: CSS, JS and `public/data/player_seasons.csv` (served as static files; Flask's static folder).
- `scripts/`: one-off data acquisition/audit scripts and the optional local data server.
- `tests/`: Python tests (`python -m unittest discover -s tests`) and JS tests (`node --test "tests/*.cjs"`).
- `data/`: research reports (committed). `data/raw/` and `data/derived/` are large local-only snapshots and are git-ignored.

## The data and what can be published

- `public/data/player_seasons.csv`: about 5,700 player-seasons from the top-five leagues, 2024/25 and 2025/26. Published on the site and loaded automatically by Player discovery and Investigations.
- `public/data/player_seasons_2026_27.csv`: live 2026/27 Premier League season totals, same columns as player_seasons.csv plus `data_provider`. Built by `node scripts/refresh_2026_27.cjs` from FPL-Core-Insights (FotMob match data). The owner chose to publish this (Nov 2026) knowing it is FotMob-derived.
- `app/data/squad_2026_27.json`: the public squad review (`/squad`), built by `node scripts/build_squad_2026_27.cjs`. Its player identity table (`SQUAD`) is hand-checked; never auto-match names across sources. Its flag rules (`POSITION_RULES`) were fixed before seeing results; don't tune them to get a preferred answer.
- `public/recruitment-identity-core.js`: every first-team signing since summer 2022 (moves/fees from Wikipedia season pages, player details from player articles). Counting rule: permanent, for a fee at 18+ or free at 21+; youth moves and loans are listed separately.
- `app/data/playing_style.json`: De Zerbi's principles and the eight role cards on `/identity`, condensed from `data/DE_ZERBI_ROLE_PROFILES.md` and `DE_ZERBI_ROLE_METRICS.md`. Edit by hand; keep the source citation.
- `app/data/my_take.json`: my own opinion, shown in one "My take" section at the end of the squad page (never on the home page). Edit it by hand; never generate it from the data, and never let it change the data's ranking.
- FotMob PDF/OCR player reports (the November snapshot at `/squad-analysis`): **local only**. `is_local_scouting_enabled()` turns them off on Vercel. Don't publish them.
- OpenPlay, FPL and Football-Data snapshots in `data/derived/`: **local only** until rights are confirmed (see `data/FREE_DATA_SOURCE_REPORT.md`). Visitors can add their own copies under "Advanced: add your own data". Locally, `node scripts/scouting-data-server.cjs` serves them to Discovery automatically.
- Do not guess column names. Check the CSV header.
- Images: photos must be freely licensed (e.g. Wikimedia Commons CC BY / CC BY-SA) and credited in About > Image credits (Dec 2026: I chose to drop the on-photo credit line). Never use official or agency player photos.
- Club crests: I chose (Dec 2026) to show crests to identify teams, including the Tottenham crest in the header. They live in `public/images/crests/`, downloaded by `node scripts/fetch_club_crests.cjs` from a hand-written club -> Wikipedia article table. Add new clubs to that table by hand.

## Rules

- Never read, edit, print, or echo `.env`. If a credential ends up anywhere outside `.env`, stop and tell me.
- Explain what you are about to change, and which files, before changing it.
- Prefer the simplest version that works. One file over three. No config systems, no abstractions, no "for later" code.
- Ask before adding a library to `requirements.txt`.
- Don't refactor files I didn't ask about.
- If you are unsure about the data, the question, or what I meant, ask.
- Write code I can read. I am learning. Clear beats clever, always.
- Put data caveats on the About page, not repeated on every page.

## How I work

I am a student learning this. When you write something non-obvious, add one short comment saying why, not what.
