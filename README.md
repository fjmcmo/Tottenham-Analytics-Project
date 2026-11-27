# Tottenham Analytics

An independent recruitment-research workspace for Tottenham Hotspur. Describe the player you want by role, filter about 5,700 player-seasons from Europe's top five leagues (2024/25 and 2025/26), keep notes on the players you like and group them into recruitment cases.

## What's in it

- **Player discovery**: pick a position and role, then adjust percentile sliders or exact cutoffs for the stats that matter for that role.
- **Investigations**: open a player's full source record and write your own observations.
- **Research cases**: turn a squad need into a case with a question, a saved search and a shortlist.
- **Recruitment history**: a small, source-linked sample of past Spurs signings.
- **Squad overview** (local only): a role-by-role review of the current squad, built from FotMob player reports that can't be republished.

Notes and saved searches are stored in your browser's local storage. Nothing is uploaded.

## Run it locally

```bash
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
flask --app app.main run
```

Then open http://127.0.0.1:5000.

Optional: `node scripts/scouting-data-server.cjs` serves the extra local datasets in `data/derived/` to Player discovery.

## Tests

```bash
python -m unittest discover -s tests
node --test "tests/*.cjs"
```

## Stack

Python 3.12 and Flask, with Jinja templates, plain CSS and plain JavaScript. There is no build step. It's deployed on Vercel.

## Data

See the site's About page for sources and caveats. This is a fan project and isn't affiliated with Tottenham Hotspur.
