# Tottenham Analytics — Raw Data Audit & Coverage Assessment

**Audit date:** 2026-11-08 (the raw manifest's UTC retrieval timestamp is 2026-11-09)  
**Scope:** Read-only inspection of `data/raw/`, small public endpoint availability probes, and no data imports or database changes.

## 1. Executive summary

The local raw directory contains 47 files: 15 Football-Data.co.uk match CSVs, 15 FotMob league-response JSON files, 15 FotMob `topstats` JSON files, a README, and a manifest. The CSVs contain 4,030 match rows across the top five leagues in 2022/23, 2023/24, and part of 2026/27. The FotMob league responses contain complete season fixture schedules, standings, and top-three leaderboards; the separate downloaded `topstats` files are **not full player-season tables**. They contain three rows per statistical category, usually just the top three, and mix player and team categories.

Brighton’s 2022/23 and 2023/24 league schedules/results and Tottenham’s 2026/27 league schedule/results are present. Their player coverage is not complete. Marseille’s 2024/25 season is absent locally, but a low-volume, non-persisting probe confirmed that the FotMob Ligue 1 2024/25 league response and Football-Data.co.uk Ligue 1 CSV are publicly reachable. A real FotMob match-detail request returned HTTP 200 and contained lineup, player-stat, match-stat, and event/timeline sections.

**Bottom line:** The data is enough to start a provenance-preserving ingestion pipeline and validate the raw sources. It is **not enough for reliable role-specific scouting**: first acquire full player leaderboards for the target seasons, Marseille 2024/25, and match-level player/lineup/stat data for the target clubs. Press resistance, receiving under pressure, off-ball behavior, and tactical role require richer event data and video evidence.

## 2. Actual competition and season coverage

Each source has the same five domestic competitions in its 15 league-season files:

| Competition | Source code | FotMob ID | Seasons in local raw files |
|---|---:|---:|---|
| Premier League | `E0` | 47 | 2022/23, 2023/24, 2026/27 to date |
| La Liga | `SP1` | 87 | 2022/23, 2023/24, 2026/27 to date |
| Bundesliga | `D1` | 54 | 2022/23, 2023/24, 2026/27 to date |
| Serie A | `I1` | 55 | 2022/23, 2023/24, 2026/27 to date |
| Ligue 1 | `F1` | 53 | 2022/23, 2023/24, 2026/27 to date |

### Coverage of the project’s evidence seasons

- **Brighton 2022/23 and 2023/24:** present in Premier League match CSVs and FotMob league responses. Player-season data is only leaderboard leaders in the downloaded `topstats` files. Rechecking the actual `StatList` rows found three Brighton players appearing in top-three category slots in 2022/23 and five in 2023/24. These are isolated leaderboard appearances, not complete player populations.
- **Marseille 2024/25:** **not downloaded** in any local raw file. Both sources were checked without saving data: Football-Data.co.uk’s `2425/F1.csv` returned HTTP 200 with 306 rows, and FotMob’s Ligue 1 2024/25 league endpoint returned HTTP 200, selected season `2024/2025`, with 306 fixture records, 37 player-stat categories, and 29 team-stat categories.
- **Tottenham 2026/27:** present in the Premier League match CSV and FotMob league response. Football-Data contains match rows through 2026-11-02; its 90 rows are all completed matches. The FotMob league JSON has the full season schedule and status fields, not just completed matches. Player-season leaderboards in local files remain top-three-only.
- **Brighton / Marseille / Tottenham player leaders visible in local FotMob top-three rows:** Brighton: none for 2022/23 or 2023/24; Tottenham: Harry Kane (2022/23), Giovani Lo Celso, Guglielmo Vicario, Yves Bissouma (2023/24), and Antonín Kinský, Mathys Tel, Mohammed Kudus (2026/27); Marseille: Pierre-Emerick Aubameyang (2023/24), and Amine Gouiri, Faris Moumbagna, Geoffrey Kondogbia (2026/27). These are only players who ranked in the first three rows of at least one category, not complete club rosters.

## 3. File and record inventory

### Files by source

| Source | Files | Records represented |
|---|---:|---|
| Football-Data.co.uk | 15 CSVs | 4,030 match rows |
| FotMob league responses | 15 JSONs | Full fixture schedule and league response per competition-season |
| FotMob `topstats` | 15 JSONs | 3,047 leaderboard rows across player and team categories; not 3,047 distinct players |
| Documentation / provenance | 2 files | `README.md`, `manifest.json` |
| **Total** | **47** | Approximately 15.98 MB |

The manifest byte sizes match the files on disk. Its 15 Football-Data and 15 FotMob entries point to existing files. No raw file is missing or empty.

### Inventory by competition and season

Football-Data rows count match records. FotMob fixture counts are the number of records in `overview.matches.allMatches`; they can include not-yet-played fixtures and rescheduled/cancelled entries. Player counts are the distinct player IDs in downloaded top-three leaderboard rows only.

| Competition | Season | Football-Data rows | FotMob fixture records | FotMob categories | Distinct visible players |
|---|---|---:|---:|---:|---:|
| Bundesliga | 2022/23 | 306 | 306 | 66 | 62 |
| Bundesliga | 2023/24 | 306 | 306 | 66 | 64 |
| Bundesliga | 2026/27 | 72 | 306 | 70 | 64 |
| La Liga | 2022/23 | 380 | 380 | 66 | 66 |
| La Liga | 2023/24 | 380 | 380 | 66 | 65 |
| La Liga | 2026/27 | 109 | 380 | 70 | 53 |
| Ligue 1 | 2022/23 | 380 | 380 | 66 | 58 |
| Ligue 1 | 2023/24 | 306 | 307 | 66 | 58 |
| Ligue 1 | 2026/27 | 81 | 306 | 70 | 55 |
| Premier League | 2022/23 | 380 | 380 | 66 | 60 |
| Premier League | 2023/24 | 380 | 381 | 66 | 70 |
| Premier League | 2026/27 | 90 | 380 | 76 | 77 |
| Serie A | 2022/23 | 380 | 381 | 66 | 62 |
| Serie A | 2023/24 | 380 | 380 | 66 | 65 |
| Serie A | 2026/27 | 100 | 380 | 70 | 62 |
| **Total** | | **4,030** | **5,333** | **1,016** | **941 player-season appearances** |

“Distinct visible players” is the union across categories in each file; a player can appear in many categories and seasons. The raw JSON preserves the individual names and FotMob IDs. These counts do not estimate the full player pool.

### Available teams

Football-Data team names are abbreviated and do not have team IDs. The lists below are the union of names observed across the three locally downloaded seasons for each competition (so they include clubs that appear in only one of those seasons).

- **Premier League:** Arsenal; Aston Villa; Bournemouth; Brentford; Brighton; Burnley; Chelsea; Coventry; Crystal Palace; Everton; Fulham; Hull; Ipswich; Leeds; Leicester; Liverpool; Luton; Man City; Man United; Newcastle; Nott'm Forest; Sheffield United; Southampton; Sunderland; Tottenham; West Ham; Wolves.
- **La Liga:** Alaves; Almeria; Ath Bilbao; Ath Madrid; Barcelona; Betis; Cadiz; Celta; Elche; Espanol; Getafe; Girona; Granada; La Coruna; Las Palmas; Levante; Malaga; Mallorca; Osasuna; Real Madrid; Santander; Sevilla; Sociedad; Valencia; Valladolid; Vallecano; Villarreal.
- **Bundesliga:** Augsburg; Bayern Munich; Bochum; Darmstadt; Dortmund; Ein Frankfurt; Elversberg; FC Koln; Freiburg; Hamburg; Heidenheim; Hertha; Hoffenheim; Leverkusen; M'gladbach; Mainz; Paderborn; RB Leipzig; Schalke 04; Stuttgart; Union Berlin; Werder Bremen; Wolfsburg.
- **Serie A:** Atalanta; Bologna; Cagliari; Como; Cremonese; Empoli; Fiorentina; Frosinone; Genoa; Inter; Juventus; Lazio; Lecce; Milan; Monza; Napoli; Parma; Roma; Salernitana; Sampdoria; Sassuolo; Spezia; Torino; Udinese; Venezia; Verona.
- **Ligue 1:** Ajaccio; Angers; Auxerre; Brest; Clermont; Le Havre; Le Mans; Lens; Lille; Lorient; Lyon; Marseille; Metz; Monaco; Montpellier; Nantes; Nice; Paris FC; Paris SG; Reims; Rennes; Strasbourg; Toulouse; Troyes.

FotMob uses different, generally more descriptive names and supplies numeric team IDs. Team membership for an individual season should be read from that season's league JSON rather than inferred from these union lists.

### Football-Data CSV rows and columns

| Season | Premier League | La Liga | Bundesliga | Serie A | Ligue 1 | Total |
|---|---:|---:|---:|---:|---:|---:|
| 2022/23 | 380 | 380 | 306 | 380 | 380 | 1,826 |
| 2023/24 | 380 | 380 | 306 | 380 | 306 | 1,752 |
| 2026/27 to 2026-11-02 | 90 | 109 | 72 | 100 | 81 | 452 |

The 2022/23 and 2023/24 headers are identical per league code: 105 columns in four leagues and 106 in `E0`. The 2026/27 files have 113 columns in four leagues and 114 in `E0`. Header union across all 15 CSVs is 146 names. The main sources of drift are bookmaker columns and the new `HxG` / `AxG` expected-goal columns in 2026/27. The two older seasons have no `HxG` or `AxG` columns.

**Core match fields:** `Div`, `Date`, `Time`, `HomeTeam`, `AwayTeam`, `Referee`, `FTHG`, `FTAG`, `FTR`, `HTHG`, `HTAG`, `HTR`.

**Match statistics:** `HS`, `AS`, `HST`, `AST`, `HF`, `AF`, `HC`, `AC`, `HY`, `AY`, `HR`, `AR`; 2026/27 adds `HxG`, `AxG`.

**Exact union of CSV headers (146 names, including results, match statistics, and odds):**

```text
AC, AF, AHCh, AHh, AR, AS, AST, AY, Avg<2.5, Avg>2.5, AvgA, AvgAHA, AvgAHH, AvgC<2.5, AvgC>2.5, AvgCA, AvgCAHA, AvgCAHH, AvgCD, AvgCH, AvgD, AvgH, AwayTeam, AxG, B365<2.5, B365>2.5, B365A, B365AHA, B365AHH, B365C<2.5, B365C>2.5, B365CA, B365CAHA, B365CAHH, B365CD, B365CH, B365D, B365H, BFDA, BFDCA, BFDCD, BFDCH, BFDD, BFDH, BFE<2.5, BFE>2.5, BFEA, BFEAHA, BFEAHH, BFEC<2.5, BFEC>2.5, BFECA, BFECAHA, BFECAHH, BFECD, BFECH, BFED, BFEH, BVA, BVCA, BVCD, BVCH, BVD, BVH, BWA, BWCA, BWCD, BWCH, BWD, BWH, Date, Div, FTAG, FTHG, FTR, HC, HF, HR, HS, HST, HTAG, HTHG, HTR, HY, HomeTeam, HxG, IWA, IWCA, IWCD, IWCH, IWD, IWH, Max<2.5, Max>2.5, MaxA, MaxAHA, MaxAHH, MaxC<2.5, MaxC>2.5, MaxCA, MaxCAHA, MaxCAHH, MaxCD, MaxCH, MaxD, MaxH, P<2.5, P>2.5, PAHA, PAHH, PC<2.5, PC>2.5, PCAHA, PCAHH, PPA, PPCA, PPCD, PPCH, PPD, PPH, PSA, PSCA, PSCD, PSCH, PSD, PSH, Referee, SKBA, SKBCA, SKBCD, SKBCH, SKBD, SKBH, Time, VCA, VCCA, VCCD, VCCH, VCD, VCH, WHA, WHCA, WHCD, WHCH, WHD, WHH
```

The header union reflects source columns, not 146 distinct football metrics: bookmaker codes are provider abbreviations, and names like `AvgH`, `B365H`, `MaxH` etc. are odds. A normalization/data dictionary must map these before analysis. The six `IW*` odds columns are blank in about 24.8–24.9% of rows overall; this is sportsbook availability, not missing match statistics. Core scores and team-match statistics listed above have no blanks in the downloaded rows. `HxG` and `AxG` are present and nonblank for all 452 current-season rows, but unavailable historically in these CSVs.

### FotMob categories actually present

The category union across downloaded files is 76 statistical categories: 46 player categories and 30 team categories. Historical seasons contain 66 categories (37 player, 29 team); the current season contains 70 in four leagues (41 player, 29 team), and 76 in the Premier League (46 player, 30 team). Categories are not a stable schema across seasons.

**Player categories** (display title — source key):

- Top scorer — `goals`; Assists — `goal_assist`; Goals + Assists — `_goals_and_goal_assist`
- FotMob rating — `rating`; Minutes played — `mins_played`
- Goals per 90 — `goals_per_90`; Goals conceded per 90 — `goals_conceded`
- Expected goals (xG) — `expected_goals`; Expected goals (xG) per 90 — `expected_goals_per_90`; Expected goals on target (xGOT) — `expected_goalsontarget`
- Expected assist (xA) — `expected_assists`; Expected assist (xA) per 90 — `expected_assists_per_90`; xG + xA per 90 — `_expected_goals_and_expected_assists_per_90`
- Shots per 90 — `total_scoring_att`; Shots on target per 90 — `ontarget_scoring_att`
- Chances created — `total_att_assist`; Big chances created — `big_chance_created`; Big chances missed — `big_chance_missed`
- Accurate passes per 90 — `accurate_pass`; Accurate long balls per 90 — `accurate_long_balls`; Line-breaking passes per 90 — `lbp_total`
- Successful dribbles per 90 — `won_contest`
- Defensive actions per 90 — `defensive_contributions`; Tackles per 90 — `total_tackle`; Interceptions per 90 — `interception`; Clearances per 90 — `effective_clearance`; Blocks per 90 — `outfielder_block`; Recoveries per 90 — `ball_recovery`; Possession won final 3rd per 90 — `poss_won_att_3rd`
- Fouls committed per 90 — `fouls`; Yellow cards — `yellow_card`; Red cards — `red_card`
- Clean sheets — `clean_sheet`; Saves per 90 — `saves`; Save percentage — `_save_percentage`; Goals prevented — `_goals_prevented`; Penalty saves — `penalty_save`; Penalties conceded — `penalty_conceded`; Penalties won — `penalty_won`; High claims per 90 — `total_high_claim`; Sweeper actions per 90 — `total_keeper_sweeper`
- Total distance — `phys_tdc`; Distance per 90 — `phys_tdc_per_90`; Total sprints — `phys_sprints`; Sprints per 90 — `phys_sprints_per_90`; Top speed — `phys_ts`

**Team categories** (display title — source key):

- FotMob rating — `rating_team`; Average possession — `possession_percentage_team`
- Goals per match — `goals_team_match`; Goals conceded per match — `goals_conceded_team_match`
- Expected goals — `expected_goals_team`; xG conceded — `expected_goals_conceded_team`; xG difference — `_xg_diff_team`
- Set piece goals — `_set_piece_goals_team`; Set piece goals conceded — `_set_piece_goals_conceded_team`
- Big chances — `big_chance_team`; Big chances missed — `big_chance_missed_team`
- Shots on target per match — `ontarget_scoring_att_team`; Touches in opposition box — `touches_in_opp_box_team`
- Accurate passes per match — `accurate_pass_team`; Accurate crosses per match — `accurate_cross_team`; Accurate long balls per match — `accurate_long_balls_team`
- Tackles per match — `total_tackle_team`; Interceptions per match — `interception_team`; Clearances per match — `effective_clearance_team`; Possession won final 3rd per match — `poss_won_att_3rd_team`
- Corners — `corner_taken_team`; Fouls per match — `fk_foul_lost_team`
- Yellow cards — `total_yel_card_team`; Red cards — `total_red_card_team`
- Clean sheets — `clean_sheet_team`; Saves per match — `saves_team`; Penalties awarded — `penalty_won_team`; Penalties conceded — `penalty_conceded_team`
- Distance per match — `phys_tdc_team`; Attendance — `home_attendance_team`

**Identity and fixture fields in the FotMob files:** player leaderboard rows can include `ParticipantName`, the misspelled provider key `ParticiantId`, `TeamName`, `TeamId`, `ParticipantCountryCode`, `Positions`, `Rank`, `StatValue`, `SubStatValue`, `MinutesPlayed`, `MatchesPlayed`, and `StatValueCount`. League responses include league/season IDs and labels; standings include team IDs, played, wins, draws, losses, goals-for/against text, goal difference, points, and rank. Fixture summaries include match ID, round, home/away names and IDs, UTC kick-off, status flags, and score text.

## 4. Data quality findings

### Completeness, duplicates, and manifest issues

- No missing or empty files; manifest byte counts match disk.
- Football-Data match-key duplicates (`date`, home team, away team) were zero within each CSV.
- FotMob fixture IDs were unique within each downloaded season. There are three repeated home/away pairings across schedules: Bournemouth–Luton (2023/24 Premier League) and Montpellier–Clermont (2023/24 Ligue 1) each have a cancelled/postponed entry plus a rescheduled match; Spezia–Hellas Verona (2022/23 Serie A) includes a separate additional fixture. Do not deduplicate on team pair alone; use provider match ID and status.
- The manifest field `player_rows_across_categories` is misleading: its values (usually 198) count **all** top-three rows across player and team leaderboards. For historical files, this is 37 player categories × 3 plus 29 team categories × 3. The 2026/27 Premier League has 227 rows rather than 228 because one list has only two entries. Likewise, `player_stat_categories` counts player plus team categories, not player categories alone.
- Each category in a downloaded `topstats.json` has only two or three rows (normally three). These are leaders, not a population sample. For 2023/24 Premier League goals, the league response includes a `fetchAllUrl`; one small test of that URL returned 298 goal-leaderboard rows. The corresponding 2026/27 test returned 147 rows. Those full leaderboard payloads have **not** been downloaded into `data/raw/`.

### Names, IDs, and cross-provider matching

- Football-Data has no player IDs or team IDs. FotMob supplies IDs; there is no shared identifier in these two sources for automatic cross-provider joining.
- Within the downloaded FotMob player-leaderboard records, player names and IDs were present, and no player-ID/name conflicts were found within a competition-season file. Repeated player rows across categories are expected; metric key must be included in any uniqueness constraint.
- Team aliases differ: Football-Data `Brighton` vs FotMob `Brighton & Hove Albion`; `Tottenham` vs `Tottenham Hotspur`; `Man City` vs `Manchester City`; `Man United` vs `Manchester United`; `Nott'm Forest` vs `Nottingham Forest`; `Paris SG` vs `Paris Saint-Germain`. Establish provider-specific aliases/crosswalks; do not join on raw names alone.
- The misspelled `ParticiantId` key is an API schema hazard and should be mapped to a canonical player ID field without deleting the original key from provenance.

### Metric missingness and definitions

- Football-Data results and match statistics have values for every row in the local CSVs. Betting odds vary by bookmaker and season; for example, Italian bookmaker `IW*` columns are blank in roughly one quarter of aggregate rows.
- FotMob row metadata includes `Title`, `Subtitle`, `StatFormat`, `StatDecimals`, and corresponding substat fields. The title/key indicate whether a variable is total, per 90, per match, percentage, or a displayed rating. For example, 2023/24 Premier League goals is a count (top value 27); xG is a season value (29.3 for that example player), while xG per 90 is a rate (1.03). Minutes played and matches played are separately present.
- FotMob `StatFormat` (such as `number`, `fraction`, or `kph`) is display formatting, not a complete methodological definition. Preserve both the source's metric key/title/subtitle and values; do not assume xG, rating, defensive actions, possession, distance, or provider-calculated rates are comparable with another provider's definition. Preserve `SubStatValue` separately; its meaning is category-specific (often exposed by the subtitle).
- Football-Data bookmaker fields are odds, not football performance features. Odds columns use provider abbreviations and require a source-specific dictionary.
- Football-Data match statistics and FotMob player/season aggregates have different grains. Do not merge a match-level count with a season total or a rate without explicit aggregation, units, and denominator.

## 5. Scouting usefulness by position

The current data can support preliminary comparisons and shortlisting, but not reliable tactical fit decisions. FotMob season leaderboards are currently top-three snippets; Football-Data is match-level and has no player data.

| Role | Currently measurable | Important missing evidence |
|---|---|---|
| Goalkeeper | FotMob rating, minutes, saves, save %, goals prevented, goals conceded, clean sheets, penalty saves, high claims, sweeper actions; team xG/possession; Football-Data team shots and goals | Full player population, shot locations/quality and keeper positioning, cross claims/claim success, distribution under pressure, pass options, starting position and sweeping decisions |
| Centre-back | FotMob tackles, interceptions, clearances, blocks, defensive actions, recoveries, accurate passes/long balls, line-breaking passes, aerially-unrelated team match context | Aerial duel volume/win rate, progressive carries, pass completion under pressure, line-breaking pass definitions and locations, defensive line/cover positioning, pressure faced, errors and transition defense |
| Fullback/wingback | Crosses (team rate), dribbles, tackles, interceptions, recoveries, final-third possession wins, passing, xA/chances created | Player-level crossing volume/accuracy in consistent full leaderboards, progressive carries, overlap/underlap/off-ball runs, receiving location, 1v1 defense and transition recovery |
| Defensive midfielder | Passing/long-ball accuracy, line-breaking passes, tackles, interceptions, recoveries, defensive actions, fouls, possession and team context | Press resistance, pressured receptions/turnovers, progressive carries, pressure applied/counterpress, screening/cover-shadow and positioning, duel/aerial outcomes |
| Central midfielder | Passing, line-breaking passes, xA, chances created, dribbles, defensive actions, distance/sprints, minutes and rating | Progressive passes/carries with definitions, pressure and possession context, receiving orientation, off-ball support/runs, counterpressing, role-adjusted tactical responsibilities |
| Advanced midfielder | Goals, assists, xG/xA, shots, chances created, big chances, dribbles, rating | Between-lines receptions, pressure resistance, key-pass context, off-ball movement, carries and decision-making under pressure; season leaderboards are incomplete |
| Winger | Goals, assists, xG/xA, shots, dribbles, crosses/team context, big chances, final-third possession wins | Progressive carries, take-on locations/success context, width/half-space occupation, off-ball runs, pressing and counterpressing, tracking and defensive duels |
| Striker | Goals, xG, xGOT, shots, xA, assists, minutes, goals per 90, big chances/missed, aerially-unrelated team context | Shot locations and sequence, pressure/hold-up, aerial duel outcomes, runs behind/into channels, pressing triggers, link play, complete player population and match-level role |

### Tactical attributes not captured adequately

- **Receiving under pressure / press resistance:** no pressured-reception, pressure-on-ball, escape, turnover-under-pressure, or body-orientation variables are in the local files.
- **Progressive passing and carries:** FotMob has a “line-breaking passes” category, but no validated comprehensive progressive-pass/carry dataset or event-level definitions in the local files. Accurate passes and successful dribbles alone do not measure progression.
- **Pass completion under pressure:** absent.
- **Defensive positioning:** not directly measured. Tackles/interceptions/clearances are outcomes, not positional quality or coverage.
- **Pressing / counterpressing:** no pressure, counterpress action, pressing trigger, or pressure recovery variable in the downloaded data.
- **Off-ball movement:** absent from aggregated stats; requires tracking data or video coding.
- **Aerial ability:** no player aerial-duel wins/losses or aerial success rate in the downloaded raw files.
- **Tactical versatility:** position arrays and basic positions in leaderboard rows are not full position-by-match exposure, role history, or tactical-role evidence.

Event data may support some proxies (pressure, carries, pass start/end coordinates, duels) when the provider exposes those event types, but video remains necessary for tactical intent, scanning/orientation, off-ball timing, and system-specific role execution. Neither event proxies nor video judgments should be presented as objective measurements without annotation rules and provenance.

## 6. Missing data and limitations

1. **No complete player population locally.** FotMob `topstats` files retain only top-three leaders per metric; most players cannot be compared or screened from them.
2. **No player-match statistics, lineups, or event files locally.** The FotMob league JSON includes fixture summaries, not the separate match-detail payloads.
3. **Marseille 2024/25 is missing.** This is a central project evidence season.
4. **No match-level xG before 2026/27 in Football-Data CSVs.** The historical CSVs have no `HxG` / `AxG`; FotMob league player/team season tables contain xG metrics, but only top-three leaders are currently saved.
5. **Current-season snapshot is not live.** Football-Data 2026/27 rows end at 2026-11-02; the FotMob files were downloaded on 2026-11-08. Current FotMob league responses carry the whole schedule, including future fixtures.
6. **No consistent player IDs across providers.** Entity resolution is required before joining external player-season, match, or event sources.
7. **No source-wide data dictionary or fully documented metric methods.** Provider titles and formats help, but do not supply all formulas, eligibility thresholds, unit conversions, or event definitions.
8. **No explicit acquisition/reuse license verification for FotMob scraping.** Public endpoint reachability is not a license to bulk collect or redistribute.

## 7. Recommended additional sources and endpoint tests

### FotMob — best immediate enrichment candidate, but unofficial

Small public probes during this audit:

- `https://www.fotmob.com/api/data/leagues?id=53&season=2024%2F2025` returned HTTP 200 and selected Ligue 1 2024/25. This would fill the locally missing Marseille season.
- `https://data.fotmob.com/stats/47/season/20720/goals.json` returned HTTP 200 and 298 EPL 2023/24 goal leaderboard rows; the current EPL 2026/27 equivalent returned 147 rows. This is a full metric leaderboard rather than the three-row `topstats` snippet.
- `https://www.fotmob.com/api/data/matchDetails?matchId=5795363` returned HTTP 200 for a match ID found in the local current-season schedule. The payload contained `content.lineup`, `content.playerStats`, `content.stats`, `content.liveticker`, `content.shotmap`, and `content.momentum`.

The league responses expose `stats.players[].fetchAllUrl` links, which should be followed for full player leaderboards rather than relying on `topstats.json`. Match details should be tested on a small targeted sample from each target competition/season before planning bulk acquisition. Routes are undocumented and may change or be rate limited; no high-volume test was made. Review FotMob terms and access policies before any recurring collection or redistribution.

### Football-Data.co.uk — useful match baseline, no players

The files already supply match-level results, shots, shots on target, fouls, corners, cards, and odds. A non-persisting request to `https://www.football-data.co.uk/mmz4281/2425/F1.csv` returned HTTP 200 with 306 Ligue 1 rows, so it is a candidate for the missing Marseille match-results season. It does not provide player IDs, player statistics, lineups, or events.

### FBref / SoccerData

- FBref has relevant Big Five competition/player/team pages, for example [2023/24 Big Five standard statistics](https://fbref.com/en/comps/Big5/2023-2024/standard/Big-5-European-Leagues-Stats), but the direct page request in this audit returned **HTTP 403**. Automated access should not be assumed reliable or worked around; check site terms and use an allowed access method.
- [SoccerData](https://soccerdata.readthedocs.io/en/latest/) is a Python integration library for sources including FBref, SofaScore, Understat, and Football-Data. It is a client/wrapper, not a source or a guarantee of access. It was not installed or tested here; it cannot remedy a provider block.

### Understat

`https://understat.com/league/EPL/2023` returned HTTP 200 as an HTML page in a single probe. Understat is a candidate for historical xG/xA and shot-level enrichment for major leagues, but this request did not validate a stable API contract, full data coverage, or reuse rights. Test a narrow season/club sample and review terms before relying on it.

### StatsBomb Open Data

The public [StatsBomb Open Data repository](https://github.com/statsbomb/open-data) `competitions.json` endpoint returned HTTP 200 and listed 80 competition-season records at audit time. Filtering those metadata records for the five target leagues and project seasons found only Bundesliga 2023/24 and Ligue 1 2022/23 among the requested target-season combinations. It therefore does not fill Brighton 2022/23–2023/24, Marseille 2024/25, or Tottenham 2026/27. It can provide event-level examples for the seasons it does cover; its sample/competition coverage is not a substitute for the missing target seasons. Review its attribution and usage conditions.

### Source priority

1. Use FotMob full-stat links for all player/team metrics and targeted season summaries, after checking terms and recording provider metric metadata.
2. Acquire FotMob match details for every target-club match to obtain lineups, player-match stats, match stats, and available timeline/events; verify historical response completeness before broad collection.
3. Add Football-Data 2024/25 Ligue 1 results for a stable Marseille match baseline; optionally add its 2024/25 files for all leagues to bridge season comparisons.
4. Use FBref/SoccerData or Understat as a secondary historical check only where access is allowed and the specific data fields are verified.
5. Use StatsBomb Open Data only as an event-data supplement for competitions/seasons it actually covers; do not infer coverage from its package/repository name.

## 8. Proposed unified database architecture

Use canonical entities with source-specific IDs kept in an identity map, and store provider metrics in a long-form structure so values from different providers are never silently conflated.

| Table | Purpose and key relationships |
|---|---|
| `players` | Canonical person record; internal primary key, cautiously normalized name, nationality and stable attributes where sourced. |
| `teams` | Canonical club record; internal primary key and competition-independent team entity. |
| `competitions` | Canonical competition record with country, gender, level, and competition type. |
| `seasons` | Competition-linked season label and start/end dates; retain provider season identifiers separately. |
| `external_ids` | `(source, entity_type, external_id)` unique mapping to canonical player/team/competition/season/match IDs; retain original IDs and observed aliases. |
| `matches` | Competition-season fixture, provider match ID, home/away team IDs, kickoff, status, score, and provenance. |
| `lineups` | One player-team-match participation row; starter/substitute, listed/actual position, shirt number and minutes when supplied. |
| `match_events` | Provider event ID/type, period/time, team/player, coordinates, outcome, and original raw event JSON reference. Event definitions remain source-specific. |
| `player_match_stats` | Long-form `(match, player, source, metric_definition)` observations, value, unit, denominator, and eligibility/context fields. |
| `team_match_stats` | Same pattern for team-match metrics. |
| `player_season_stats` | Long-form season aggregate per player/source/metric, with total/rate/per-90 scope and minutes/matches eligibility metadata. |
| `player_roles` | Role taxonomy and versioned role/position labels; separate observed positions from analyst-defined tactical roles. |
| `player_role_evaluations` | Versioned player-role assessments with evaluator, date, evidence links, rubric/version, confidence, and narrative; never overwrite raw stats with judgments. |
| `metric_definitions` | Source, provider metric key, title/subtitle, unit/display format, total/per-90/per-match scope, denominator, known formula, and definition version. |
| `source_files` / `ingestion_runs` | Source URL, retrieval time, file hash, parser version, status, and raw-file location for reproducibility and refresh tracking. |

Foreign keys should connect `matches` to competition, season, and home/away teams; lineup/event/stat rows to match and canonical entity IDs; and all metric rows to a provider-specific metric definition and ingestion run. Keep raw payloads immutable and distinguish unavailable/null from zero. Never use player/team names as primary keys.

## 9. Prioritized next steps

1. **Correct the inventory semantics before modeling:** treat existing FotMob files as top-three snippets; update future manifest schema so player and team category/row counts are separate.
2. **Acquire full player-season leaderboards** for Brighton 2022/23 and 2023/24, Tottenham 2026/27, Marseille 2024/25, and comparison-league peers. Use full metric links exposed in the league response, not `topstats.json`; capture all metric metadata and validate row counts.
3. **Fill Marseille 2024/25 locally** with Ligue 1 match CSV and, if permitted, FotMob season and player-stat responses. The endpoints were only probed here; no data was saved.
4. **Acquire targeted FotMob match details and lineups** for Brighton under De Zerbi, Marseille under De Zerbi, and Tottenham in the current season. Test one completed home and away match per target season, ensure IDs/statuses match the league schedule, and quantify missing lineups/player stats before scaling.
5. **Create and test provider dictionaries/crosswalks:** team aliases, player IDs, competition/season IDs, match IDs, metric units and rate denominators. Preserve unmatched entities for review.
6. **Only then evaluate tactical roles:** supplement stats with event-level pressure/carry/pass/duel data where available and structured video review for off-ball and positional attributes.
7. **Implement pipeline validation:** file hashes, schema drift checks, unique source IDs, fixture/result reconciliation, null-vs-zero checks, and source-specific metric definitions.

## Final assessment

**Are we ready to build the unified data pipeline, or do we need to acquire additional data first?**

**Ready to build the pipeline foundation, but additional data is required before using it for the intended scouting analysis.** The existing raw files are sufficient to build ingestion, provenance, source-specific schemas, team-match baselines, and validation. They are not sufficient for complete player comparison or role-specific recruitment decisions: locally downloaded FotMob player data is top-three-only, Marseille 2024/25 is absent, and no player-match statistics, lineups, or event payloads have been saved. Acquire and validate those data before building the scouting model or making tactical-fit conclusions.
