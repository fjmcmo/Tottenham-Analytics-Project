# Scouting and recruitment: stage 1 audit

**Status: incomplete — live database inspection is blocked.** This is a
local-file review and a summary of earlier local dataset checks, not an audit
of the live TiDB contents. On 2026-11-16, an attempt to run the existing
Python environment for a read-only schema inspection was blocked by the
computer's application-control policy before a database connection was made.
The deployed schema, its tables, metrics, coverage and indexes remain unknown.
In particular, the existence or contents of a live `player_seasons` table
have not been verified. No database changes, data acquisition or deployment
were performed.

## Application and deployment architecture

- The Flask routes are in [`app/main.py`](../app/main.py). `/scouting` is the
  existing local Tottenham **Squad stats** section; its individual player
  profiles, squad analysis and squad assessment should remain intact. There
  is currently no separate Europe-wide recruitment search in that route.
- [`app/scouting.py`](../app/scouting.py) provides eight role profiles,
  metric descriptions and local PDF-based player views. Its observations and
  limitations are a useful starting point, not validated ranking weights.
  The squad assessment uses additional existing role analysis.
- [`app/db.py`](../app/db.py) reads connection settings from the environment
  and connects using TLS with certificate and identity verification. It
  should be reused where appropriate; no credentials are included here.
  [`app/inspect_db.py`](../app/inspect_db.py) lists tables but examines only
  the first table, so its existing output alone would not satisfy a complete
  schema audit.
- [`fpl_draft/schema.sql`](../fpl_draft/schema.sql) declares
  `fpl_draft_current`, `fpl_draft_snapshots` and `fpl_draft_sync_runs`.
  This file does not establish which tables exist in TiDB.
- [`.vercelignore`](../.vercelignore) excludes `data/**`; the existing
  restricted-data views are local-gated. New code must not expose restricted
  database content, APIs or computed output on Vercel. Exclusion is a
  safeguard, not a license. No deployment is authorized by this audit.

## Known local datasets

Numbers below are from earlier documented local checks; they were not
recomputed in this blocked session. They do not describe the live database.
The full earlier inventory, column completeness and quality findings are in
the [validation report](./SCOUTING_DATASET_VALIDATION_REPORT.md).

| Dataset | Known local coverage | Candidate metrics and limitations |
|---|---|---|
| [Merged player seasons](./player_seasons.csv) | 5,693 player-team rows, 220 columns, five major leagues and 2024/25–2025/26. These are rows, not verified unique people or a complete census. | Minutes, appearances, starts, goals, assists, shots, xG/xA, passing, take-ons, defensive actions, duels and goalkeeping fields. Individual sources, definitions and observation scope need verification; game-derived values are not real-world scouting evidence. |
| [OpenPlay historical data](./FREE_DATA_SOURCE_REPORT.md) | Derived target-club data: Brighton 2022/23 and 2023/24; Marseille 2024/25. Shared raw tables are broader, but their usable competition-season populations have not been independently inventoried here. | Matchday lineups, player-match stats, passing, defined progressive passes, chance creation, xG/xA, duels and event coordinates. Target files do not provide validated pressure or progressive-carry metrics. Expanded minutes and xG model differ from other sources. |
| [FotMob PDF extracts](./PDF_DATA_INTEGRATION_REPORT.md) | 29 player-season reports: 24 Tottenham Premier League 2026/27, one 2024/25 PL, three 2025/26 PL and one 2026/27 PL2. | Source-labelled passing, line-breaking passes, box touches, creation, defensive, goalkeeping and physical fields, variably available. OCR omissions are unknown, not zero; line-breaking definition and physical units need verification. |
| [FPL snapshot](./SPURS_2026_27_DATA_REPORT.md) | 672 Premier League 2026/27 player entries; 41 Tottenham roster histories, stale and incomplete as a historical Spurs appearance census. | Minutes, starts, goals, assists, xG/xA and selected FPL defensive and goalkeeper fields; broad positions, fantasy-specific constructs and transfer scope need care. Separate reuse authorization remains unresolved. |
| [FotMob leaderboards and team data](./raw/README.md) | Saved 2022/23, 2023/24 and 2026/27 five-league league and topstats snapshots; leaderboard snippets, not complete player populations. | Only statistics and players present in the saved categories; no claim of full population coverage. |
| Football-Data and OpenFootball | Local match/team files and fixtures; see [source report](./FREE_DATA_SOURCE_REPORT.md). | Results and selected team statistics, not player-level scouting records. |

The original main CSV's `fb_`, `us_`, `ss_` and `fifa_` prefixes suggest
families but do not establish per-field origin or cross-provider mappings.
The owner identified FotMob, Understat, FBref and potentially others as
sources. The original source exports and join implementation were not found
in the prior audit; this does not by itself imply poor data quality.

## Identity, duplicates and comparability

- The previous audit found no duplicate `(league, season, team, player)` CSV
  keys, but 606 rows marked multi-club and confirmed same-name contamination
  involving Joshua King. Seven `ss_player_id` values mapped to multiple
  name/birth-year pairs. Some collision flags might be legitimate aliases and
  require source evidence rather than automatic correction.
- Provider totals repeat across some transfer-club rows. Never blindly sum
  repeated source totals, treat them as club spells, or join players solely
  on name. Preserve each source record and its scope. The requested earlier
  correction phase has not established a validated canonical dataset.
- `nineties` is rounded and can be zero for positive-minute players.
  Calculate counts per 90 only with positive, unrounded, provider- and
  scope-matched minutes. Percentages need their own attempt denominators.
  Different provider minutes, xG/xA models, definitions and competitions
  are not interchangeable. Missing, not applicable and zero are different.
- Broad positions in the CSV do not identify centre-backs, fullback flanks,
  6/8/10s or winger/striker roles reliably. Role labels, suitable peer groups,
  cross-season identities and league adjustment are not yet established.
  The [role profiles](./DE_ZERBI_ROLE_PROFILES.md) and
  [measurement rules](./DE_ZERBI_ROLE_METRICS.md) document what statistical
  evidence can and cannot tell us.

## Stage outcomes and remaining work

**Stage 1:** Local architecture, prior coverage, tactical material and
licensing documentation reviewed. Live table inventory, types, keys, row
counts, indexes, field completeness, unique identities, season/league/club
coverage and overlap with local assets are **not verified**. A read-only
inspection should enumerate every relevant table and its columns and indexes,
then report grouped coverage and validation counts without dumping credentials
or unnecessary raw data. It must not write or alter production tables.

**Stage 2:** Not complete. After the database and source-quality audit,
propose role definitions, comparable peers, per-metric denominators, missing
data policy, minimum samples, correlated-metric handling, configurable
weights and reproducible explanations. A percentile within a league is not
proof that underlying leagues are equivalent. Do not assign arbitrary 0–100
role scores while the source metrics, role exposure and peer groups remain
unverified. Statistical evidence must not be presented as a tactical
conclusion.

**Stages 3–5:** No backend, interface or validation changes made. Implement
and test only once eligible source data and scoring methodology are
established. Keep general positional and De Zerbi interpretations separate;
Brighton, Marseille and Tottenham differ in season, source, opportunity and
context. Verify real examples, all roles, search, comparisons, filters,
confidence, responsive behavior and regression tests before claiming the
feature works.

**Licensing is separate from quality:** Existing PDF local use was stated by
the user; public display and derived-output permissions are unresolved. FPL
database/reuse rights and OpenPlay upstream rights also remain unresolved;
see the linked reports. Prior provider inquiries are unsent. Do not expose
restricted source data or derivative scores publicly, and do not deploy
without explicit approval.

**Files changed:** this report only. Existing website, database, datasets and
prior reports were not modified. No user-data corrections or canonical-data
restructuring are assumed.

## Parallel website prototype

The user subsequently authorized UI development in parallel with the audit.
The separate `/recruitment.html` page is served by Flask's existing `public`
static directory and contains **fictional demonstration data only**. Search,
position/league/season filters, sorting, selection of up to three profiles,
comparison and profile layouts operate in the browser. Suitability and
category scores, metric values and percentiles are arbitrary placeholders,
not model outputs. They must not be used for recruitment. Selections do not
persist across refreshes.

Changes are `public/recruitment.html`, `public/recruitment.css`,
`public/recruitment-demo-data.js`, `public/recruitment.js`, shared navigation
and landing templates, and a responsive navigation adjustment in
`public/style.css`. The mock source is separate from the rendering logic.
It supplies record IDs, display identity, competition/season, age, minutes,
placeholder category scores and labelled demo metric/percentile entries.
An actual server-side source adapter, validated real-data schema, scoring
and filtering/pagination API, source/permission gates, peer populations and
missing-value contract still need design and implementation before real data
can be connected. The demo's fixed labels and numeric assumptions are not a
production-ready backend contract.

Preview the running local app at `http://127.0.0.1:51243/recruitment.html`.
The existing server cached its older templates, so its home-page and main
navigation links may not show the added entry until the Flask process can be
restarted in an approved environment; the direct preview works meanwhile.
If starting a new server, use the project's approved Python environment to
run `flask --app app.main run` and open
`http://127.0.0.1:5000/recruitment.html`.

Browser checks exercised combined filters and empty results, all sort options,
all eight example profiles, missing values, comparison selection/removal/limit
and a narrow mobile viewport. JavaScript syntax was checked with Node. The
live TiDB inspection and Python test suite remain blocked by application
control, so those results are not claimed. No database or deployment changes
were made.

## Local real-data search

The local [player data explorer](../public/scouting-data.html) loads available
supported CSVs from a local-only Node service and also reads user-selected CSV
files in browser memory, without uploading or modifying them. Start the service with
`node scripts\scouting-data-server.cjs` and open the site on `127.0.0.1` or
`localhost` port 51243 or 5000. The service binds to `127.0.0.1:51244`,
serves four allowlisted local CSVs and accepts only those local website origins.
It reports availability and file modification times; the page reports the
last successful loading time. If it is unavailable, select files manually.
The service is separate from Flask
and TiDB and must be started again after it stops. The explorer accepts the
merged player seasons, derived OpenPlay player seasons,
FotMob PDF player seasons, and the FPL player-season snapshot. Multiple files
can be selected together or added from different folders; use the clear button
to remove them from the search.
Source observations are separate records and are not matched across files.
The source filter and original-field view make their scope visible; blank
values stay distinct from zero. The original-field view can include fantasy
or video-game fields that are not real-world performance evidence.

Only merged-file rows display the provisional rates; their field provenance
and numerator/denominator scope remain unverified. Rate ordering requires the
merged source and one league, season and broad position, and is not a
validated tactical-role ranking. OpenPlay and PDF position labels do not map
automatically to the broad position filter. FPL club labels reflect the
retrieval snapshot, not necessarily every minute in the row. The FotMob PDF
CSV does not identify a club. Different sources, seasons and competitions
must not be treated as directly equivalent. Identity and transfer issues
described above remain unresolved. Verify permission for local use and derived
metrics; public display rights are not established.

This does not integrate every available player, match, JSON, Parquet, or TiDB
dataset, and does not add historical seasons to existing squad evaluations.
No live database access or deployment is implied.

The local statistic filter accepts one threshold for goals, assists, shots,
xG, xA or xG + xA per 90. It is a fixed-format parser, not a general AI prompt.
It limits results to merged records explicitly marked single-club. Expected
rates use `us_xg`, `us_xa` and `us_minutes`; the minimum-minutes filter also
applies to the latter. These safeguards do not establish verified identities,
provider provenance or source scopes. Missing observations are excluded,
not treated as zero. `xGA` is ambiguous and must be written `xG + xA` when
attacking expected goal involvement is intended.

The numeric-column filter exposes every merged-CSV column containing at least
one numeric observation, including identifiers and game fields, with the
original column name and value. It compares raw values, not calculated rates;
non-numeric and missing observations do not match. These values have not been
harmonized or verified and multi-club rows may contain repeated provider totals.

## Player Discovery foundation

The local explorer is labelled **Player Discovery**. The existing Flask
template and homepage link use the same label. On 2026-11-23 the running
homepage still lacked that link, while the source template contained it. The
Flask listener started on 2026-11-11, before the templates were changed, and
its command line did not show a debug or reload flag. The installed Flask
implementation defaults template auto-reload to the debug setting, so a
cached template is a likely explanation; the running process's effective
debug and template configuration have not been verified. The direct local
URL remains `/scouting-data.html`.

### Approved restart procedure

Do not stop the running Flask process until an administrator confirms an
approved Python environment and the project dependencies are available. The
VS Code-selected project interpreter was blocked by Windows Code Integrity;
the executable of the existing process does not establish approval for a new
process. Do not retry blocked interpreters or change security policy. If
software installation, environment changes or administrator action are
needed, obtain approval first.

With an approved interpreter, from the project directory and after confirming
port 5000 is free, start a separate local test instance:

```powershell
& "C:\path\to\approved\python.exe" -m flask --app app.main run --host 127.0.0.1 --port 5000
```

Verify the homepage navigation and `/scouting-data.html` on port 5000. The
existing local CSV service accepts that origin. Once verified, have the owner
gracefully stop the original Flask instance, confirm port 51243 is free, and
run the same command with `--port 51243`; then verify the homepage and
discovery page again. The CSV service is separate and need not be stopped.
This procedure was documented only; no Flask process was restarted.

[`public/scouting-catalogue.js`](../public/scouting-catalogue.js) contains a
dataset-qualified entry for each of the 220 merged CSV columns. Each entry
records a category, classification, field family, definition, unit,
applicability and separate verification statuses. A null definition, unit or
provenance means it is not established, not that it has been verified absent.
The few units inferred from field names are explicitly marked as inferred;
the reference date for reported age is unknown. The `fb_`, `us_`, `ss_` and
`fifa_` labels describe CSV families, not verified provider names. The
dataset registry and dataset-qualified metric IDs allow additional sources and
definitions to be added later without conflating them with the merged file.
Adding another source requires its own field mappings and validation; no other
source is automatically mapped by the catalogue.

The metric selector offers catalogue fields with numeric observations in the
loaded datasets, grouped by football topic beside the statistical profile. The
option retains its source and classification; topic grouping does not establish
equivalent definitions across providers. High regains are not direct pressing
measurements, and fields without a clear topic remain under Other / unclassified.
It labels context, FIFA/game-linked, unresolved and
performance-candidate fields separately; a game rating is not real-world
performance evidence. The candidate classification means a field may be relevant football evidence;
it does not verify its definition, source, applicable positions, identity or
observation scope. Goalkeeper labels do not turn outfield zeros into valid
goalkeeper observations. Check the original source before interpreting values.

The Tottenham Analysis hub links the existing Squad Analysis, Player Discovery,
Player Investigations, Recruitment Intelligence and Squad Assessment pages.
The workspace navigation keeps their existing routes and local-origin storage;
it does not transfer or change research automatically. Investigations can be
started from a Discovery result, then saved and explicitly linked to a
recruitment case. Local squad pages require the locally enabled source data.

Use the **Position** and **Role** dropdowns to load a profile into the live
search. Add multiple metrics with **Add metric**; each has its own percentile
or manual-threshold mode and comparison controls. Use **Create role from
criteria** to save a new role under the selected position, or **Save criteria to
selected role** to update an existing role. Use **Manage roles and positions** to edit saved profiles independently
of the live search. Centre-back, fullback and other detailed labels are
research lenses, not positions verified by the broad data. New positions must
map to GK, DF, MF or FW; their mapping cannot be changed while roles depend on
it. Legacy custom roles without a detailed position appear in each matching
broad category until assigned. Open a role to edit, repeat or remove conditions
and add any available numeric catalogue field. **Between** includes both bounds.
Save a library profile explicitly, then choose **Use saved role for search** to
apply its broad position and criteria; replacing existing criteria requires
confirmation. Search edits do not overwrite a saved profile. **Save criteria to
selected role** explicitly saves search changes to that profile.
Choose AND (all valid conditions) or OR (any valid condition); existing
advanced filters and other controls still apply independently. Conditions
apply only to their source rows with numeric observations. Blank thresholds do
not filter. Incomplete or invalid metric thresholds display an
error beside the relevant field and are not applied; other valid filters and
results remain available. The legacy search role selector does not change the
broad position filter. No lens claims that a player performed that role. A field in a lens is
statistical evidence to investigate, never proof of tactical suitability.

**De Zerbi Recommended** is an editorial interpretation of the built-in role,
not an endorsement by the coach, a player rating or an assessment of customized
criteria. Open the selected tag for its tactical rationale. The particularly
relevant lenses are Ball-Playing Goalkeeper, Ball-Playing Centre Back,
Progressive Centre Back, Inverted Fullback, Holding Midfielder, Deep-Lying
Playmaker, Central Controller, Mezzala, Half-Space Creator, Touchline Winger,
False Nine and Pressing Forward. They relate respectively to buildup under
pressure, central progression, overloads, width, rotations and pressing.
Traditional Goalkeeper, Stopper, Defensive Fullback and Poacher are not central
to this editorial interpretation; all other untagged built-in lenses are
situationally useful rather than specifically recommended. These categories
are not judgments about individual players. Custom roles are never tagged.

Save the current conditions to a selected role, create a named custom role for
the selected broad position, reset a built-in role to its original defaults or
delete a custom role. Reset and delete leave the current search unchanged;
reload a template to use its saved defaults. Profiles and custom positions are
stored separately in browser-local storage and are not included in case backups.
Export or import them using the role-library JSON controls. Import rejects
existing IDs atomically instead of overwriting them. Newly saved profiles may
include AND/OR; legacy profiles without a saved choice preserve the current
search logic. Conflicting template writes are rejected and browsers without
Web Locks cannot save them.

Choose a position and role to load its profile, then set the reference
population and edit the visible metric sliders or exact thresholds. Clicking
or moving a slider switches that search condition to percentile mode; typing an
exact threshold switches it to manual mode. Neither action saves changes to
the role. Use the collapsed **Advanced Role Settings** for condition logic,
numeric comparisons, ranges, adding metrics, saved-role actions and the
existing advanced filters. **Find Matching Players** reveals the results;
filters continue to update them after they are shown. Results are hidden again
on reload, while saved search criteria remain intact.

Each condition can use manual numeric controls or a percentile slider. Choose
whether higher or lower is desired; no metric direction is inferred. The six
minimum levels use percentiles 0, 10, 35, 65, 80 and 95, reversed for lower-is-
better. The empirical quantile uses linear interpolation at index `(n - 1) p`
in sorted nonmissing values. Thresholds use full floating-point precision;
the compact label is rounded. Ties can cause more records to pass than the
named band suggests. "Elite" and other labels describe a relative
statistic, not verified football quality.

The reference population uses the selected broad GK/DF/MF/FW code and minimum
minutes, source, provider label, season, league and club. Striker and winger both use
FW; detailed labels are not established by that code. OpenPlay and PDF position
labels that do not match these codes are not mapped. A percentile condition
requires one source, dataset fingerprint, provider label and season. The default
five-league population combines recognised Premier League, La Liga, Bundesliga,
Serie A and Ligue 1 labels, without assuming that their measurements are
comparable. An individual league can be selected. Missing observations are excluded. The displayed
unique source-record count is not a count of verified people. Percentile
conditions exclude merged records with a multi-club or unverified club flag
from both the reference population and that condition's results, rather than
counting repeated transfer rows. Other records may still represent the same
person; identities are not automatically merged. Fewer than 30 numeric
observations are marked provisional and insufficient for reliable
interpretation. If a direction or safe population is
unavailable, the search is blocked rather than silently dropping the condition.
Searches and roles retain the percentile setting; the threshold is recalculated
when the population changes, including when a saved or case search is reopened.
The existing documented merged single-club per-90 calculations can also be
selected; their underlying source scope remains unverified.

New searches default to the five leagues and **Merged Average (2024/25 +
2025/26)**. The two individual seasons accept recognised source formats. The
merged view includes only pairs explicitly confirmed by the user: one
single-club record from each season in the same merged dataset. This restriction
exists because source IDs and transfer totals are not independently reliable.
For each selected, confirmed goals, assists, shots, xG or xA metric, combined
events are divided by their combined corresponding minutes. Missing inputs or
zero minutes leave the metric unavailable; other raw and percentage metrics
are not synthesized. The original source records remain accessible for
inspection, comparison and investigation. A profile crossing leagues or clubs
matches an individual filter only when both records match it. Confirmations are
stored separately on the current browser origin, are not part of existing
investigation or recruitment backups or case handoffs, and require the original
unchanged dataset to resolve. Choose an individual season when no confirmed
pair is available.

Search criteria, edited metric selections, AND/OR logic and comparison selections are saved
in the browser's local storage for the current local origin. **Clear search /
reset** restores the default filters and clears the comparison without
unloading CSVs. Adding a CSV retains filters and comparisons and reports the
change in loaded and matching records. Clearing loaded files leaves those
search and comparison selections intact.

### Underlying-performance audit and screening

The local audit examined all columns in the four Discovery player-season
families and all tables and columns in the local FotMob PDF SQLite database.
There is no other local SQLite database in the repository; no live deployed
database was accessed. Counts below describe populated fields, not verified
people or independently validated definitions.

| Source | Available underlying candidates | Local coverage and cautions |
|---|---|---|
| Merged player seasons | `us_xg`, `us_np_xg`, `us_xa`, xG chain/buildup; separate `ss_expectedGoals`, `ss_expectedAssists` and `ss_goalsPrevented`. | 5,693 records across five leagues in 2024/25 and 2025/26. `us_xg`, `us_np_xg` and `us_xa` are populated in 5,377; `ss_expectedGoals` in 4,523; `ss_expectedAssists` in 5,400; `ss_goalsPrevented` in 380. Source joins, identities, models and transfer scopes remain unverified. Different families cannot be subtracted as if their observations matched. |
| OpenPlay | Same-source xG, npxG, xA, goals, non-penalty goals, assists, shots, progressive passes and other events. | 112 player-season rows: Brighton 2022/23 and 2023/24 and Marseille 2024/25. At 900 expanded minutes the counts are 16, 20 and 15 respectively. In 2024/25 only two rows have the exact `FW` code and one has `GK`; the remaining 12 eligible rows have other or missing position labels. |
| FotMob PDF extracts | xG 16/29, npxG 15/29, xG on target 5/29, xA 25/29, goals prevented 3/29 and save percentage 3/29. | OCR extraction and coverage are sparse and definitions need review. The SQLite database includes `player_reports`, `player_season_stats`, `metric_observations`, `ocr_pages` and `source_metadata`; expected measures are stored as observations, not harmonized with other providers. |
| FPL snapshot | Expected goals, expected assists and expected goals conceded. | 672 2026/27 snapshot rows; these are not the 2024/25–2025/26 comparison population. Expected goals conceded is not automatically equivalent to goalkeeper PSxG. |

For the merged file, broad position field completeness in 2024/25 and 2025/26
respectively is: `us_xg` GK 199/212 and 180/194, DF 958/1,013 and 903/964,
MF 1,450/1,523 and 1,464/1,539, FW 687/732 and 722/763. Mixed position
rows occur in more than one group. `ss_goalsPrevented` is populated for
199/212 GK rows in 2024/25 and 181/194 in 2025/26; population does not
establish that those observations are applicable, distinct or reliable.
These broad labels do not establish centre-back, fullback, midfield or
attacking role exposure.

No player-season PSxG, xT, OBV or xPass column was found in the four
Discovery families. The PDF `xg_on_target` is provider-reported xGOT, not
automatically goalkeeper PSxG. Progressive passing is defined in OpenPlay;
progressive carries, possession-adjusted defensive actions and box touches
are not established for the merged population. Existing `ss_` aerial duels,
crosses, interceptions, dribbles, goals prevented and other raw fields remain
optional source-labelled observations, not replacements for missing metrics.
Further collection and definition verification are needed for missing measures
and for expected-versus-actual differences outside the implementation below.

Discovery optionally offers OpenPlay goals, non-penalty goals, xG, npxG,
assists and xA per 90; goals minus xG, non-penalty goals minus npxG and assists
minus xA per 90. All operands are from the same
source-reported OpenPlay release and individual record. These calculations
are limited to the exact audited local snapshot (SHA-256
`ea6dd8a66cb4de408e2cbe08f3c5664bbf75fc7ea22e4995a1f81b3a335e5d92`)
and at least 900 expanded minutes.
Missing fields and unsupported datasets stay unavailable. The exact snapshot
restriction matters because the upstream season-building query uses
`coalesce(sum(...), 0)`: an arbitrary replacement could turn missing matches
into zeroes. For this snapshot, all 91 positive-minute seasons had the same
number of player-match observations as appearances and nonmissing xG, npxG,
xA, goals, non-penalty goals, assists and shots in each match; summed match
values matched the season totals. The OpenPlay xG model nevertheless omits
some event-level xG, including certain own goals and shots from the team's own
half, so its outputs remain provisional. xG per shot is not calculated: the
available aggregate shot denominator cannot distinguish those omitted events.
Values, upstream rights and person
identity are not independently certified.

To screen all four combinations, add an OpenPlay underlying rate and the
matching OpenPlay production rate with **AND**, choosing the desired higher
or lower thresholds for each. These are user-defined conditions, not
automatic player labels or suitability scores. A percentile additionally
requires the existing broad-position, source, season, provider and dataset
population rules. OpenPlay's detailed position codes are not mapped to broad
codes, so most defensive and midfield rows cannot currently join those
percentile populations. The calculations do not apply to Merged Average,
which remains restricted to its separately confirmed merged-source metrics;
they never combine players or provider models across seasons.

OpenPlay progressive passes are also available as an optional per-90
condition, using the same audited snapshot and 900 expanded-minute minimum.
The source defines them as completed non-set-piece passes starting at x >= 40
and ending at least 25% closer to the goal centre; this is not equivalent to
the PDF line-breaking-pass measure. For all 91 positive-minute seasons in the
audited snapshot, the nonmissing player-match progressive-pass observations
matched appearances and summed to the reported season total. Progressive
carries are not available as a defined player-season statistic; take-ons,
dribbles and final-third passes are not substitutes.

Source selection can search all loaded source families, one family, or a
manually selected set; loaded record counts are shown. Club and season filter
the recorded context. The source labels identify supported dataset families,
not independently verified underlying providers; merged-file provenance is
particularly uncertain.
The optional provider-label filter can select one or several exact labels
reported in OpenPlay `source_provider` or FPL `source`; selecting labels
excludes records with no reported label. It does not infer a provider for
merged or PDF rows or establish provenance. No labels selected includes all.

The metric picker includes numeric original fields from each loaded source.
Each condition is explicitly scoped to its source and original field, without
mapping similar names across providers. Strict AND requires every condition to
match the same source record; conditions scoped to different sources cannot
both match one record. Strict OR accepts any matching condition. Missing or
nonnumeric values never match. Definitions, measurement types, units,
methodology and cross-provider comparability are unverified unless explicitly
documented. Existing role templates and advanced filters remain merged-source
only unless customized; source-specific criteria can be saved in custom roles
and case searches. Additional or changed files are searched with the current
criteria after loading, so review the reported population and source fields;
case handoffs separately require acknowledgement of changed fingerprints.

The comparison area shows shared context side by side but keeps each record's
measures and raw fields in separate sections. Comparability is not established;
no same-named metrics are promoted to a direct cross-source comparison. A
same-name warning only signals a possible duplicate-looking record and does not
establish identity or merge investigations.

Manually selected files must be selected again after a reload; browsers do not
restore file access automatically. Saved comparisons use a SHA-256 fingerprint
of the decoded CSV content together with the source type and its record key,
not the temporary result index or a cross-provider person identity. If the
original file is missing or its content changes, the comparison remains
unavailable until the original file is loaded or the selection is removed.
The same file content cannot be loaded twice. This does not validate the
underlying source identities or correct transfer records. Storage is local to
the browser and origin, may be cleared by the browser or user, and can fail
when access is blocked; failures are reported on the page. Other tabs do not
automatically synchronize their current search.

Under **Customize result columns**, add available numeric fields, remove or
reorder them, and sort by a column heading. Valid active search metrics are
added and marked as filters unless explicitly removed from display; hiding a
column does not remove its search condition. Numeric sorting uses underlying
values, keeps missing values last in both directions, and persists across
pages. Use the existing Sort by control to leave column sorting. Result
preferences are stored separately from searches and case handoffs; unavailable
columns remain saved and are labelled, and changed or invalid stored
preferences are reported instead of silently overwritten. They are not part
of case backups.

**Inspect** shows the exact source row, its dataset fingerprint and every
original field, including blanks and unverified definitions. Its investigation
action uses that same source reference. Clearing or changing the dataset
leaves the inspected reference unavailable rather than matching by name.
Raw columns are source-specific; common columns, seasons and clubs are not
necessarily comparable. No provider totals are combined.

No player identities, transfer totals, CSV observations or database records
are corrected or combined. This milestone adds no tactical-fit score or new
per-90 calculation; the pre-existing exploratory per-90 controls and their
warnings remain available under Advanced search. Local use and public
redistribution rights remain separate and unresolved.

## Individual player investigations

On the local Player Discovery page, select **Investigate** on a result. The
investigation workspace keeps the selected source record separate from other
providers and from other rows with the same name. The saved library can be
searched by player or context and filtered by status. Source-reported values
are shown separately from user-attested verification, observations, tactical
questions, video notes and a personal verdict. Role lenses are prompts, not
player assignments or tactical scores. Only the merged player-season dataset
has a catalogue mapping; other sources show their own headline and raw fields.

Select **Save investigation** explicitly. Notes are stored independently from
the CSV, in versioned local browser storage for the current origin; they are
not encrypted and can be lost when browser data is cleared. Export a JSON
backup regularly and protect it as personal research. Import adds records and
rejects an entire backup if any investigation ID already exists. It does not
overwrite existing work. Unsaved edits are not included in exports. Concurrent
edits are protected by browser Web Locks and revision checks; a conflicting
save is rejected and the unsaved text stays on the page. A browser without Web
Locks cannot safely save or import.

The reference contains the SHA-256 fingerprint of decoded CSV content, source
type and source-record key, not a verified player identity. A changed or
missing file is not matched by name; notes remain available while statistics
are unavailable. When needed, reselect the exact original CSV to restore
statistics. The local data service can supply the original merged file; other
manually loaded sources must be reselected after reopening. Saved display
context is unverified until the exact record is reloaded and checked.

Open the existing local site at `/scouting-data.html`, or open
`/player-investigation.html` for the library. Existing static pages can be
served by the running Flask instance without a restart; the previously observed
stale homepage navigation is separate and may require an administrator-approved
restart. Do not bypass application-control restrictions to start the server.

## Recruitment cases and shortlists

Open `/recruitment-intelligence.html` on the same local origin as Player
Discovery and investigations. Create each case explicitly; no squad assessment
area is automatically converted into a recruitment requirement. The position
field accepts any user-defined need, and the optional role lens is not a player
assignment. Add conditions, uncertainties and research questions, then save.

The Squad Assessment page and its excerpt-loading action have been removed.
Previously saved excerpts, source details and limitations remain in their cases
and backups; the original page is no longer available.

Add saved investigations to a case by investigation ID. Ordering, status and
notes are specific to that case. Multiple cases may reference the same
investigation; duplicate exact source-record references within a case are
flagged rather than merged. If an investigation is missing, its ID and
case-specific details remain visible so the investigation backup can be
restored. No statistical comparison or suitability score is generated.

From a saved investigation, **Use in recruitment case** opens Recruitment
Intelligence with that investigation selected. Open or create a case, select
**Add to open case**, then save the case; navigating alone does not add or
save anything. The handoff is disabled until investigation edits are saved,
and a changed or deleted saved revision is reported before navigation.
This handoff requires the investigation to exist on the same local origin; it
does not prove player identity across datasets.

Cases are stored separately from investigations in versioned local browser
storage. Save explicitly; revision tokens and browser Web Locks prevent
conflicting edits or deletions from silently overwriting one another. Case
backups contain cases and investigation IDs, **not** investigation documents or
CSVs. Export investigation backups separately and retain original source files.
Import rejects the entire case backup if any case ID already exists. Browser
storage and backups can contain private notes and are not encrypted; clearing
browser data can remove the workspace. A browser without Web Locks cannot
safely save, delete or import cases. The new static dashboard can be opened
without restarting Flask; updated Flask template navigation requires an
approved restart, and an older running template may still be cached.

### Case search handoff

Configure filters in Player Discovery, including role-template metrics and
advanced filters, then use **Capture saved Discovery search** in a case and
save the case. Each case retains its own captured criteria. The capture uses
the normal saved Discovery search, not edits made in a protected case-search
tab. Comparison selections are not part of a case. Case position, role and
descriptive criteria are notes unless explicitly included in the captured
Discovery filters; unsupported notes are never applied.

**Open in Player Discovery** previews the captured criteria before confirmation.
It distinguishes active thresholds from blank or invalid values, and applied
advanced filters from typed input. Dataset fingerprints are compared with the
loaded population; missing, additional, changed or unknown datasets require
acknowledgement. Fingerprints identify file content, not player identity or
data quality. Manually selected CSVs must be selected again after reopening.

After confirmation, the case search and its edits are tab-local and survive
reloads in that tab only. The existing saved search and comparisons remain
separate. **Restore previous search** returns to the pre-handoff search; if
another tab has changed the saved search, restoration stays tab-local and does
not overwrite that newer state. **Use latest saved search instead** discards
the tab-only state. Closing the tab loses protected-session edits.

Case backups include captured criteria and descriptive notes, but not CSVs or
investigations. Older case backups and saved Discovery searches without dataset
fingerprints remain readable; their search population is shown as unknown.

## Recruitment Identity starter sample

The Tottenham Analysis hub links to `/recruitment-identity.html`. This is a
deliberately selected, incomplete sample of five permanent signings in 2023
and 2024, not a transfer census or representative population. The individual
Tottenham player profiles and announcements linked beside each record supply
the join dates, dates of birth, previous clubs and other reported facts. Ages
are calculated at the club-reported join date, not from current ages. Previous
league refers to the previous club's last completed season. Prior Premier
League experience means a senior league appearance before joining; unknown
is kept separate from no. A matchday squad alone is not an appearance.

Counts and percentages describe only this sample and must not be interpreted
as club-wide preferences or changes between eras. The sample does not provide
verified fees, transaction coverage, sales, standardized risk, recruitment
outcomes or meaningful era comparisons. In particular, unknown fees are not
zero, loans and returns are not counted as permanent signings, and no fee or
net-spend charts are presented. A more complete, dated, source-attributed
transfer register and outcome definitions are needed before investigating
historical tendencies. The Discovery link does not change saved filters and
its season-relative age field is not a verified age at signing.
