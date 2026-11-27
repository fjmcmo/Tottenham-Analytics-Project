# Free Football Data Strategy and Coverage Report

**Prepared:** 2026-11-09  
**Project focus:** Brighton 2022/23–2023/24, Marseille 2024/25, and Tottenham
2026/27  
**Scope:** Free/public sources already present in the project and the OpenPlay
release downloaded for this work. No paid providers were used.

## Executive summary

The strongest free combination currently available locally is:

1. **OpenPlay data-v0.1.0** for historical Brighton and Marseille matchday
   squads, player-match stats, formations, event data, and derived player-season
   aggregates.
2. **Football-Data.co.uk** for historical and current league results and the
   team-level match statistics it publishes.
3. **OpenFootball** as a public-domain fixture/result source and independent
   Marseille 2024/25 match cross-check.
4. **Official FPL API snapshots already in the project** for limited current
   Premier League player totals, fixtures, and player histories. This is not a
   replacement for event data or a full scouting-stat profile.

OpenPlay fills the biggest historical gap: it contains matchday-squad
populations and event-derived player-match statistics for all 38 Brighton
league matches in both target seasons and all 34 Marseille league matches in
2024/25. The 112 derived player-season rows represent players named in at least
one matchday squad—not every player registered at the club. The release
explicitly states a CC BY 4.0 license and requests attribution, but its author
attributes the underlying data to public WhoScored pages displaying an Opta
(Stats Perform) feed. Those upstream rights have not been independently
verified; do not treat the release's license statement as confirmation of
upstream authorization.

The data is sufficient to begin **exploratory historical role-based
screening**, subject to source-specific definitions and the rights caveat. It
is not sufficient for a validated recruitment ranking or a complete De Zerbi
fit evaluation: OpenPlay has no Tottenham 2026/27 snapshot, and the target
datasets do not provide pressure counts, pass completion under pressure,
tracking-level movement, or a dedicated carry measure. Video remains necessary
for several tactical attributes.

## Actual local coverage

### OpenPlay target coverage

The raw files are under `data/raw/openplay/data-v0.1.0/`. Target data was
filtered from the release using the original competition, season, team, player,
and match IDs. Normalized files are under `data/derived/openplay/`.

| Target club and season | Matches | Event coverage | Unique matchday-squad players | Player-match stat rows | Players with player-match stats | Derived player-season rows |
|---|---:|---:|---:|---:|---:|---:|
| Brighton 2022/23 | 38 | 38/38 | 35 | 561 | 29 | 35 |
| Brighton 2023/24 | 38 | 38/38 | 39 | 594 | 30 | 39 |
| Marseille 2024/25 | 34 | 34/34 | 38 | 521 | 32 | 38 |
| Tottenham 2026/27 | 0 | Not included | — | — | — | 0 |

The squad counts come from the release's matchday lineups, including unused
substitutes. They do not prove that every registered or contracted player is
present. The player-match stats table contains players who appeared; it omits
unused substitutes. Those players remain in the derived season file through
the lineup-based population and have zero appearance/count statistics.

### Files produced

The acquisition script downloaded and checksum-verified 19 release assets:
three target-season event Parquet shards; shared match, lineup, player-match,
team-match, player, team, and formation Parquet files; coverage, known-gaps,
data-issues, qualifier-dictionary, and checksum files; plus release metadata,
the data dictionary, README, and license.

| Derived file | Rows | Purpose |
|---|---:|---|
| `player_season_stats.csv` | 112 | One Brighton/Marseille player per target season, aggregated from appearances and lineups |
| `player_match_stats.csv` | 1,676 | Event-derived player performance by match |
| `lineups.csv` | 2,200 | Matchday squad, starters, substitutions, minutes, and positions |
| `matches.csv` | 110 | Target club matches, dates, opponents, scores, and match metadata |
| `team_match_stats.csv` | 110 | Target-club team statistics by match |
| `formations.csv` | 535 | Formation spells for the target club in each match |
| `target_match_events.parquet` | 175,148 | Event timeline for all teams in the selected target-club matches |
| `validation_summary.json` | — | Counts, integrity checks, and metric aggregation notes |

Source URLs, retrieval metadata, release ID, source attribution, license
statement, raw/derived paths, SHA-256 values, metric definitions, and target
validation are recorded in `data/raw/manifest.json`. Raw data was preserved;
the derived outputs can be rebuilt with
[`acquire_openplay_target_data.py`](../scripts/acquire_openplay_target_data.py).

## What the sources provide

### OpenPlay (historical priority source)

The release reports Premier League and Ligue 1 seasons through 2025/26. Direct
inspection of the target files verified the counts above.

Available player-match measures include:

- **Availability/role:** player and team IDs, match, starter/played status,
  position, minutes on/off, and expanded minutes.
- **Attack:** goals, non-penalty goals, xG, non-penalty xG, assists, xA, shots,
  shots on target, big chances, big chances missed, key passes, and big chances
  created.
- **Passing/progression:** attempted and completed passes, pass percentage,
  progressive passes, final-third and box passes, long balls, through balls,
  crosses, and key passes.
- **Ball-carrying proxy:** dribbles, completed dribbles, dispossessions, and
  event-level TakeOn actions. These are not a dedicated progressive-carry
  metric.
- **Defending:** tackles and tackles won, interceptions, clearances, shot and
  pass blocks, recoveries, aerial duels and aerials won, errors, and fouls.
- **Goalkeeping:** saves, claims, punches, sweeper actions, smothers, and
  keeper pickups.
- **Team/match/event context:** match scores and dates, team-match statistics,
  lineups/substitutions, formation spells, event type and outcome, pitch
  coordinates, shot locations, and source match IDs.

The source dictionary documents `progressive_passes` as completed non-set-piece
passes starting at x >= 40 and ending at least 25% closer to the goal centre.
Pass percentage is a source-provided rate; the derived player-season rate is
weighted as 100 * summed completed passes / summed attempted passes. Count
statistics and xG/xA are summed from player-match rows. Undefined pass
percentage stays null; it is not changed to zero.

### Existing sources

| Source | Actual local coverage and utility | Important limits |
|---|---|---|
| **Football-Data.co.uk** | Five major-league results/stat CSVs in the existing collection for 2022/23, 2023/24, and 2026/27 to date. Brighton has 38 match rows in each historical Premier League season. Historical Brighton results were independently compared with OpenPlay: 38/38 scorelines match in each season. | Match-level team statistics only; no player identities, lineups, or player-match performance. Columns vary by season and some values are absent. |
| **OpenFootball** | Public-domain Ligue 1 2024/25 fixtures/results. The existing derived Marseille file contains 34 league fixtures and was previously validated against the 306-match season file. | No player stats, lineups, event timelines, or provider player IDs. |
| **Official FPL API snapshots** | Existing Premier League player/season snapshot has 672 player records; Tottenham player histories were downloaded for 41 roster entries. Existing checks validated player history totals and nine current Tottenham completed matches. Useful for basic current-season availability, minutes, starts, goals, assists, and FPL-scored match history. | No general match event feed, complete lineups/formation data, or full tactical-stat profile. Current-roster snapshots and historical season totals can differ after transfers. Data-use/redistribution terms have not been established here. |
| **Existing `data/player_seasons.csv`** | Contains multi-source player-season rows for 2024/25 and 2025/26, including 32 Marseille 2024/25 rows. | The original provider-file provenance and retrieval timestamps are incomplete. Keep its rows separate from OpenPlay until identity and metric definitions are reconciled. It does not fill Brighton 2022/23 or 2023/24. |
| **Existing FotMob snapshots** | League responses and selected season leaderboard snapshots, with useful categories for the players appearing in those lists. | The saved topstats are category leaders, not complete populations. The current robots policy disallows general `/api/*` requests; no further API requests were made. Do not treat the snapshots as full season stats. |

## Data quality and compatibility

The acquisition script verified release checksums and re-ran target-level
integrity checks. Results:

- All 110 target matches have event data, and event goal counts reconcile to
  the match scores in all 110.
- All 110 target club-match records contain exactly 11 starters.
- There are no missing lineup/player-stat IDs, duplicate player-match keys,
  player-stat rows without a matching lineup, or target rows in the source
  `data_issues.csv`.
- All 38 Brighton 2022/23 scores and all 38 Brighton 2023/24 scores match the
  corresponding Football-Data.co.uk results by date and Brighton fixture.
  Opponent labels can differ between providers (for example, `Man Utd` versus
  `Man United`); names should not be used as sole identity keys.
- Player-match pass percentage is missing in 6 Brighton 2022/23 rows, 6
  Brighton 2023/24 rows, and 8 Marseille 2024/25 rows. Preserve nulls.
- OpenPlay uses **expanded minutes**, including stoppage time; a full-match
  player can exceed 90 minutes. Its player-match records exclude unused
  substitutes, while lineups include them.
- OpenPlay xG is from its own model. Its documentation notes event-level xG
  can be blank for own goals and shots from the team's own half; shot-level
  xG and player-match sums follow source-specific rules. Do not combine this
  with FPL, FotMob, or another provider's xG as if the models were identical.
- Provider player/team IDs are retained, but they are not a universal
  cross-provider identity key. No safe crosswalk to FPL/FotMob IDs was
  established. Keep provider IDs separate and reconcile using corroborating
  attributes such as name, team, season, date of birth, and match history;
  never merge on name alone.

The `data_issues.csv` result is limited to the selected target matches. It does
not prove the whole release is error-free or that each provider has identical
stat definitions. Continue to retain the release's raw Parquet, documentation,
and issue/gap files.

## Source comparison and use recommendation

| Source | Free access/rights evidence | Fit for these targets | Recommendation |
|---|---|---|---|
| **OpenPlay** | Release states data is CC BY 4.0 and requests attribution. The author says data was collected from public WhoScored pages displaying Opta (Stats Perform) data; upstream rights are not independently confirmed. | Excellent historical fit for Brighton 22/23–23/24 and Marseille 24/25; no Tottenham 26/27. | Use with attribution for internal exploratory analysis; review upstream rights before external publication or redistribution. |
| **OpenFootball** | Repository dedicates its results data to the public domain. | Good for fixtures/results, including Marseille 24/25. | Use as a low-risk fixture/result complement, not a player-data source. |
| **Football-Data.co.uk** | Files are publicly downloadable; this report did not establish broad redistribution permission. | Good results and available team-level match stats for the covered leagues/seasons. | Retain attribution and consult source terms before redistribution. |
| **Official FPL API** | Publicly accessible snapshots are already present; terms for bulk reuse/redistribution have not been established in this project. | Useful limited current Premier League player totals and histories, including Tottenham; not an event or role-stat source. | Use only as a separate, clearly attributed source; do not infer rights from endpoint accessibility. |
| **StatsBomb Open Data** | Public repository describes research use and requests attribution. | Its published competition catalog does not include men's Premier League 2022/23 or 2023/24; it therefore does not fill the Brighton gap. | Revisit only if its catalog later adds relevant seasons/teams. |
| **FotMob** | Existing files were previously acquired; current robots policy disallows general `/api/*` access. | Saved files are leaderboards, not full player-season populations. | Do not automate further API downloads or claim complete coverage. |
| **FBref / Understat** | FBref returned HTTP 403 in prior project checks; Understat returned placeholder pages and compatible bulk-use permission was not established. | No usable verified target data acquired. | Do not bypass blocks or treat a wrapper/scraper library as a data license. |
| **SoccerData** | Open-source Python library, but each reader depends on its upstream provider. | Does not itself supply data or resolve source terms. | Use only when the chosen upstream source is accessible and its terms permit the intended use. |

No scraping or restriction-bypass was used for this work. The app, database,
`.env`, frontend, and FPL Draft were not changed.

## Tactical gaps that remain

| Scouting question | Current free-data support | Remaining limitation |
|---|---|---|
| Goalkeeper distribution and shot-stopping | Saves, claims, sweeper actions, passing counts, shot events and locations | No complete goalkeeper decision/context assessment; video review remains important. |
| Centre-back progression and defensive actions | Progressive passes, long/through balls, interceptions, tackles, clearances, blocks, aerials | No pressure-adjusted passing or defensive-positioning/tracking measures. |
| Fullback/wingback contribution | Crosses, final-third/box passes, dribbles, defensive actions, starting positions and formation spells | No reliable role labels or off-ball overlap/underlap tracking. |
| Midfield press resistance | Dribbles, dispossessions, passing and event locations provide limited proxies | No receiving-under-pressure labels, pressure counts, or pass-completion-under-pressure measure. |
| Pressing/counterpressing | Tackles, interceptions, recoveries, fouls, event sequence and location provide partial context | No verified pressure event/pressure count; cannot infer pressing intensity from tackles alone. |
| Winger/striker creation and finishing | xG/xA, shots, assists, key passes, dribbles, big chances, event shot locations | xG is source-specific; off-ball movement and defensive contribution need video/context. |
| Aerial ability | Aerial duel counts and wins | No height/contest context or reliable aerial win-rate denominator from all situations. |
| Tactical versatility | Positions, substitutions, and formation spells across matches | Position codes and formation spells do not establish tactical role or function. |
| Physical output | No verified distance-covered, sprint, or top-speed fields in these target datasets | Requires a rights-cleared tracking source or video-derived evaluation. |

The target event files contain `TakeOn` actions, but no dedicated `Carry` event
type or progressive-carry player statistic. They also contain no `Pressure`
event type. Do not relabel take-ons as carries or use tackle counts as a
substitute for pressure data.

## Recommended free-data workflow

1. Use OpenPlay historical player-match and event data for initial Brighton
   and Marseille role profiles, keeping its IDs, definitions, and xG model
   separate.
2. Cross-check results and team match context with Football-Data.co.uk and
   OpenFootball, retaining source-specific rows instead of collapsing provider
   metrics into one field.
3. Use current FPL snapshots only for limited Tottenham availability and
   season totals. For current tactical evidence, acquire a source with
   documented reuse rights or rely on manual video review; OpenPlay does not
   cover 2026/27.
4. Add an identity mapping table that records provider, original player/team
   ID, candidate canonical entity, matching evidence, and confidence. Preserve
   original IDs and do not auto-merge on names.
5. Before publishing, redistributing, or using the OpenPlay data outside this
   internal project, investigate the unresolved upstream rights. If that
   cannot be cleared, replace it with a genuinely rights-cleared source rather
   than assuming the release's CC BY label resolves third-party rights.
6. Use video review for pressure reception, off-ball movement, defensive
   positioning, and tactical role. Statistical profiles should support—not
   replace—those judgments.

## Final recommendation

**Yes, there is now enough free historical data to begin meaningful,
exploratory role-based scouting of Brighton 2022/23–2023/24 and Marseille
2024/25**, provided the OpenPlay source and rights caveat remain explicit.
The matchday-squad and event-derived coverage is strong for those club-seasons,
but it is not proof of every registered squad member and is not a tracking
dataset.

**A further source is still necessary for Tottenham 2026/27 player-match and
event-level tactical evidence**, and video analysis remains necessary for
pressure, off-ball movement, and positioning. Do not present the historical
OpenPlay data as a fully rights-cleared commercial scouting database until
the upstream rights issue has been resolved.
