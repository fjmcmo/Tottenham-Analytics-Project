# Scouting dataset validation report

## Executive assessment

**Scope:** Read-only audit of the existing local data for five-league,
2024/25–2025/26 scouting. No data was acquired, replaced or corrected, no
website or production database was changed, and no deployment was performed.

The existing [player-season CSV](./player_seasons.csv) is a valuable starting
point: it contains 5,693 player-team-season rows across all ten requested
league-season combinations, with a broad set of attacking, defensive, passing,
dribbling and goalkeeper fields. It is not a verified census of every
eligible player, nor is every field independently validated. A local
Marseille cross-check supports some of its basic statistics.

**Recommendation:** Preserve the dataset. Following targeted identity and
statistic-scope verification, its verified subsets could support **preliminary
internal screening**, subject to the applicable rights. They do not yet support
defensible automated, whole-file role rankings or detailed role-fit claims.
The confirmed same-name contamination and repeated statistics across transfer
stints must be addressed before using affected observations. Broad position
labels also do not define tactical peer groups.

This conclusion separates **data quality** from **permission**. Combining
providers or lacking a provenance document does not in itself make the data
unreliable. Conversely, correct statistics do not establish redistribution
rights. Public display and derived-metric permissions remain unconfirmed; keep
the dataset and outputs derived from it local-only until rights are confirmed,
and do not deploy without explicit approval. This report's findings refine the
earlier [scouting-engine plan](./PLAYER_SCOUTING_ENGINE_REPORT.md): the blanket
quality implication of its quarantine recommendation is more cautious than
the evidence warrants, but its public-use restrictions remain in force.

### Finding classifications

| Classification | Findings |
|---|---|
| **Verified and reliable** | The file's row counts, field presence and specified internal arithmetic checks below are reproducible. A limited local cross-check agrees on basic Marseille statistics. This does **not** certify every observation or the full population. |
| **Minor limitations** | Some ages and source observations are absent; small samples, rounding, broad positional labels and different source definitions limit specific analyses. Missing is not poor performance. |
| **Requires further verification** | Original per-field provenance, permissions, source definitions, player crosswalks, capture dates, transfer scopes, season-relative ages and most actual values. Some ID collisions may be aliases or metadata errors, rather than proven misattributed statistics. |
| **Confirmed issue** | Different Joshua Kings share identical source-linked statistics and IDs in 2024/25, and their displayed season denominator combines their club minutes. Provider totals also repeat on some distinct club-stint rows, making naive aggregation or club attribution unsafe. |

## 1. Dataset and local inventory

### Main dataset coverage

| League | 2024/25 rows | 2025/26 rows |
|---|---:|---:|
| Premier League | 574 | 551 |
| La Liga | 601 | 611 |
| Bundesliga | 492 | 507 |
| Serie A | 634 | 609 |
| Ligue 1 | 553 | 561 |
| **Total** | **2,854** | **2,839** |

- **5,693 rows, 220 columns.** Rows contain league, season, team and player;
  they are not necessarily unique people or a single source's player-season
  observation. The existence of ten combinations does not establish full
  registered-squad or match coverage, or the 2025/26 capture date.
- There are 3,591 distinct names, 3,597 distinct name/birth-year pairs and
  5,397 distinct name/birth-year/season combinations; 2,707 and 2,690
  name/birth-year pairs occur in 2024/25 and 2025/26 respectively. These are
  **identity proxies**, not verified person counts; same-name/same-year
  collisions and spelling changes can affect them.
- Identity/context fields include `player`, `born`, `nation`, `team`, `league`,
  `season`, `season_label`, `pos`, `ss_player_id`, `ss_id`, and `fifa_id`.
  The semantics and source crosswalk for the latter IDs have not been
  established. Neither name nor birth year is a globally reliable identifier.
- `pos` row counts are MF 1,824; DF 1,454; FW 762; MF,FW 435; GK 406;
  FW,MF 289; DF,MF 278; MF,DF 236; DF,FW 8; FW,DF 1. These labels support
  only broad starting groups, not confirmed centre-back/fullback, 6/8/10,
  winger/striker, flank or in-possession-role assignments.
- Ages and birth years are populated in 5,690 rows; three ages are absent.
  `playing_time_mp`, `playing_time_starts`, `playing_time_min`, `fb_gls`
  and `fb_ast` are populated in all 5,693 rows. `us_xg`, `us_np_xg`,
  `us_xa` and `us_minutes` are populated in 5,377; `ss_player_id`,
  `ss_id`, `ss_minutesPlayed` and many `ss_` passing, recovery and dribble
  columns in 5,450; `ss_expectedGoals` in 4,523; `ss_expectedAssists` in
  5,400; `ss_goalsPrevented` in 380; and `fifa_id` in 4,137.
  Populated counts include zeroes and do not establish identity, definition,
  correct scope or whether a zero means a measured zero rather than a
  placeholder. Blank, zero and not-applicable must remain distinct.

### Other files and database tables

The repository contains **34 CSVs** outside `.venv` and `.git`, all under
`data/`: the main CSV; 15 raw Football-Data league match CSVs; four raw
OpenPlay CSVs; and 14 derived CSVs (six OpenPlay, four FPL, and one each
Football-Data, OpenFootball, FotMob PDF and FotMob team). These other files
are not a complete alternative five-league, two-season player population.
Football-Data and OpenFootball provide team/match information; the local FPL
and FotMob assets cover narrower populations. Local OpenPlay derived data
cover Brighton 2022/23–2023/24 and Marseille 2024/25; see the
[coverage report](./FREE_DATA_SOURCE_REPORT.md).

CSV inventory, relative to `data/`:

- `player_seasons.csv`.
- `raw/football_data/`: `2022-2023`, `2023-2024` and `2026-2027`, each
  containing `D1.csv`, `E0.csv`, `F1.csv`, `I1.csv`, `SP1.csv`.
- `raw/openplay/data-v0.1.0/`: `coverage.csv`, `data_issues.csv`,
  `known_gaps.csv`, `qualifier_dictionary.csv`.
- `derived/openplay/`: `formations.csv`, `lineups.csv`, `matches.csv`,
  `player_match_stats.csv`, `player_season_stats.csv`, `team_match_stats.csv`.
- `derived/fpl/2026-2027/`: `premier_league_player_season_stats.csv`,
  `tottenham_fixtures.csv`, `tottenham_player_match_stats.csv`,
  `tottenham_player_match_stats_with_fixture_context.csv`.
- `derived/football_data/target_club_matches.csv`,
  `derived/fotmob_pdf/player_season_stats.csv`,
  `derived/fotmob_team/2026-2027/tottenham_team_snapshot.csv`, and
  `derived/openfootball/marseille_ligue1_2024-2025.csv`.

The local [FotMob PDF SQLite database](./derived/fotmob_pdf/tottenham_fotmob_pdf.sqlite)
is separate from the main CSV. Its tables contain `player_reports` 29 rows,
`player_season_stats` 29, `metric_observations` 759, `ocr_pages` 210 and
`source_metadata` 5. The repository's
[FPL Draft schema](../fpl_draft/schema.sql) defines `fpl_draft_current`,
`fpl_draft_snapshots` and `fpl_draft_sync_runs` application tables, not the
five-league CSV schema. No live database was accessed; deployed tables and
their contents are unknown.

## 2. Identity, joins and transfers

**Verified:** There are no duplicate `(league, season, team, player)` keys
in the CSV. This does not prove individual identity or correct provider
joins. There are 606 rows marked `multi_club`, and 296 repeated
name/birth-year/season groups involving 592 rows, including 149 groups spanning
leagues. Those repeated rows can represent legitimate stints; do not remove
them automatically. The flag and group counts are descriptive, not a fully
validated transfer register.

**Confirmed issue — same-name contamination:** In 2024/25, the Joshua King
rows for Fulham (born 2007) and Toulouse (born 1992) share
`ss_player_id=1546231`, `ss_id=1689908`, `us_minutes=1685`,
`us_xg=7.75456...`, and the same `us_np_xg` and `us_xa`, even though their
club minutes are 130 and 1,673. Their `season_nineties` is 20.0 for both:
approximately the two different players' combined club minutes divided by 90.
The corresponding shared xG rate is therefore not a valid person-level
comparison for both. The CSV alone does not establish which provider record
belongs to which player, or precisely how the original join was performed.

**Requires further verification — collision flags:** Seven populated
`ss_player_id` values associate with more than one name/birth-year pair
(20 rows), and ten `fifa_id` values do so (32 rows). Examples include Rodri
(born 1996 and 2000), Nicolás González (1998 and 2002), and
Ben Johnson/Brennan Johnson. Four name/birth-year pairs also have multiple
`ss_player_id` values across rows. Names can change or have spelling
variants, so each flag needs source-level review; different provider IDs
alone are not evidence of an incorrect join. `ss_id` varies between seasons
for 1,741 name/birth-year pairs with multiple values: do not assume it is a
stable person ID without a definition.

**Confirmed issue — mixed observation scope:** Reiss Nelson's Arsenal and
Fulham 2024/25 club rows have 3 and 487 `playing_time_min` respectively,
but each repeats `us_minutes=491`, `ss_minutesPlayed=488` and the same
source xG. Donyell Malen's Aston Villa and Dortmund rows have 305 and 614
club minutes but repeat `us_minutes=602` and `ss_minutesPlayed=332`.
These fields cannot safely be summed over the rows or attributed to each
club as separate stint totals. A repeated value is not by itself proof that
the underlying provider data is wrong: the source could record a broader or
different scope. Obtain the original observations to establish that scope.

## 3. Statistical consistency and definitions

### Checks performed

**Verified and reliable, within the file:**

- `playing_time_starts <= playing_time_mp`, `fb_sot <= fb_sh`,
  `ss_accuratePasses <= ss_totalPasses`, `ss_successfulDribbles <=
  ss_totalContest`, and `ss_matchesStarted <= ss_appearances` have no
  violations among populated pairs. `fb_g_a = fb_gls + fb_ast` in all
  5,693 rows. `us_np_xg` never exceeds `us_xg` where both are populated.
- `ss_accuratePassesPercentage` matches `100 * accurate/total` within
  0.1 percentage point in all 5,408 rows with a valid denominator. The
  corresponding dribble percentage matches in all 4,641 eligible rows.
  Percentages need attempt counts, not a per-90 denominator.
- Five precomputed rates (`np_xg_p90`, `xa_p90`, `xg_chain_p90`,
  `shots_p90`, `key_passes_p90`) equal their corresponding `us_` totals
  divided by `season_nineties` in all 5,290 eligible populated rows.
  Arithmetic agreement does **not** validate the person, the source scope
  or denominator. `nineties` matches club minutes/90 to one decimal in all
  rows; 103 positive-minute rows round to zero, so it is unsafe as an exact
  denominator. Prefer source-matched, unrounded minutes, using
  `90 * count / minutes` only for positive minutes and matched scope.
- For a limited external-to-the-main-file check, 26 one-to-one exact-name
  Marseille 2024/25 candidates were found in the separately maintained local
  [OpenPlay player-season file](./derived/openplay/player_season_stats.csv).
  All 26 agree on goals, assists, appearances and starts. This is encouraging
  but not a verified cross-provider identity match, a random sample, or
  independent proof of every metric: sources can share upstream data.

**Requires further verification:**

- The sources' minutes differ frequently: `playing_time_min` differs from
  `us_minutes` in 4,902/5,377 populated pairs and from `ss_minutesPlayed` in
  4,856/5,450. Differences can arise from rounding/timekeeping, transfers,
  scope or joins; they are not automatically errors.
- `fb_gls` differs from `ss_goals` in 206/5,450 pairs and `fb_ast` from
  `ss_assists` in 222/5,450. Of those, 198 goal and 172 assist differences
  occur on rows flagged multi-club; the rest need individual investigation.
  Do not blend or reconcile these counts without matching competition, stint,
  timing and provider definition.
- `interceptions_p90`, `fouls_p90` and `tackles_won_p90` do not consistently
  reconstruct from the similarly named `ss_` counts using either `nineties`
  or `season_nineties`. Their source and formula are unknown; a mismatch is
  not proof that the rates themselves are incorrect. Avoid using them until
  numerator, denominator and scope are documented.
- The main CSV contains a reported `age` and birth year, but not a verified
  age-reference date. Birth year alone cannot calculate precise age at a
  season start or other date. Do not substitute current age or `fifa_age`
  for season-specific age without checking its date and source.

### Metric families and comparability

The file contains appearances, starts and minutes; goals, assists, shots and
shots on target; `us_` xG, non-penalty xG, xA, xG chain/build-up and key
passes; `ss_` passing totals and completion, final-third passes, key passes,
crosses, long balls, take-ons, tackles, interceptions, recoveries, aerial and
ground duels, goalkeeper saves and goals prevented. Detailed completeness
and applicability vary by field and player. For example, `ss_saves` is
nonblank for 5,450 rows, including many outfield zeroes; this is not 5,450
independently observed goalkeeping profiles.

Before comparison, establish each provider's metric definition, units, scope,
penalty treatment, competition and observation date. xG/xA models can differ;
`us_xg` and `ss_expectedGoals` should not be treated as identical or summed.
Final-third passes do not establish progressive or line-breaking passes.
Take-ons do not measure all carries, and tackles or recoveries do not measure
pressures. Duel and pass percentages require attempts and adequate samples.
Treat `ss_goalsPrevented` as a candidate shot-stopping measure only after its
definition and applicable goalkeeper population are verified. The `fifa_`
ratings, physical attributes, simulated contract/value and similar fields
are not validated real-world scouting evidence or transfer prices.

## 4. De Zerbi tactical role coverage

This assessment applies the existing [role profiles](./DE_ZERBI_ROLE_PROFILES.md)
and [measurement rules](./DE_ZERBI_ROLE_METRICS.md) to the **main CSV**, not
to the smaller OpenPlay target-club dataset. The tactical duties are working
hypotheses, not universal requirements for every De Zerbi team. All proposed
metrics and comparisons require verified identities, source definitions,
matching season/competition/stint scope and applicable permissions.

| Role | Available candidate evidence | Material gaps and appropriate peers | Preliminary assessment |
|---|---|---|---|
| Goalkeeper | `ss_` passes/completions, long balls, saves, goals prevented and selected claims/runs-out. | Short build-up choices under pressure, sweeping opportunities, crosses faced and a documented shot-quality model; `GK` is a broad starting peer group. | **Limited screening**, subject to keeper applicability and definitions; saves alone do not measure shot-stopping quality. |
| Centre-back | Pass totals/completion, long balls, final-third passes, tackles, interceptions and aerial duels. | Explicit progressive/line-breaking passing, pressured reception, covering high-line space; `DF` also includes fullbacks. | **Limited screening** after verified CB role exposure; passing/duels are proxies, not proof of build-up suitability. |
| Fullback / wingback | Final-third passes, crosses, take-ons, tackles, interceptions and duels. | Explicit progressive passes/carries, left/right role, overlap/underlap, recovery runs and actual inverted deployment; `DF` mixes roles. | **Limited screening** after flank and role verification; an inverted fullback cannot be identified from nominal position alone. |
| Defensive midfielder / No. 6 | Passing/completion, final-third passes, recoveries, interceptions and duels. | Line-breaking and progressive passes, pressured receiving, screening/rest-defence; `MF` cannot identify pivots. | **Limited screening** after No. 6 exposure verification; actions do not establish press resistance or positioning. |
| Central midfielder / No. 8 | Passing, final-third passes, key passes, xA, take-ons, recoveries and tackles. | Progressive carries/passes, rotations, off-ball running and defensive cover; `MF` mixes 6s, 8s and 10s. | **Limited screening** after role verification, not a complete box-to-box or rotation assessment. |
| Attacking midfielder / No. 10 | Key passes, xA, take-ons, shots and non-penalty xG. | Between-lines receptions, turning under pressure, coordinated pressing and actual central attacking role. | **Preliminary attacking screening** with verified peers; creation metrics alone do not prove a No. 10 fit. |
| Winger / inside forward | Take-on attempts/completion, crosses, key passes, xA, shots and non-penalty xG. | Progressive carries, wing/inside lane, off-ball runs and pressing; `FW` and mixed labels include strikers. | **Preliminary attacking screening** with verified wide-role peers; successful take-ons are not carries. |
| Striker | Shots, non-penalty xG, goals, aerial/ground duels, passes and key passes. | Link-up quality under pressure, runs behind, pressing decisions and verified striker deployment; `FW` also includes wingers. | **Preliminary attacking screening** with verified striker peers; finishing outcomes alone do not establish overall fit. |

For **all eight roles**, count-based per-90 comparisons are possible in
principle only when the numerator and unrounded minutes refer to the same
verified player, provider and observation scope. Rates should display
minutes/attempts and uncertainty; low-minute samples need explicit eligibility
and confidence policies, not arbitrary certainty. Percentiles require an
adequately sized, genuinely comparable role-specific peer group and matching
league/season/source definitions. Current broad positions alone cannot
establish that group. The resulting role-fit view should identify positive,
negative and unavailable evidence separately, with video-based interpretation;
no validated weighted score or ranking follows from these checks.

## 5. Provenance and permissions

The dataset owner reports using established sources including FotMob,
Understat, FBref and potentially others. The column prefixes `fb_`, `us_`,
`ss_` and `fifa_` suggest possible source or game-data families, but prefixes
alone do not prove a particular field's provider, extraction method, license
or join. In particular, the audit cannot attribute individual main-CSV fields
to FotMob or confirm the meaning of `ss_`. The separate Tottenham PDF reports
are documented as FotMob-derived; that does not prove their values were used
in the main CSV.

The [raw manifest](./raw/manifest.json) records local inventory information
and a file checksum, but does not recover the original player CSV source
exports, join method, field-level attribution or original acquisition
timestamps. The audited CSV SHA-256 is
`72faf86d45f32eed6d7154f4d213c1e5732ce7712f234f9ba4c23eaac3fa6543`.
The observed per-90 arithmetic and rounded nineties are documented above;
other transformations and any zero-filling are unverified.

The separate OpenPlay release states a CC BY 4.0 license, but its upstream
WhoScored/Opta rights are not verified; its license statement alone is not
proof of authorization. The project records user-stated local use for the
FotMob PDFs, while public and derived-metric rights are unresolved. FPL
database/reuse rights also require confirmation; see the
[data strategy report](./FREE_DATA_SOURCE_REPORT.md) and
[PDF integration report](./PDF_DATA_INTEGRATION_REPORT.md).
Existing [provider inquiry drafts](../PHASE-4.5-PROVIDER-INQUIRY-REVIEW.md)
remain unsent; no provider was contacted during this audit.

Rights to retain, analyze internally, compute derivatives, display publicly,
and redistribute may differ by source and contract. Confirm each separately;
educational intent or public availability is not proof of permission.
Existing `data/**` deployment exclusions are safeguards, not licenses.

## 6. Next steps and unverified assumptions

1. Ask the owner for the existing raw exports, collection and join scripts,
   player-ID crosswalk, timestamps, field dictionary, source-specific
   competition/stint scope and any terms or permissions already held. Do not
   infer missing provenance from field names.
2. Verify the Joshua King example and review the other collision flags
   against source records using provider IDs, birth dates, clubs and seasons.
   Record unresolved matches explicitly; do not join people by name alone.
3. Preserve the original file and club-stint rows. Establish whether each
   provider observation is club-, competition- or season-scoped before
   deduplicating or computing totals. Recompute source-specific rates with
   matching unrounded minutes; keep seasons separate.
4. Verify age reference dates, zeros versus unavailable values, relevant
   metric definitions and a representative sample against original sources.
   Review coverage by population and as-of date, not just row totals.
5. Add role exposure through existing verified lineup/context evidence and
   video review where possible. Appropriate peers must reflect actual role,
   league, season and sample size. Keep measured output and tactical
   interpretation distinct.
6. Only if the existing records cannot meet a specific material requirement,
   consider obtaining permission for additional data or video annotations:
   progressive/line-breaking passing, progressive carries, pressured
   receptions and passing, coordinated pressing, off-ball movement, role
   exposure, goalkeeper distribution and defensive opportunity context.
   Do not replace the current dataset wholesale or acquire anything without
   approval. No transfer feasibility claim should be made from game data.
7. Verify rights for each source and output before public display; obtain
   explicit user approval before any deployment or production database change.

## Audit method and limitations

Local CSVs were inspected with read-only Python CSV parsing and grouped
counts, identity collision checks, arithmetic comparisons and targeted
examples; the local SQLite schema and table counts were queried read-only.
The Marseille check used exact, case-insensitive names and one-to-one local
matches; it is not a verified identity crosswalk. No sampling can establish
full dataset correctness, and neither internal consistency nor licensing
uncertainty independently proves or disproves statistical reliability.
The original join implementation and original source records were not found,
so no attempt was made to repair, overwrite or silently exclude observations.
