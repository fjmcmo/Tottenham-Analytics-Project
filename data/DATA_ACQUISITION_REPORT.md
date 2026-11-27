# Tottenham Analytics — Historical Data Acquisition Report

**Acquisition date:** 2026-11-08 (local machine time)  
**Scope:** Acquire permitted public data for the target seasons, preserve raw responses, build source-specific derived exports, and validate coverage. No database or website files were changed.

## 1. Executive summary

The project now has a source-preserving acquisition path for Tottenham's current 2026/27 Premier League data through the public Fantasy Premier League (FPL) API. The acquisition downloaded one full bootstrap response (672 player records), the fixture list, and 41 player-history responses for the Tottenham roster at retrieval time. It generated a full Premier League season-stat export and a Tottenham-specific player-match export. All 41 requested player-history responses succeeded.

The existing Football-Data.co.uk CSVs already provide all 38 Brighton league matches in each of 2022/23 and 2023/24 and nine completed Tottenham matches through 2026-11-02. The 2024/25 `data/player_seasons.csv` already contains 32 unique Marseille player rows; it was not overwritten. Football-Data match coverage for Marseille 2024/25 is not present locally.

**The acquisition remains materially incomplete for the intended scouting objective.** FotMob's current `robots.txt` disallows its `/api/*` paths for general clients, FBref returned HTTP 403, and Understat season URLs returned the same placeholder page rather than usable data. No access controls or anti-bot measures were bypassed. No qualifying openly licensed historical source for Brighton player-season records in 2022/23 and 2023/24 was found. Consequently, player-match statistics, lineups, and event data for Brighton and Marseille remain missing.

## 2. Sources accessed and files created

### Public FPL API — accessed successfully

Used these read-only JSON endpoints:

- `https://fantasy.premierleague.com/api/bootstrap-static/`
- `https://fantasy.premierleague.com/api/fixtures/`
- `https://fantasy.premierleague.com/api/element-summary/<element_id>/`

The bootstrap and fixture endpoints returned HTTP 200. All 41 current Tottenham roster player-summary requests completed with zero failures. Requests were serialized at approximately one request per second with bounded retries for transient errors. Raw responses were saved before transformation.

**New raw files:**

- `data/raw/fpl/bootstrap-static.json`
- `data/raw/fpl/2026-2027/fixtures.json`
- `data/raw/fpl/2026-2027/element_summaries/<FPL-player-id>.json` — 41 files
- `data/raw/fpl/acquisition.log`

**New derived files:**

- `data/derived/fpl/2026-2027/premier_league_player_season_stats.csv` — 672 Premier League player rows, including 41 players on Tottenham's FPL roster at retrieval.
- `data/derived/fpl/2026-2027/tottenham_fixtures.csv` — 38 Tottenham fixtures: 9 finished, 1 started but unfinished at retrieval, and 28 not yet started.
- `data/derived/fpl/2026-2027/tottenham_player_match_stats_with_fixture_context.csv` — 395 player-fixture rows across 10 started fixtures, including explicit fixture status and score context.
- `data/derived/fpl/2026-2027/tottenham_player_match_stats.csv` — an earlier export from the same raw responses without the added fixture-status columns. The fixture-context version is the recommended file; both are retained.
- `data/derived/football_data/target_club_matches.csv` — 85 source-preserving match rows for Brighton 2022/23 and 2023/24 and Tottenham 2026/27. It does not include Marseille 2024/25 because that file is not local.

The raw directory now contains 91 files (the 47 files present before this task plus 44 new FPL files). `data/raw/manifest.json` now records the FPL source URLs, provider IDs, file paths, hashes, row counts, retrieval times, and failures. It also records a checksum and coverage summary for the existing `data/player_seasons.csv`, without changing that file.

### Existing sources retained; no unnecessary redownload

- The existing Football-Data CSVs were reused. No existing raw file was replaced.
- Existing FotMob league and topstats snapshots were retained unchanged. **No new FotMob API payloads were downloaded.** Its live robots policy disallows `/api/*` to general clients; the old snapshots are not permission to make further requests.
- `data/player_seasons.csv` was retained unchanged. It covers the five major European leagues for 2024/25 and 2025/26 (5,693 rows total) and includes Marseille 2024/25.
- No database imports or schema changes were made.

### Sources not usable for this acquisition

- **FotMob:** `robots.txt` contains `Disallow: /api/*` for `User-agent: *`. The project did not make further API requests.
- **FBref:** direct page request returned HTTP 403. No workaround was attempted.
- **Understat:** public EPL 2022/23, EPL 2023/24, Ligue 1 2024/25, and EPL 2026/27 page requests all returned the same 26,719-byte placeholder page, with no season/player dataset. No scraping workaround was attempted.
- **StatsBomb Open Data:** its public competition metadata was previously checked; target seasons needed here (Brighton 2022/23–2023/24, Marseille 2024/25, Tottenham 2026/27) are not represented with the required event coverage. It was not downloaded for these targets.
- **Football-Data.co.uk 2024/25 Ligue 1:** the existing local raw directory has no `F1.csv` for 2024/25. Its robots policy explicitly excludes `ChatGPT-User` from the site; the file was not fetched in this task.
- **GitHub datasets:** the review found no openly licensed, complete Brighton player-season dataset for both 2022/23 and 2023/24. Candidate files were scraper-derived, incomplete, or lacked an upstream data license; none were imported.

Public HTTP availability alone is not evidence of permission to bulk redistribute. The FPL API's general data-reuse terms were not verified; treat acquired FPL data as internal research material until the terms are reviewed.

## 3. Target coverage matrix

“Match rows” distinguishes complete source match records from the current status of the season. Player-season coverage for Marseille refers to the existing merged file, not to this task's downloads.

| Target | Match records | Player-season data | Player-match stats | Lineups / formations | Event-level data | Assessment |
|---|---|---|---|---|---|---|
| Brighton 2022/23 | 38/38 league matches in existing Football-Data `E0.csv` | No complete local player population; only top-three FotMob snapshots from prior acquisition | None saved | None saved | None | Match coverage complete; scouting player coverage incomplete |
| Brighton 2023/24 | 38/38 league matches in existing Football-Data `E0.csv` | No complete local player population; only top-three FotMob snapshots from prior acquisition | None saved | None saved | None | Match coverage complete; scouting player coverage incomplete |
| Marseille 2024/25 | No local Football-Data match file | 32 unique player rows already present in `data/player_seasons.csv`; useful but provider coverage/IDs are incomplete | None saved | None saved | None | Player-season data exists; match and player-match coverage is missing |
| Tottenham 2026/27 | 9 completed match records in existing Football-Data `E0.csv`; one additional fixture was started/in progress at FPL retrieval | 672 player-season rows across the league from FPL; 41 current Tottenham roster rows, 26 with minutes > 0 | 395 rows for current-roster players across 9 finished plus 1 started/uncompleted fixture | FPL provides a `starts` indicator, not complete lineup, formation, or position-by-match | None | Best current coverage, but incomplete roster history and limited metrics |

### Existing player-season dataset

`data/player_seasons.csv` was not modified and is not part of `data/raw/`. The manifest now records its checksum and row counts. It contains:

| Season | Rows | Marseille rows | Marseille unique players |
|---|---:|---:|---:|
| 2024/25 | 2,854 | 32 | 32 |
| 2025/26 | 2,839 | 38 | 38 |

All 32 Marseille rows have `nineties`/`season_nineties` values and non-empty FBref goals, assists, shots, and shots-on-target fields. Explicit provider minutes are available for 29/32 players in Understat (`us_minutes`) and 28/32 in SofaScore (`ss_minutesPlayed`). Understat xG and xA are present for 29/32; SofaScore expected goals are present for 23/32 and expected assists for 28/32. SofaScore player IDs are present for 28/32 and FIFA IDs for 22/32. The 32 rows are a useful existing player-season population, but the upstream raw files and acquisition timestamps were not in the manifest, so independent completeness and provider-level reconciliation remain outstanding.

## 4. Current-season data content

The FPL bootstrap contains 672 unique provider player IDs. The derived player-season export has 119 columns, including original FPL fields and acquisition/provenance fields. The data includes:

- **Attacking / expected performance:** minutes, starts, goals, assists, own goals, penalties missed, expected goals, expected assists, expected goal involvements, expected goals conceded, and associated per-90 fields.
- **Defensive / goalkeeper:** clean sheets, goals conceded, saves, penalties saved, tackles, recoveries, clearances-blocks-interceptions, defensive contributions, and cards.
- **FPL composite measures:** influence, creativity, threat, ICT index, bonus, BPS, points, and related ranks.
- **Roster and availability-at-retrieval fields:** current team, position group, player status, current news/chance fields, cost/value and selection information.

The 41 Tottenham `element-summary` responses provide player-by-fixture fields including fixture/opponent, home/away, score, minutes, starts, goals, assists, clean sheets, goals conceded, cards, saves, bonus/BPS, influence/creativity/threat/ICT, tackles, recoveries, clearances-blocks-interceptions, defensive contribution, and expected-goal measures.

These are **FPL-defined competition-level totals and FPL-scored match records**, not team-specific advanced scouting statistics. The bootstrap's current team is recorded as `current_team_id_at_retrieval`; a player who transferred during the season may have season totals from an earlier club. The player-match export only retains the current Tottenham roster's history rows whose fixture IDs belong to Tottenham fixtures. Players who have since left Tottenham are not guaranteed to be present in those 41 summaries.

## 5. Validation results

1. **Player and fixture counts:** 672 distinct player IDs in the league season export; 41 current Tottenham roster IDs; 38 Tottenham fixtures; 9 finished and 1 started but unfinished at retrieval.
2. **Target match count:** the derived Football-Data target export has 85 rows: Brighton 38 in 2022/23, Brighton 38 in 2023/24, and Tottenham 9 completed matches in 2026/27.
3. **Player history completeness:** 41/41 current Tottenham roster history requests succeeded; zero failed summaries. Each requested player ID had a raw response file.
4. **Season-total reconciliation:** for each of the 41 current Tottenham roster players, bootstrap minutes, starts, goals, and assists equal the sums of that player's `element-summary` history. **164/164 comparisons matched.**
5. **Uniqueness:** all 672 player-season export IDs are unique. All 395 player-match rows have unique `(player_id, fixture_id)` keys. No missing IDs were found in the league bootstrap or the 41 summary requests.
6. **Minutes and appearances:** 26/41 current Tottenham roster players had season minutes greater than zero; 15 had zero minutes. In the 395 player-match rows, 159 have minutes > 0 and 110 are marked as starts. Match-row minutes range from 0 to 90. Zero-minute entries are retained and are not counted as appearances.
7. **Current match reconciliation:** the nine finished Tottenham fixtures in the FPL fixture data match the nine Football-Data results by date and score (9/9).
8. **Source ID strategy:** FPL player IDs are preserved and are not equated with FotMob, SofaScore, FBref, or FIFA IDs. No name-only automatic merges were made.
9. **Manifest and files:** all downloaded raw responses are referenced in the FPL manifest entry with hashes. `data/player_seasons.csv` coverage and checksum are recorded separately as an existing dataset. No raw file or database was overwritten.

## 6. Data quality and remaining limitations

- Player IDs are provider-specific. The existing merged dataset includes provider-specific ID columns, with some missing values; it does not supply a verified universal player ID crosswalk.
- Team names and IDs differ by provider. Football-Data's `Tottenham`/`Brighton` names, FPL's `Spurs` team ID, and other providers' team labels need a crosswalk.
- FPL match history is not an event timeline. FPL `starts` is not a full lineup; it does not establish a formation, on-pitch position, substitutions, or tactical role.
- FPL does not provide the requested full player-level passing attempts/completions, pressure, progressive passes/carries, defensive/aerial duels, or player match rating in the captured endpoint fields.
- FPL news/chance/status fields are snapshots at retrieval and are not an injury history. Do not treat them as reliable historical availability records.
- Expected-goal and composite metric definitions are provider-specific; retain source and original field names. Do not merge FPL values with FotMob, FBref, or Understat metrics without definition and provenance metadata.
- Football-Data match CSV columns differ across seasons. Existing historical CSVs have match-level statistics and odds, but no player-level IDs, lineups, or player-match data. `HxG`/`AxG` are not present in the two older target seasons' files.
- The FPL fixture list contains future and in-progress fixtures; only finished match results should be treated as final.
- No season is represented as having complete Brighton or Marseille player-match data. The acquisition did not fabricate or fill missing values.

## 7. Remaining acquisition priorities

1. **Brighton 2022/23 and 2023/24 full player-season data:** acquire through a source with explicit permission for automated access and a clear reuse license, or provide an authorized dataset/API. FotMob's API paths are disallowed by its robots policy; FBref currently responds 403; the GitHub snapshots reviewed do not have both coverage and upstream rights.
2. **Marseille 2024/25 match data:** obtain a permitted Ligue 1 match-results/statistics file and reconcile it to the existing 32 player-season rows. No local match file was added because the accessible Football-Data source excludes ChatGPT-User in its robots policy.
3. **Player-match stats and lineups for Brighton and Marseille:** use an authorized provider or owner-supplied export. Existing league summaries and FPL data do not provide these.
4. **Tottenham match detail:** FPL provides fixture-level player fantasy stats, but detailed lineups/events, passing, pressure, carries, and ratings still need an authorized match-data provider.
5. **Event data:** identify an openly licensed provider covering the actual Brighton, Marseille, and Tottenham seasons before ingesting. StatsBomb Open Data's available competition/season sample does not cover these target seasons comprehensively.
6. **Identity mapping:** build provider-key crosswalks using IDs where available, with human-reviewed aliases for missing IDs. Keep uncertain matches unresolved; never join solely on player name.
7. **Terms review:** verify permitted internal use and redistribution rules for each provider before production or publication.

## Final assessment

**Additional data is still required before the platform can support serious De Zerbi-specific scouting.** We now have a repeatable, rate-limited FPL acquisition script and current Tottenham season/fixture/player-history data, plus existing match coverage for the two Brighton seasons and existing multi-provider Marseille 2024/25 player-season rows. The most important gaps remain complete Brighton historical player populations, Marseille 2024/25 match records, and authorized player-match/lineup/event data for all target periods.
