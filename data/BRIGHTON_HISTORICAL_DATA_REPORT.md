# Brighton Historical Player-Season Data Report

**Assessment date:** 2026-11-09 UTC  
**Target:** Brighton & Hove Albion, Premier League 2022/23 and 2023/24  
**Outcome:** No complete player-season dataset was acquired. No candidate met both the target-season coverage requirement and the requirement for compatible, sufficiently clear data-use permissions.

## Executive summary

The local `data/player_seasons.csv` has **zero records** for Brighton in either target season (and has no rows for either season at all). The existing FotMob topstats snapshots do contain a small number of Brighton top-three leaderboard appearances: three distinct players in 2022/23 and five in 2023/24. That is not a full player-season population and cannot establish completeness or support season-wide role comparisons.

StatsBomb Open Data is an attractive research resource with event and lineup records, but its actual public competition catalog has no men's Premier League 2022/23 or 2023/24 coverage. Its only men's Premier League seasons listed are 2003/04 and 2015/16. SoccerData is a library that retrieves information from upstream websites; it does not license or independently supply those providers' data. Other reviewed candidates either had no player-level data, no compatible upstream data rights, or no usable coverage.

**No new raw data, derived player-season CSV, or acquisition script was created.** Downloading an incomplete or rights-unclear source would falsely suggest the requested gap was closed. The source findings and actual local coverage are recorded in the manifest and raw-data README.

## Local coverage verified

| Season | Complete Brighton player-season records in `data/player_seasons.csv` | Brighton identities in existing FotMob top-three slots | Full target player population established? |
|---|---:|---:|---|
| 2022/23 | 0 | 3 | No |
| 2023/24 | 0 | 5 | No |

The saved FotMob files contain 66 top lists per season, three entries per category (198 leaderboard rows in each file). Brighton names appearing in those slots were:

- **2022/23:** Deniz Undav, Julio Enciso, Lewis Dunk.
- **2023/24:** Ansu Fati, Lewis Dunk, Pascal Groß, Bart Verbruggen, Carlos Baleba.

Those are category-specific top-three rows, not one row per Brighton player. Players absent from those positions are omitted, and the same player may appear in multiple categories. The FotMob provider IDs are available in these rows under the misspelled source key `ParticiantId`, but they do not form a complete Brighton roster or a reconciled identity map. The previous audit's statement that there were no Brighton top-three entries was incorrect; it has been corrected.

Existing match data remains separate: Football-Data.co.uk has 38 Brighton league match rows in each season, but its files contain team-level match outcomes/statistics, not player-season records or lineups.

## Source-by-source assessment

| Source | Coverage and data | Permission/access finding | Decision |
|---|---|---|---|
| **StatsBomb Open Data** | The current `competitions.json` catalog has 80 competition-season entries. Men's Premier League entries are 2003/04 and 2015/16 only. The catalog has Ligue 1 2022/23, but this is not Brighton and not either requested Premier League season. StatsBomb open data can include match events and lineups for the seasons it does publish. | [StatsBomb Open Data repository](https://github.com/statsbomb/open-data) says data is freely available for research and asks publications to credit StatsBomb and use its logo. The target seasons are absent, so no target files were downloaded. | Not usable for Brighton 2022/23–2023/24. |
| **SoccerData** | The [SoccerData documentation](https://soccerdata.readthedocs.io/en/latest/) describes a Python collection of scrapers/wrappers for ClubElo, ESPN, FBref, Football-Data.co.uk, SofaScore, SoFIFA, Understat, WhoScored, and others. For example, FBref methods expose standard and other player season tables when the upstream source is accessible. | The library's own software license is not an upstream data license. Using its FBref/Understat/SofaScore readers would still retrieve and depend on each provider's terms and access controls. | Not treated as an independent or rights-cleared dataset. |
| **FBref** | Broad historical standard, shooting, passing, possession, defensive, and goalkeeper season tables would be relevant if accessible. | Prior project requests returned HTTP 403. No circumvention or alternate scraping route was attempted. A library wrapper does not change this status. | Not acquired. |
| **FotMob** | Existing snapshots provide top-three rows per statistical list; measured target counts are three and five distinct Brighton players, not full squads. Existing metrics include selected minutes, goals, assists, xG/xA, shots, passing, dribbling, defensive and physical categories, but only for leaderboard leaders. | Current [FotMob robots.txt](https://www.fotmob.com/robots.txt) disallows `/api/*` for general user agents. No new API requests were made. | Existing files retained; not expanded. |
| **Understat** | Historical xG-oriented player metrics could be useful but would not meet all passing/defensive/physical priorities alone. | Previous season-page checks returned the same placeholder response rather than the requested data. No alternate scraping or access-control workaround was attempted. | Not acquired. |
| **Football-Data.co.uk** | Existing Premier League files provide full league match results and selected team-level statistics; no player identities, player-season totals, or lineups. | Its published tables are useful for match-level context but cannot fill a player-season population. | Reused only for existing team-match records. |
| **OpenFootball** | Public-domain match schedules/results, not player-season statistics. Its data structure does not contain player metric records. | The repository describes its data as public domain. The data type does not meet this task. | Not a player-season source. |
| **Premier League website** | Public editorial/stat pages exist, but no rights-cleared bulk player-season export was identified. | Current [Terms of Use](https://www.premierleague.com/en/terms-and-conditions) reserve rights; downloading is limited to reasonable private/personal use, and creating a database or redistributing material requires prior written approval. | Not acquired; written approval or a licensed export is needed. |
| **FPL historical GitHub mirror** | Past-season player totals include FPL fantasy metrics, not the desired full passing/possession/defensive scouting profile. | The [repository license file](https://raw.githubusercontent.com/vaastav/Fantasy-Premier-League/master/LICENSE) says the underlying data is property of the Premier League and Understat and that the maintainer does not own it. Its software license does not establish a right to redistribute that source data. | Not downloaded/imported. |
| **Other GitHub/Kaggle aggregates** | Search surfaced FBref-derived exports and player tables, but not a verified dataset with full target coverage and clear upstream rights. | A repository's code license does not establish that its copied football statistics are licensed for reuse. | No candidate qualified; no data imported. |

The Premier League website's current Terms of Use permit reasonable private/personal downloads but prohibit other uses, including creating a database from its material, without prior written approval. No stats were collected from the site.

### Why the StatsBomb result was not downloaded

The public competition metadata was fetched and inspected directly from the repository's `data/competitions.json`. It records:

- Premier League, 2003/04 — competition ID 2, season ID 44.
- Premier League, 2015/16 — competition ID 2, season ID 27.
- No Premier League 2022/23 or 2023/24 entry.
- Ligue 1 2022/23 — competition ID 7, season ID 235 (not a Brighton season).

Because neither requested Brighton season is in the catalog, downloading StatsBomb files would add no relevant Brighton player-season population. The research-use conditions and source attribution requirements should also be reviewed before using any StatsBomb data in a deployed product.

## Metrics and population status

| Requested metric group | Local complete Brighton season data? | Notes |
|---|---|---|
| Player identifiers, names, team/competition | No | The small FotMob top-three rows contain names and provider IDs only for leaders. No complete roster. |
| Minutes, appearances, starts | No | Some top-three rows have minutes/appearances but only for category leaders. |
| Goals, assists, shooting, chances, xG/xA | No complete population | Some selected FotMob leader rows exist; no all-player table. |
| Passing volume, accuracy, progression, long balls | No complete population | Some relevant FotMob categories are represented only as leaderboards; no complete Brighton values. |
| Dribbles and carries | No complete population | Selected leaderboard rows only; progressive carries are not established for all players. |
| Tackles, interceptions, recoveries, clearances, blocks, aerial metrics | No complete population | Selected leaders only; no complete values or definitions across the squad. |
| Goalkeeper metrics | No complete population | No full Brighton goalkeeper season record acquired. |
| Physical metrics | No complete population | Existing top lists include selected physical categories, but not full squad values. |
| Event-level and match-level player stats | No | No valid Brighton player-match or event dataset acquired. |

No player-season population can currently be declared complete for either season. No player count has been inferred from squad lists, appearances, or leaderboard limits.

## Identity reconciliation

- FotMob leaderboard rows use FotMob's player ID field (`ParticiantId`) and team ID fields.
- The existing multi-provider `data/player_seasons.csv` does not include 2022/23 or 2023/24 rows for Brighton.
- There is therefore no overlap on which to validate an ID crosswalk for these seasons.
- Do not merge records solely by player names; preserve each provider ID namespace and resolve future mappings with an explicit, reviewed crosswalk.

## Validation and reproducibility

- Parsed the local `data/player_seasons.csv`: 5,693 total rows; zero rows with season `2223` or `2324`; zero Brighton rows in either target season.
- Parsed the two local FotMob player stats JSON snapshots: 66 top lists and 198 leaderboard rows per season; Brighton appears as three distinct players in 2022/23 and five in 2023/24.
- Checked StatsBomb's public competition catalog: 80 entries; no men's Premier League target-season entry.
- Checked SoccerData's source list and purpose; it provides retrieval code, not independently licensed upstream datasets.
- No raw or derived data was added or overwritten. The manifest now records this assessment and the source URLs.
- No acquisition script is applicable because no eligible complete source was identified.

## Recommendation

**We do not yet have enough legitimate Brighton player-season data to begin quantitative role-based scouting for these De Zerbi seasons.** The current leaderboards can help with exploratory spot checks only. A complete, authorized player-season export is still necessary; ideally it should include minutes/starts, attacking and passing metrics, defensive/goalkeeper data, stable provider IDs, and documented metric definitions. StatsBomb Open Data does not cover these Brighton seasons, while scraper access to other sources cannot substitute for explicit data-use rights.
