# Tottenham Analytics

An independent recruitment-research workspace for Tottenham Hotspur. Describe the player you want by role, filter the live 2026/27 Premier League season plus about 5,700 player-seasons from Europe's top five leagues (2024/25 and 2025/26), keep notes on the players you like and group them into recruitment cases.

## What's in it

- **Squad review**: every position in the current squad, ranked by fixed rules using this season and the two before it.
- **Player discovery**: pick a position and role, then adjust percentile sliders or exact cutoffs for the stats that matter for that role.
- **Investigations**: open a player's full source record and write your own observations.
- **Research cases**: turn a squad need into a case with a question, a saved search and a shortlist.
- **Tottenham identity**: how De Zerbi likes to play, what each position has to do in his system, and a source-linked sample of recent Spurs signings.

## Update the 2026/27 data

```bash
node scripts/refresh_2026_27.cjs       # download the latest gameweeks, rebuild season totals
node scripts/build_squad_2026_27.cjs   # rebuild the squad review
```

This runs automatically every morning at 09:00 UTC through GitHub Actions (`.github/workflows/data-refresh.yml`): it refreshes the data, runs the tests, and commits only if there were new matches, which Vercel then deploys. You can also run it by hand from the Actions tab, or run the two commands above locally and commit the changed files in `public/data/` and `app/data/`. 2026/27 data is FotMob match data from [FPL-Core-Insights](https://github.com/olbauday/FPL-Core-Insights).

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
