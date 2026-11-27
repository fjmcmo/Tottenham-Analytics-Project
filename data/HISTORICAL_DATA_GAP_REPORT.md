# Tottenham Analytics — Historical Data Gap Report

**Review date:** 2026-11-09 UTC  
**Scope:** Historical player-season, match, player-match, lineup, and event data for Brighton 2022/23–2023/24, Marseille 2024/25, and Tottenham 2026/27. Existing raw data was preserved. The only new download is the public-domain OpenFootball Ligue 1 2024/25 match file.

## 1. Executive summary

This phase closes one historical gap: it acquired the OpenFootball Ligue 1 2024/25 season snapshot and derived **34 Marseille league match records**, with dates, opponents, scores, matchday, and source provenance. The source contains 306 league matches, all with full-time scores; Marseille has 17 home and 17 away matches. The source is explicitly public domain.

It does **not** close the central player-data gap. There are still no complete Brighton player-season populations for 2022/23 or 2023/24, and no historical player-match statistics, lineups, or event data for Brighton or Marseille. The existing 32 Marseille player-season rows remain useful but have incomplete metric/ID coverage and no independently verified source provenance. Tottenham has current FPL data, not a complete tactical player-match dataset.

No public source examined in this phase supplied both the required historical player coverage and a clear permission basis for reuse. Where a source was disallowed, blocked, only a leaderboard, or explicitly disclaimed data ownership, it was not used as a workaround.

## 2. Verified coverage

| Target | Match results | Player-season population | Player-match | Lineups / events | Status |
|---|---:|---:|---:|---:|---|
| Brighton 2022/23 | 38 league matches in existing Football-Data data | 0 rows for this season in `data/player_seasons.csv`; existing FotMob files are top-three category leaderboards, not a population | None | None | Player-season gap remains |
| Brighton 2023/24 | 38 league matches in existing Football-Data data | 0 rows for this season in `data/player_seasons.csv`; existing FotMob files are top-three category leaderboards, not a population | None | None | Player-season gap remains |
| Marseille 2024/25 | **34/34** league matches now acquired from OpenFootball | 32 unique player rows already exist in `data/player_seasons.csv` | None | None | Results acquired; player data still needs verification and match-level expansion |
| Tottenham 2026/27 | 9 completed Football-Data results validated; FPL has 38 fixtures | 672 unique Premier League FPL players; 41 current Tottenham roster records (26 with minutes > 0) | 395 player-fixture rows for the current 41-player roster across 10 started fixtures; 9 finished and 1 unfinished/live at retrieval | FPL `starts` indicators only; no full lineups, formations, or event timeline | Current-season coverage only; not equivalent to historical player-match detail |

### Marseille match validation

- Raw OpenFootball file: 306 Ligue 1 fixtures/results.
- Marseille rows: 34; all 34 have full-time scores and unique date/home-team/away-team keys.
- Venue split: 17 home, 17 away.
- League fixture keys are unique across all 306 rows.
- OpenFootball supplies no provider match IDs, player IDs, player stats, team match statistics, lineups, or event records.

### Existing Marseille player-season rows

`data/player_seasons.csv` has 32 Marseille rows for 2024/25 and 32 distinct player names. It is not overwritten. Reported field availability in that file:

- FBref-prefixed goals, assists, shots, and shots on target: populated for 32/32.
- Explicit Understat minutes: 29/32; Understat xG and xA: 29/32.
- Explicit SofaScore minutes: 28/32; SofaScore player IDs: 28/32.
- SofaScore expected goals: 23/32; expected assists: 28/32.
- FIFA IDs: 22/32.

These are existing merged records with missing upstream raw-file/retrieval provenance; the row count alone does not prove a complete or reconciled player population.

## 3. Data acquired in this phase

### OpenFootball Ligue 1 2024/25

- **Raw snapshot:** `data/raw/openfootball/france_ligue1_2024-2025.json`
- **Derived Marseille results:** `data/derived/openfootball/marseille_ligue1_2024-2025.csv`
- **Reproducible acquisition/validation:** `scripts/acquire_openfootball_marseille_matches.py`
- **Source file:** [OpenFootball French Ligue 1 2024/25 JSON](https://raw.githubusercontent.com/openfootball/football.json/master/2024-25/fr.1.json)
- **Source/project license statement:** [OpenFootball repository](https://github.com/openfootball/football.json) states the football data is public domain.

The raw response is cached and not overwritten. The script checks the expected league/season, the 306-match count, missing full-time scores, duplicate fixture keys, and Marseille's 34 fixtures before producing the derived CSV. A differing existing derived file causes an explicit error rather than replacement. The manifest records the source, retrieval timestamp, checksum, match counts, license, absent IDs, and field definitions.

OpenFootball's season file provides only fixtures/results (date, time, round, teams, full-time score, and some half-time scores). It does not satisfy the requested Marseille lineup, substitution, player-minute, player-stat, or event coverage.

## 4. Source-by-source results

| Source | Result for this task | Decision |
|---|---|---|
| **OpenFootball** | Public-domain 2024/25 Ligue 1 JSON retrieved successfully; 306 league match records; 34 Marseille results validated. No player or tactical match data. | Used for Marseille results only. |
| **Existing Football-Data.co.uk files** | Existing Brighton 2022/23 and 2023/24 files each contain all 38 league matches; current Spurs export contains 9 completed matches. No Marseille 2024/25 file is stored locally. The prior audit recorded that the site's robots policy excludes `ChatGPT-User`; no additional request was made. | Reused existing data; did not fetch Marseille from this site. |
| **Official FPL API** | Previously acquired current 2026/27 PL player totals and player histories. It is not a historical Brighton 2022/23/2023/24 player archive; its captured match fields are fantasy statistics rather than progressive passing, pressure, carrying, or full event data. | Existing Tottenham files retained; no redundant download. |
| **FotMob** | Existing local files are category leaderboards, not complete player populations. Current `robots.txt` explicitly says `Disallow: /api/*` for general user agents. | No further API requests. |
| **FBref** | Prior low-volume access attempt returned HTTP 403. No workaround or scraper retry was used. | Not acquired. |
| **Understat** | Prior season-page checks returned the same placeholder response rather than season player data. | Not acquired; no alternate scraping route attempted. |
| **SoccerData** | A Python collection/wrapper library, not an independent rights-cleared data publisher. Using it to fetch FBref/Understat would not change the upstream access or licensing status. | Not used to bypass upstream restrictions. |
| **StatsBomb Open Data** | Previously checked public competition/season metadata does not cover the required target team-seasons comprehensively. It cannot provide complete Brighton 2022/23 and 2023/24 populations or Marseille 2024/25 match coverage. | Not imported for these targets. |
| **Vaastav FPL historical GitHub mirror** | Repository contains useful past FPL snapshots, but its license file says the underlying data is property of the Premier League and Understat and that the maintainer does not own it. Its code license does not establish rights to redistribute the data. | Reviewed but not imported. |

The Premier League website is crawlable at ordinary page paths according to its current robots file, but no public historical player-stat export with clear bulk-use terms was identified in this phase. No undocumented API route was probed or used.

## 5. Data quality and metric definitions

- **OpenFootball:** `home_score`/`away_score` are full-time goals; half-time goals are retained only when present. `date`, `time`, team labels, and matchday are copied from the provider. There is no provider match ID; the derived data leaves that field blank rather than inventing one.
- **Football-Data:** match-level results and team statistics such as shots, shots on target, corners, fouls, and cards; no player identities, lineups, or individual match stats. Historical CSV schemas vary by season. Use source-specific definitions and preserve original columns.
- **FPL:** FPL player-season totals can include a player's prior team following a transfer; the derived file marks roster team at retrieval separately. Player-history categories are FPL-specific and are not interchangeable with provider ratings or advanced event metrics.
- **FotMob snapshots:** top-three leaderboard result rows must not be interpreted as the complete player population. Metric display labels and statistical keys can differ between seasons.
- **Existing `player_seasons.csv`:** provider-prefixed columns are not a common metric schema. xG, xA, minutes, IDs, and rates have provider-specific definitions and coverage; do not merge them as if they were identical.
- No name-only cross-provider player matching was added. FPL, SofaScore, FotMob, FBref, Understat, and FIFA identifiers remain separate namespaces.
- Historical match-level records do not substitute for player-match consistency data. No progressive passing, pressure, recoveries, carries, or defensive actions have been inferred from team totals.

## 6. Remaining unavailable data

1. **Complete Brighton player-season populations for 2022/23 and 2023/24.** No usable authorized dataset was acquired. The existing FotMob top-three files are incomplete, FBref is currently 403, Understat did not serve the requested tables, and the reviewed FPL mirror disclaims ownership of its underlying data.
2. **Brighton and Marseille player-match statistics.** No lawful, accessible match-stat source was identified for these specific seasons in the current environment.
3. **Marseille lineups, substitutions, minutes, positions, and match ratings.** OpenFootball has only fixtures/results.
4. **Historical lineups, formations, and events for all target clubs.** No source in the current local collection supplies these.
5. **Current Tottenham full match detail.** The current FPL histories are limited to the players on the roster when acquired and fantasy-score categories. They are not a complete record of every player who represented Tottenham during the season.
6. **Reconciled identity map.** Existing player-season data has missing provider IDs, and no stable cross-provider player/team key has been established.

## 7. Recommended next steps

1. Obtain either an authorized provider account/export or written data-use permission for historical Premier League player data and match-level events. This is the blocker for complete Brighton player populations and player-match scouting profiles.
2. For Marseille 2024/25, request a licensed Ligue 1 player/match export (lineups, substitutions, minutes, and individual statistics). Keep the acquired OpenFootball results as a public-domain match-results source, not a substitute for that export.
3. Ask the owner of the existing `data/player_seasons.csv` for its source files and retrieval details; reconcile Marseille's 32 rows against the 2024/25 squad/appearance population before calling it complete.
4. Preserve provider IDs, definitions, and raw response references when authorized data is received. Add reviewed identity crosswalks rather than joining on names alone.
5. Do not publish or redistribute FPL/FotMob/Football-Data or mirrored player-stat data until the relevant provider terms explicitly permit it.

## Final assessment

The Marseille **match-results** gap is closed with a validated, public-domain source. The success definition for the project is **not met**: complete Brighton player-season populations, independently validated Marseille player coverage, and historical player-match/lineup/event data remain unavailable. Acquiring those data requires an authorized provider or owner-supplied export; the current sources and access conditions do not justify bypassing restrictions or treating incomplete leaderboards as complete datasets.
