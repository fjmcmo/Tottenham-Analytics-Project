# Tottenham Squad Gap Analysis

**Assessment date:** 2026-11-11  
**Scope:** Preliminary role-framework assessment using local Tottenham match/team data and the cached roster snapshot. No transfer recommendation or player score is made.

## Executive assessment

The local evidence does **not** yet establish a personnel shortage in any specific De Zerbi role. It does establish major evaluation gaps: Tottenham's player histories cover nine completed fixtures through 2026-10-31, but lack passes, pressure, carrying, duel outcomes, exact match positions, and pressing events. As a result, the most system-critical roles—keeper/build-up first line, centre-back progression, pivot press resistance, and front-line pressing—are precisely the roles that cannot yet be scored directly.

The best current conclusion is therefore a **data-confidence gap**, not “buy a player at position X.” Use the present findings to prioritize data collection and video review; do not translate them into a transfer need without further evidence.

## Team-level context

- The local Football-Data 2026/27 Premier League snapshot contains nine completed Tottenham matches through 2026-11-02. The project report records 10 goals for, 10 against, 148 shots, and 40 shots on target across those nine matches.
- The cached FPL history has nine completed fixtures through 2026-10-31 and one later started-but-unfinished 2026-11-07 fixture. The nine completed scorelines reconcile with the local Football-Data results. Player-level analysis in this package excludes the unfinished fixture.
- The saved FotMob HTML reports 62.9% average possession, 1.0 goals per match, 1.1 conceded per match, 4.4 shots on target per match, and other team-level values. It is a leaderboard snapshot without explicit fixture coverage for each metric; treat it as contextual evidence, not as a same-period validation of player roles.
- Nine matches are too few to distinguish a persistent tactical weakness from opponent, score-state, or sampling effects. Team possession and shot counts do not measure player press resistance, progression, or off-ball execution.

## Provisional squad coverage

The cached FPL roster contains 41 entries at retrieval: 5 GK, 14 DEF, 18 MID, and 4 FWD. These are **FPL categories**, not a tactical depth chart. Twenty-six of the 41 have minutes in the nine completed cached fixtures. Current roster membership is verified only as of the cache retrieval; prior Spurs players who moved away may be missing.

| Role question | What can be said now | What cannot be concluded |
|---|---|---|
| Goalkeeper | Kinsky played 810 of the sampled minutes; the cache reports 20 saves and 10 goals conceded. | Whether the keeper reliably enables short build-up, beats pressure, sweeps behind a high line, or performs above shot expectation. |
| Centre-back | Van Hecke (810 minutes), Van de Ven (646), and Robertson (574) are among the most-used FPL defenders in this sample; defensive action totals are available. | Which players started at centre-back, who progressed the ball, their duel success, high-line defense, or pressure-resistant passing. |
| Fullback / wingback | FPL defender rows include players with different possible defensive functions; some have recorded xA. | Whether an inverted, wide, overlapping, or underlapping assignment is used or executed. |
| No. 6 / No. 8 | Tonali (787 minutes), Gray (622), and Fernandes (449) have recorded defensive and/or chance-contribution totals; other midfielders have shorter exposure. | Who is the pivot, who advances, how they receive under pressure, and whether their passes/carries break lines. |
| No. 10 / winger | Kudus, Sávio, Tel, Fernandes, and others have xG/xA totals in FPL data. | Their exact roles, locations, dribble success, between-lines access, chance quality by action, pressing, or rotations. |
| Striker | Marmoush (589 minutes) and Solanke (440) have nonzero xG; Solanke has one assist. | Whether they link play, pin centre-backs, receive progressive passes, win duels, or lead an effective press. |

Player-level details and the full 41-player table are in [TOTTENHAM_PLAYER_ROLE_EVALUATIONS.md](./TOTTENHAM_PLAYER_ROLE_EVALUATIONS.md).

## Potential weaknesses and their evidence status

### 1. Build-up and press resistance — personnel status unknown; evidence gap high

De Zerbi's build-up model makes goalkeeper, centre-back, and pivot decisions central. The current Spurs player data has no passing volume, accuracy, pass direction, pressured reception, or turnover-under-pressure measures. Team possession and FotMob accurate-pass averages cannot identify which player is failing or succeeding. Prioritize a rights-cleared pass/event source plus video coding before calling this a personnel weakness.

### 2. Defensive transition and rest defence — evidence gap high

The project lacks validated pressure, counter-press, transition-state, and positional-cover metrics for the current squad. FPL tackles, recoveries, and combined CBI are not substitutes: they have no locations, opponent-possession denominator, or phase context. A high-line risk may be assessed from video/lineups and event sequences, not inferred from raw clearances or recoveries.

### 3. Chance creation and finishing — team output visible; cause unresolved

The nine-match team sample has 10 goals and 40 shots on target in Football-Data. The FPL match cache reports player xG/xA, but source-specific xG totals are not equivalent to Football-Data xG or OpenPlay xG; shot locations, shot counts by player, key passes, and chance sequence are absent for Tottenham. The numbers do not separate chance creation, shot selection, finishing variance, and player availability.

### 4. Position-specific depth — not established

FPL category counts suggest many nominal MID entries and fewer FWD entries, but these counts do not distinguish defensive midfielders, creators, wingers, or second strikers. The apparent number of defenders does not show centre-back versus fullback depth. Do not label a role “covered” or “understaffed” until match positions and role exposure are verified.

### 5. Rotations and role conflicts — not assessable from roster totals

The cached player data has starts and minutes, but not actual on-pitch positions, formation spells, or role responsibilities. It cannot determine whether two players compete for the same De Zerbi function, whether a player can cover multiple roles, or whether the formation creates a structural conflict.

## Brighton and Marseille comparison cautions

OpenPlay provides event-derived player and team context for Brighton 2022/23–2023/24 and Marseille 2024/25, not Tottenham 2026/27. It can establish historical statistical benchmarks only after:

1. Filtering Brighton 2022/23 to the 32 match rows labeled De Zerbi (six rows are labeled Graham Potter).
2. Validating Marseille's manager labels independently: the local file labels Roberto De Zerbi on all 34 match rows through 2025-05-17, so the label must not be treated as a verified tenure filter without reconciliation.
3. Keeping OpenPlay's xG, pass definitions, and player IDs separate from FPL and FotMob metrics.
4. Adjusting for competition, role, minutes, team possession, opponent, and season. Even then, historic Brighton/Marseille distributions describe context, not a universal “De Zerbi score.”

The OpenPlay release declares CC BY 4.0, but its report notes unresolved upstream rights. Review those rights before external publication or redistribution. FPL data reuse rights are also not established; no new API requests were made for this work.

## Data collection priorities

1. **Current player-match and lineup data with clear reuse permission:** complete the player population, fixture list, actual starting/substitute positions, substitutions, and minutes. Derive Spurs appearances from fixture-team identity, not current-roster membership alone.
2. **Build-up and progression:** passes attempted/completed by length and zone; progressive and line-breaking passes with explicit definitions; carries from validated event sequences; pass reception/turnover under pressure.
3. **Defending and transitions:** pressure actions, counter-press outcomes, turnovers, high regains, defensive duels, aerial attempts/wins, transition state, and location.
4. **Attacking:** player shots and xG from one model, npxG, xA/key passes, box entries/touches, through balls, passes received, and link-up events.
5. **Goalkeeper-specific:** shot quality faced/PSxG if licensed, distribution by length and target, claims/crosses faced, sweeper actions, and build-up under pressure.
6. **Video/tracking annotations:** off-ball runs, scanning/body orientation, high-line spacing, pressing triggers, overlap/underlap timing, and rest-defence coverage. Establish a coding guide and inter-rater checks before treating labels as objective.

## Website integration recommendation

Keep the role template separate from player evidence and evaluation. Recommended logical entities:

- `role_profiles`: versioned role name, phase responsibilities, essential/desirable attributes, source citations, and effective dates.
- `metric_definitions`: provider key, formula, unit, scope, denominator, direction/context, availability, known limitations, and definition version.
- `player_source_metrics`: immutable provider observations with source IDs, player/match/season, value, numerator/denominator, minutes, source file, retrieval date, and rights status.
- `player_positions`: source-reported and analyst-coded positions kept distinct, with match, time/phase, confidence, and evidence.
- `player_role_evaluations`: player, role-profile version, evaluator, assessment date, observed evidence, unknowns, confidence, and narrative. Do not overwrite source values with interpretation.
- `role_comparisons`: versioned eligible population, normalization, minutes rule, league/season filters, and any weights. Do not create this until baseline and missing-data behavior have been tested.

Suggested player page:

1. Verified identity, club-at-date, source, season, and available minutes.
2. Observed positions and sample coverage, with an explicit “unknown” state.
3. Role requirements split into essential/desirable.
4. Metric display with raw value, per-90 or success rate, denominator, provider, comparison population, and sample size.
5. Evidence status badges: **supported**, **mixed**, **not measured**, **insufficient sample**, or **identity/position unverified**.
6. A separate analyst narrative and confidence label; never disguise missing data as a low score.

Suggested squad dashboard: depth chart by **verified role exposure** (not roster count), side-by-side player/role evidence, coverage and confidence overlays, and a “data gap” view. A transfer comparison should show like-for-like league/season and provider, with source rights reviewed before public display.

## Bottom line

- **Roles most important to test:** keeper/centre-back first-phase build-up, the pivot pair's press resistance and transition cover, and the striker/10/wingers' link-and-press relationships.
- **Best-supported Spurs players:** the cache identifies who played most in this sample—Kinsky; Van Hecke, Van de Ven, Robertson; Tonali, Gray, Kudus, Fernandes; Marmoush, Solanke—but it does not establish who fits those tactical roles best.
- **Biggest apparent weakness:** not a proven position-specific squad defect; it is the inability to verify build-up, progression, pressure resistance, transitions, and exact roles from current player data.
- **Evaluations needing better data:** every position, especially goalkeeper distribution, centre-back progression, pivot reception under pressure, winger/striker pressing, aerial duels, and fullback/inside-lane rotations.
- **Transfers:** no transfer need is established. Resolve the tactical and data diagnosis first; then decide whether a role is missing because of personnel, coaching/structure, or sample limitations.
