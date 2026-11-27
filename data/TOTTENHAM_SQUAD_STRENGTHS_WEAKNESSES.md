# Tottenham Squad Strengths, Weaknesses, and Recruitment Priorities

**Assessment date:** 2026-11-11
**Assessment cohort:** the 24 Tottenham 2026/27 Premier League player-report identities requested for this review. All 24 are assessed below.
**Evidence basis:** supplied FotMob player reports (OCR-derived, snapshots 2026-11-09, match cards through 2026-11-07), the supplied FotMob team HTML snapshot, and the nine Tottenham match rows in Football-Data E0 through 2026-10-31.
**Status:** role-informed evidence assessment, not a player rating, verified lineup, or definitive transfer plan.

> **Later review:** This is a historical, provisional write-up, not a verified
> squad evaluation or recruitment ranking. Its OCR-derived figures and
> position labels require source checks, and its comparative language should
> not be treated as proof of ability or tactical fit. The website's former
> Squad Assessment page has been removed. The supplied reports do not
> establish the complete squad or role-specific playing time.

## Executive summary

The 24 reports show promising statistical building blocks for a De Zerbi-style team: two high-minute centre-backs with strong source-reported pass and line-breaking numbers; midfielders Sandro Tonali and Mateus Fernandes combining passing progression and defensive actions; and several wide attackers with dribbling, chance creation, and box involvement. The clearest individual attacking signals are Mohammed Kudus's chance creation and successful dribbling, and Savio's dribbling, xA, and box touches. These are **promising measured signals**, not proof of role execution under pressure or comparative superiority: the data has no role-matched baseline and is OCR-derived.

There are also reasons to investigate goalkeeper performance/distribution, right-sided fullback security, and the striker unit's link/duel contribution. They are **potential needs**, not confirmed deficiencies. In particular, FotMob reports Kinsky at 66.7% saves and -1.91 goals prevented, Pedro Porro at 74.8% successful passes and 38.5% duels won, and low aerial-duel success for the two higher-minute striker candidates. Those figures are not enough to judge shot quality, pass difficulty, duel opportunity, or tactical assignment. The nine-match E0 team sample also has 10 goals from 11.63 xG; this is a short-run conversion observation, not proof of a finishing flaw.

The user-defined 24-player cohort is treated as the roster for the requested assessment, and **every one of the 24 is evaluated below**. There is a source-record caveat: the underlying PDF audit says the 24 are the supplied report population, not an independently verified complete club registration list; the player-stat CSV itself has no Tottenham team ID. The older FPL-based evaluation describes a different, 41-person retrieval-time population and has unresolved reuse approval, so its player totals are not merged into this assessment.

**Bottom line:** Midfield progression/defensive activity, centre-back passing, and wide 1v1/chance creation are the most encouraging evidence areas. The 24 reported ages average 26 years (median 26): seven are 23 or younger, nine are 24–28, and eight are 29 or older. This is not an unusually old cohort by itself, but several specialist roles have older incumbents and uncertain succession. In particular, Robertson (32) and Davies (33) need a credible left-side succession path; Udogie (23) is the obvious younger candidate but has only 174 report minutes. The cohort has one goalkeeper report, while GK reserve depth is unknown even under the 24-player scenario.

The largest recruitment questions remain goalkeeper cover/first-phase performance, right-sided fullback balance, and the striker's link/duel profile; medium-term planning should also monitor centre-back succession, left-back succession, and the No. 10/striker pipeline. **No performance-based recruitment need is confirmed.** Minutes establish participation in this short snapshot, not injury history, availability, durability, or a full-season reliability record.

## Method and evidence rules

This assessment reuses, rather than redefines, the principles and eight profiles in [DE_ZERBI_ROLE_PROFILES.md](./DE_ZERBI_ROLE_PROFILES.md) and their candidate measures and caveats in [DE_ZERBI_ROLE_METRICS.md](./DE_ZERBI_ROLE_METRICS.md).

- Count/total metrics below are normalized as **source total ÷ reported minutes × 90**. This describes the supplied report sample; it is not a forecast of a full 90-minute performance.
- Source-reported percentages are retained as percentages. Attempt counts are generally unavailable, so a percentage may be unstable or difficult to interpret.
- The FotMob provider's “line-breaking passes” has no definition in the saved report. It is not treated as identical to OpenPlay progressive passes.
- “Pressing” is not measured by the player reports. Tackles, interceptions, recoveries, and final-third regains are action counts, not press attempts, press success, counter-pressing, or high turnovers.
- No score or arbitrary suitability grade is calculated. A statistical signal is called a **strength** only in the narrow sense that it aligns with a role requirement; absent fields remain **unknown**, never weaknesses.
- Minutes are a sample-size warning, not a performance threshold. The dataset contains 24 player-season reports, not a reconciled match log, and does not provide complete position-by-match exposure.
- Age is the FotMob report's age-at-snapshot field (24/24 populated). Age bands and the simple 2028/29 age projection are planning prompts, not decline curves or player-life-span forecasts.
- Minutes are reported through player report snapshots and are not matched to a verified per-player availability/opportunity denominator. A 900-minute reference is used only to describe observed usage relative to the highest report total; it is not a minutes-available or fitness percentage.
- “Reliability” is split into observed participation and availability. Starts/apps/minutes describe observed use; injury, selection, suspension, recovery, and contract status are not in the source. No cause is assigned to low minutes.
- Physical metrics are not used to infer acceleration, repeat-sprint capacity, or recovery speed. OCR unit/value issues are identified below.

### Source and population reconciliation

1. The 24 2026/27 Premier League rows in `data/derived/fotmob_pdf/player_season_stats.csv` each have positive headline minutes; report snapshots are from 2026-11-09 and the latest visible match card is 2026-11-07. They are not player-match records.
2. The PDF dataset README explicitly states that this is the supplied report population, not a verified complete Tottenham squad census. Team identity is not stored in the CSV; the prior audit inferred Tottenham association using cached FPL identity mapping and visible match cards.
3. The pre-existing [TOTTENHAM_PLAYER_ROLE_EVALUATIONS.md](./TOTTENHAM_PLAYER_ROLE_EVALUATIONS.md) instead reports a 41-entry FPL roster snapshot, 26 with minutes in nine completed fixtures, and flags FPL reuse rights as unresolved. It is stale/different in scope from the user-defined 24-player FotMob cohort and is not used as a quantitative source here.
4. The FotMob team HTML is a leaderboard-style season snapshot with no reliable fixture cutoff per metric. It is contextual only and is not combined with E0 totals.
5. The E0 file contains nine Tottenham fixtures through 2026-10-31. Its totals are 10 goals for, 10 against, 148 shots, 40 shots on target, 11.63 xG, and 10.05 xG against.

**Existing-report discrepancies retained rather than silently reconciled:** the earlier squad-gap report says the nine E0 matches run through 2026-11-02, but the latest Tottenham date in the CSV is 2026-10-31. The player-role report's completed-fixture sums give Kinsky 810 minutes and Van Hecke 810, while the FotMob reports show 900 each; it gives Tonali 787 versus 879 in the FotMob report. The PDF integration report's separate FPL crosswalk table gives yet another set (including Tonali 877). These appear to use different cutoff/fixture inclusion rules (the FPL cache contains an unfinished 2026-11-07 fixture), but the discrepancy is not resolved here; FPL minutes are not combined with the FotMob values. The previous squad-gap report also gave three clean sheets, while recalculating the raw nine E0 rows yields four; this assessment uses the raw rows.

## Role-by-role squad assessment

### 1. Goalkeeper

**Cohort candidate:** Antonin Kinsky (900 minutes; 10 appearances). No second goalkeeper appears in the requested 24 reports.

- **Evidence aligned with the role:** The report includes 225 successful passes (22.5/90), 7 sweeper actions (0.7/90), and 9 high claims (0.9/90). It records a 70.1% pass completion and 31.3% accurate long-ball figure.
- **Concern to investigate:** the same report records 66.7% save percentage and -1.91 goals prevented. These deserve review against shots faced, shot quality, keeper workload, and the FotMob calculation, none of which is resolved by the report. The pass-completion and long-ball figures are not split by pass type, pressure, intended target, or second-ball outcome.
- **Assessment:** Kinsky has the only meaningful goalkeeper sample in this cohort, but neither a keeper comparison nor his ability to enable pressured build-up is established. Goalkeeper depth is a conditional recruitment question if the 24 names are the complete eligible roster.

### 2. Centre-back

**Cohort candidates:** Jan Paul van Hecke, Micky van de Ven, Marcos Senesi, Tosin Adarabioyo, and Ben Davies. Van Hecke (900 minutes) and Van de Ven (736) have the most informative samples; Senesi has 179, Tosin 76, and Davies 22.

- **Most encouraging build-up evidence:** Van Hecke reports 91.2% successful passes, 60.3% accurate long balls, and 202 FotMob-labelled line-breaking passes (20.20/90). Van de Ven reports 95.9% successful passes, 76.9% accurate long balls, and 105 line-breaking passes (12.84/90). Their sample sizes are materially larger than those of the other listed centre-backs.
- **Defensive evidence:** Van Hecke records 1.60 tackles, 1.00 interception, 3.50 recoveries, and 63.5% aerial-duel success per report/percentage fields. Van de Ven records 0.86 tackles, 0.37 interceptions, 3.55 recoveries, and 64.5% aerial-duel success. These are not possession-adjusted, and attempts/locations/role are missing.
- **Limited-sample alternatives:** Senesi's 16.09 line-breaking passes/90, 60% duels won, and 50% aerial-duel success are based on only 179 minutes. Tosin's 92% pass completion, 20.13 line-breaking passes/90, 83.3% duels won, and 77.8% aerial-duel success are based on 76 minutes. Their per-90 rates and percentages are especially volatile. Davies has 22 minutes and no available role-specific passing/defensive metrics.
- **Assessment:** The sample contains two centre-backs with substantial passing/progression observations and three additional source-listed options. This is a relative strength in the available evidence, not proof of sufficient availability, high-line defending, recovery decisions, or a full-squad depth surplus. No centre-back recruitment need is confirmed.

### 3. Fullback / wingback

**Cohort candidates:** Andrew Robertson (668 minutes), Archie Gray (715), Pedro Porro (334), Destiny Udogie (174), Micky van de Ven (736; also listed at left-back), and Ben Davies (22; also listed at left-back).

- Robertson has 85.8% successful passes, 104 line-breaking passes (14.01/90), 1.45 xA (0.20/90), two assists, 18 opposition-box touches (2.43/90), and 56% duels won. This supports a source-measured progression/creation signal, but not a specific overlap, underlap, or inverted assignment.
- Gray is listed at defensive midfield, right-back, right wing-back, and central midfield. He records 89.4% pass completion, 73 line-breaking passes (9.19/90), 1.64 tackles, 1.26 interceptions, and 3.65 recoveries per 90. His source also shows 1.13 times dribbled past per 90. This is a useful multi-position profile to review, not evidence that he can perform both fullback and pivot duties equally well.
- Porro's 334 minutes show 74.8% successful passes, 24.2% accurate long balls, 38.5% duels won, 1.35 times dribbled past per 90, 3.77 opposition-box touches/90, and 0.15 xG/90. These are possible ball-security/defensive-duel concerns for a fullback role, but the report lacks attempt counts, difficulty, match assignment, and video context. Do not equate 74.8% completion across all passes with poor pressured build-up.
- Udogie's 174 minutes include 89% pass completion, 15.52 line-breaking passes/90, 0.15 xA/90, and 85.7% aerial-duel success, but the sample is short and attempts are not shown. Van de Ven and Davies' possible fullback cover is inferred from secondary position labels only.
- **Assessment:** the cohort has several possible fullback options and a plausible left-side/versatile base. The right-side two-way profile is a potential question, driven principally by Porro's sample metrics, not a confirmed weakness. Review role assignments, 1v1 defending, receiving under pressure, and recovery after advancing.

### 4. Defensive midfielder / No. 6

**Source-listed candidates:** Tonali, Gray, Mateus Fernandes, Rodrigo Bentancur, Conor Gallagher, and Lucas Bergvall. Listing means position compatibility only; the actual pivot structure is not in this data.

- Tonali (879 minutes) reports 89.1% pass completion, 115 line-breaking passes (11.77/90), 2.35 tackles, 0.92 interceptions, and 4.61 recoveries/90. He has 1.34 xA (0.14/90) and 55.6% duels won. These combine progression and defensive activity in the largest midfielder sample.
- Fernandes (515 minutes) reports 92.1% pass completion, 79 line-breaking passes (13.81/90), 2.97 tackles, 6.12 recoveries/90, and 0.96 xA (0.17/90). This is one of the clearest balanced statistical profiles for progression and defensive activity in the cohort. His pressure resistance is not observed.
- Gray has 9.19 line-breaking passes, 1.64 tackles, 1.26 interceptions, and 3.65 recoveries/90 across 715 minutes, plus secondary right-back/wing-back roles. The 1.13 dribbled-past rate merits video review if he is deployed centrally or wide in defensive transition.
- Bentancur (409 minutes) records 89.5% pass completion, 9.46 line-breaking passes, 3.96 tackles, 1.32 interceptions, and 5.72 recoveries/90. His source-listed defensive-midfielder/central-midfielder/attacking-midfielder versatility is notable, but the exact position and coverage assignment are unknown.
- Gallagher (317 minutes) records 86.3% pass completion, 8.52 line-breaking passes, 1.42 interceptions, 6.53 recoveries, and 1.14 final-third regains/90. His 1.42 xG/90 is a small-sample attacking signal, not a stable scoring expectation.
- Bergvall (144 minutes) has 86.5% passing, 6.25 line-breaking passes, 1.88 interceptions, 6.25 recoveries, and 0.18 xA/90. This is too little exposure to infer reliability or role fit.
- **Assessment:** The cohort offers several plausible 6/8 candidates, with the strongest measured balance from Tonali and Fernandes and useful defensive-action evidence from Bentancur and Gray. There is no direct measure of receiving under pressure, progressive carries, screening, rest defence, or counter-press cover. Treat the pivot as a promising candidate pool with a large tactical evidence gap—not as a proven strength or a recruitment shortage.

### 5. Central midfielder / No. 8

The main options overlap with the No. 6 group; Tonali and Fernandes have the strongest medium-to-high-minute progression evidence. Bentancur offers the most reported defensive-action volume per 90 in this group (15.62 defensive contributions/90, a broad provider count) but on 409 minutes. Gray supplies possible right-side coverage. Bergvall's line-breaking and recovery counts are promising observations on 144 minutes. The team has numerical role versatility in the 24 reports, but no measures of half-turn reception, progressive carrying, box-arrival timing, or whether the pivot remains protected when an No. 8 advances.

**Assessment:** Midfield is one of the stronger statistical areas of the cohort, especially for pass completion, provider-labelled progression, tackles, and recoveries. It is not possible to determine whether the unit has a stable double pivot, how it behaves under pressure, or if the same players are being asked to cover conflicting responsibilities.

### 6. Attacking midfielder / No. 10

**Source-listed candidates:** Omar Marmoush, Mateus Fernandes, Bentancur, Gallagher, James Maddison, and Bergvall.

- Marmoush (659 minutes) has 0.96 chances created/90, 3.96 line-breaking passes/90, 3.41 box touches/90, and 1.09 final-third regains/90. His source position also lists striker and left winger; the report does not show between-line reception or the movement that connects the nine and 10.
- Fernandes has 13.81 line-breaking passes and 0.17 xA/90 across 515 minutes; his source lists defensive, central, attacking-midfield, and left-wing positions. This supports creation/connection potential, not a confirmed No. 10 deployment.
- Gallagher's 0.40 xG/90 and 1.14 final-third regains/90 across 317 minutes suggest box arrival and regain activity, while his 0.28 chances-created/90 is modest in this sample. The data cannot determine whether he screens an opposing pivot or presses on a trigger.
- Maddison has 195 minutes, 87.1% pass completion, 16.62 line-breaking passes/90, and 0.46 chances created/90. His xA is 0.11 total (0.05/90). His non-penalty xG is corrupted in the CSV and excluded (see data-quality section). None of these short-run stats establishes his availability, between-lines access, or current responsibility.
- Bentancur and Bergvall are listed as possible advanced midfielders but have stronger positional evidence for deeper/central roles. Their secondary-position labels are not deployment evidence.
- **Assessment:** several players offer candidate creation/connection signals, but the 10 is the least directly measured attacking role: no between-lines receptions, final-third pass locations, shot-creating sequences, or pressing screens are available. It is an evidence gap, not an established shortage.

### 7. Winger / inside forward

**Source-listed candidates:** Kudus, Savio, Tel, Marmoush, Fernandes, and Richarlison.

- Kudus (538 minutes) has 24 successful dribbles (4.01/90) at a source-reported 58.5%, 10 chances created (1.67/90), three big chances created (0.50/90), 0.86 xA (0.14/90), and 34 opposition-box touches (5.69/90). This is the strongest 1v1/creation combination in the larger winger samples. He also has 20 dispossessions (3.35/90), an important turnover-cost signal to inspect alongside the take-on attempts and situations.
- Savio (331 minutes) reports 18 successful dribbles (4.89/90) at 52.9%, 0.95 xA (0.26/90), three big chances created (0.82/90), 35 box touches (9.52/90), and 6 final-third regains (1.63/90). These are promising chance-creation/box-involvement numbers but remain a short sample. The regain count is not pressing success.
- Tel (482 minutes) records 10 chances created (1.87/90), 47 box touches (8.78/90), 0.64 xG (0.12/90), and 0.53 xA (0.10/90). The report gives 54.1% successful dribbles and 35.2% duels won, with attempts absent; it also records 19 dispossessions (3.55/90). These observations merit video review of ball security and physical contests, not a definitive weakness label.
- Marmoush can play wide according to his report, with 0.96 chances created and 3.41 box touches/90. Kudus and Savio are listed on both flanks; Tel and Marmoush also have central/attacking-midfield labels. These secondary positions suggest flexibility but not proven two-sided or half-space performance.
- Richarlison has only 68 minutes and three of ten role signals reported; no winger conclusion is possible.
- **Assessment:** the winger group has the clearest attacking 1v1 and creation signals in Kudus and Savio, with Tel's box involvement and chance creation a complementary profile. Depth looks promising within the requested 24, but role-specific sample sizes are mostly under 600 minutes and there is no evidence about off-ball pressing, width, or counter-pressing.

### 8. Striker

**Source-listed candidates:** Dominic Solanke, Marmoush, Tel, and Richarlison.

- Solanke (490 minutes) has 1.91 xG (0.35/90), one goal (0.18/90), 31 opposition-box touches (5.69/90), and 0.14 xA (0.03/90). He records 84.2% successful passes and 28.6% aerial-duel success. The xG/goal difference is descriptive in a short sample; the aerial percentage has no attempt count, and link-up quality is not measured.
- Marmoush (659 minutes) has 1.05 xG (0.14/90), one goal, 0.96 chances created/90, 3.41 box touches/90, and 1.09 final-third regains/90. His 38.5% duels-won and 23.1% aerial-duel percentages may be areas to inspect, but without attempt count/role context they cannot establish a hold-up weakness. The report lists him as striker, attacking midfielder, and left winger.
- Tel is also listed as a striker but has mostly winger-type observations in 482 minutes: 8.78 box touches and 1.87 chances created/90; xG is 0.12/90. His duels-won percentage is 35.2%. Review whether he can link or contest central service before treating him as a second No. 9.
- Richarlison has only 68 minutes and cannot be evaluated against striker requirements from this sample.
- **Assessment:** The reports do not establish central-striker deployment or a connective profile for either player. Neither measures lay-offs, back-to-goal retention, progressive passes received, pinning, or front-line press triggers. The user reports concerns about Marmoush's hold-up, linking, box presence, aerial contests and physicality; these observations are not independently verified and should be tested through structured video review. A different No. 9 profile is an investigation, not a confirmed recruitment need.

## Individual player strengths and limitations

The following summarizes every player in the requested 24-player cohort. Role labels are the FotMob report's primary/secondary positions interpreted through the existing role profiles, not observed match assignments.

| Player | Most relevant candidate role(s) | Quantitative evidence and sample | Limitation / assessment |
|---|---|---|---|
| **Antonin Kinsky** | Goalkeeper | 900 min, 10 apps; 70.1% pass completion; 31.3% long-ball accuracy; 66.7% saves; -1.91 goals prevented; 7 sweeper actions. | Worth reviewing distribution and shot-stopping evidence. No shots-faced/quality, pass-pressure, target, or second-ball context; only keeper in cohort. |
| **Jan Paul van Hecke** | Centre-back | 900 min, 10 starts; 91.2% passing; 60.3% long-ball accuracy; 20.20 line-breaking passes/90; 1.60 tackles, 1.00 interceptions, 3.50 recoveries/90; 63.5% aerial success. | Strongest broad build-up evidence in the CB sample. Line-breaking definition/attempts and defensive opportunities are unknown; pressure resistance is unmeasured. |
| **Sandro Tonali** | No. 6 / No. 8 | 879 min; 89.1% passing; 11.77 line-breaking passes/90; 2.35 tackles, 0.92 interceptions, 4.61 recoveries/90; 0.14 xA/90; 55.6% duels won. | Strongest sustained midfield all-round evidence. No pressured receptions, carries, screening, or confirmed pivot role; 14 dispossessions (1.43/90) need context. |
| **Micky van de Ven** | Centre-back; possible left-back cover | 736 min; 95.9% passing; 76.9% long-ball accuracy; 12.84 line-breaking passes/90; 64.5% aerial success. | Strong completion/progression indicators. No press, carrying, high-line recovery, or role-location data. OCR running-distance value is implausible and excluded. |
| **Archie Gray** | No. 6 / No. 8; right-back / wingback | 715 min; 89.4% passing; 9.19 line-breaking passes/90; 1.64 tackles, 1.26 interceptions, 3.65 recoveries/90; listed at DM, RB, RWB, CM. | Useful evidenced versatility candidate. Dribbled-past 1.13/90 is a review cue, not proof of defensive weakness. No role-specific or pressure context. |
| **Andrew Robertson** | Left fullback / wingback | 668 min; 85.8% passing; 14.01 line-breaking passes/90; 2 assists; 0.20 xA/90; 2.43 box touches/90; 56% duels won. | Best sustained fullback creation/progression signal. No defensive-lane assignment, crossing quality, overlap timing, or recovery context. |
| **Omar Marmoush** | Striker; No. 10; left winger | 659 min; 0.14 xG/90; 0.96 chances created, 3.41 box touches, 1.09 final-third regains/90; 38.5% duels won, 23.1% aerial success. | Valuable positional flexibility and involvement. Low duel percentages merit video/context, but attempts are missing; not evidence of failed link-up or pressing. |
| **Mohammed Kudus** | Right winger / inside forward | 538 min; 4.01 successful dribbles/90 at 58.5%; 1.67 chances created, 0.50 big chances created, 0.14 xA, 5.69 box touches/90. | Strongest measured 1v1/creation mix. Dispossessed 3.35/90 suggests turnover cost to review; no attempts, lane, pressure, or pressing assignment. |
| **Mateus Fernandes** | No. 8; No. 6; No. 10; possible left winger | 515 min; 92.1% passing; 13.81 line-breaking passes/90; 2.97 tackles, 6.12 recoveries/90; 0.17 xA/90; 0.70 final-third regains/90. | One of the strongest progression-plus-defensive-action profiles; source lists four possible roles. No pressure resistance, role exposure, or proof he can cover all listed functions. |
| **Dominic Solanke** | Striker | 490 min; 1.91 xG (0.35/90), one goal; 5.69 box touches/90; 84.2% passing; 28.6% aerial success. | Sustained central threat/box presence; one goal versus 1.91 xG is too small to call a finishing issue. Aerial/link-up figures need attempts and video. |
| **Mathys Tel** | Left winger / inside forward; striker | 482 min; 1.87 chances created and 8.78 box touches/90; 0.12 xG and 0.10 xA/90; 54.1% dribble success; 35.2% duels won; 3.55 dispossessions/90. | Strong box involvement/creation signal for a wide/forward option. Ball security and duels merit review; not enough to establish physical/tactical limitations. |
| **Rodrigo Bentancur** | No. 6 / No. 8; possible No. 10 | 409 min; 89.5% passing; 9.46 line-breaking passes/90; 3.96 tackles, 1.32 interceptions, 5.72 recoveries/90; 15.62 broad defensive contributions/90. | Substantial defensive-action volume and source-listed versatility. Mid-sample; “defensive contributions” is broad, not a quality measure; pressure, screen, and exact role unknown. |
| **Pedro Porro** | Right fullback / wide midfielder | 334 min; 74.8% passing; 24.2% long-ball accuracy; 38.5% duels won; 1.35 dribbled-past/90; 3.77 box touches/90; 0.15 xG/90. | Potential right-side ball-security/defensive-duel concern worth checking. Short sample, no attempt/pass difficulty or assignment; cannot diagnose a persistent weakness. |
| **Savio** | Right/left winger / inside forward | 331 min; 4.89 successful dribbles/90 at 52.9%; 0.26 xA, 0.82 big chances created, 9.52 box touches, and 1.63 final-third regains/90. | Strong creation/box-involvement signal, but sample is short. Regains are not pressing actions; no lane or chance-sequence evidence. |
| **Conor Gallagher** | No. 8 / No. 10; possible No. 6 | 317 min; 86.3% passing; 8.52 line-breaking passes/90; 1.42 interceptions, 6.53 recoveries, 1.14 final-third regains, and 0.40 xG/90. | Action/recovery and box-arrival indicators, but xG rate is volatile and creation is limited in this report. Final-third regains do not establish pressing. |
| **James Maddison** | No. 10 | 195 min; 87.1% passing; 16.62 line-breaking passes/90; 0.46 chances created/90; 0.11 xA total. | Very short sample. Non-penalty xG is malformed (`015` parsed as `15`, while xG is `0.15`) and is excluded. No reliable conclusion on his attacking threat, availability, or role. |
| **Marcos Senesi** | Centre-back | 179 min; 88.5% passing; 16.09 line-breaking passes/90; 60% duels won; 50% aerial success; 3.02 tackles/90. | Potentially useful passing/duel indicators but too little playing time and unknown attempts/role context for a stable comparison. |
| **Destiny Udogie** | Left fullback / wingback | 174 min; 89% passing; 15.52 line-breaking passes/90; 0.15 xA/90; 50% duels won; 85.7% aerial success. | Positive progression indicators in a very small sample. Aerial success denominator may be tiny; no overlap/inversion/recovery evidence. |
| **Lucas Bergvall** | No. 8 / No. 6 / No. 10 | 144 min; 86.5% passing; 6.25 line-breaking passes, 1.88 interceptions, 6.25 recoveries, and 0.18 xA/90. | Early evidence of involvement only; rates are unstable on 144 minutes. Source-listed versatility is not verified role competence. |
| **Tosin Adarabioyo** | Centre-back | 76 min; 92% passing; 20.13 line-breaking passes/90; 83.3% duels won; 77.8% aerial success. | Numerically promising but extremely small sample; no inference about role readiness, high-line defending, or sustainable per-90 output. |
| **Richarlison** | Striker / left winger | 68 min; 88.9% pass completion; 50% successful dribbles; 18.2% duels won. | Too little exposure and only 3 of 10 striker signals reported. Percentages lack attempt counts; assessment incomplete. |
| **Dejan Kulusevski** | Role undetermined from report | 42 min; report contains only zero goals and assists among the selected observations. | “Midfielder” primary position is too broad and no secondary role or useful role-specific metrics are reported. Do not infer a winger/No. 10 role from this file. |
| **Ben Davies** | Centre-back / left-back | 22 min; one reported goal; no role-specific metric observations. | The goal rate would be meaningless at this sample. No inference about his ability or depth contribution. |
| **Mykhaylo Mudryk** | Role undetermined from report | 16 min; no reported goals in the headline sample. | “Forward” is too broad; no secondary position or substantive role metrics. Assessment incomplete. |

## Age, minutes, reliability, and long-term sustainability by player

### Cohort age and observed participation

The report snapshot age is not a biological-age or performance assessment. The simple “age in 2028/29” column adds two to three years to the reported age to illustrate the planning horizon; exact birthdays, contract terms, and future seasons are not modeled.

For sample context only, observed-minute bands are defined as: **high observed use** ≥700; **moderate observed use** 400–699; **limited observed use** 200–399; **very limited observed use** <200. These are descriptive bins, not reliability or quality thresholds. The 900-minute reference is the highest individual report total and is not a verified minutes-available denominator.

| Player | Report age | Approx. age in 2028/29 | Report minutes | Apps | Starts | Observed-use band |
|---|---:|---:|---:|---:|---:|---|
| Antonin Kinsky | 23 | 25–26 | 900 | 10 | Not reported | High |
| Jan Paul van Hecke | 26 | 28–29 | 900 | 10 | 10 | High |
| Sandro Tonali | 26 | 28–29 | 879 | 10 | 10 | High |
| Micky van de Ven | 25 | 27–28 | 736 | 9 | 8 | High |
| Archie Gray | 20 | 22–23 | 715 | 9 | 8 | High |
| Andrew Robertson | 32 | 34–35 | 668 | 9 | 8 | Moderate |
| Omar Marmoush | 27 | 29–30 | 659 | 9 | 8 | Moderate |
| Mohammed Kudus | 26 | 28–29 | 538 | 9 | 5 | Moderate |
| Mateus Fernandes | 22 | 24–25 | 515 | 10 | 6 | Moderate |
| Dominic Solanke | 29 | 31–32 | 490 | 10 | 5 | Moderate |
| Mathys Tel | 21 | 23–24 | 482 | 8 | 6 | Moderate |
| Rodrigo Bentancur | 29 | 31–32 | 409 | 7 | Not reported | Moderate |
| Pedro Porro | 27 | 29–30 | 334 | Not reported | Not reported | Limited |
| Savio | 22 | 24–25 | 331 | Not reported | Not reported | Limited |
| Conor Gallagher | 26 | 28–29 | 317 | 8 | 3 | Limited |
| James Maddison | 29 | 31–32 | 195 | Not reported | 2 | Very limited |
| Marcos Senesi | 29 | 31–32 | 179 | 2 | 2 | Very limited |
| Destiny Udogie | 23 | 25–26 | 174 | 5 | 2 | Very limited |
| Lucas Bergvall | 20 | 22–23 | 144 | Not reported | 2 | Very limited |
| Tosin Adarabioyo | 29 | 31–32 | 76 | 2 | 1 | Very limited |
| Richarlison | 29 | 31–32 | 68 | 1 | 1 | Very limited |
| Dejan Kulusevski | 26 | 28–29 | 42 | Not reported | 0 | Very limited |
| Ben Davies | 33 | 35–36 | 22 | 2 | 0 | Very limited |
| Mykhaylo Mudryk | 25 | 27–28 | 16 | 1 | 0 | Very limited |

The cohort mean age is **26.0**, median **26**. Seven players are 23 or younger (Kinsky, Gray, Fernandes, Tel, Savio, Udogie, Bergvall); nine are 24–28; eight are 29 or older (Robertson, Solanke, Bentancur, Maddison, Senesi, Tosin, Richarlison, Davies).

All 24 reports contain positive minutes, but that does **not** make all players reliable options. Only 12 reach 400 minutes in this snapshot; nine are below 200. This means the evidence base is concentrated: Kinsky, Van Hecke, Tonali, Van de Ven, and Gray are the only players above 700 minutes, while many likely rotation/cover/development roles cannot be judged from the available sample. Reported appearances and starts also contain OCR blanks, so the missing values are not interpreted as zero.

### Player-by-player career-stage and reliability interpretation

The “long-term” column describes succession-planning risk over two to three seasons, **not** a prediction that a player will decline or remain fit. Current role fit is based on the role analysis above; career stage does not upgrade or downgrade a player’s present statistical evidence.

| Player | Current role-fit read | Observed participation / reliability evidence | Alternative use and 2–3 year outlook |
|---|---|---|---|
| **Antonin Kinsky** | Goalkeeper sample is substantial; reported passing/shot-stopping figures need contextual validation before calling him a dependable first choice. | 900 min / 10 apps: highest cohort reference. This establishes current use, not injury-free availability or sustained-season reliability. | Age 23 gives a development horizon. No second keeper appears in the cohort; no internal succession/cover can be identified. |
| **Jan Paul van Hecke** | Most complete high-minute CB passing sample; potential build-up anchor, with press resistance still unproven. | 900 min / 10 apps and 10 reported starts: strong short-snapshot continuity. | Age 26→28–29: prime-age planning horizon. No clear alternate role in report; retain as CB succession core subject to video validation. |
| **Sandro Tonali** | Strongest sustained midfield blend of line-breaking passes, passing security, tackles, and recoveries; promising 6/8 candidate. | 879 min / 10 apps, 10 starts. Meaningful sample of present use; not a durability guarantee. | Age 26→28–29; listed DM/CM. Midfield succession appears less urgent than specialist defensive roles if younger candidates develop. |
| **Micky van de Ven** | Strong passing/long-ball data and possible high-line CB profile; exact recovery defending and press resistance are not measured. | 736 min / 9 apps, 8 starts; high observed use. | Age 25→27–28; report also lists LB/CB. CB succession core; left-back cover remains an unverified secondary option. |
| **Archie Gray** | Promising midfield defensive/progression indicators but no single verified tactical assignment. | 715 min / 9 apps, 8 starts: high use across the snapshot. | Age 20→22–23; source lists DM/CM/RB/RWB. The clearest young multi-role succession candidate, but role specialization and tactical level under pressure need video. |
| **Andrew Robertson** | Strongest experienced fullback progression/creation sample; current contribution is evidenced, while recovery/overlap demands are not. | 668 min / 9 apps, 8 starts: substantial current use. No availability cause for the unplayed minutes is known. | Age 32→34–35. High-intensity fullback workload warrants proactive planning, not presumed decline. Udogie (23, 174 min) is a possible successor but has not yet demonstrated sustained role minutes. |
| **Omar Marmoush** | Useful multi-role attacking involvement and chance creation; aerial/duel and central link fit remain uncertain. | 659 min / 9 apps, 8 starts: one of the larger attacking samples. | Age 27→29–30; report lists striker/10/LW. Provides potential cover across roles; not a direct succession answer for a specialist No. 9 without role video. |
| **Mohammed Kudus** | Strong 1v1 and creation signals, with turnovers requiring context; among the strongest wide-role candidates. | 538 min / 9 apps, 5 starts: meaningful involvement but fewer starts than apps. Rotation, tactical substitution, selection, and availability cannot be distinguished. | Age 26→28–29; listed RW/RM. Peak-age horizon and multi-lane utility; no age-driven succession concern in the next cycle. |
| **Mateus Fernandes** | Particularly promising progression-plus-defensive-action data across the available sample; plausible 6/8/10 connector. | 515 min / 10 apps, 6 starts: regular appearances but not an established full-match role from this evidence. | Age 22→24–25; source lists CM/DM/AM/LW. Strong succession-development possibility for midfield, but breadth of position labels is not proof of four-role readiness. |
| **Dominic Solanke** | Best sustained central xG/box-presence evidence; hold-up and duel contribution need video/attempt data. | 490 min / 10 apps, 5 starts: regular involvement, with half the reported appearances starts. No cause is known. | Age 29→31–32. Still a current option; plan for future striker competition/cover rather than assuming immediate decline. No equally evidenced younger central striker is established; Tel/Marmoush roles need checking. |
| **Mathys Tel** | Wide creation and box presence are promising; dribble/duel percentages and turnover cost need context. | 482 min / 8 apps, 6 starts: meaningful but partial sample. | Age 21→23–24; listed LW/LM/ST. A potential long-term attacking successor, particularly wide; central striker capacity is unproven. |
| **Rodrigo Bentancur** | High defensive-action volume and a broad source-listed midfield role set; pressure-proof build-up is unknown. | 409 min / 7 apps; starts not reported. This is moderate observed use, not a basis for diagnosing fitness or selection. | Age 29→31–32; listed DM/CM/AM. Midfield cover adds flexibility; youth depth (Gray, Fernandes, Bergvall) exists but is not yet a verified replacement at his exact role. |
| **Pedro Porro** | Reported passing/duel indicators raise a right-sided role question; attacking box involvement is present. | 334 min; apps/starts unreported. The reason for this minute total cannot be inferred. | Age 27→29–30; RB/RM label. Age is not an immediate succession issue, but functional competition/depth is a nearer question. Gray is younger possible cover, not a proven like-for-like replacement. |
| **Savio** | Strong short-sample take-on, xA, and box-touch signals; pressing/defensive contribution remains unknown. | 331 min; apps/starts unreported. Limited opportunity evidence, cause unknown. | Age 22→24–25; listed on both wings. Good age for development; longevity/role reliability is not yet demonstrated. |
| **Conor Gallagher** | Recovery/interception/final-third regain activity and xG are visible; press-screen responsibility and creation are not established. | 317 min / 8 apps, 3 starts: substitute/rotation use is possible but not established as the cause. | Age 26→28–29; listed AM/DM/CM. Flexible cover, but no unique role-level succession conclusion from this sample. |
| **James Maddison** | No. 10 is the natural report role; the line-breaking/chance data is suggestive but based on 195 min, with npxG corrupted. | 195 min; apps unreported, 2 starts. Neither availability nor reasons for limited minutes can be inferred. | Age 29→31–32. Plan a medium-term creative succession pathway, with Fernandes/Bergvall/Marmoush possible candidates only after actual No. 10 film and adequate minutes. |
| **Marcos Senesi** | CB passing and duel rates look promising but are too sample-sensitive to establish role quality. | 179 min / 2 apps / 2 starts. Small sample; no explanation for its size. | Age 29→31–32. Experienced cover in cohort, but not a proven high-minute succession solution; younger CB cover is not clear in these 24. |
| **Destiny Udogie** | Progression indicators are positive; fullback rotation, defending and physical sustainability are not resolved. | 174 min / 5 apps / 2 starts: involvement exists but sample is very limited. | Age 23→25–26. Main younger left-back succession candidate; needs sustained match exposure and video assessment before being counted as established cover. |
| **Lucas Bergvall** | Central/defensive/attacking midfield labels and early passing/defensive metrics give development clues, not a stable role profile. | 144 min; apps unreported, 2 starts. Very limited exposure. | Age 20→22–23. Long runway for midfield development; no reason to infer readiness or inadequacy from current minutes. |
| **Tosin Adarabioyo** | Passing and duel percentages are numerically positive but very sample-sensitive. | 76 min / 2 apps / 1 start. Cannot assess season reliability. | Age 29→31–32. Potential short-term CB cover only if role ability is verified; not a long-term youth succession option. |
| **Richarlison** | Striker/left-wing labels; 68-minute sample and sparse signals do not establish suitability. | 68 min / 1 app / 1 start. No cause for low minutes is recorded. | Age 29→31–32. Central/wide cover is possible by source label, not evidence. Plan alternatives conditionally, without attributing availability issues. |
| **Dejan Kulusevski** | Role cannot be assigned from the broad “Midfielder” label and two reported output fields. | 42 min; apps unreported, 0 starts. No conclusion on current contribution or availability. | Age 26→28–29. Career stage is not a concern from age alone; role identity and profile need current match evidence before succession decisions. |
| **Ben Davies** | CB/LB source labels but no role-specific metric evidence. | 22 min / 2 apps / 0 starts. This is insufficient to evaluate current level or reliability. | Age 33→35–36. Because he is one of two older left-side labels, succession planning is prudent; it does not mean he has declined. |
| **Mykhaylo Mudryk** | “Forward” is too broad for a tactical role; substantive metrics are absent. | 16 min / 1 app / 0 starts. Inadequate sample; reason unknown. | Age 25→27–28. Age creates no immediate succession concern; first establish actual role, contribution, and expected squad status. |

### What “reliable” can and cannot mean here

- **Evidence of current selection/use:** Kinsky, Van Hecke, Tonali, Van de Ven, Gray, Robertson, and Marmoush have 659–900 report minutes; the first five exceed 700. They are the most tested players **in this report sample**, not necessarily first-choice or the most reliable over a full season.
- **Meaningful involvement but incomplete role sample:** Kudus, Fernandes, Solanke, Tel, and Bentancur have 400–538 minutes. This supports descriptive evaluation, but not a full-season availability estimate.
- **Limited or very limited evidence:** 12 players are below 400 minutes, including nine below 200. Low minutes may reflect rotation, competition, selection, tactical fit, injury, suspension, or other reasons; the dataset cannot distinguish these causes.
- **No availability history:** there are no injury dates, missed-match reasons, training availability, start/finish patterns by fixture, or contract status. It is not possible to say which players are “difficult to rely on” for a season based on this evidence.

## Positional depth chart and succession planning

The ordering below is by **reported minutes among source-position candidates only**. It is not a first-choice lineup. “Backup quality” and “drop-off” require role-adjusted player comparisons and cannot be calculated from this report set. Player counts overlap; a multi-position player is never counted as a separate person in the total squad.

| De Zerbi role | Cohort candidates ordered by reported minutes (age) | Current depth / quality interpretation | Younger succession path and risk |
|---|---|---|---|
| Goalkeeper | Kinsky 900 (23) | One report candidate; no internal backup can be identified in the 24-player 2026/27 cohort. Tactical and shot-stopping evidence mixed/incomplete. | No second keeper or younger successor appears in this cohort. **Conditional one-absence exposure** if 24 is a closed squad; confirm actual roster and backup arrangements. |
| Centre-back | Van Hecke 900 (26); Van de Ven 736 (25); Senesi 179 (29); Tosin 76 (29); Davies 22 (33) | Two well-sampled candidates plus three alternatives whose role quality is not established by minutes. No measured drop-off comparison. | No CB-primary player under 24 in the report subset. Gray is a versatile DM/RB, not verified CB cover. Medium-term succession is a planning question, not an immediate shortage finding. |
| Fullback / wingback | Van de Ven 736 (25); Gray 715 (20); Robertson 668 (32); Porro 334 (27); Udogie 174 (23); Davies 22 (33) | The source-position fullback group is Robertson, Gray, Porro, Udogie, plus secondary-label Van de Ven/Davies. Reported minutes do not reveal lane/position use. | Left: Udogie is young succession potential behind Robertson but only 174 minutes. Right: Gray is young but listed DM/RB/RWB; Porro has 334 minutes and role-stat concerns. **Right-side succession/use is less clear.** |
| Defensive midfielder / No. 6 | Tonali 879 (26); Gray 715 (20); Fernandes 515 (22); Bentancur 409 (29); Gallagher 317 (26); Bergvall 144 (20) | Several plausible candidates; Tonali/Gray/Fernandes have the strongest minute evidence, while role fit under pressure/rest-defence is unmeasured. No reliable quality drop-off estimate. | Young cohort is encouraging on age. Succession potential exists in Gray, Fernandes, Bergvall; whether any can sustain the specific pivot role is unproven. |
| Central midfielder / No. 8 | Tonali 879 (26); Gray 715 (20); Fernandes 515 (22); Bentancur 409 (29); Gallagher 317 (26); Bergvall 144 (20) | Similar candidate pool to No. 6; six labels do not establish a balanced pair or suitable rotation. Tonali/Fernandes are the strongest measured progression/activity options. | Multiple 20–22-year-old candidates create a plausible medium-term path. Need role/rotation evidence before treating this as secure depth. |
| Attacking midfielder / No. 10 | Marmoush 659 (27); Fernandes 515 (22); Bentancur 409 (29); Gallagher 317 (26); Maddison 195 (29); Bergvall 144 (20) | Marmoush and Fernandes have evidence of involvement/creation; Maddison's sample is 195 minutes and npxG is corrupted. No between-lines data, so first choice and backup level are unknown. | Fernandes/Bergvall are young possibilities; neither is proven at No. 10. Maddison-to-successor planning is appropriate over the next 2–3 years, but not a confirmed immediate signing. |
| Winger / inside forward | Marmoush 659 (27); Kudus 538 (26); Fernandes 515 (22); Tel 482 (21); Savio 331 (22); Richarlison 68 (29) | Several candidates with strongest 1v1/creation measures from Kudus, Savio, and Tel; role continuity and off-ball/press work remain unknown. | Young wide options Tel/Savio and Fernandes give developmental runway; sustainability risk is more about role/usage and sample than age. |
| Striker | Marmoush 659 (27); Solanke 490 (29); Tel 482 (21); Richarlison 68 (29) | Solanke has clearest central xG/box sample; Marmoush offers a second profile; Tel's winger/striker label is not proof of No. 9 readiness. Backup tactical level cannot be established. | Tel is a possible young successor but central link/duel/press traits are unmeasured. Solanke/Richarlison are 31–32 in 2028/29; plan to test succession before that horizon without assuming decline. |

### Backup level and one-absence risk

- **Potential immediate structural vulnerability:** goalkeeper has only one candidate in the 24. If the cohort is complete, this is a genuine numerical cover question, regardless of Kinsky's individual ability. If the cohort is not the actual registered squad, the source cannot answer it.
- **Possible right-back exposure:** Porro is the only explicit right-back with 334 minutes; Gray's 715 minutes are reported against a mixed DM/RB/RWB position and do not establish how many were at right-back. This could be a one-role bottleneck, but lineups are needed to say so.
- **Left-side cover is present on paper, not proven:** Robertson, Udogie, and Davies have left-side labels. Udogie is the relevant younger succession candidate; his 174 minutes are insufficient to establish the level or reliability of cover.
- **Central-defensive cover:** five CB/CB-secondary names appear, but only Van Hecke and Van de Ven have high report minutes. If one is absent, whether Senesi/Tosin/Davies can maintain the same build-up/high-line level cannot be concluded from their short samples.
- **Striker rotation:** four players have striker labels; Solanke and Marmoush have the largest samples. The tactical compatibility of Tel/Richarlison as central alternatives is not established.
- For each of these roles, actual injury/absence data is missing. “One injury away” is therefore a depth scenario, not a claim that anyone has been injured or is expected to be unavailable.

## Sustainability assessment and staged priorities

### Immediate (current squad planning)

1. **Verify goalkeeper cover and the squad boundary.** Under the requested 24-player scenario, goalkeeper is the only role with a single listed candidate. This is the clearest *structural* depth question; the supplied dataset does not prove that no reserve goalkeeper exists outside the cohort. **Priority: high to verify; confidence: high in the cohort count, low in completeness.**
2. **Test right-back role coverage and Porro's numbers in context.** Porro is the only explicit RB report identity; Gray is listed RB/RWB but has no match-position minutes. The 334-minute Porro sample raises a review question, not a confirmed individual weakness. **Priority: medium; confidence: low.**
3. **Do not recruit solely because of low minutes.** The short snapshot cannot attribute minutes to injury, rotation, competition, selection, or tactical preference, and cannot distinguish low opportunity from low reliability. Obtain appearance-by-appearance participation and reason codes before using minutes as an availability signal. **Priority: high data/selection check; confidence: high.**

### Medium-term planning (next 2–3 seasons)

| Planning area | Evidence | Planning conclusion | Confidence |
|---|---|---|---|
| Left-back / left-sided defender | Robertson is 32 (34–35 in 2028/29); Davies is 33 (35–36); Udogie is 23 but has 174 minutes. Van de Ven is a secondary left-back label but primarily assessed as CB. | Develop or verify Udogie's ability to take a sustained role; retain a succession option for Robertson/Davies. It is not established that either is declining or that Udogie is not ready. | Medium on age/succession planning; low on readiness/performance |
| Centre-back | Van Hecke (26) and Van de Ven (25) have the strongest minute evidence; Senesi and Tosin are 29 with 179/76 minutes; Davies (33) is also listed CB. No under-24 CB-primary appears in this cohort. | The current high-minute pair has a favorable age horizon, but the next-wave CB role is unclear. Review younger internal cover and full roster before calling recruitment necessary. | Medium on cohort age/profile; low on actual depth |
| Striker | Solanke (29) and Richarlison (29) project to 31–32; Marmoush (27) to 29–30; Tel (21) to 23–24 but is primarily listed LW. Solanke has the clearest central-striker statistical sample. | Test Tel's central role and Marmoush's complementary role; identify a successor pathway before the horizon if neither is a sustainable central option. Age alone does not establish a current need. | Medium on age horizon; low on succession suitability |
| No. 10 / creative midfield | Maddison is 29 (31–32 in 2028/29), with only 195 minutes and an npxG OCR anomaly. Fernandes (22) and Bergvall (20) are younger but their No. 10 role level is not established. | Build succession evidence through role-specific minutes/video for younger midfielders; do not assume replacement readiness from age or position labels. | Medium on planning need; low on replacement readiness |
| Central/defensive midfield | Tonali is 26; Gray and Bergvall 20, Fernandes 22; Bentancur 29. Several candidates show relevant passing/action metrics, but pivot organization is not measured. | The age distribution gives plausible development runway; validate who can hold the pivot and who can progress before reducing recruitment priority. | Medium on age balance; low on tactical role coverage |
| Full squad workload sustainability | Age mean 26, with eight players aged 29+; reported minutes top out at 900 and physical OCR is inconsistent. | Age mix alone is not concerning evidence. No workload, injury, recovery, or repeat-sprint evidence supports a squad-wide sustainability diagnosis. | High confidence that current data is insufficient |

These are risk-monitoring areas, not predictions of decline. Players aged 29+ may remain highly effective; players aged 20–23 may not yet be role-ready. The report contains no contract/option data, so it cannot assess retention risk, contract timing, or whether succession players will remain at the club.

### Future recruitment watchlist (conditional, no targets)

If existing players are not role-ready after video, deployment, and development review, the medium-term order for recruitment investigation is:

1. **Left-side succession** for the Robertson/Davies age horizon, if Udogie or other internal options cannot sustain the role.
2. **CB succession** if no younger CB-primary option is available in the verified wider squad and the current alternatives do not maintain the build-up/high-line level.
3. **Central-striker succession** if Tel is not suited to the No. 9 role and Marmoush does not provide the required complementary profile.
4. **No. 10 succession** if Fernandes, Bergvall, or another internal candidate cannot provide the between-lines role as Maddison moves through his 31–32 age horizon.
5. **Right-back competition/cover** if Gray's actual RB/RWB minutes are low and Porro's role-specific review confirms an unresolved performance or depth issue.

These are not current transfer recommendations. They are conditional recruitment questions; age projections do not predict decline, and role labels do not establish that a younger player can take over.

### Overall squad sustainability judgment

**Age balance: broadly mixed, not independently a weakness.** The cohort contains seven players aged 23 or younger and eight aged 29 or older, with a mean/median of 26. The older group is concentrated in some specialist/cover roles, while younger options exist in midfield and wide attack. This is a reasonable starting age spread, but not proof of sustainable squad construction.

**Role succession: not yet demonstrated.** The most visible monitoring needs are goalkeeper redundancy (if the cohort is complete), left-side succession from Robertson/Davies toward Udogie, a younger CB-primary option, a central-striker succession pathway, and eventual No. 10 succession after Maddison. Gray, Fernandes, Bergvall, and Tel provide possible internal pathways in some roles, but their suitability must be evidenced in those exact roles rather than inferred from a broad position label.

**Reliability: cannot be assessed as availability.** Several players show substantial use in this snapshot, and others very little, but the data does not contain missed games, injury/selection reasons, or a full season denominator. No player can be labeled injury-prone or season-unreliable from this report.

**Bottom line:** The data supports a *succession and verification plan*, not a conclusion that the 24-player squad is unsustainable or that particular players are declining. The only clear cohort-level structural issue is one reported goalkeeper; all claims about full-squad depth remain conditional on confirming the 24-player boundary and actual role deployment.

## Overall squad strengths

1. **Centre-back first-phase passing is the clearest positive fit signal.** Van Hecke's 91.2% pass completion and 20.20 provider-labelled line-breaking passes/90, alongside Van de Ven's 95.9%, 76.9% long-ball accuracy, and 12.84 line-breaking passes/90, give the two largest CB samples an encouraging progression profile. The key unproven part is whether these actions withstand a coordinated press.
2. **The midfield has multiple progression-and-defending candidates.** Tonali and Fernandes combine roughly 89–92% pass completion, about 11.8–13.8 line-breaking passes/90, and reported tackles/recoveries. Gray and Bentancur add defensive-action coverage; Gallagher has high recovery/final-third regain counts in 317 minutes. No player receives a composite grade.
3. **Wide 1v1 and creation options are present.** Kudus and Savio each exceed four successful dribbles/90 in the report sample, with reported success rates around 53–59%. Kudus creates 1.67 chances/90; Savio has 0.26 xA/90 and 9.52 opposition-box touches/90. The samples are not long enough to make these stable forecasts.
4. **There is source-listed positional flexibility.** Gray spans midfield and right-side defense; Fernandes and Bergvall appear across central/attacking midfield roles; Marmoush appears as striker/10/left winger; Tel as winger/striker; and Kudus/Savio can play either wing. This can help solve structural problems only if video confirms their role-specific decisions and execution.
5. **The team snapshot indicates possession and attacking access.** FotMob reports 62.9% possession, 507.6 accurate passes per match, 23 big chances, and 318 opposition-box touches. These are supporting indicators of ball retention/territory and chance access, but not proof of press resistance or chance quality.

## Overall squad weaknesses and tactical shortcomings

### Evidence-supported observations

- **Goalkeeper metrics warrant a closer review.** Kinsky's 66.7% save percentage and -1.91 goals prevented are negative indicators in this report, while his 70.1% pass completion and 31.3% long-ball accuracy warrant examining distribution. None is enough alone to label him inadequate: the sample's shots faced, shot quality, choices, and model definition are absent.
- **Right-back passing/duel numbers warrant a role-specific review.** Porro has 74.8% total pass completion, 38.5% duels won, and 1.35 dribbled-past events/90 in 334 minutes. This is a potential security/defensive concern, not a stable comparative weakness. Compare pass difficulty, opponent, positioning, and his actual in-possession role before drawing a conclusion.
- **Attacking output is below xG in the E0 window.** Ten goals from 11.63 E0 xG equals -1.63 goals versus expected in nine matches. FotMob separately reports 23 big chances and 18 missed, but its window is unknown. This flags conversion/chance finishing for review; it does not isolate a player or prove a persistent issue.
- **The current goalkeeping role has only one reported candidate in the 24-player cohort.** If the 24 names are the complete registered and available squad, this is a depth concern. The PDF source cannot independently certify that roster boundary or identify non-reporting keepers.

### Plausible but unconfirmed tactical issues

- **Playing through pressure:** Good possession and pass-volume numbers can coexist with pressure losses or sterile circulation. Neither the team nor player source includes pressure actions, pressured reception outcomes, or build-up turnovers.
- **Pivot balance and rest defence:** Several players have tackle/recovery counts, but the data cannot show who holds, who advances, how space is screened, or whether the team is exposed after rotations.
- **Striker link and duel play:** The two higher-minute striker candidates have low reported aerial/overall duel percentages (Solanke 28.6% aerial; Marmoush 38.5% duels and 23.1% aerial). The attempt denominator, type/location of duel, and link-up event sequence are absent; this is a video question, not a verdict.
- **Pressing and transition defence:** FotMob's 4.6 possession wins in the final third per match is pressing-adjacent and may indicate regains high up the pitch. It is not a measure of press attempts, forced errors, counter-press success, or transition prevention.
- **Wide-player ball security:** Kudus and Tel have dispossession rates of 3.35 and 3.55/90, while Savio has 1.63/90. Different roles and dribble/pass choices matter; these are turnover-cost cues to inspect, not evidence of poor decisions by themselves.

## Depth and versatility assessment

Within the 24-player cohort, the source-position labels identify 5 centre-back candidates, 6 fullback/wingback candidates, 6 No. 6 candidates, 6 No. 8 candidates, 6 No. 10 candidates, 6 winger candidates, and 4 striker candidates. These counts overlap and must not be added. They do not establish on-pitch role depth.

- **Most credible depth in the data:** centre-back and midfield candidate groups have several source-listed names, with multiple players showing relevant metrics. However, the meaningful playing-time evidence is concentrated in Van Hecke/Van de Ven and Tonali/Gray/Fernandes, respectively.
- **Wide depth:** several role-compatible attackers have actual minutes and observable dribble/chance/box metrics. Kudus and Savio have the clearest take-on signals; Tel and Marmoush offer source-listed central/wide flexibility.
- **Conditional depth concern:** only Kinsky is among the 24 as a goalkeeper. Treat this as a potential squad-depth need if the 24 are the full squad; verify an official keeper roster before any final conclusion.
- **Low-minute names:** Tosin, Richarlison, Kulusevski, Davies, and Mudryk all have fewer than 100 report minutes. Bergvall, Udogie, and Senesi also have fewer than 200. No adverse ability conclusion should be drawn from limited exposure.

## Ranked recruitment priorities

Ranks are **investigation priority**, not transfer instructions. No specific player/target is recommended.

| Rank | Role / issue | Classification | Confidence | Evidence and why it matters | What must be checked before recruitment |
|---:|---|---|---|---|---|
| 1 | Goalkeeper depth and first-phase distribution | **Potential need, conditional on the 24 being the complete eligible squad** | Medium on the one-candidate count; low on performance diagnosis | Kinsky is the only keeper in this cohort, with 900 minutes, 70.1% pass completion, 31.3% long-ball accuracy, 66.7% saves, and -1.91 goals prevented. Keeper distribution and sweeping are central to De Zerbi's first phase/high line. | Verify registered/available keeper roster; manually check OCR; review shots faced/quality, pass length/pressure/target, short-vs-long choices, sweeping decisions, and match video. |
| 2 | Right fullback's possession security and 1v1 defending | **Potential need** | Low | Porro's 334-minute report has 74.8% passing, 38.5% duels won, and 1.35 dribbled-past/90. Gray and other fullbacks offer alternatives, but their assignments/availability are not known. | Match-by-match position; pass attempts/difficulty; wide duels faced/won; transition context; review Porro/Gray in the intended role and test coaching/structure alternatives. |
| 3 | Striker link/duel profile and role complement | **Potential need** | Low | Solanke and Marmoush show box/xG and chance-creation involvement, but reported aerial/duel success is modest and progressive receptions/lay-offs are absent. Their observed profiles may complement one another; the data cannot decide. | Review back-to-goal receptions, lay-off retention, pressure, runs behind, aerial opportunity/outcomes, striker/10 rotations, and coordinated press actions. |
| 4 | Centre-back cover for a high line / press-resistant progression | **Evidence gap; no current shortage shown** | Low | Van Hecke and Van de Ven have the best available CB passing indicators; three additional CB-labelled reports have very low minutes. Defensive recovery, pressured passing, and actual pairings are unmeasured. | Confirm full CB availability; evaluate line height, recovery runs, forward defending, pressured reception, carry/pass choice, and aerial/ground attempts. |
| 5 | No. 10 / between-lines creator | **Evidence gap; no shortage shown** | Low | Six source-listed candidates include Marmoush, Fernandes, Gallagher, and Maddison, but between-lines receptions, shot-creation chains, and pressing screens are absent; Maddison's npxG is corrupted. | Define actual 10 usage from lineups/video; assess reception location, turn/retain/progress, chances created by action, minutes/availability, and screening. |
| — | No. 6 / No. 8, winger depth | **No immediate recruitment need supported by current data** | Low-to-medium on evidence volume; low on actual fit | The cohort includes multiple candidate players with progression/defensive stats in midfield and dribble/creation stats wide. These do not establish role quality but make these positions lower-priority recruitment questions than GK/role validation. | Confirm structure and playing-time distribution; monitor sample growth and obtain pressure/transition metrics before closing the question. |
| — | Confirmed recruitment need | **None established** | High confidence in this evidence-limitation conclusion | No role has a verified full-squad depth count plus role-matched, sufficiently contextualized performance evidence demonstrating an irreducible personnel failure. | Reassess after roster, lineup, event and video evidence are joined. |

## Video observations that would most improve the assessment

The user has watched all matches, but no match-specific observations or timestamps were included with the available project files. These are the highest-value checks to record; a few representative clips per pattern can challenge or corroborate the statistics.

1. **Goalkeeper and first phase:** For each pressured build-up, note the opposing press shape, available short outlets, whether Kinsky scans/receives on the correct foot, choice to invite or bypass, pass target and second-ball result, and whether a turnover was caused by the keeper or the structure.
2. **Centre-backs:** Record pressured receptions, body orientation, attempts to carry, line-breaking passes that actually find a free teammate, turnovers, when the defender steps into midfield, and cover behind an advancing fullback. Separate Van Hecke/Van de Ven's long pass volume from successful press evasion.
3. **Pivot and No. 8:** Map the starting/receiving positions and responsibility on each build-up; count occasions the pivot is available behind the first press, receives on the half-turn, turns/retains/progresses, or is bypassed. After turnovers, note whether a teammate covers central space or the team is countered through it.
4. **No. 10 and striker rotations:** Note when the 10 is between the lines, whether they can receive facing forward, timing of striker drops/runs beyond, lay-off retention, third-player combinations, and whether the rotation leaves the box occupied.
5. **Wingers/fullbacks:** For Kudus, Savio, Tel, Robertson, Porro, Udogie, and Gray, distinguish wide 1v1s from inside-channel actions; record successful progression, dispossession context, overlap/underlap timing, end product, and the defending/recovery task after a turnover.
6. **Pressing and high regains:** Identify the trigger (back pass, poor touch, receiver facing own goal, sideline trap), which player jumps, who screens the pivot, whether teammates compress behind, whether the opponent is forced long/turns it over, and whether the regain produces a chance. A final-third recovery alone does not establish a successful press.
7. **Defensive transitions/high line:** On each loss, note the team's shape at loss, number/position of players behind the ball, opponent's first forward action, whether a counter-press delays it, and if a CB/keeper's recovery action prevents a chance. This distinguishes personnel speed from spacing and decision-making.
8. **Set pieces and aerials:** Contextualize striker/CB aerial percentages by type of delivery, opponent, contest location, and number of attempts. Do not infer target-man ability from an unqualified aerial win rate.

For each note, record fixture/opponent, minute, score state, player(s), phase, observable action/outcome, and an alternative structural explanation. This allows qualitative observations to be joined to the numerical sample without presenting memory as provider data.

## Data-quality issues and limitations

### Confirmed extraction anomaly

James Maddison's SQLite OCR observation is:

- xG: `0.15`, raw OCR line `Expected goals (xG) 0.15`
- non-penalty xG: `15`, raw OCR line `Non-penalty xG 015`

The latter is an obvious decimal/format anomaly, but the report pipeline stored 15 rather than restoring it. The web dashboard would calculate a misleading 6.92 npxG/90 from that value. This report excludes Maddison's npxG entirely and uses neither `0.15` nor any assumed corrected value for npxG. Correct the source through manual PDF review before reuse; do not silently change the canonical raw/derived CSV in this report task.

### Physical data

Although some reports label top speed in mph and distances in miles, several extracted values are implausible or inconsistent: Van de Ven's running distance is 69.0 mi while total distance is 49.5 mi; Richarlison's sprinting distance is 11.7 yd while most corresponding report values use miles; Tosin's sprinting distance is 17.0 yd. These source values are excluded from physical conclusions. Top speed is a single provider-reported maximum, not acceleration, repeat sprint ability, or high-line recovery capacity; no cross-player physical ranking is made.

### Other limitations

- Player reports are OCR-derived and not manually verified against the PDFs for every figure. OCR coverage varies across fields; blank means unavailable/uncertain, not zero.
- The underlying player-seasons CSV lacks a team ID; current Tottenham association/roster status is not independently encoded. The report follows the user-defined 24-player cohort but does not certify the cohort as an official complete registration list.
- Player-season totals through the latest visible report match card do not identify per-match position, phase, opponent, score state, starts for many players, or role exposure.
- Reported per-90 rates for low-minute players (especially below 200 minutes) are highly unstable. Percentage metrics have missing attempts/denominators.
- FotMob “line-breaking passes,” xG/xA, tackles, duels, defensive contributions, and possession-won metrics are provider-specific; they should not be equated to other providers' definitions.
- Team snapshot: 62.9% possession; 507.6 accurate passes/match; 16.5 accurate long balls/match; 23 big chances, 18 missed; 318 box touches; 7.5 interceptions, 17.5 tackles, 20.4 clearances, and 4.6 final-third possession wins per match. The exact fixture window is unknown. The latter is pressing-adjacent; there is no PPDA, pressure count, press success, or transition metric.
- Football-Data's nine-match sample ends 2026-10-31, while player report match cards reach 2026-11-07 and the team HTML cutoff is unknown. These windows are not combined.
- The older FPL player evaluation uses a 41-player snapshot and nine completed match histories; its coverage and rights constraints make it unsuitable to merge with the 24 FotMob player reports here.
- OpenPlay has historical Brighton/Marseille, not current Tottenham player events. It may inform future comparison only after manager-tenure and source-rights issues in the existing reports are resolved.

## Confidence in conclusions

| Conclusion | Confidence | Reason |
|---|---|---|
| The strongest available player signals are CB pass/progression, midfield progression plus defensive actions, and winger dribble/creation | **Moderate for what the reports measure; low for tactical fit** | Several relevant statistics exist for higher-minute players, but no role-matched benchmarks, pressure, or video validation. |
| Goalkeeper performance/distribution merits review | **Low-to-moderate** | Kinsky has 900 minutes and reported values that raise questions, but shot quality, distribution context, and peer goalkeeper comparison are missing. |
| Right-back two-way security merits review | **Low** | Porro has a possible concern in pass completion/duel metrics on 334 minutes; difficulty and tactical context are absent. |
| Finishing/conversion is a team-level follow-up question | **Low** | Nine E0 matches: 10 goals from 11.63 xG; sample/model variance and fixture window limit interpretation. |
| The cohort's age profile alone indicates an unsustainable squad | **Low confidence / not supported** | The mean/median age is 26, with both younger and older cohorts. Role succession and workload evidence matter more than age average; no decline or injury data exists. |
| Age-related succession monitoring is warranted | **Moderate for planning; low for immediate need** | Robertson/Davies are 32/33; Udogie is 23 but has 174 minutes. Several other roles have younger candidates, but readiness is unproven. |
| Player availability/reliability over a full season | **Not assessable** | Minutes, apps, and starts are incomplete snapshot usage fields; no absences, injury reasons, selection context, or opportunity denominator is available. |
| Goalkeeper depth concern within this cohort | **High confidence in count; low confidence in full-squad implication** | One 2026/27 Premier League report identity is a goalkeeper, but the report population is not independently verified as the complete squad. |
| A positional transfer is confirmed | **None** | No position combines complete roster/availability, verified role exposure, a robust player-level performance shortfall, and causal video evidence. |
| The pressing system is effective or ineffective | **Not assessable** | Team final-third regains/tackles/interceptions are not pressure, PPDA, or counter-press outcomes. |

## Final assessment

This 24-player cohort has credible De Zerbi-compatible **building blocks**: Van Hecke and Van de Ven's passing indicators; Tonali and Fernandes' progression/defensive-action combination; Kudus and Savio's 1v1 and creation indicators; and flexible options across midfield and attack. Evidence for the goalkeeper's build-up/shot-stopping, the right-back's defensive/possession balance, the striker's link/duel function, and pressing/rest defence is substantially less conclusive.

The cohort's age profile (mean and median 26) is not, on its own, evidence of unsustainable squad construction. Sustainability is **not yet demonstrated**, however: the report shows limited high-minute depth in several roles, uncertain goalkeeper cover, and unproven succession at left-back, centre-back, striker, and No. 10. Udogie, Gray, Fernandes, Bergvall, and Tel provide possible internal pathways, but only role-specific evidence can establish whether they can maintain the required level. There is no basis here to predict decline, diagnose availability problems, or identify players who cannot sustain their current minutes.

The most responsible current priority is **diagnosis before recruitment**. First confirm the actual squad boundary and goalkeeper cover; then review goalkeeper/CB build-up, pivot positioning, Porro's defensive and possession sequences, striker link/duel actions, and the team's press triggers/rest defence. Resolve the Maddison OCR anomaly, join match lineups/positions to player-level events, and obtain absence/workload context. Reassess the conditional goalkeeper, right-back, striker, and medium-term succession questions after those checks. No immediate signing is established by the available evidence.
