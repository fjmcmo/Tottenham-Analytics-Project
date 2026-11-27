# FotMob Tottenham team data audit

## 1) Source and file identification

- HTML file: `C:\Users\fjmcm\Downloads\Tottenham Hotspur - team rating, goals per match, shots on target and other stats.html`
- Original page: `https://www.fotmob.com/teams/8586/stats/tottenham-hotspur/teams`
- Page title: `Tottenham Hotspur - team rating, goals per match, shots on target and other stats`
- Team: Tottenham Hotspur (`team_id` 8586)
- League: Premier League (`FotMob league ID 47`)
- Season: 2026/2027 (`league_url` entry in `data/raw/manifest.json` references `season=2026%2F2027` and `season_id=36781`)
- Source inventory: the project manifest confirms the same league-season mapping at `data/raw/manifest.json` lines around 366-375.

Important limitation: the saved file is a rendered HTML snapshot from FotMob, not a structured API export or a raw JSON payload. It is therefore vulnerable to page layout drift and it does not clearly expose match counts or metric definitions for every statistic.

## 2) What the page is showing

The page is a `Top stats` leaderboard for the current Premier League season, not a clean table of every Tottenham statistic. Each card shows a rank-ordered list of teams for a metric, with Tottenham included in the leaderboard when relevant. The value assigned to Tottenham is the final team row in each card, not a standalone season table for Spurs.

This means:

- It is a season-to-date ranking snapshot.
- It includes Tottenham’s value relative to league peers.
- It does not provide a machine-readable export schema, match-by-match breakdown, or explicit metric definition for every card.
- It should be treated as a supporting reference, not the canonical dataset.

## 3) Extracted Tottenham statistics from the HTML

The page exposes the following Tottenham values in the `Top stats` section:

| Metric | Tottenham value | Type / interpretation |
|---|---:|---|
| FotMob rating | 6.86 | Composite team rating score; likely season rating, not an average over matches |
| Goals per match | 1.0 | Per-match average |
| Goals conceded per match | 1.1 | Per-match average |
| Average possession | 62.9% | Percentage of possession |
| Total distance per match | 70.9 mi | Distance per match |
| Clean sheets | 4 | Season count or current total |
| Attendance | 60,777 | Not clearly defined in the HTML; probably a season attendance total or per-home-match aggregate |
| Expected goals (xG) | 12.4 | Season xG total, or at minimum a current-season cumulative xG figure |
| xG difference | 0.4 | Difference between expected goals and actual goals, or an xG-based form indicator |
| Shots on target per match | 4.4 | Per-match average |
| Big chances | 23 | Season cumulative count |
| Big chances missed | 18 | Season cumulative count |
| Accurate passes per match | 507.6 | Per-match total (or average pass count) |
| Accurate long balls per match | 16.5 | Per-match average |
| Accurate crosses per match | 5.1 | Per-match average |
| Touches in opposition box | 318 | Season total or cumulative event count |
| Corners | 75 | Season total or cumulative count |
| Set piece goals | 3 | Season total |
| xG conceded | 12.0 | Season total conceded xG |
| Interceptions per match | 7.5 | Per-match average |
| Tackles per match | 17.5 | Per-match average |
| Clearances per match | 20.4 | Per-match average |
| Possession won final 3rd per match | 4.6 | Per-match average |
| Set piece goals conceded | 3 | Season total |
| Penalties conceded | 1 | Season total |
| Saves per match | 2.2 | Per-match average |
| Fouls per match | 13.5 | Per-match average |
| Yellow cards | 16 | Season total |
| Red cards | 1 | Season total |

Notes on interpretation:

- Several metrics are clearly expressed as per-match averages (`goals per match`, `shots on target per match`, `tackles per match`, etc.).
- Others are clearly cumulative totals (`big chances`, `corners`, `yellow cards`, `red cards`).
- Some metrics are labelled naturally but not explicitly defined in the page (`attendance`, `xG difference`, `FotMob rating`, `touches in opposition box`).
- The HTML does not state the exact match count behind the metric values, which is important for comparing to local datasets.

## 4) Validation against project datasets

### 4.1 Local project data used for comparison

- `data/raw/football_data/2026-2027/E0.csv`
- `data/derived/fpl/2026-2027/tottenham_player_match_stats_with_fixture_context.csv`
- `data/SPURS_2026_27_DATA_REPORT.md`
- `data/raw/manifest.json`

### 4.2 Key overlap checks

The strongest overlaps between FotMob and the local project data are:

| Metric | FotMob | Local Football-Data / project data | Comparison | Interpretation |
|---|---:|---:|---:|---|
| Goals per match | 1.0 | 1.11 | Not a matched-window delta | Similar rounded rates; exact FotMob fixture coverage is unknown |
| Goals conceded per match | 1.1 | 1.11 | Not a matched-window delta | Similar rounded rates; exact FotMob fixture coverage is unknown |
| Shots on target per match | 4.4 | 4.44 | Not a matched-window delta | Similar rounded rates; exact FotMob fixture coverage is unknown |
| xG total | 12.4 | 11.63 | Not compared | Both totals, but exact FotMob fixture coverage is unknown |
| xG conceded total | 12.0 | 10.05 | Not compared | Both totals, but exact FotMob fixture coverage is unknown |
| xG difference | 0.4 (definition/sign unclear) | +1.63 xG minus goals (or -1.63 goals minus xG) | Not comparable | FotMob's definition and sign are not exposed |
| Clean sheets | 4 | 4 | Not compared | Counts appear aligned; FotMob fixture coverage is unknown |
| Corners | 75 | 71 | Not compared | Both totals; fixture windows are unknown and may differ |

**Recalculation note (2026-11-11):** the earlier local clean-sheet count of three
was incorrect. Directly filtering `data/raw/football_data/2026-2027/E0.csv` to
Tottenham fixtures gives nine rows, four clean sheets, 11.63 xG for, and 10.05
xG against. The table above reflects the raw-row calculation. Similar-looking
values from FotMob are not treated as validation when the fixture window is
unknown.

### 4.3 Match coverage findings

The project’s local Football-Data CSV covers Tottenham fixtures in the saved Premier League snapshot and records 9 Spurs matches in the current season file. The project summary also notes that `data/derived/fpl/.../tottenham_player_match_stats_with_fixture_context.csv` includes a fixture on 2026-11-07, which is not mirrored in the local E0 CSV snapshot. That matters because:

- The FotMob page appears to be a live or near-live season snapshot.
- The local project CSV is a frozen snapshot at a different time.
- Some metrics are therefore expected to differ by one match or by a small set of fixtures.

This does not invalidate the page; it means the page should be treated as a newer season snapshot, not a duplicate of the canonical local data.

### 4.4 Metric coverage differences

The local Football-Data file includes the following overlapping team-level fields:

- home/away goals
- xG totals (`HxG`, `AxG`)
- shots (`HS`, `AS`, `HST`, `AST`)
- fouls (`HF`, `AF`)
- corners (`HC`, `AC`)
- cards (`HY`, `AY`, `HR`, `AR`)
- match-level scorelines and dates

The FotMob page adds or exposes metrics such as:

- possession percentage
- expected goals conceded
- big chances / big chances missed
- passes into final third, final-third possession, long-ball accuracy, cross accuracy
- touches in opposition box
- defense and transition metrics such as interceptions, tackles, clearances, and final-third regains

These are not available in the same form in the local project team dataset.

## 5) Data-quality issues

1. The page is not a structured or versioned dataset.
   - It is rendered HTML, not an export or API response.
   - There is no explicit schema, timestamp, or raw metric payload.

2. The page does not state the exact date range or number of matches used for each metric.
   - This is a major problem for analytical consistency.

3. Metric labels are informative but not always formally defined.
   - For example, `FotMob rating`, `xG difference`, `attendance`, and `total distance per match` are plausible but not fully defined on the page.

4. The page is a leaderboard snapshot, not a Tottenham-specific table.
   - The team value is the final row in each card, but the page is designed for browsing league rankings.

5. Some values are likely snapshot-dependent and can shift as soon as a new match is played.
   - This is particularly relevant because the project local data is stale relative to the page’s newer snapshot.

6. The HTML does not include a raw `source_url` or `retrieval_time` in a machine-readable field.
   - The file itself includes the relevant page URL and the saved file timestamp, but not a formal provenance block.

7. Some metrics appear more like season aggregates than per-match averages and should not be mixed without caution.

## 6) Tactical usefulness for De Zerbi-era Tottenham analysis

The FotMob team metrics are useful for evaluating tactical profile and structural performance, especially for the project goal of identifying weaknesses under Roberto De Zerbi.

### Strongly useful direct metrics

- Possession and ball progression: `Average possession`, `Accurate passes per match`, `Accurate long balls per match`, `Accurate crosses per match`
- Build-up / progression: `Touches in opposition box`, `Possession won final 3rd per match`
- Attacking output: `Goals per match`, `xG`, `Shots on target per match`, `Big chances`, `Corners`
- Defensive structure: `xG conceded`, `Interceptions per match`, `Tackles per match`, `Clearances per match`, `Set piece goals conceded`
- Pressing / recovery: `Possession won final 3rd per match`, `Interceptions per match`, `Tackles per match`

### Useful but context-dependent metrics

- `FotMob rating`: useful as a broad comparison metric, but it is not a tactical breakdown.
- `xG difference`: useful for judging efficiency, but should be interpreted alongside actual goals and opponent strength.
- `Total distance per match`: useful as a workload metric, but it is not a tactical metric on its own.
- `Attendance`: not relevant to tactical analysis.

### Metrics that need additional context or calculation

- `Big chances` and `big chances missed` are informative but should be contextualized with expected goals and shot volume.
- `Set piece goals` / `set piece goals conceded` are useful, but they should be connected to actual set-play maps and modelled as a phase-of-play category.
- `Touches in opposition box` is directionally useful, but needs context from control and shot creation rates.

## 7) Integration recommendation

### Recommendation: do not merge this HTML directly into the canonical analytical dataset

Reasoning:

- The page is a rendered snapshot with no formal schema.
- It does not clearly document match coverage for each metric.
- It differs from local project data in snapshot timing and therefore probably differs in fixture coverage.
- The project’s own audit has already established that the current local data is not a complete Tottenham player-season dataset and that the existing team-level data should be treated carefully.

### Recommended handling if the page is used

- Store the HTML as a raw snapshot under a `raw` or `source_snapshot` location, not as a canonical analytical table.
- Create a separate, clearly labeled table called something like `tottenham_fotmob_team_snapshot_2026_27`.
- Include fields such as:
  - `source_name`
  - `source_url`
  - `retrieved_at_utc`
  - `season`
  - `competition`
  - `team_name`
  - `metric_name`
  - `value`
  - `unit`
  - `measurement_type` (`cumulative`, `per_match_average`, `percentage`, `score`)
  - `coverage_note`
  - `match_count_covered` (if known)
  - `raw_html_file`
- Keep it strictly separate from player-level and match-level tables.

This preserves provenance and makes it clear that the values are a support reference, not a replacement for the project’s core match dataset.

## 8) Suitability for analytical use

### Suitable for:

- exploratory benchmarking
- quick cross-checks against local match totals
- tactical summary comparisons
- identifying likely tactical weak points to investigate further

### Not suitable for:

- canonical analytical modelling without further verification
- player-level analysis
- match-by-match attribution without a documented fixture list
- conclusions about complete season totals without exact coverage metadata

## 9) Remaining data gaps

The FotMob HTML adds useful team-level context, but major missing data remains for a De Zerbi tactical evaluation:

- exact fixture counts behind each metric
- full possession chains / final-third entries by phase
- pass-map or passing network data
- shot-quality breakdowns by zone and stage of build-up
- pressing metrics and turnover locations
- defensive transition details by phase
- metric definitions for composite scores and attendance values
- a clean season-by-match team dataset aligned to the same fixture set as the local project data

## 10) Licensing and redistribution note

This audit uses a saved HTML page from a public website and does not perform a new request to FotMob or bypass access restrictions. The project has already documented that FotMob API access is restricted and that the local raw snapshots are not a verified bulk export or licensed redistribution source. The audit therefore treats this page as a reference snapshot for internal analysis only and does not treat it as a permission-verified bulk data source.

## 11) Bottom line

The supplied FotMob HTML is useful as a supporting reference snapshot for Tottenham’s current team metrics, especially for possession, xG, shot quality, and defensive performance. It is not reliable enough to be treated as the primary analytical dataset without more structured provenance and a clearer match-coverage definition. It should be retained as a separate source snapshot and cross-checked, not merged into the canonical dataset without explicit approval and a documented cleaning process.
