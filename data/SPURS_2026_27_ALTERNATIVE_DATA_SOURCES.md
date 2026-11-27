# Alternative Sources for Tottenham 2026/27 Match-Level Player Data

**Investigation date:** 2026-11-09  
**Scope:** Research only. No bulk datasets were downloaded, no acquisition
script was created, and no existing data or application files were modified.

## Executive summary

The investigation found one technically promising new live source and one
rights-clear fixture/results source, but neither solves the project gap:

- **ESPN's public match-summary endpoint** returned a November 7, 2026
  Tottenham match summary. One sampled response included ESPN athlete IDs,
  a 20-player roster per side, starter/substitution flags, positions,
  formations, and per-player stat objects. However, ESPN is a Disney product.
  The current [Disney Terms of Use](https://disneytermsofuse.com/english/)
  expressly prohibit using robots, scripts, or other automated means to access,
  copy, or extract content to compile a dataset/database. ESPN's
  [robots.txt](https://www.espn.com/robots.txt) also disallows its soccer
  match-stat and lineup pages. This source is **not recommended for automated
  acquisition or database building without explicit written authorization**.
  The one sample was a feasibility check, not a bulk pull or an acquisition.
- **OpenFootball / football.json** has a public-domain 2026/27 Premier League
  fixture/results file and actually includes Tottenham match results. It
  contains no player IDs, appearances, lineups, or player statistics.
- **football-data.org** offers an API with free and paid tiers, but its
  published feature lists do not provide the detailed player-match statistics
  required here. Lineups/squads and extra match statistics are shown in paid
  tiers; there are no passing, progression, pressure, or player-match metric
  feeds documented as available in the free tier.
- A newly surfaced **Transfermarkt-derived GitHub datalake** contains
  season-level performances (appearances, goals, assists, minutes, and cards),
  but its README says it was last updated October 2025, before 2026/27; the
  repository has no accessible `LICENSE` file, and it does not offer player
  match logs.

**Conclusion:** At present, there is no verified, free, reproducible and
permitted source or combination that can deliver the requested comprehensive
Tottenham player-match dataset. A proper route requires written permission
from a rights holder/data provider or a future dataset whose license,
coverage, and player-level completeness are explicitly verified.

## Sources investigated

### 1. ESPN match summary — technically useful, not permitted for this use

**Endpoints sampled**

- [ESPN Premier League scoreboard, Nov. 7, 2026](https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard?dates=20261107)
- [ESPN summary for event 401878758](https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/summary?event=401878758)

**Actual coverage verified:** The scoreboard returned Tottenham Hotspur at
Leeds United on **2026-11-07**, with the event marked Full Time and a 1–0
Leeds score. This is one actual completed Tottenham fixture after the local
FPL cache's last completed match of October 31.

The single match summary returned:

- ESPN match ID `401878758` and distinct ESPN athlete IDs.
- Two team roster objects with **20 roster entries each** in this sampled
  match.
- Formation strings (`4-3-3` for Spurs in the sample), starter status,
  subbed-in/subbed-out fields, formation position, and team/player objects.
- A per-player `stats` array on roster entries.
- Team-level match stats including total shots, shots on target, total and
  accurate passes, pass percentage, long balls, tackles, interceptions,
  clearances, possession, fouls, cards, and goalkeeper saves.

The sample established that a richer player-match object exists for at least
one current fixture. It did **not** establish season-long fixture coverage,
whether every appeared player is included in every match, the completeness or
definitions of each player-stat category, or historical retention beyond the
sample. The metric list in each player's stats array was not independently
audited. Do not treat one returned response as proof of full-season coverage.

**Access and database rights:** ESPN's robots file disallows the public soccer
match-stat and lineup page paths. More importantly, Disney's [Terms of Use,
Section 3](https://disneytermsofuse.com/english/) prohibit using a robot,
spider, script, or other automated means to access, monitor, copy, or extract
Disney Products, including to build or contribute to a dataset or database.
The API endpoint being publicly reachable does not override those terms.
Therefore:

| Requirement | Finding |
|---|---|
| Current Spurs match coverage | Yes, one sampled 2026-11-07 match |
| Player IDs and per-match stat objects | Present in the sampled response |
| Full season / every Spurs fixture | Not verified |
| Every appeared player / minutes / substitutions | Roster includes 20 entries and substitution fields, but appearance completeness not validated |
| Historical match logs | Endpoint is event/match-specific; retention and completeness not established |
| Free to access | Public endpoint responded without a key in the single sample |
| Automated database creation permitted | **No; current Disney terms expressly prohibit automated extraction/database building absent permission** |
| Recommendation | Do not use for acquisition without explicit written authorization |

This is the most technically relevant newly discovered source, but it is not
a compliant path for the requested automated dataset.

### 2. OpenFootball / football.json — public-domain scores only

Sources:

- [OpenFootball 2026/27 England repository](https://github.com/openfootball/england/tree/master/2026-27)
- [OpenFootball 2026/27 Premier League JSON](https://raw.githubusercontent.com/openfootball/football.json/master/2026-27/en.1.json)
- [OpenFootball football.json README](https://github.com/openfootball/football.json)

The current 2026/27 JSON was publicly accessible and includes Premier League
fixtures/results, including Tottenham's opening fixtures. The repository
describes the data as free/open public-domain football fixture and result
data, and its README says current-season JSON is regenerated daily from the
upstream Football.TXT data. The README also cautions that the upstream
Football.TXT source is not itself automatically refreshed daily.

Available: matchday, date, kickoff, team names, and supplied half-time/full-time
scores. Missing: player IDs, appearances, minutes, starts, positions,
lineups, substitutions, player-match stats, xG, passing, defending, and event
data. It uses no stable player or match-provider IDs.

| Requirement | Finding |
|---|---|
| Current Tottenham coverage | Yes; current 2026/27 file includes Spurs fixtures/results |
| Latest completed Spurs match | Not independently counted from the current file in this no-bulk investigation |
| Player-match data | None |
| Historical fixtures/results | Yes, season files are available |
| Free/reproducible | Yes, public GitHub raw JSON; public-domain dedication stated by repository |
| Recommendation | Suitable for public fixture/result cross-checks, not player statistics |

The related [footballcsv/england](https://github.com/footballcsv/england)
repository is a CSV mirror of OpenFootball and did not have a 2026/27 directory
at the checked path. It adds no player data.

### 3. football-data.org — free API, not the needed player-stat feed

Sources:

- [Coverage](https://www.football-data.org/coverage)
- [Pricing](https://www.football-data.org/pricing)
- [Quickstart and API documentation](https://www.football-data.org/documentation/quickstart)
- [General terms](https://www.football-data.org/client/register)

The API requires registration and an API key. The public feature matrix lists
fixtures, schedules, live scores, standings, goal scorers, cards, squads, and
lineups across tiers. Current pricing lists lineup/substitution and squad
features in the paid “Free + Deep Data” tier (€29/month); a statistic add-on
(also paid) lists team-level shots, possession, saves, fouls, and similar
match metrics. The documentation does not offer player-match passing,
progression, pressure, xG, or full individual event statistics.

The free tier's competition limits and the exact Premier League tier coverage
were not fully verified in this investigation. Regardless, its documented
fields do not meet the player-level data requirement. Terms require use of a
registered API key for a single application and attribution; after subscription
cancellation, clause 9.1 says data from the API may no longer be referenced on
the application/site.

| Requirement | Finding |
|---|---|
| Tottenham 2026/27 current coverage | EPL is listed as a competition, but no current player-stat coverage established |
| Player-season / player-match stats | No detailed individual player performance metrics documented |
| Lineups/substitutions | Listed in paid tier |
| Passing/progression/pressure/xG | Not in the documented feed |
| Free to access | Registered free tier exists for limited access; detailed features are paid |
| Database permission | Governed by API terms, registration, attribution, application scope, and continuing subscription limitations |
| Recommendation | Not a free player-data solution; at most a fixture/result source if its free-tier scope permits |

The project already has Football-Data.co.uk, which includes more complete
league results and selected team-level match statistics for the target fixtures
than this API would add.

### 4. Transfermarkt-derived GitHub datalake — season aggregates, stale, unclear rights

Repository: [salimt/football-datasets](https://github.com/salimt/football-datasets)

The README claims roughly 92,671 players and 1.88 million player-performance
records derived from Transfermarkt. Its documented performance fields include
player, team, competition, season, appearances/group membership, goals,
assists, own goals, substitutions, cards, minutes, goals conceded, and clean
sheets. These are season/competition records, not player-match logs, and do
not include xG/xA, passes, progressive actions, pressures, or event data.

The repository's own badge says **last updated October 2025**, which predates
the 2026/27 season. The advertised `LICENSE` URL returns 404; no data license
was established. Because the data is described as scraped/derived from
Transfermarkt, the repository's existence or software code is not permission
to redistribute the underlying statistics.

| Requirement | Finding |
|---|---|
| 2026/27 Tottenham coverage | No; published update marker predates the season |
| Historical player-season stats | Broad Transfermarkt-style season aggregates |
| Match-by-match logs | No |
| Stable IDs | Transfermarkt player IDs are included, but cannot be equated to OpenPlay or FPL IDs |
| Free to download | Repository is publicly viewable; no accessible data license |
| Database use permitted | Not established |
| Recommendation | Not current, not match-level, and not rights-cleared; do not use for this task |

### 5. FPL snapshots already in the project — partial, stale, rights-restricted

This is not a newly discovered source, but was rechecked against alternatives.
The existing cache contains 672 Premier League bootstrap rows, 41 then-current
Spurs roster histories, and 159 Spurs player-fixture rows with minutes across
nine completed matches through October 31. The November 7 fixture was stale
and marked unfinished in that cache. The histories do not exhaust former
Spurs players who may have appeared.

FPL offers stable FPL IDs and broad fantasy fields (minutes, starts, goals,
assists, xG/xA, saves, cards, tackles, recoveries, and combined
clearances/blocks/interceptions) but not the needed pass, carry, pressure,
aerial-duel, or event data. The Premier League Terms of Use require prior
written approval for creating a database from its material; see
[`SPURS_2026_27_DATA_REPORT.md`](./SPURS_2026_27_DATA_REPORT.md). This cache
cannot be refreshed or expanded for database use absent that approval.

### 6. Other investigated or rejected routes

| Source | Finding | Reason not recommended |
|---|---|---|
| **FotMob** | Existing local files are category leaderboards, not a full player-season population. Current `robots.txt` disallows `/api/*` for general clients. | Do not make automated API requests or infer complete match coverage from visible pages. |
| **FBref** | Previous project requests and this investigation's `robots.txt` request returned HTTP 403. | No coverage or permitted acquisition path can be verified without bypassing restrictions. |
| **SofaScore** | `robots.txt` request returned HTTP 403; public API/library permission not established. | No bypass or automated acquisition attempted. |
| **Understat** | Prior project requests returned placeholder pages; current robots endpoint returned “We will come back soon.” | No verified current 2026/27 player population, comprehensive match logs, or rights for database use. |
| **API-Football / API-Sports** | Public documentation and pricing pages returned HTTP 403 in this investigation; no key, plan, or coverage response was obtained. | Its free-plan quotas/2026/27 Spurs fields cannot be verified; do not assume player stats, completeness, or reuse rights. |
| **StatsBomb Open Data** | Public catalog does not provide 2026/27 Premier League coverage; current OpenPlay/StatsBomb files are not updated for this target season. | No current target match/player population. |
| **GitHub scraping wrappers / SoccerData** | Code exists for querying websites such as FBref, Understat, WhoScored, and SofaScore. | A wrapper's software license does not authorize upstream scraping or database creation; site restrictions remain applicable. |

## Comparison with Brighton and Marseille OpenPlay data

The existing historical dataset is substantially richer than any currently
permitted Tottenham source:

| Category | Brighton/Marseille OpenPlay | Potential current alternatives |
|---|---|---|
| Player IDs | OpenPlay source player IDs | ESPN athlete IDs (technically visible but not eligible for automated use); FPL element IDs (approval required); Transfermarkt IDs (stale, unclear rights) |
| Player/match coverage | 38 Brighton matches in each season; 34 Marseille matches; source match/player rows and validations | OpenFootball results only; ESPN one match sample but terms prohibit automated database extraction; FPL cache is stale/partial |
| Appearances, starts, minutes | Matchday lineups and player-match stats; unused substitutes also appear in lineups | OpenFootball none; ESPN sample has roster/starter/substitution information; FPL partial cached histories |
| Positions/formations | Match positions and formation spells | OpenFootball none; ESPN sample has formation and roster position fields but not an eligible source absent authorization |
| Goals, assists, shots, xG/xA | Event-derived metrics and source-specific xG | FPL has a limited set; OpenFootball results only; ESPN sample categories not fully audited |
| Passing/progression | Attempted/completed passes, accuracy, progressive passes, final-third and box passes, long balls, through balls, key passes | Not supplied by OpenFootball or current FPL fields. ESPN sample team stats include passes, but automated player data use is prohibited without permission. |
| Dribbles/carries | Dribbles and successful dribbles; TakeOn events, not a dedicated progressive-carry metric | Not supplied by OpenFootball or FPL. |
| Defending | Tackles, interceptions, clearances, blocks, recoveries, aerials | FPL has some broad/combined fields; OpenFootball none. |
| Pressures/tracking | No dedicated pressure or tracking fields in the current target OpenPlay tables | Not established by eligible alternatives. |
| Rights | OpenPlay states CC BY 4.0, with unresolved upstream WhoScored/Opta rights | OpenFootball states public-domain data; ESPN and FPL require permission for automated database use; Transfermarkt derivative license unresolved |

### Identity and match-key reconciliation

If a suitable, authorized current source is found:

1. Keep each provider's player, team, and match identifiers as separate
   provider-keyed columns. Never equate ESPN, FPL, Transfermarkt, and OpenPlay
   IDs.
2. Link matches using competition, kickoff date/time, home/away team IDs or
   normalized team names, and full-time score. Verify double-headers,
   postponements, and kickoff timezone before creating a cross-provider match
   mapping.
3. Link players using provider ID plus corroborating full name, birth date,
   team-at-match, and match participation. Store candidate mapping confidence
   and manual review status; do not auto-merge on display name.
4. Keep metric definitions and source model attached. OpenPlay's expanded
   minutes include stoppage time; its xG is OpenPlay's event model. FPL's
   xG/xA and defensive counts have distinct provider definitions. Do not
   combine either with another provider's values without a documented
   reconciliation.

## Recommended approach

1. **For current match results:** continue using Football-Data.co.uk and use
   OpenFootball as an open/public-domain second result source. Neither provides
   player-match statistics.
2. **For detailed current player data:** ask ESPN/Disney or another data holder
   for written permission or an explicitly licensed API/export that allows
   local database creation. ESPN's sampled summary is a technically promising
   lead, not permission to scrape it.
3. **For FPL:** seek prior written Premier League approval covering API
   retrieval, retaining raw data, building a derived database, and project
   use. If approved, fetch the complete relevant player-history population
   and assign Tottenham appearances from match IDs/team context—not
   current-roster membership. This would still leave tactical passing,
   pressure, and event metrics absent.
4. Require a small, authorized pilot to validate every completed Tottenham
   fixture, every player with positive minutes, starter/substitute status,
   stable IDs, and field-level missingness before any full acquisition.
5. If permissions cannot be obtained, accept that comprehensive player-match
   data is not currently available from a verified free source. Do not fill
   gaps with leaderboard snippets, public pages against site rules, or
   unlicensed GitHub mirrors.

## Final recommendation

**There is no verified compliant free combination today that yields
comprehensive Tottenham 2026/27 player-match and player-season statistics.**
The best realistic path is written authorization for either ESPN's
match-summary feed or Premier League/FPL data, followed by fixture-by-fixture
coverage validation. ESPN appears to have richer match-level data; FPL has
stable player IDs and more straightforward season/player histories but lacks
the advanced tactical fields. Any permitted solution should keep those
provider metrics separate from OpenPlay and use a reviewed identity bridge.

Without that written authorization or a new rights-cleared release, use
Football-Data/OpenFootball only for results, retain OpenPlay for Brighton and
Marseille historical comparisons, and report Tottenham's player-level tactical
coverage as an unresolved gap.
