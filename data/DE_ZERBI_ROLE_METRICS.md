# De Zerbi Role Metrics and Measurement Rules

**Purpose:** Specify candidate observations for each role before implementing any player-versus-role score. The metrics are evidence inputs, not a ready-made rating formula.

## Data availability and evidence rules

| Code | Local availability |
|---|---|
| **OP-HIST** | OpenPlay event-derived data for Brighton 2022/23 and 2023/24 and Marseille 2024/25. No Tottenham 2026/27. Provider-specific definitions and upstream data-rights questions remain. |
| **FPL-TOT** | Existing cached FPL-derived Tottenham snapshot. It has limited player-match values for nine completed fixtures through 2026-10-31, plus one started-but-unfinished fixture that must be excluded. It does not contain event-level tactical measures. FPL rights for database creation/reuse are not established in the project; do not refresh, redistribute, or operationalize this source without written approval. |
| **TEAM-SNAPSHOT** | Football-Data team match rows and the supplied FotMob team HTML snapshot. Team-only, different coverage and definitions; not an individual player measure. |
| **MISSING** | Not present as a validated metric in current project data. Obtain a licensed source or annotate from video/tracking before scoring. |

OpenPlay explicitly defines progressive passes as completed, non-set-piece passes starting at x >= 40 and ending at least 25% closer to the goal centre; `passes_final_third` counts completed passes ending in the final third. Its player-match/season tables also include xG/xA, dribbles, duels, defensive actions and keeper actions. These definitions are not interchangeable with another provider's metrics. See [OpenPlay's data dictionary](./raw/openplay/data-v0.1.0/DATA_DICTIONARY.md).

### Common rules for every role

1. **Use the correct denominator.** Volume counts should normally be per 90 minutes. Completion and duel rates should use attempts as the denominator, not per 90. Show both rate and sample size.
2. **Control opportunity.** For defensive actions, compare similar roles and account for time spent defending. A possession-adjusted rate (for example per 100 opponent passes or per 100 opponent possessions) is preferable when a trustworthy denominator exists. It is not available in the cached Tottenham player data.
3. **Do not blindly possession-adjust everything.** Team possession affects action opportunities, but it does not explain role, difficulty, game state, or opponent quality. Preserve raw counts and context alongside normalized rates.
4. **Compare like with like.** Keep provider, competition, season, metric definition, and playing-time eligibility visible. Do not mix FPL xG with OpenPlay xG, or player-season totals with match rates.
5. **Account for uncertainty.** Small samples, low attempt counts, position changes, and partial seasons should reduce confidence. Do not publish a single score until minutes thresholds, reference populations, and missing-data behavior are specified and tested.
6. **Keep interpretation separate.** A proxy is not the tactical behavior itself: tackles are not pressure, dribbles are not progressive carries, and high possession is not proof of press resistance.

### Player Discovery charts

Inspect and Compare use the selected metrics, or a default position profile when
none are selected. Charts use single-club merged records from the same exact
dataset, season and broad position, across the five major leagues. The minimum
minutes setting applies to the reference population and the relevant source
family's minutes; search club and league filters do not narrow it. Count
metrics use the matching `playing_time_min`, `us_minutes` or `ss_minutesPlayed`
denominator. Supported percentages require reported, nonzero attempts. Other
metrics are omitted rather than guessed. Percentiles use
`100 * (number below + half the number tied) / observations`; dispossessions
are reversed so fewer appears outward. Each metric shows its own sample size
and samples under 30 are provisional. A radar requires at least three measures
observed for every selected record; it displays up to 12 complete measures.
These are descriptive comparisons, not proof of ability or tactical fit:
definitions, provider provenance, playing style and cross-league comparability
remain unverified, and FW includes wingers.

## Goalkeeper

| Metric | What it measures / why it matters | Direction | Normalization and opportunity | Availability and limitations |
|---|---|---|---|---|
| Short-pass completion | Completion of short distribution used to retain and progress first-phase possession. | Higher, conditional on difficulty | Completion percentage; split goal kicks from open play if available. | **MISSING** for FPL-TOT. OP-HIST has pass counts/completion but not pressure or a reliable short/goal-kick split for every action. |
| Long-ball accuracy | Completed long passes relative to attempts; tests the option to bypass a committed press. | Higher, but assess target and retention | Completion rate; show attempts and target/second-ball outcome. | OP-HIST has long-ball counts/completions. No second-ball retention measure is defined here. |
| Distribution choice | Share and outcome of short versus long restarts, by opponent press shape. | No universal higher/lower target | Per goal kick or possession; stratify match state and opponent press. | Partly derivable from events/goal-kick counts; actual press trigger and intended target need video. |
| Save performance | Saves relative to shots on target faced; post-shot goals prevented is preferable for shot quality. | Higher save/PSxG prevention | Per shot faced; do not use saves per 90 alone. | FPL-TOT saves exist; no validated save percentage or PSxG in the Tottenham table. OP-HIST has saves, not a keeper-quality model. |
| Sweeper actions | Actions outside the goal area that protect space behind a high line. | Context-dependent | Per 90 and per opponent through-ball/long-ball opportunity. | OP-HIST has successful `keeper_sweeper` actions; no complete opportunity denominator. FPL-TOT lacks it. |
| Cross claims | Claims and failures on aerial deliveries; supports box control. | Higher claim success; raw volume is context-dependent | Claims / (claims + failed claims), plus crosses faced. | OP-HIST has claims and failed claims; crosses faced/claim opportunity needs validation. |

## Centre-back

| Metric | What it measures / why it matters | Direction | Normalization and opportunity | Availability and limitations |
|---|---|---|---|---|
| Progressive passes | Completed passes advancing the team past the first press. | Higher, conditional on role and risk | Per 90; also per team possession or build-up if available. | OP-HIST definition above. FPL-TOT has no passing data. |
| Passes into final third | Completed passes moving possession into the attacking third. | Higher when the role requires progression | Per 90 and per possession; show completion/attempt context where possible. | OP-HIST `passes_final_third`; not identical to line-breaking passes. |
| Pass completion | General security of distribution. | Higher, conditional on difficulty | Completion %; split pass length/zone/pressure where available. | OP-HIST/FPL-TOT limitations: pressure, pass difficulty, and intended target are absent. |
| Long-ball completion | Ability to bypass an overloaded first phase. | Higher when appropriate, not a volume target | Completion % and attempts per 90; add second-ball outcome. | OP-HIST long balls/completions; second-ball measure needs additional event linkage. |
| Defensive actions | Tackles, interceptions, clearances and blocks. | No universal direction | Per 90 and per 100 opponent possessions; distinguish action type and outcome. | OP-HIST has separate measures. FPL-TOT `clearances_blocks_interceptions` is a combined count, not a quality rate. |
| Aerial duel success | Wins among aerial contests, especially defending direct balls and set pieces. | Higher | Wins / attempts; report contest count and role/context. | OP-HIST has aerials and wins. FPL-TOT lacks aerials. No equivalent ground-duel dataset is validated for current Spurs. |
| Pressure-resistant progression | Passing/carrying after receiving under pressure. | Higher success, lower damaging turnover rate | Per pressured reception; needs pressure and reception events. | **MISSING** in both project player sources. Do not infer from pass completion or dribble totals. |

## Fullback / wingback

| Metric | What it measures / why it matters | Direction | Normalization and opportunity | Availability and limitations |
|---|---|---|---|---|
| Progressive passes / final-third passes | Ball progression from wide and inside lanes. | Higher when role requires it | Per 90 and per team possession. | OP-HIST; unavailable in FPL-TOT. Position-at-kickoff does not identify in-possession lane. |
| Progressive carries | Ball carried toward goal into a materially more advanced zone. | Higher when space and role support it | Per 90; distinguish distance and pressure. | Not a ready-made OpenPlay metric in the local exports; derive from validated event sequences, not `dribbles`. **MISSING** in FPL-TOT. |
| Overlap / underlap timing | Runs around or inside the winger that create a passing or crossing lane. | Context-dependent quality, not raw volume | Video-coded opportunities, completion, and transition cost. | **MISSING**; requires a coding guide and video/tracking. |
| Cross / cutback contribution | Delivery into a useful target area from wide or byline positions. | Higher accurate/valuable delivery, not cross volume | Per 90 and per attempt; include xA/shot outcome and delivery type. | OP-HIST crosses/completions and xA; no complete delivery-location quality metric in current Spurs data. |
| 1v1 attacking | Take-ons and successful dribbles to beat a defender. | Higher success at controlled turnover cost | Completion % plus attempts and dispossessions per 90. | OP-HIST dribbles/completions. Take-ons are not progressive carries. |
| Wide defensive actions | Tackles, interceptions, recoveries, and dribbled-past events. | Higher success; lower dribbled-past rate | Per 90 and opponent-possession adjusted; split flank and transition state. | OP-HIST partial actions. FPL-TOT has tackles/recoveries but no location or opponent opportunity. |

## Defensive midfielder / No. 6

| Metric | What it measures / why it matters | Direction | Normalization and opportunity | Availability and limitations |
|---|---|---|---|---|
| Progressive passes | Ability to advance the ball from deep build-up. | Higher, conditional on risk and role | Per 90 and per possession; compare same role. | OP-HIST; absent in FPL-TOT. |
| Line-breaking passes | Passes that eliminate an opposition line and find a teammate beyond it. | Higher successful passes; lower turnovers | Per 90 and completion/attempt rate, with line/zone definition. | No validated explicit line-break metric in current files. Progressive-pass counts are a proxy, not a synonym. |
| Pressured receptions / pass completion under pressure | Ability to receive, retain, and progress when the opponent closes quickly. | Higher secure/progressive rate; lower loss rate | Per pressured reception, with pressure and outcome context. | **MISSING**; needs event pressure/reception labels or video coding. |
| Ball recoveries / interceptions | Regains and anticipations that restore possession or stop progression. | Higher when role/opportunity allows | Per 90 and per 100 opponent possessions; split location and transition state. | OP-HIST has separate counts. FPL-TOT has recoveries/interceptions only in aggregate or combined fields. |
| Tackles and duel success | Ability to win or delay direct contests. | Higher win rate; raw action count is ambiguous | Wins / attempts and per 90; account for possession and defensive role. | OP-HIST has tackles/tackles won and aerials; FPL-TOT tackles without full duel denominator. |
| Progressive carries | Ability to move the ball past pressure rather than pass around it. | Higher successful carries; lower dispossession cost | Per 90; carries per reception and distance advanced if available. | **MISSING** as a standard metric; derive and validate event sequences. Dribbles are not a substitute. |
| Rest-defence coverage | Positioning that protects central and wide counterattacks while teammates advance. | Fewer unprotected transitions / better recovery outcomes | Video/tracking-coded transitions, normalized by team attacks. | **MISSING**; tackles/recoveries alone cannot measure it. |

## Central midfielder / No. 8

| Metric | What it measures / why it matters | Direction | Normalization and opportunity | Availability and limitations |
|---|---|---|---|---|
| Progressive passes and final-third entries | Contribution to moving possession between lines and into attacking zones. | Higher when role requires it | Per 90, per possession; show completion and starting zone. | OP-HIST; absent in FPL-TOT. |
| Progressive carries | Carries into space when a pass is closed or a line can be broken. | Higher successful progression, lower turnover cost | Per 90 and distance advanced. | Needs validated event-derived carry definition; unavailable as a clean current-Spurs statistic. |
| Combination / key-pass contribution | Shot-creating passes, through balls, and connections with the front line. | Higher valuable creation | Per 90; pair key passes with xA and attempts. | OP-HIST has key passes, through balls, xA. FPL-TOT has xA but lacks pass/event detail. |
| Final-third involvement | Completed passes into the box and shots created from advanced zones. | Higher when role is advanced | Per 90 and per team possession; split zone and set pieces. | OP-HIST `passes_into_box`, key passes and xA; no such current-Spurs event data. |
| Defensive support | Tackles, interceptions, recoveries, and ability to cover the pivot/fullback. | Higher success, not necessarily higher volume | Per 90 and possession-adjusted; annotate role and transition state. | OP-HIST partial. FPL-TOT counts do not identify assignment or location. |
| Repeat running / recovery speed | Physical ability to connect both boxes and recover after rotations. | Higher role-relevant capacity | Tracking: high-intensity distance, accelerations, recovery time. | **MISSING**; do not use total tackles or minutes as physical proxies. |

## Attacking midfielder / No. 10

| Metric | What it measures / why it matters | Direction | Normalization and opportunity | Availability and limitations |
|---|---|---|---|---|
| Between-lines receptions | Frequency and success receiving between midfield and defensive lines. | Higher secure/progressive receptions | Per 90, adjusted for team possession and role. | **MISSING** as a consistent labelled measure; requires coordinates plus opponent lines or video. |
| Key passes / xA | Passes setting up shots and expected value of those chances. | Higher valuable creation | Per 90; xA per chance/shot opportunity as a secondary view. | OP-HIST has both; FPL-TOT xA only. xA models differ by source. |
| Through balls and box entries | Ability to release runners or enter the final line. | Higher successful, valuable actions | Per 90 and per attempt; separate open play/set pieces. | OP-HIST; unavailable as event measures for current Spurs. |
| Dribble success / dispossession | Ability to escape a tight pocket and keep the attack alive. | Higher completion; lower dispossession rate | Completion % and both counts per 90. | OP-HIST; not present as detailed FPL-TOT events. |
| Shot threat | Personal goal threat that prevents opponents ignoring the 10. | Higher npxG/90 and good shot quality | Per 90; use npxG per shot and minutes/attempt count. | OP-HIST xG/npxG; FPL-TOT xG. Models are provider-specific. |
| Press-screen contribution | Denying the opposing pivot an easy outlet and triggering pressure. | Higher successful screen/press outcomes | Pressure events and video-coded assignment per opponent build-up. | **MISSING**; tackles and interceptions are not pressure counts. |

## Winger / inside forward

| Metric | What it measures / why it matters | Direction | Normalization and opportunity | Availability and limitations |
|---|---|---|---|---|
| 1v1 take-ons | Ability to beat the opposing fullback or draw a second defender. | Higher completion with controlled loss rate | Attempts and completion % per 90; split lane and defensive pressure. | OP-HIST dribbles/completions. Does not measure all carries or whether the action advanced play. |
| Progressive carries | Direct advancement from wide or inside lanes. | Higher successful progression; lower dispossession cost | Per 90 and distance advanced. | Requires an event-derived carry definition; not a standard statistic in the current exports or FPL-TOT. |
| npxG / shot quality | Threat from open play and quality of the shots taken. | Higher npxG/90 and npxG per shot, interpreted with sample | Per 90 plus shot count; separate penalties/set pieces. | OP-HIST and FPL-TOT xG exist but use distinct models; shot locations absent in FPL-TOT. |
| xA / shot creation | Chance creation through combinations, crosses, and cutbacks. | Higher valuable creation | Per 90; include key passes, cross type and xA model. | OP-HIST; FPL-TOT xA alone is limited. |
| Box touches / far-post arrivals | Presence at scoring locations after wide rotations. | Higher if role and possession permit | Per 90 and per team possession; location and phase required. | Not present in the current Tottenham player-match data. |
| Pressing and counter-pressing | Ability to close an outlet, force a predictable pass, or recover immediately. | More successful pressure outcomes, not simply more actions | Per opponent possession/pressing opportunity; include location and team shape. | **MISSING** as a validated pressure metric. High-third recoveries are a proxy only. |

## Striker

| Metric | What it measures / why it matters | Direction | Normalization and opportunity | Availability and limitations |
|---|---|---|---|---|
| npxG / 90 | Open-play and non-penalty chance volume/quality per playing time. | Higher, subject to role and sample | Per 90; show minutes, shots, and penalty separation. | OP-HIST npxG; FPL-TOT xG may include penalties unless separated. Provider models differ. |
| xG per shot / shot location | Average quality and location of attempts. | Higher quality; volume alone is not enough | Per shot; separate headers, penalties, and set pieces. | OP-HIST shots/xG; not in FPL-TOT player-match table. xG model remains source-specific. |
| Goals minus xG | Finishing outcome relative to chances received. | No stable “higher is better” scouting target | Season/rolling total with uncertainty and multiple seasons. | A short run is noisy; do not infer finishing talent from nine matches. |
| Link-up / lay-offs | Ability to receive with defenders close and connect a teammate. | Higher successful link actions | Per 90 and per reception, with pressure/turnover context. | OP-HIST lay-offs; FPL-TOT has no passing or reception data. A lay-off count alone lacks quality. |
| Progressive passes received / runs behind | Threat and availability as a target for passes beyond the opposition line. | Higher successful receptions/runs, context-dependent | Per 90 and per team possession; classify location and pass outcome. | **MISSING**; requires pass-reception/event or video/tracking data. |
| Aerial and ground duels | Ability to retain direct balls and compete with centre-backs. | Higher win rate | Wins / attempts; split aerial/ground, zone, and delivery type. | OP-HIST aerials; FPL-TOT lacks full duel outcomes. |
| Pressing contribution | Ability to initiate the press, curve runs, and win the next action. | More successful team outcomes per pressing opportunity | Pressure events, forced-long-pass, regain, and counter-press context. | **MISSING**; goals, tackles, or recoveries cannot stand in for pressing. |

### Player Discovery: Tottenham Complete Striker

The Tottenham Complete Striker role is a starting screen for the broader merged
player-season dataset. It suggests non-penalty xG and goals, accurate passes,
key passes, xA, aerial wins and dispossessions per 90, plus aerial win
percentage. Its thresholds are blank until the user chooses them. Select an
individual season and the merged source; the role's additional rates are not
available for confirmed two-season profiles.

The `us_` rates use `us_minutes`; the `ss_` rates use `ss_minutesPlayed`.
These calculations exclude multi-club or unverified club-scope rows, but
provider identity, metric definitions and scope are still unverified. Aerial
win percentage is a reported field; inspect the number of contests. Pass and
dispossession counts do not measure lay-off quality or press resistance.
Lay-offs and miscontrols are not available in the broader file. Neither
pressing nor runs behind are measured by the role, and `FW` also includes
wingers. Verify player positions, source context and tactical fit on video.

## Metrics that must not be mislabeled

- **Progressive pass** is not automatically a pass that breaks a defensive line.
- **Successful dribble/take-on** is not a progressive carry.
- **Tackles, interceptions, and recoveries** are defensive actions, not pressure events or proof of good positioning.
- **High possession** is a team context, not a player's press-resistance score.
- **FPL defensive_contribution** is a fantasy scoring construct, not a tactical statistic.
- **Goals and xG** do not measure shot quality by themselves; retain the provider, model, and penalty treatment.

## Recommended future metric record

Store one source observation per player, match/season, provider, and metric definition. Keep at least:

`player_id`, `team_id`, `competition_id`, `season_id`, `match_id` (nullable for season totals), `source_provider`, `source_release`, `metric_key`, `metric_definition_version`, `value`, `unit`, `scope` (`total`, `per_match`, `per_90`, `percentage`, etc.), `denominator`, `minutes`, `attempt_count`, `possession_context`, `retrieved_at`, `raw_file`, and `rights_status`.

Derived rates should be reproducible from preserved numerator and denominator. Missing, not applicable, zero, and unavailable must remain distinct.
