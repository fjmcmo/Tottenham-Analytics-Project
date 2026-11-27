# Tottenham Squad Analysis and Tactical Dashboard

**Assessment date:** 2026-11-11  
**Scope:** Local-only dashboard built from the reviewed FotMob player-report subset, raw Football-Data 2026/27 Premier League match rows, and the audited FotMob team HTML snapshot. This is an evidence inventory, not a squad selection or transfer recommendation.

> **Later editorial review:** Squad Overview now presents a dated, provisional
> scouting order: investigate striker link play and aerial presence first,
> right-back balance second, and goalkeeper options only if roster and video
> review indicate a need. These are research priorities, not confirmed
> shortages or an automatically updated ranking. The player-report figures are
> from the 9 Nov 2026 snapshot; the team figures are from nine E0 matches
> through 31 Oct 2026. A complete roster, comparable role benchmarks and
> tactical evidence are still needed before committing to a transfer.

## Executive assessment

The project does not currently have a rights-cleared, complete, season-specific Tottenham roster and role/match dataset that can support a full positional-depth conclusion. The 24 reviewed FotMob PDF-derived player reports are a subset, not a squad census. The cached FPL roster is intentionally not used in the dashboard: the existing data audit says separate written approval is required before that source is operationalized.

The nine Tottenham match rows in Football-Data give a useful team-output baseline: **10 goals for and 10 against, 148 shots, 40 shots on target, 11.63 xG and 10.05 xG conceded**, from 22 August through 31 October 2026. These totals describe results and chance estimates; they do not prove which tactical principle or player caused them.

The most encouraging available signal is FotMob's separate team snapshot: **62.9% possession, 507.6 accurate passes per match, 23 big chances, and 318 opposition-box touches**. Because that saved HTML does not identify a reliable fixture count/cutoff and its metric definitions vary in clarity, this remains a supporting snapshot rather than verified match-level evidence. It does not show that Spurs can play through a press or that a specific player performs the build-up role.

**No position-specific weakness or recruitment need is confirmed.** The most clearly established current limitation is insufficient roster, lineup, role-exposure, and event-level evidence to diagnose the system with confidence.

## 1. Squad composition and positional depth

### Roster and report coverage

| Evidence population | Count / status | Interpretation |
|---|---:|---|
| Rights-cleared complete current squad roster | Unavailable | No complete, rights-cleared current roster is present for this dashboard. |
| Reviewed FotMob Premier League player reports | 24 unique player IDs | A cross-checked report subset; not the complete squad. Snapshot/OCR values need source review. |
| Reports with a specific enough source-listed position for role mapping | 22 | Two broader labels, “Midfielder” and “Forward,” are not silently mapped to a specific role. |
| Role-specific players with sufficient evidence | Not assessed | The project has not defined role-specific minutes, sample, and data-coverage thresholds. |
| Football-Data Tottenham match rows | 9 | Completed rows from 22 August to 31 October 2026. |

The dashboard never sums role-candidate counts into a squad size. A source-listed player may appear under several roles, and the position label only indicates a possible role family. It does not verify a match position, phase, or tactical assignment.

### Candidate reports by role

These are counts within the 24-report sample, using specific source-position labels and secondary-position labels. They are **not full-squad depth counts**.

| Role | Candidate reports | Candidates in this subset |
|---|---:|---|
| Goalkeeper | 1 | Antonin Kinsky |
| Centre-back | 5 | Jan Paul van Hecke, Micky van de Ven, Marcos Senesi, Tosin Adarabioyo, Ben Davies |
| Fullback / wingback | 6 | Micky van de Ven, Archie Gray, Andrew Robertson, Pedro Porro, Destiny Udogie, Ben Davies |
| Defensive midfielder / No. 6 | 6 | Sandro Tonali, Archie Gray, Mateus Fernandes, Rodrigo Bentancur, Conor Gallagher, Lucas Bergvall |
| Central midfielder / No. 8 | 6 | Sandro Tonali, Archie Gray, Mateus Fernandes, Rodrigo Bentancur, Conor Gallagher, Lucas Bergvall |
| Attacking midfielder / No. 10 | 6 | Omar Marmoush, Mateus Fernandes, Rodrigo Bentancur, Conor Gallagher, James Maddison, Lucas Bergvall |
| Winger / inside forward | 6 | Omar Marmoush, Mohammed Kudus, Mateus Fernandes, Mathys Tel, Savio, Richarlison |
| Striker | 4 | Omar Marmoush, Dominic Solanke, Mathys Tel, Richarlison |

Minutes, appearances, and source-reported role-linked metrics are visible for candidates on the dashboard. Blank metrics remain unknown. Counts of observations are evidence coverage only—not player quality, role suitability, or proof that a role is covered.

## 2. Team-level statistics and cross-source checks

### Football-Data: nine match rows

| Metric | Total | Per match |
|---|---:|---:|
| Goals for / against | 10 / 10 | 1.11 / 1.11 |
| xG for / against | 11.63 / 10.05 | 1.29 / 1.12 |
| Shots / shots on target | 148 / 40 | 16.44 / 4.44 |
| Corners | 71 | 7.89 |
| Fouls | 119 | 13.22 |
| Clean sheets | 4 of 9 | — |
| Yellow / red cards | 13 / 1 | — |
| Record | 3 wins, 3 draws, 3 losses | — |

These metrics are recomputed from `data/raw/football_data/2026-2027/E0.csv` with home/away sides aligned to Tottenham. The file contains nine Tottenham rows, latest 31 October 2026.

### FotMob team HTML: supporting season snapshot

The dashboard preserves the audit's **29** extracted team metrics in `data/derived/fotmob_team/2026-2027/tottenham_team_snapshot.csv`, grouped as follows. The source is the supplied page at `https://www.fotmob.com/teams/8586/stats/tottenham-hotspur/teams`; the original saved HTML remains at `C:\Users\fjmcm\Downloads\Tottenham Hotspur - team rating, goals per match, shots on target and other stats.html`. Its exact capture date and fixture count/cutoff are not documented; definitions are provider-specific and not uniformly explicit.

| Group | Extracted values |
|---|---|
| Overall | FotMob rating 6.86 |
| Attacking | Goals/match 1.0; xG 12.4; xG difference 0.4 (definition unclear); shots on target/match 4.4; big chances 23; big chances missed 18; accurate crosses/match 5.1; opposition-box touches 318; corners 75; set-piece goals 3 |
| Possession | Average possession 62.9%; accurate passes/match 507.6; accurate long balls/match 16.5 |
| Defending | Goals conceded/match 1.1; clean sheets 4; xG conceded 12.0; interceptions/match 7.5; tackles/match 17.5; clearances/match 20.4; possession won in final third/match 4.6; set-piece goals conceded 3; penalties conceded 1; saves/match 2.2; fouls/match 13.5 |
| Physical / context / discipline | Distance/match 70.9 miles; attendance 60,777 (total-versus-average ambiguous); yellow cards 16; red cards 1 |

### Overlapping measures

| Measure | Football-Data, 9 matches | FotMob snapshot | Assessment |
|---|---:|---:|---|
| Goals per match | 1.11 | 1.0 | Similar rounded rates; unknown FotMob fixture window prevents strict reconciliation. |
| Goals conceded per match | 1.11 | 1.1 | Similar rounded rates; not proof of identical coverage. |
| Shots on target per match | 4.44 | 4.4 | Very close rounded rates; snapshot window still unknown. |
| xG total | 11.63 | 12.4 | Both totals, but windows are not known to match; do not calculate a delta. |
| xG conceded total | 10.05 | 12.0 | Both totals, but windows are not known to match; do not calculate a delta. |
| Clean sheets | 4 | 4 | Counts happen to match; the FotMob window remains unverified. |
| Corners | 71 | 75 | Both totals; no valid difference without matching fixture coverage. |

The E0 sample has 10 goals and 11.63 xG, so goals are 1.63 below that provider's xG total in this sample. The FotMob “xG difference” is 0.4, but the saved page does not clarify its formula or sign; the two values should not be equated.

**Audit discrepancy found:** The earlier team-data audit compared the E0 sample with three clean sheets. Recalculation from the raw E0 rows gives **four** clean sheets. The raw CSV also sums to 10.05 xG against; the raw CSV is used for this dashboard and report. The audit table has been updated accordingly.

## 3. Strongest tactical areas

No tactical area can yet be called a confirmed strength from this evidence alone.

- **Possession and passing volume are promising team-level indicators:** 62.9% possession and 507.6 accurate passes per match are reported by FotMob. They cannot establish successful press-resistance, progressive intent, or which players create the advantage.
- **Attacking involvement is measurable at team level:** the E0 rows include 148 shots and 40 shots on target; FotMob reports big chances and box touches. The fixture windows and metric definitions differ, and player-level causal attribution is not available.
- **Some candidate roles have multiple source-position reports:** several of the eight role families have four to six names in the 24-report subset. This is only sample coverage, not verified squad depth or role readiness.

## 4. Weakest areas and evidence status

### Confirmed findings

- Nine E0 league matches produced the results and shot/xG totals above.
- The FotMob player-report set is partial; current full-squad membership and actual match roles cannot be established from it.
- The available player reports do not measure key tactical behaviors such as receiving under pressure, pressing triggers, defensive transitions, or exact on-pitch position.
- No complete current Tottenham roster from a rights-cleared source is wired into the dashboard.

### Potential weaknesses / hypotheses

- **Conversion:** 10 goals from 11.63 E0 xG (−1.63 goals relative to xG) is a small-sample outcome worth monitoring. It does not distinguish finishing, chance quality/model error, keeper performance, or random variation; it does not support a transfer by itself.
- **Build-up and pivot execution:** De Zerbi's principles make goalkeeper/centre-back progression and pivot press-resistance important, but possession/pass-volume totals do not measure these player-level actions. This remains a hypothesis to test, not a confirmed failure.
- **Press and transition control:** FotMob's final-third regains, tackles, and interceptions are descriptive team action counts/averages. Without pressure events, opportunities, locations, and transition context, no failure can be inferred.
- **Recruitment:** No role is established as understaffed. Do not treat absent evidence or low coverage as a player weakness or a transfer requirement.

## 5. Important evidence gaps

1. Rights-cleared, current roster membership with stable player IDs and effective dates.
2. Match lineups, substitutions, minutes, formation phases, and actual position/role exposure.
3. Pass attempts/completions by zone and length, progressive actions, carries, and pressured receptions/turnovers.
4. Pressures, high regains, counter-press outcomes, transition state, and rest-defence coverage.
5. Shot-level xG from one model, chance-creation chains, passes received, link-up events, and opportunity denominators.
6. Goalkeeper distribution under pressure, shots faced/quality, and sweeping/claim opportunities.
7. Tracking/video evidence for off-ball runs, spacing, pressing triggers, recovery, and defensive organization.
8. Manual validation of consequential OCR player metrics against the source PDFs.

The FotMob team HTML remains a season-level reference only. The authorized player-PDF data stays local; `.vercelignore` excludes it, the new team snapshot, and cached FPL data. The dashboard routes are also disabled on Vercel. No deployment, database connection, or production schema change was made. `app/db.py` contains a connection helper but the repository does not define an application table schema; `app/inspect_db.py` would connect to the configured database and was not run.

## 6. Preliminary recruitment needs

**No specific recruitment need is confirmed.** For each role, the dashboard shows candidate reports, source-reported metrics, and unreported signals; it labels recruitment “not assessable; no need confirmed” until full-squad depth, match role, and role-specific requirements can be verified. No transfer targets are recommended in this phase.

Before calling a role a shortage, verify: (1) the full eligible squad and availability, (2) who actually performs the function and how often, (3) the performance gap relative to a role-matched benchmark, and (4) whether coaching/structure or player development can address it. Recruitment should follow—not substitute for—this diagnosis.

## 7. Recommended next analytical steps

1. Obtain written authorization or a rights-cleared alternative for current roster and player-match data; do not operationalize the FPL cache on the basis of its existing audit.
2. Add verified lineups and position-by-phase data joined to the same nine or more completed E0 fixtures.
3. Acquire event data with pressure, pass, carry, shot, duel, and transition definitions and documented reuse rights.
4. Review the OCR-derived player values against original PDFs and preserve corrections as sourced annotations.
5. Define minimum minutes/attempt thresholds and role-specific comparison populations before calling anyone evaluable or suitable.
6. Separate confirmed results, statistical hypotheses, video observations, and missing evidence in every future tactical conclusion.
7. Reassess recruitment only after the data can distinguish a personnel limitation from coaching, structure, availability, and sample variation.

## Dashboard implementation notes

- The combined Squad Overview at `/squad-analysis` shows the 24 current FotMob player reports alongside five additional supplied players without current reports. Their older position labels do not establish current deployment; no historical metrics are presented as current. The original `/scouting` and player-profile URLs remain available.
- The role and player filters narrow source-position candidates. Each player in a role shows the same role signals, with source values, per-90 rates where possible, and missing evidence explicitly identified. Links open the existing player profiles.
- Each role presents recruitment research questions, not confirmed shortages or target recommendations. Team results and the detailed analysis remain available in an expandable section.
- No score is calculated; missing metrics do not become zero or a weakness.
- FPL-derived player statistics are not included. No production database schema or table was modified.
