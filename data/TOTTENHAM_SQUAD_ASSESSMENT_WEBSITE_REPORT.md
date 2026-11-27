# Tottenham Squad Assessment & Investment Analysis — Website Implementation

> Historical implementation record: the Squad Assessment page and its route
> have since been removed. Previously saved case excerpts remain available in
> their cases, but cannot be reloaded from the removed page.

**Implementation date:** 2026-11-11  
**Route:** `/squad-assessment`  
**Availability:** Local-only; the existing Vercel guard returns 404 when local scouting is disabled.

The existing player-report section is labeled **Squad stats** in navigation and
profiles; its `/scouting` URLs remain unchanged.

Squad stats also includes the five supplied reports outside the original
24-player Premier League cohort: Austin, Dubravka, Odobert, Simons, and
Williams-Barnett. Their other-season or Premier League 2 figures are shown
separately on their profiles; the lack of a current Premier League report is
unknown, not zero. Historical club attribution is unverified. Only four
2024/25 or 2025/26 Premier League reports were supplied, so historical data
for the rest of the squad is unavailable. The 24-player assessment below is
unchanged and is not a full roster or an assessment of those five additions.

## What was implemented

Added a squad-planning page to the existing Flask scouting workspace. The page:

- Presents all eight established De Zerbi roles and reuses the role summaries, requirements, and metric definitions already in the project.
- Expands each role into candidate comparisons with report positions, age, minutes, appearances, starts, measured role signals, per-90 values where applicable, confidence, succession notes, and missing evidence.
- Shows the candidate names in the overview and includes individual positive signals and limitations from the existing squad report, both in comparisons and for all 24 cohort identities. These are snapshot-level interpretations, not confirmed role assignments.
- Splits fullback candidates into left- and right-side source-position labels while warning that the player-report minutes are not side- or role-specific.
- Shows five conditional investment cases: goalkeeper, left-back, centre-back, attacking midfielder/No. 10, and striker. Each case explains current candidates, supporting evidence, depth/succession, sample limits, tactical review questions, timing, and a role-derived recruitment profile.
- Includes an overall squad outlook and an expandable coverage table containing the full 24-player report cohort. Kulusevski and Mudryk remain explicitly unassigned where their broad labels do not support a tactical role.
- Flags Maddison's malformed non-penalty xG as source-review-required in the shared player loader, including linked profiles, rather than displaying the parsed `15` as valid evidence. Physical OCR signals are not used in the assessment page.

“Most observed” identifies only the report candidate with the most total minutes in that candidate group. It is not a verified first-choice designation. No suitability scores, performance rankings, or backup-quality claims are generated.

## Data sources and restrictions

- Player-level age, appearances, starts, minutes, and metrics: `data/derived/fotmob_pdf/player_season_stats.csv` (2026/27 Premier League reports; snapshot 2026-11-09; latest visible match card 2026-11-07).
- Role requirements and candidate metrics: `data/DE_ZERBI_ROLE_PROFILES.md` and `data/DE_ZERBI_ROLE_METRICS.md`, surfaced through the existing `app.scouting.ROLE_PROFILES` and `evaluate_player_for_role` implementation.
- Squad interpretation and investment rationale: `data/TOTTENHAM_SQUAD_STRENGTHS_WEAKNESSES.md`.

The 24 reports are the requested cohort, not an independently verified official registration census. Minutes are overall report minutes, not role-specific opportunity. Availability reasons, injury history, missed-match denominators, contracts, and future decline are not available. No FPL player data or team-level FotMob snapshot is read by this new page. Public-display and derived-metric reuse permissions remain unresolved; the route uses the existing local-only guard, and the entire local data directory is excluded from Vercel packaging.

## Investment interpretation

Investment status is an evidence-led planning prompt, not a transfer recommendation:

- **Goalkeeper:** one cohort candidate and role-specific performance questions; confirm the wider keeper roster before interpreting depth.
- **Left-back:** Robertson/Davies age horizon and Udogie's limited sample make succession worth monitoring; no decline is inferred.
- **Centre-back:** two higher-minute progression samples are a relative strength; younger succession and alternative cover quality are uncertain.
- **No. 10:** candidate labels do not establish between-lines role coverage; Maddison's limited minutes and OCR issue plus unverified younger alternatives make this a succession/evidence question.
- **Striker:** Solanke has the clearest central-striker sample, but role-linking and pressing evidence are absent; test internal options before recruitment.

The page does not claim that any of these positions has a confirmed recruitment need.

## Files changed or created

- `app/squad_assessment.py` — role and investment view model.
- `app/scouting.py` — excludes the confirmed malformed Maddison npxG observation from shared views.
- `app/main.py` — local-only `/squad-assessment` route.
- `app/templates/squad_assessment.html` — role overview, deep dives, investment analysis, outlook, and cohort table.
- `app/templates/base.html` — navigation link.
- `app/templates/index.html` — homepage entry point.
- `public/squad_assessment.js` — investment-to-role deep-link interaction.
- `public/style.css` — responsive assessment styles.
- `tests/test_squad_assessment.py` — role/candidate/data-quality/route tests.
- `tests/test_scouting.py` — shared OCR anomaly regression test.
- `.vercelignore` — excludes local data from deployment packaging.
- `data/TOTTENHAM_SQUAD_ASSESSMENT_WEBSITE_REPORT.md` — this implementation report.

## Validation

- Focused unit tests: assessment, existing squad analysis, and scouting suites passed (26 tests).
- Python compilation and `git diff --check` passed.
- Local browser check: page rendered with 8 role cards, 5 investment cases, and 24 cohort rows; all 40 candidate comparisons and all investment disclosures opened, the investment-to-role link worked, and no page errors occurred. Navigation to scouting and squad analysis was checked.
- Responsive browser check at 1440px and 390px: document width did not exceed the viewport. Evidence tables remain within horizontally scrollable wrappers.
- Existing scouting and squad-analysis routes were not replaced. No production table, deployment, or canonical/raw dataset was modified.

## Remaining limitations

The player source is OCR-derived, the cohort is not a verified complete roster, position labels do not prove on-pitch assignment, metric denominators are often absent, and no video observations were supplied for this implementation. Individual summaries and planning statuses are anchored to the 2026-11-09 snapshot and must be re-reviewed if the source cohort changes. Before any public deployment, obtain rights clearance for PDF-derived player information and derived displays. Before turning a potential investment into a recruitment decision, verify roster/depth, match-position minutes, availability context, and role-specific video or licensed event evidence.
