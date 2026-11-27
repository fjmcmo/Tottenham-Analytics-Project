# Tottenham Hotspur 2026/27 Player-Season Data Report

**Assessment date:** 2026-11-09  
**Outcome:** No new player-season dataset was acquired. The strongest free
candidate is the Official Fantasy Premier League (FPL) API, but the Premier
League's Terms of Use require prior written approval to create a database from
its material. The existing local snapshots are also stale and do not establish
complete Tottenham appearance coverage.

## Executive summary

The project already has an FPL snapshot containing **672 Premier League
players**, including **41 players listed in the Tottenham roster at retrieval**.
The existing 41 player-history responses identify **26 Tottenham players with
minutes** across **9 completed fixtures**, with the latest completed fixture
in that snapshot on **2026-10-31**. Those 26 are only the players observed in
histories for the current Spurs roster; prior Tottenham players who moved to
another club are not exhaustively checked.

The cached fixture response lists Tottenham's **2026-11-07** match as started
but unfinished, despite this audit being run on 2026-11-09. It therefore
cannot support a current-to-date report. The 9 completed FPL scorelines do
match the 9 Tottenham results in the local Football-Data.co.uk Premier League
CSV, but that validates only those matches, not player-population completeness.

The official FPL API exposes useful free fantasy statistics, stable FPL
element IDs, basic positions, birth dates, and player-match histories. However,
its public availability does not grant permission to create a persistent
player-season database. The Premier League [Terms of Use](https://www.premierleague.com/en/terms-and-conditions)
allow reasonable private/personal downloads but prohibit other uses,
including creating a database from downloaded material, without prior written
approval. No such approval is documented in this project. For that reason,
this task did **not** make bulk FPL requests, copy or refresh raw responses, or
write a new player-season extract. One read-only web access check was made to
confirm the public endpoint responds; no response was saved as project data.

No free source was found that both (a) provides current, comprehensive
Tottenham player-season coverage and (b) has data-use permission established
for this project. **The requested comprehensive dataset is not available yet.**
No source-acquisition script or standardized player-season file was created
because the only locally evidenced full-population candidate is subject to
the approval requirement above. A local-only audit helper is provided instead.

## Existing local coverage verified

| Dataset | Verified local coverage | Completeness finding |
|---|---:|---|
| FPL Premier League bootstrap player-season response | 672 player rows | All-league player list, not a Tottenham-only appearance population; current-team totals can include a player's other-club season statistics. |
| Players currently assigned to Spurs in bootstrap | 41 | Current roster at snapshot time; it does not identify all players who represented Spurs earlier in the season. |
| Current Spurs roster players with season minutes | 26 | Present in the snapshot; does not prove the absence of former Spurs players with appearances. |
| FPL element-summary raw files | 41 | Histories were acquired for the 41 current-roster players only. |
| Spurs appearances in those cached histories | 159 player-match rows; 26 observed players | Limited to those 41 IDs and the cached fixture status; not a comprehensive player population. |
| Tottenham fixtures in schedule | 38 | Normal season schedule. |
| Completed Spurs fixtures in cached response | 9 | Latest marked complete: 2026-10-31. |
| 2026-11-07 Tottenham fixture in cached response | Started, not finished | Indicates the saved response is stale relative to the audit date. |
| Football-Data.co.uk current-season Spurs results | 9 match rows | All 9 scorelines match the 9 completed FPL fixture scores by date. This is a match-result cross-check only. |

The local audit is reproducible with
[`audit_tottenham_2026_27_cached_data.py`](../scripts/audit_tottenham_2026_27_cached_data.py).
It reads local files only, makes no network requests, and prints its results to
the terminal. The source counts and limitation are also recorded in
`data/raw/manifest.json`.

The existing files were preserved:

- Raw FPL snapshots: `data/raw/fpl/bootstrap-static.json`,
  `data/raw/fpl/2026-2027/fixtures.json`, and
  `data/raw/fpl/2026-2027/element_summaries/`.
- Existing all-player season table:
  `data/derived/fpl/2026-2027/premier_league_player_season_stats.csv`.
- Existing Tottenham histories:
  `data/derived/fpl/2026-2027/tottenham_player_match_stats_with_fixture_context.csv`.

These are pre-existing downloads and were not refreshed or overwritten.

## Source assessment

| Source | Actual coverage or access finding | Decision |
|---|---|---|
| **Official FPL API** | Existing snapshot has 672 Premier League players, 41 current Spurs roster entries, and 41 matching history files. The stats include minutes, starts, goals, assists, xG, xA, expected goal involvements, expected goals conceded, saves, goals conceded, clean sheets, cards, tackles, recoveries, and a combined clearances/blocks/interceptions value. Match histories provide FPL-scored player-match values. | Best apparent free statistical coverage, but no new requests or dataset extraction without prior written approval under the Premier League Terms of Use. Existing snapshot is stale and incomplete for an exhaustive Spurs appearance population. |
| **OpenPlay data-v0.1.0** | Broad event-derived player and match statistics, but its fixed release ends at 2025/26. It has no Tottenham 2026/27 matches. Its declared CC BY 4.0 license is subject to an unresolved upstream WhoScored/Opta rights caveat. | Cannot provide the requested current season as of this date. |
| **FotMob** | Existing topstats files are leaderboard samples, not full player-season populations. The previously checked current robots policy disallows general `/api/*` requests. | Not used; no endpoint restriction bypass attempted. |
| **FBref** | Previous project requests returned HTTP 403; no rights-cleared bulk data source was established. | Not used; no circumvention attempted. |
| **Understat** | Previous checks returned placeholder pages, and compatible bulk reuse permission was not established. Its xG-centric statistics would also not satisfy the requested full tactical metric set alone. | Not used. |
| **Premier League public statistics** | Current Premier League Terms of Use reserve rights and require prior written approval for database creation from site material. | Not used for new acquisition absent written approval. |
| **Football-Data.co.uk** | Local 2026/27 Premier League CSV has 90 league match rows and 9 Tottenham results. It supplies match results and selected team-level statistics, not player identities or individual player-season statistics. | Useful independent match-result check, not a player-data replacement. |
| **OpenFootball** | Public-domain fixture/result records without player statistics or lineups. | Not a player-season source. |
| **StatsBomb Open Data** | Public competition catalog does not include 2026/27 Premier League. | Does not cover the target season. |

Public API access, a Python client library, or a code repository's software
license is not evidence that underlying player data may be collected into a
database. In particular, the Premier League terms make prior written approval
a prerequisite here.

## Metrics and limitations

### Present in the FPL snapshots

The current local bootstrap fields include player ID, first/last/web names,
current team, FPL position type, birth date, minutes, starts, goals, assists,
clean sheets, goals conceded, own goals, penalties saved/missed, cards, saves,
tackles, recoveries, combined clearances/blocks/interceptions, defensive
contribution, xG, xA, expected goal involvements, and expected goals conceded.
Per-match histories include corresponding FPL-scored values and fixture
context.

FPL's `defensive_contribution` is a fantasy-game scoring statistic, not a
pressure or counterpressing event measure. `clearances_blocks_interceptions`
is combined, not three separate values. FPL position codes are broad position
groups, not tactical roles or secondary positions. The current bootstrap
doesn't establish the club for each historical player appearance after a
transfer; current roster membership is not a valid filter for past club
appearances.

### Not supplied or not established

The available FPL schema does not provide complete values for total passes,
pass completion, forward/progressive passes, carries, progressive carries,
successful dribbles, touches in the box, through balls, long passes, possession
losses, separate interceptions/clearances/blocks, pressures, aerial duels,
post-shot xG, goals prevented, distance covered, sprints, or top speed. Treat
these fields as unavailable—not zero. The public source lacks the event and
tracking context needed to infer them reliably.

OpenPlay provides many of those measures for Brighton and Marseille historical
seasons, but provider IDs and definitions differ. An FPL `player_id` must not
be equated with an OpenPlay `player_id`; no verified cross-provider mapping
was created.

## Validation results

- **Unique Tottenham players in a comprehensive 2026/27 population:** Not
  verified. The limited current-roster histories identify 26 players with
  minutes, not every player who may have appeared.
- **Players with minutes:** 26 among the 41 current roster rows in the cached
  snapshot.
- **Matches covered:** 9 completed Tottenham league matches in cached FPL
  fixtures; 38 scheduled in the season.
- **Latest match included:** 2026-10-31. The 2026-11-07 fixture is marked
  started but unfinished in the local snapshot.
- **Every Tottenham player who appeared:** Not verified. Only current-roster
  histories were downloaded, so any player who later left Spurs could be
  omitted.
- **Missing values by category:** A complete Tottenham player-season file was
  not created. For the requested tactical fields absent from the source
  schema, values are unavailable for the entire target population. Within the
  existing bootstrap, values are source-reported per field, but are not
  validated as Spurs-only for players with multi-club seasons.
- **Duplicate player records:** The existing bootstrap has unique player IDs;
  no new normalized Tottenham dataset was produced or duplicate check claimed.
- **Positions and identities:** FPL IDs are stable within FPL. Position
  categories are broad; secondary/tactical roles are absent. No verified
  mapping to OpenPlay IDs exists.
- **Independent reconciliation:** All 9 completed FPL fixture scorelines
  match the 9 Tottenham rows in the local Football-Data.co.uk file. This does
  not validate player statistics. The fixture snapshot's unfinished
  2026-11-07 match is a material staleness issue.
- **Definitions versus Brighton/Marseille:** OpenPlay's minutes include
  stoppage time; its xG is its own event-level model and it has explicit
  progressive-pass definitions. FPL minute and xG/xA values use FPL's
  competition/statistics pipeline. Do not combine rates or totals as if the
  definitions were equivalent.

## Recommended next steps

1. **Request written permission from the Premier League** covering the intended
   FPL/API retrieval, local database creation, retention, and project use. If
   permission is granted, save the authorization and terms scope, then refresh
   the bootstrap/fixtures and retrieve histories for the full Premier League
   player ID set at a low request rate. Derive Spurs appearances from fixture
   opponent/team identity, not current roster membership.
2. If approval is not available, obtain a free dataset whose underlying
   player-stat rights explicitly permit this use. Require full player-match
   rows or all-player season tables and matching 2026/27 Tottenham fixture
   coverage before acquisition.
3. Use current public match results only for fixture-level validation.
   Football-Data.co.uk cannot close the player-stat gap.
4. Retain the OpenPlay historical data as a separate provider. Build any
   identity crosswalk only from corroborating data and preserve source IDs.
5. Continue video analysis for press resistance, pressure reception,
   positioning, and off-ball movement; the currently identified free sources
   do not measure those reliably.

## Final assessment

**We do not yet have a complete, validated, current Tottenham 2026/27
player-season dataset.** The existing cache is a useful partial snapshot, but
it is one week stale, covers only the current Spurs roster's histories, and
does not validate all players who appeared. The best free candidate is the
FPL API, but written Premier League approval is needed before creating or
refreshing a project database from its data. Until that is obtained or a
rights-cleared alternative is found, the correct status is **blocked—not
complete**.
