# PDF-Derived Player Dataset: Integration and Audit

**Audit date:** 2026-11-09  
**Scope:** Read-only comparison of the supplied-PDF dataset with existing
Tottenham FPL snapshots and the Brighton/Marseille OpenPlay datasets. No
production database, existing raw/derived data, `.env`, or FPL Draft files
were modified.

## Executive findings

- The PDF-derived database contains **29 unique FotMob player IDs and 29
  player-season records**, with no duplicate FotMob IDs or duplicate
  player-season keys.
- **24 records are Premier League 2026/27**; all 24 have positive extracted
  minutes, with report match cards through **2026-11-07**. The others are one
  Premier League 2 2026/27 record, one Premier League 2024/25 record, and
  three Premier League 2025/26 records.
- All 29 people can be mapped to rows in the cached 2026/27 FPL roster by
  name and provider player ID. The PDF set contributes **no new identities
  versus that cache**; its value is additional passing, chance-creation,
  defensive, duel, and physical metrics.
- The FPL cache has 26 Spurs-roster players with positive minutes. The PDF set
  has 2026/27 Premier League reports for **24 of those 26**. The two missing
  Premier League reports are **Mikey Moore** (89 cached minutes) and
  **Luca Williams-Barnett** (9 cached Premier League minutes); the latter's
  supplied PDF is labeled **Premier League 2**, not a Premier League season
  report.
- The PDF report values are not production-ready facts: their PDFs are image
  based and values were OCR extracted. Blank values remain unknown; they are
  not zero. The database retains page OCR and raw OCR lines for auditing.
- **Recommendation:** the data is ready for a quarantined, provider-specific
  analytical/staging layer after manual review of flagged values. It is not
  ready to be merged into canonical player-season totals or used as a
  comprehensive Spurs appearance census.

## Files and schema inspected

| Asset | Location | Role |
|---|---|---|
| SQLite database | `data/derived/fotmob_pdf/tottenham_fotmob_pdf.sqlite` | Five tables: `source_metadata` (5 rows), `player_reports` (29), `player_season_stats` (29), `metric_observations` (759), and `ocr_pages` (210). |
| CSV export | `data/derived/fotmob_pdf/player_season_stats.csv` | Wide player-season view: 29 rows, 78 columns, including FotMob player ID, report metadata, season/competition, headline totals, and extracted metric columns. |
| Coverage summary | `data/derived/fotmob_pdf/coverage_summary.json` | Supplied-report, season, and field-level coverage counts. |
| Dataset README | `data/derived/fotmob_pdf/README.md` | Provenance, limitations, and local rebuild steps. |
| Extractor | `scripts/extract_fotmob_pdf_reports.py` | Local OCR/parser; it uses only the 29 named PDFs and makes no network requests. |
| Existing FPL season table | `data/derived/fpl/2026-2027/premier_league_player_season_stats.csv` | 672 player rows, including 41 records flagged as the Tottenham roster at retrieval and 26 with minutes. |
| Existing FPL player-match table | `data/derived/fpl/2026-2027/tottenham_player_match_stats_with_fixture_context.csv` | 395 player-fixture rows; 41 player IDs; 143 positive-minute rows in nine completed fixtures and 16 positive-minute rows in fixture 10, which is marked unfinished. |
| Existing OpenPlay player-season table | `data/derived/openplay/player_season_stats.csv` | Brighton 2022/23 and 2023/24, Marseille 2024/25; no Tottenham season records. |
| Existing OpenPlay player-match table | `data/derived/openplay/player_match_stats.csv` | Historical match-level records for those target club-seasons. |

The PDF database uses `fotmob_player_id` as its source key. The FPL cache uses
numeric FPL element IDs. They are separate provider identifiers and must not
be equated. The integration comparison below uses an explicit person-level
name crosswalk, including known display-name differences, and retains both
provider IDs.

**Team is not stored in the PDF `player_season_stats` row.** The current
Tottenham association below is inferred by joining the player identity to the
FPL roster at retrieval and corroborating the visible Tottenham match cards.
That does not establish a season-specific team ID for transferred players or
all clubs represented in a season total. Treat `team_id` as unresolved in the
PDF source layer until checked against the report/page evidence.

The extractor records a user statement that permission was obtained for this
local database use, but the permission document was not included in the
repository. Use and redistribution must remain within the scope of that
permission. This covers only the supplied PDF data as stated by the user; it
does not establish rights for the existing FPL material. The project’s FPL
data notes say prior written Premier League approval is required to create a
database from that material. Any combined database or redistributed output
that incorporates FPL values must be gated on that separate approval.

## Player coverage comparison

### 2026/27 Premier League records

All rows below mapped to an FPL roster record. “Unknown” means not confidently
read or absent in the supplied report, not zero. FPL minute totals are from the
existing cache, not substituted for the PDF value.

| Player | FotMob ID | FPL ID | PDF minutes | FPL minutes | PDF goals | PDF assists | PDF starts | PDF apps |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Andrew Robertson | 357880 | 502 | 668 | 664 | 0 | 2 | 8 | 9 |
| Antonin Kinsky | 1341475 | 496 | 900 | 900 | Unknown | Unknown | Unknown | 10 |
| Archie Gray | 1323305 | 522 | 715 | 712 | 1 | 0 | 8 | 9 |
| Ben Davies | 276121 | 508 | 22 | 22 | 1 | 0 | 0 | 2 |
| Conor Gallagher | 966027 | 519 | 317 | 316 | 1 | 0 | 3 | 8 |
| Dejan Kulusevski | 935379 | 521 | 42 | 42 | 0 | 0 | 0 | Unknown |
| Destiny Udogie | 1052898 | 506 | 174 | 172 | 0 | 0 | 2 | 5 |
| Dominic Solanke | 591734 | 526 | 490 | 487 | 1 | 1 | 5 | 10 |
| James Maddison | 493165 | 515 | 195 | 193 | 1 | 0 | 2 | Unknown |
| Jan Paul van Hecke | 974618 | 112 | 900 | 900 | 2 | 0 | 10 | 10 |
| Lucas Bergvall | 1386775 | 520 | 144 | 143 | 0 | Unknown | 2 | Unknown |
| Marcos Senesi | 785411 | 498 | 179 | 178 | 0 | 0 | 2 | 2 |
| Mateus Fernandes | 1356312 | 525 | 515 | 513 | 0 | 0 | 6 | 10 |
| Mathys Tel | 1288111 | 514 | 482 | 477 | 1 | 0 | 6 | 8 |
| Micky van de Ven | 1097466 | 503 | 736 | 736 | 0 | 0 | 8 | 9 |
| Mohammed Kudus | 891743 | 512 | 538 | 534 | 0 | 3 | 5 | 9 |
| Mykhaylo Mudryk | 976506 | 578 | 16 | 16 | 0 | Unknown | 0 | 1 |
| Omar Marmoush | 839204 | 401 | 659 | 653 | 1 | 0 | 8 | 9 |
| Pedro Porro | 941573 | 499 | 334 | 332 | 0 | 0 | Unknown | Unknown |
| Richarlison | 654908 | 527 | 68 | 67 | 0 | 0 | 1 | 1 |
| Rodrigo Bentancur | 620618 | 516 | 409 | 406 | 0 | 0 | Unknown | 7 |
| Sandro Tonali | 867414 | 455 | 879 | 877 | 0 | 1 | 10 | 10 |
| Savio | 1174337 | 403 | 331 | 330 | 0 | Unknown | Unknown | Unknown |
| Tosin Adarabioyo | 683402 | 147 | 76 | 75 | 0 | 0 | 1 | 2 |

### Other supplied records

| Player | FotMob ID | FPL ID | PDF season / competition | PDF minutes | Relevance to existing OpenPlay targets |
|---|---:|---:|---|---:|---|
| Brandon Austin | 862993 | 495 | 2024/25 Premier League | Unknown | No exact team-season match with Brighton 2022/23–23/24 or Marseille 2024/25 Ligue 1. |
| Martin Dubravka | 7224 | 497 | 2025/26 Premier League | 3,150 | Outside the historical target seasons. |
| Wilson Odobert | 1341387 | 517 | 2025/26 Premier League | 980 | Outside the historical target seasons. |
| Xavi Simons | 1173787 | 513 | 2025/26 Premier League | 1,757 | Outside the historical target seasons. |
| Luca Williams-Barnett | 1636112 | 601 | 2026/27 Premier League 2 | Unknown in headline row | Not a Premier League season row; the report also mentions a recent first-team match, which must not be conflated with its PL2 aggregate. |

### New, missing, and duplicate identity findings

- **New identity versus the existing FPL roster cache:** none. All 29 supplied
  people match FPL roster records after name review. This is coverage
  enrichment, not discovery of new identities.
- **Current-season report population:** 24/26 FPL roster players with positive
  minutes have a matching PDF record explicitly selected as Premier League
  2026/27.
- **Missing 2026/27 Premier League PDF records:** Mikey Moore (FPL ID 523,
  89 minutes) and Luca Williams-Barnett (FPL ID 601, 9 minutes). Williams-
  Barnett's supplied report is classified as Premier League 2, so it does not
  fill his Premier League season row.
- **Within the PDF dataset:** 29 unique FotMob IDs, zero duplicate IDs, zero
  duplicate `(player ID, season, competition)` keys.
- **Cross-provider duplicates:** these are expected representations of the
  same people, not duplicate rows to delete. Keep FotMob and FPL records in
  separate provider namespaces and link them through a reviewed identity
  bridge.
- **Name review needed:** PDF “Mykhaylo Mudryk” vs FPL “Mykhailo Mudryk”;
  PDF “Marcos Senesi” vs FPL “Marcos Senesi Barón”; PDF “Dominic Solanke”
  vs FPL “Dominic Solanke-Mitchell”. These were reconciled using corroborating
  source IDs/web names and should remain explicit aliases in the crosswalk.

## Metric coverage comparison

The table gives the number of the 24 2026/27 Premier League PDFs containing
an OCR-extracted numeric observation for each metric. FPL fields are season
columns already present in the existing FPL cache. OpenPlay availability refers
to the historical Brighton/Marseille player-season and player-match schemas,
not Tottenham coverage.

| Metric family / PDF metric | PDF rows with numeric value | Existing FPL analogue | Existing OpenPlay analogue | Comparability note |
|---|---:|---|---|---|
| Minutes | 24/24 headline; 12/24 detailed page metric | `minutes`, `starts` | `minutes_played`, `starts` | Totals differ for 18 players in the comparison; definitions/time snapshots need reconciliation. |
| Goals / assists | Goals 23/24; assists 20/24 | `goals_scored`, `assists` | `goals`, `assists` | Counts align when both PDF and FPL values were extracted except the Mateus Fernandes assist discrepancy. |
| xG / non-penalty xG / xGOT | 15 / 13 / 3 | `expected_goals` | `xg`, `npxg` | Models/definitions are provider-specific; xGOT has no direct OpenPlay/FPL field. |
| xA | 21/24 | `expected_assists` | `xa` | Provider-model definitions differ; retain separately. |
| Shots / shots on target / headed shots | 4 / 12 / 9 | No direct season shot-count fields in this FPL export | `shots`, `shots_on_target`, `headed_shots` | OCR extraction is incomplete; do not infer missing shot counts as zero. |
| Successful passes / completion % | 21 / 21 | No pass-count field | `passes`, `passes_completed`, `pass_pct` | FotMob gives successful passes and accuracy, not attempted passes in the PDF. Do not reverse-calculate attempts from rounded percent. |
| Accurate long balls / accuracy | 14 / 16 | None | `long_balls`, `long_balls_completed` | Different label and possibly different denominator/definition; directional comparison only. |
| Line-breaking passes | 19/24 | None | `progressive_passes` | **Not equivalent:** line-breaking definition is not supplied in PDF and progressive-pass definition differs. |
| Chances created / big chances created | 12 / 7 | FPL `creativity` only (composite) | `key_passes`, `big_chances_created` | No verified one-to-one definition for “chances created”; do not map to key passes. |
| Crosses / successful crosses | 8 successful crosses; 1 percentage | None | `crosses`, `crosses_completed` | Report coverage sparse; successful-cross count/percentage interpretation should be visually checked. |
| Successful dribbles | 12/24 | None | `dribbles_completed` | Similar event family, but attempt/success conventions may differ. |
| Touches / box touches | 19 / 16 | None | `touches` | The opposition-box location definition/provider may differ. |
| Tackles / interceptions / clearances / recoveries | 17 / 15 / 18 / 19 | `tackles`, `recoveries`; combined `clearances_blocks_interceptions` | Separate `tackles`, `interceptions`, `clearances`, `ball_recoveries` | FPL's combined CBI field is not separable; FotMob and OpenPlay are separate but still source-specific. |
| Defensive contributions / final-third possession wins | 18 / 12 | `defensive_contribution` | No same-named aggregate | “Defensive contributions” is an aggregate; do not equate it to FPL's formula or sum component fields. |
| Duels / aerial duels | 15 / 13 counts; 16 / 18 percentages | None | `aerials`, `aerials_won` | PDF “duels won” lacks duel-type detail; definitions may differ. |
| Pressures / progressive carries | 0 / 0 | None | No dedicated pressure or progressive-carry column in these tables | Important tactical data gap remains. |
| Goalkeeper: saves / save % / prevented / clean sheets | Saves 0/24 in extracted target detail; save % 1/24; prevented 1/24; clean sheets 9/24 | `saves`, `clean_sheets`, `goals_conceded`, `expected_goals_conceded` | `saves`, `claims`, `keeper_sweeper`, `smothers` | Very sparse OCR coverage in the supplied current-season set; xG prevented is not automatically equivalent to FPL expected goals conceded or another provider's prevented-goals metric. |
| Physical distance / speed / sprints | Distance 18, running 20, sprinting 20, top speed 18, sprint count 18 | None | None | Provider units and accumulation rules need preservation; not a common scouting scale without validation. |

OpenPlay metrics have documented event-derived definitions. For example,
OpenPlay progressive passes are completed non-set-piece passes starting at
x >= 40 and ending at least 25% closer to goal; final-third passes are
completed passes ending beyond x = 66.7. The PDF's “line-breaking passes” has
no definition in the report. They must not be treated as equivalent.
OpenPlay's xA is the sum of xG for shots a player set up, whereas the FPL and
FotMob extracts use their respective source values/models. OpenPlay
player-match minutes use expanded lineup times including stoppage time.

## Cross-source numeric comparison and conflicts

### FPL season totals versus PDF headline totals

The existing FPL snapshot was retrieved on 2026-11-09 at approximately
04:25 UTC. Its cached fixture 10 (2026-11-07) is marked unfinished. PDF report
headers were captured later, 2026-11-09 17:53–18:06 local time, and their
visible recent-match lists include November 7. The different snapshot windows
are therefore not directly synchronized.

- PDF and FPL headline minutes differ for **18 of the 24** current-season
  reports. For every listed difference below, PDF minutes are higher; the
  differences range from 1 to 6 minutes. Do not automatically overwrite one
  source with the other or attribute the difference to a specific cause
  without the original page/match values.
- Extracted goals match cached FPL goals wherever the PDF value is available.
- The exception found in extracted assists is **Mateus Fernandes**: PDF 0 vs
  cached FPL 1. Verify the PDF headline, date, and source row manually.
- PDF xG differs from FPL xG at two-decimal display precision for 10 players;
  PDF xA differs for 8. Differences are generally 0.01–0.03 and may reflect
  provider definitions, rounding, or snapshot timing. Preserve both.
- Cards, appearances, and starts are not fully read in the PDF, so absence of
  a number is not a disagreement.

| Player | PDF minutes | FPL minutes | Delta |
|---|---:|---:|---:|
| Andrew Robertson | 668 | 664 | +4 |
| Archie Gray | 715 | 712 | +3 |
| Conor Gallagher | 317 | 316 | +1 |
| Destiny Udogie | 174 | 172 | +2 |
| Dominic Solanke | 490 | 487 | +3 |
| James Maddison | 195 | 193 | +2 |
| Lucas Bergvall | 144 | 143 | +1 |
| Marcos Senesi | 179 | 178 | +1 |
| Mateus Fernandes | 515 | 513 | +2 |
| Mathys Tel | 482 | 477 | +5 |
| Mohammed Kudus | 538 | 534 | +4 |
| Omar Marmoush | 659 | 653 | +6 |
| Pedro Porro | 334 | 332 | +2 |
| Richarlison | 68 | 67 | +1 |
| Rodrigo Bentancur | 409 | 406 | +3 |
| Sandro Tonali | 879 | 877 | +2 |
| Savio | 331 | 330 | +1 |
| Tosin Adarabioyo | 76 | 75 | +1 |

### Discrepancies requiring manual review

1. **Mateus Fernandes assists:** PDF shows 0; FPL shows 1. Confirm the
   selected season summary and report capture.
2. **All 18 minute differences above:** inspect the relevant PDF season cards
   and source match records; retain both source values until understood.
3. **OCR-sensitive fields:** review every headline blank and all nonzero
   values with high impact (goals, assists, minutes, xG/xA, goalkeeper
   statistics) against the page image, especially in the OCR extraction
   source lines in `metric_observations` and full page text in `ocr_pages`.
   OCR output is not accompanied by calibrated confidence scores.
4. **Report season/competition selection:** four PDFs are not 2026/27 Premier
   League reports, and Williams-Barnett's is Premier League 2. Keep the
   competition key; do not attach their values to the current Premier League
   row.
5. **Identity aliases:** manually confirm the three name variants in the
   player-coverage section before promoting the crosswalk.
6. **Units and denominator:** verify FotMob percentage labels, physical units,
   “line-breaking pass,” “defensive contribution,” and “successful dribble”
   against a documented provider definition before deriving rates or comparing
   with OpenPlay/FPL.
7. **Season completeness:** validate the two missing player reports against
   the complete appearance population before calling the PDF set
   comprehensive.

The audit found no duplicate IDs, duplicate PDF player-season keys,
start-count-greater-than-appearance errors, or extracted percentage values
above 100 after the extractor's explicitly logged decimal correction. Those
checks do not rule out other OCR errors.

## Historical overlap with Brighton and Marseille

The historical PDF records are:

- Austin, 2024/25 Premier League;
- Dubravka, Odobert, and Simons, 2025/26 Premier League.

The existing OpenPlay targets are Brighton 2022/23 Premier League, Brighton
2023/24 Premier League, and Marseille 2024/25 Ligue 1. There is **no exact
club-season-competition overlap** between the four PDF rows and those
OpenPlay targets. Austin's season number overlaps Marseille's 2024/25 season,
but the player, team, and competition do not. These reports therefore do not
extend the historical comparison panel requested for Brighton/Marseille.

## De Zerbi role-profile usefulness

The new data can support preliminary *player-season* screening for:

- **Build-up and progression:** successful passes, completion percentage,
  accurate long balls and percentage, and line-breaking passes. It lacks
  attempted pass totals, progressive passes, final-third passes, passes into
  the box, through balls, and match-by-match field/location context.
- **Chance creation and final-third threat:** xG, non-penalty xG, xGOT, xA,
  shots/on-target, chances created, big chances created, successful dribbles,
  touches in the opposition box, and crosses where extracted. Coverage is
  incomplete, and provider definitions differ.
- **Counterpressing / defensive work:** tackles, interceptions, recoveries,
  final-third possession wins, dribbled-past, defensive contributions,
  clearances, fouls, and duels. No pressure counts, pressure success, pressing
  actions by zone, or event sequence context is supplied.
- **Goalkeepers:** selected save, save-percentage, goals-prevented, and
  clean-sheet indicators. Current target PDF extraction coverage is too sparse
  for robust keeper ranking.
- **Physical profile:** distance covered, running, sprinting, top speed, and
  sprint count where recognized. Units and source accumulation should be
  checked; the values are not available in the OpenPlay/FPL schemas here.

Because the PDF reports are aggregate season snapshots, they cannot support
match-state, role/position-by-match, buildup-sequence, pressing-trigger, or
lineup/formation analysis. Current player profile positions are not a
season-specific positional deployment history.

## Recommended integration schema and mapping

Keep the existing PDF SQLite/CSV immutable as the source-derived layer. If
integrated, add a separate provider-qualified analytical layer with at least:

1. `source_report(report_id, provider, source_player_id, report_filename,
   snapshot_at, season, competition, source_page, permission_scope,
   extraction_method, raw_artifact_hash)`.
2. `person_identity(canonical_person_id, provider, provider_player_id,
   source_display_name, normalized_name, mapping_status, mapping_confidence,
   evidence, reviewed_at)`. Store FotMob and FPL IDs separately; include the
   explicit aliases above, not a destructive rename.
3. `player_season_metric(canonical_person_id, provider, provider_player_id,
   competition, season, team_id, metric_name_raw, metric_name_canonical,
   value_numeric, unit, value_status, source_report_id, source_page,
   raw_ocr_line, extraction_method, snapshot_at, review_status)`.
4. Optional `player_match_metric` only when actual match-level reports are
   available; do not synthesize per-match values from the season aggregate.

Use `value_status` values such as `observed`, `confirmed_zero`,
`not_reported`, `ocr_uncertain`, and `not_applicable`. A blank CSV cell maps
to an unknown state, never to numeric zero. Preserve source metric names and
units alongside any canonical mapping. Do not merge provider xG/xA, minutes,
dribbles, tackles, or passing metrics into one shared value without a
definition-level reconciliation.

Recommended workflow: manually review critical OCR fields and discrepancies;
create an explicit FotMob-to-FPL identity crosswalk; retain all source
observations; keep the PDF source's team attribution unresolved unless
verified; then expose a non-destructive comparison view for scouting. Keep
this outside the production database until reviewed and authorized. Do not
copy FPL values into the same database unless the separate Premier League
approval requirement has been satisfied.

## Final recommendation

The data is **useful and structurally ready for a reviewed staging layer**, but
**not ready for an unreviewed canonical integration**. It adds substantial
advanced metric breadth for 24 current 2026/27 Premier League reports and
preserves source IDs and OCR provenance. It does not add new player identities
relative to the existing FPL cache, omits two of the cache's positive-minute
players from the Premier League report population, has incomplete OCR fields,
and does not provide player-match records.

The highest-priority remaining gaps are: complete player coverage (Mikey Moore
and a Premier League-specific Luca Williams-Barnett record), manual checking
of OCR values and minute/assist conflicts, pressure and progressive-carry
metrics, consistent provider definitions for xG/xA/progression, and comparable
Tottenham event/match-level data.

## Local scouting website implementation (2026-11-11)

The first Flask scouting interface reads only the local
`player_season_stats.csv` report subset and explicitly selects the reviewed 24
2026/27 Premier League FotMob IDs above. It does not use FPL values, query the
TiDB connection, or write to any database. It preserves empty fields as
unreported and calculates per-90 values only from a reported total and
reported report minutes. Its player-versus-role view is an evidence-coverage
comparison, not a weighted suitability score or a claim that the source
position equals an observed tactical role.

The supplied PDFs were authorized for local use only. The scouting routes are
therefore disabled when the app runs on Vercel, and `.vercelignore` excludes
the PDF-derived dataset and FPL snapshots from Vercel uploads. No deployment
or production database change was made. Wider publication requires confirming
that the permission covers public web display and derived per-90 output, and
reviewing OCR values against the source PDFs.

The local `/squad-analysis` Squad Overview reuses the reviewed PDF subset for
candidate role evidence and separately lists supplied players without a current
report. It reads the raw Football-Data 2026/27 E0 match rows plus a
separately structured extraction of the supplied FotMob team HTML snapshot.
The FotMob team values remain an aggregate reference with undocumented fixture
coverage. The full current squad and role-specific sample eligibility remain
unavailable; no cached FPL roster/statistics are used. The squad-analysis route
is also disabled on Vercel, and `.vercelignore` excludes its structured FotMob
team snapshot. See `TOTTENHAM_SQUAD_ANALYSIS_REPORT.md` for the conclusions and
coverage limitations.
