# Tottenham 2026/27 Source Feasibility Investigation

**Investigation date:** 2026-11-09  
**Scope:** Free sources for a comprehensive Tottenham Hotspur 2026/27 Premier
League player-season dataset. Investigation only: no bulk acquisition, new
player-season extraction, or changes to existing data, scripts, manifests,
database, or application were made.

## Executive finding

**No single free source was verified as both comprehensive for Tottenham
2026/27 and available for this project's intended database use.** The most
promising data source is the Official Fantasy Premier League (FPL) API, but the
Premier League Terms of Use require prior written approval to create a
database from Premier League material. The existing FPL snapshots are also
stale and only have player histories for the Spurs roster at the time of
retrieval; they do not prove that every player who appeared for Tottenham is
included.

OpenPlay is the closest structural match to the Brighton and Marseille
historical data, but its latest public release is `data-v0.1.0`, whose stated
coverage ends in 2025/26. It has no Tottenham 2026/27 match data. FotMob's
robots policy disallows general `/api/*` access; FBref and SofaScore checks
returned HTTP 403; and Understat did not provide a usable season dataset in
prior project checks. No alternative with verifiable current season coverage
and data-use permission was established.

The recommended path is to obtain written Premier League approval for the
intended FPL use and database creation, then acquire **all Premier League
player histories**, not only current Spurs roster histories, and assign
appearances to Spurs by fixture and opponent IDs. If approval is not granted,
the project needs a genuinely rights-cleared public dataset or a provider
authorization; current public access alone is not enough.

## Existing local coverage verified

The existing FPL snapshot and local-only audit were inspected. The audit can
be repeated with
[`audit_tottenham_2026_27_cached_data.py`](../scripts/audit_tottenham_2026_27_cached_data.py).

| Measure | Local snapshot |
|---|---:|
| All Premier League players in FPL bootstrap | 672 |
| Players listed as Spurs at snapshot retrieval | 41 |
| Current-roster players with nonzero season minutes | 26 |
| Element-summary files | 41, one for each then-current Spurs roster entry |
| Spurs player-fixture rows with positive minutes in those histories | 159 |
| Distinct current-roster players identified with Spurs minutes | 26 |
| Tottenham league fixtures listed | 38 |
| Fixtures marked completed | 9 |
| Latest completed fixture in snapshot | 2026-10-31 |
| Tottenham fixture on 2026-11-07 | Started but marked unfinished |
| Local Football-Data.co.uk Tottenham results | 9; all 9 scores match the cached FPL fixtures |

These are not current-to-date comprehensive numbers. The November 7 fixture
status is stale as of this investigation, and histories were only saved for
the current roster. A Tottenham player who appeared earlier and subsequently
left the club could be absent. The 672-player bootstrap includes season totals
that may span more than one club; the bootstrap's current team is not proof
that all those statistics were recorded for Spurs.

Existing files include
[`premier_league_player_season_stats.csv`](../derived/fpl/2026-2027/premier_league_player_season_stats.csv),
the raw bootstrap and fixture responses under `data/raw/fpl/`, and the 41
element-summary responses under
`data/raw/fpl/2026-2027/element_summaries/`. They were not changed.

## Source-by-source assessment

### OpenPlay

The GitHub release list currently exposes one release: **`data-v0.1.0
(preview)`**, published 2026-11-03. Its README says it covers five major
European leagues through **2025/26**. The project already downloaded and
validated the relevant historical OpenPlay data:

| Club-season | Matches with events | Matchday-squad players | Player-match stat rows |
|---|---:|---:|---:|
| Brighton 2022/23 | 38/38 | 35 | 561 |
| Brighton 2023/24 | 38/38 | 39 | 594 |
| Marseille 2024/25 | 34/34 | 38 | 521 |
| Tottenham 2026/27 | 0 in release | — | — |

OpenPlay includes player-match statistics, player/team IDs, matchday squads,
starters, substitutions, minutes, position-at-kickoff, formations, match
records, team-match statistics, and detailed events with pitch coordinates.
Its player-match table omits unused substitutes, but its lineups table
includes the matchday squad. Its event vocabulary includes passes, tackles,
interceptions, recoveries, shots, and take-ons. The data dictionary does not
define a dedicated pressure metric or progressive-carry statistic.

The downloaded `matches.parquet` confirms 380 Premier League 2025/26 matches;
the latest Premier League date is **2026-05-24**. Tottenham has 38 matches in
that season, also through **2026-05-24**. There are no Tottenham 2026/27
matches in this release, so there is no 2026/27 latest match to report.

**Assessment:** Best historical comparator, but cannot supply a Tottenham
2026/27 population or latest match. The release is declared CC BY 4.0 with
attribution to “openplay (Noah Bair)”; its stated upstream source is public
WhoScored pages displaying Opta (Stats Perform) feed data, and those upstream
rights have not been independently confirmed. See the [release](https://github.com/nlbair/openplay/releases/tag/data-v0.1.0),
[README](https://github.com/nlbair/openplay/blob/main/README.md), and local
[data dictionary](./raw/openplay/data-v0.1.0/DATA_DICTIONARY.md).

### Official Fantasy Premier League API

The project has cached responses from the free-to-access public API:
[bootstrap](https://fantasy.premierleague.com/api/bootstrap-static/) and
[fixtures](https://fantasy.premierleague.com/api/fixtures/). The bootstrap
contains 672 Premier League player rows; the cached current Spurs roster has
41 players. The local element summaries identify 26 current-roster players
with minutes in nine completed Spurs fixtures through October 31.

Available fields include FPL player ID, name, current team, broad FPL position,
birth date, minutes, starts, goals, assists, clean sheets, goals conceded,
saves, cards, tackles, recoveries, combined
clearances/blocks/interceptions, defensive contribution, xG, xA, expected goal
involvements, and expected goals conceded. Element summaries provide
FPL-scored player-match history.

Missing or unsuitable for the requested tactical profiles: total/accurate
passes, progressive passes/carries, carries, touches in the box, through balls,
pressures, aerial duel totals, separate clearances and blocks, and tracking
outputs. FPL's defensive contribution is a fantasy-game scoring field, not a
pressure statistic. Its clearances/blocks/interceptions field is combined.

**Coverage limitation:** Full player-season totals for all 672 league players
are not the same as Tottenham-only season totals. The local histories cover
current-roster entries only, not all former Spurs players who may have
appeared. Current team membership cannot be used to assign a player's whole
season line to Tottenham after a transfer.

**Use restriction:** The [Premier League Terms of Use](https://www.premierleague.com/en/terms-and-conditions)
say reasonable downloads are permitted for private/personal use, but other
uses—including creating a database from downloaded material—require prior
written approval. No approval is documented. Thus the API is the strongest
*coverage candidate*, not a currently approved acquisition route for this
project.

### FotMob

The local FotMob files include league responses and season `topstats`
leaderboards. The topstats files are category leaderboards, not complete
player-season populations; there are no saved match-detail payloads sufficient
to build a Tottenham player-match dataset.

FotMob's current [robots.txt](https://www.fotmob.com/robots.txt) says
`Disallow: /api/*` for general user agents, with exceptions for specific named
search crawlers. Match-detail and statistical API access is therefore not a
compliant general-client acquisition path. No new requests were made to
FotMob's API.

The app's human-facing match pages may display lineups and statistics, but
their display does not establish permission for automated collection. This
investigation did not verify an authorized bulk export, full-season
player-match coverage, or the completeness of any player statistic category.
FotMob IDs are provider-specific; no verified mapping to OpenPlay or FPL IDs
was established.

**Assessment:** Do not build an acquisition strategy around the undocumented
or robots-disallowed API. Existing leaderboards cannot be used as full squad
statistics.

### FBref

The previous project review recorded HTTP 403 responses. In this investigation,
the public `https://fbref.com/robots.txt` request also returned HTTP 403.
Therefore current 2026/27 Tottenham tables, player count, latest match, and
full-squad inclusion could not be verified. No access workaround was tried.

FBref's historical table families are commonly used for standard, shooting,
passing, possession, defensive, and goalkeeper summaries, but their existence
does not establish the availability of the 2026/27 Tottenham table or
permission for bulk collection. The project has no acquired FBref data or
verified FBref player-ID crosswalk.

**Assessment:** Not a verified source for this acquisition; do not assume
coverage from general site features.

### Understat

Prior project checks returned placeholder pages rather than a usable target
season dataset, and data-use terms for bulk reuse were not established. This
investigation's robots endpoint returned a temporary “We will come back
soon” response, not an affirmative permission or data-use grant. No current
2026/27 Tottenham player count, minutes, latest match, or full-squad coverage
could be verified.

Understat is associated with xG-oriented player metrics, but no current
Tottenham data was acquired or independently verified here. Even if its
player xG/xA table becomes accessible, it would not replace the required
passing, progression, defensive, lineup, and match data. Understat identifiers
would remain provider-specific.

**Assessment:** Not a verified comprehensive source. Do not build a scraper
based on earlier community code or assume that a library grants upstream
rights.

### Premier League statistics site and FPL data

These are the relevant official source surfaces, but the Terms of Use require
prior written approval for database creation from Premier League website/app
material. The site's public visibility and FPL API accessibility do not remove
that restriction. Current official pages were not scraped or queried for
player data.

**Assessment:** Request permission for the specific intended use, storage,
refresh, analysis, and any planned redistribution before considering a
comprehensive project dataset.

### Football-Data.co.uk

The local 2026/27 Premier League CSV has 90 league-level match rows, including
nine Tottenham results. All nine match dates and scorelines match the cached
FPL fixture response. Football-Data supplies match results and selected
team-level statistics, with season-dependent columns; it does not provide
individual player appearances, lineups, player statistics, stable player IDs,
or player-season totals.

**Assessment:** Useful independent match-result validation only.

### OpenFootball

The existing public-domain OpenFootball data is a fixture/result source. The
acquired dataset is Ligue 1 2024/25, not Premier League 2026/27, and it has no
player-level statistics, lineups, or match events.

**Assessment:** Not a Tottenham player-season source.

### StatsBomb Open Data

The public competition catalog inspected in the earlier Brighton source audit
does not list Premier League 2022/23 or 2023/24. No Premier League 2026/27
season is present in the local project. No Tottenham coverage can be claimed
from this source. Research-use and attribution conditions still apply to the
competitions it does publish.

**Assessment:** Not a verified source for this target season.

### SofaScore and other public repositories

SofaScore's robots endpoint returned HTTP 403 in this check. Its public match
pages or community API libraries do not establish bulk access permission or a
right to retain and redistribute derived statistics. No season-wide Tottenham
population was validated.

GitHub scraper libraries and mirrors, including SoccerData-style wrappers,
are code/access tools rather than licenses for upstream statistics. A
repository's software license does not establish that copied match/player
data is licensed for reuse. No additional public repository was found in the
project inventory that proves complete Tottenham 2026/27 coverage with
compatible data-use permissions.

**Assessment:** No repository or wrapper is a qualified substitute without
source-level coverage and rights verification.

## Comparison with Brighton and Marseille

The historical OpenPlay tables use a richer, event-derived schema than the
current local FPL data.

| Category | OpenPlay Brighton/Marseille | FPL Tottenham cache | Comparability |
|---|---|---|---|
| Player identity | OpenPlay `player_id`, source name and team ID | FPL element ID, names, current team, Opta code | IDs are not interchangeable. Names/Opta code can help review a crosswalk but do not by themselves prove identity. |
| Appearance/minutes | Lineup-derived appearances, starts and expanded minutes; player-match rows for players who played | Bootstrap totals and FPL histories; histories in cache for current Spurs roster only | Can align at broad appearance/minute level after full coverage; OpenPlay expanded minutes include stoppage time. |
| Position | Match position at kickoff and formation spell context | Broad FPL element type | Not equivalent; neither is a tactical role, and FPL has no secondary position in the relevant schema. |
| Goals/assists | Event-derived goals and assists | FPL season/history goals and assists | Same broad concept, but source event attribution and penalties/own-goal rules need reconciliation. |
| xG/xA | OpenPlay's own event-based xG model; xA in player-match data | FPL xG/xA fields | Keep models separate; compare only after documenting model and coverage differences. |
| Shooting | Shots, shots on target/off target/blocked, shot events and locations | No complete shot-count set in the FPL schema used locally | Not directly available from current FPL extract. |
| Passing/progression | Attempted/completed passes, completion, final-third and box passes, progressive passes, long balls, through balls, key passes | Not supplied by FPL bootstrap/history | Missing from current Spurs source. |
| Dribbles/carries | Dribbles and successful dribbles; event take-ons, not a dedicated progressive-carry measure | Not supplied | Not directly comparable. |
| Defending | Tackles, tackles won, interceptions, clearances, shot/pass blocks, recoveries, aerial duels | Tackles, recoveries, combined clearances/blocks/interceptions, fantasy defensive contribution | Partial overlap; combined FPL counts must not be presented as separate fields or equated to OpenPlay event counts. |
| Pressures | No dedicated OpenPlay pressure field in target dictionary | Not supplied | Missing in both source families. |
| Goalkeeping | Saves, claims, sweeper actions, punches, etc. | Saves, goals conceded, clean sheets; no verified post-shot xG | Partial overlap, definitions differ. |
| Physical/tracking | No verified distance/sprint/top-speed in the target OpenPlay tables | Not supplied | Missing. |
| Match/events | Matches, lineups, formation spells, event timelines and coordinates | FPL histories with fixture context, not a complete event timeline or full lineup | Major structural gap for Tottenham. |

### Standardization feasibility

A common schema is feasible only as a **source-preserving model**, not as a
single flattened table that silently merges metrics. Recommended pattern:

- Keep one row per provider/player/season and one row per
  provider/player/match.
- Retain provider name, original player/team/match IDs, source URL, retrieval
  timestamp, metric definition, units, and raw-response reference for every
  row.
- Store normalized common concepts (for example `minutes`, `starts`,
  `goals`, `assists`) alongside the provider field name and definition.
- Keep provider-specific xG, xA, passing, defensive, and goalkeeper values in
  separate columns or metric records; do not combine or average them without
  an explicitly validated transformation.
- Build an identity bridge with candidate evidence and review status. Do not
  equate FPL and OpenPlay IDs, and do not auto-merge on names alone.
- For cross-club comparisons, use only the intersection of metrics with
  compatible populations and definitions; otherwise present separate
  provider panels.

With only FPL data for Tottenham, a limited comparison of minutes, starts,
goals, assists, and selected keeper/defensive fields may be possible after
approval and proper club-at-appearance assignment. It cannot provide a
comparable De Zerbi tactical profile for passing progression, carries,
pressures, or event positioning.

## Recommended acquisition strategy

1. **Seek written Premier League approval** for the exact FPL API endpoints,
   rate, persistent raw retention, derived database, internal analysis, and
   any external presentation or redistribution. Do not treat public API
   accessibility as permission.
2. If approved, refresh current bootstrap and fixtures; retrieve histories for
   the full Premier League player ID set at a low rate so players who have
   since left Spurs are not missed. Attribute a player-match to Spurs from the
   fixture's team IDs and the history opponent/team context, not current
   roster membership. Validate every completed Spurs fixture has player
   history coverage and reconcile minutes/starts/goals/assists against
   bootstrap where valid.
3. Keep FPL raw responses and derived rows separate from OpenPlay. Preserve
   original IDs and field definitions. Only join verified common concepts;
   preserve FPL's missing tactical fields as unavailable, not zero.
4. Continue monitoring OpenPlay releases, but add Tottenham 2026/27 only if a
   future release actually includes its match/player tables and the unresolved
   upstream-rights caveat is addressed for the intended use.
5. If Premier League approval is unavailable, acquire only from a source that
   explicitly permits this reuse and demonstrates full 2026/27 match and
   player coverage. If no such source exists, use Football-Data only for
   results and obtain Tottenham tactical evidence through authorized
   first-party access or manual video analysis—not prohibited scraping.

## Final recommendation

**The best free and reproducible path is conditional: obtain prior written
Premier League approval, then use the FPL API's all-player histories and
fixture IDs for complete Tottenham appearance attribution.** It is the only
locally evidenced free candidate with stable player IDs and both season and
match-history fields, but it does not supply the detailed event/tactical
metrics in OpenPlay and the existing cache is not comprehensive or current.

Without that approval, **there is currently no verified free, reproducible
source or combination that meets both comprehensive Tottenham 2026/27 coverage
and the project's database-use requirements**. OpenPlay remains the strongest
historical comparator; Football-Data can validate results, but neither closes
the current Tottenham player-stat gap.
