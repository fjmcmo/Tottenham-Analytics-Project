# Tottenham Player Role Evaluations

**Assessment snapshot:** FPL cache retrieved 2026-11-09; completed fixture histories through 2026-10-31.  
**Status:** Preliminary evidence inventory, not player ratings, selections, or a verified tactical lineup.

## Scope and roster verification

The roster below is drawn only from rows flagged `is_tottenham_roster_at_retrieval=True` in `data/derived/fpl/2026-2027/premier_league_player_season_stats.csv` (FPL player IDs retained). It includes **41 players at retrieval**. The cached Tottenham history file contains 395 player-fixture rows across nine completed fixtures and one fixture on 2026-11-07 marked started but unfinished. This evaluation **excludes** the unfinished fixture and sums only the nine rows marked `fixture_finished=True`; those fixtures run through 2026-10-31. Twenty-six rostered players have recorded minutes in those completed rows.

FPL's position is only a broad GK/DEF/MID/FWD category. It does not establish a natural position, a match position, or a tactical role. The exact centre-back/fullback split, midfield 6/8/10 assignments, and winger/striker rotations are therefore not verified here. The FPL API's rights for database creation and wider reuse are not established in the project; this is a local, provisional review of already-cached files only. Do not refresh, publish, or operationalize these data without documented permission.

## Observed player totals

These are sums from completed cached player-match rows, not full-season totals. `CBI` is the FPL combined clearances/blocks/interceptions field; tackles and recoveries are event totals without location, opponent-possession, or role adjustment. `xG` and `xA` are FPL values and must not be combined with OpenPlay model values. Zeros mean the cached source reports zero in the selected completed rows; they do not mean the underlying quality is absent.

| FPL position | Player (FPL ID) | Minutes | G-A | xG | xA | Tackles / recoveries / CBI | Saves / goals conceded |
|---|---|---:|---:|---:|---:|---:|---:|
| GK | Kinsky (496) | 810 | 0-0 | 0.00 | 0.00 | 0 / 69 / 11 | 20 / 10 |
| GK | Vicario (494) | 0 | 0-0 | 0.00 | 0.00 | 0 / 0 / 0 | 0 / 0 |
| GK | Austin (495) | 0 | 0-0 | 0.00 | 0.00 | 0 / 0 / 0 | 0 / 0 |
| GK | Gunter (671) | 0 | 0-0 | 0.00 | 0.00 | 0 / 0 / 0 | 0 / 0 |
| GK | Dubravka (497) | 0 | 0-0 | 0.00 | 0.00 | 0 / 0 / 0 | 0 / 0 |
| DEF | Van Hecke (112) | 810 | 2-0 | 1.63 | 0.69 | 16 / 33 / 59 | — |
| DEF | Van de Ven (503) | 646 | 0-0 | 0.67 | 0.17 | 7 / 27 / 33 | — |
| DEF | Robertson (502) | 574 | 0-2 | 0.27 | 1.32 | 7 / 24 / 20 | — |
| DEF | Pedro Porro (499) | 268 | 0-0 | 0.56 | 0.29 | 4 / 9 / 6 | — |
| DEF | Senesi (498) | 178 | 0-0 | 0.00 | 0.07 | 6 / 10 / 13 | — |
| DEF | Udogie (506) | 172 | 0-0 | 0.00 | 0.29 | 2 / 8 / 9 | — |
| DEF | Tosin (147) | 75 | 0-0 | 0.00 | 0.02 | 3 / 4 / 6 | — |
| DEF | Davies (508) | 22 | 1-0 | 0.04 | 0.00 | 1 / 1 / 1 | — |
| DEF | Byfield (509) | 0 | 0-0 | 0.00 | 0.00 | 0 / 0 / 0 | — |
| DEF | Phillips (507) | 0 | 0-0 | 0.00 | 0.00 | 0 / 0 / 0 | — |
| DEF | Rowswell (510) | 0 | 0-0 | 0.00 | 0.00 | 0 / 0 / 0 | — |
| DEF | Romero (500) | 0 | 0-0 | 0.00 | 0.00 | 0 / 0 / 0 | — |
| DEF | Souza (511) | 0 | 0-0 | 0.00 | 0.00 | 0 / 0 / 0 | — |
| DEF | Spence (505) | 0 | 0-0 | 0.00 | 0.00 | 0 / 0 / 0 | — |
| MID | Tonali (455) | 787 | 0-1 | 0.40 | 1.32 | 22 / 44 / 22 | — |
| MID | Gray (522) | 622 | 1-0 | 0.45 | 0.18 | 12 / 27 / 20 | — |
| MID | Kudus (512) | 452 | 0-3 | 1.23 | 0.82 | 9 / 27 / 5 | — |
| MID | Fernandes (525) | 449 | 0-1 | 0.35 | 0.93 | 16 / 27 / 6 | — |
| MID | Tel (514) | 435 | 1-0 | 0.66 | 0.46 | 2 / 21 / 3 | — |
| MID | Bentancur (516) | 381 | 0-0 | 0.02 | 0.12 | 15 / 24 / 23 | — |
| MID | Sávio (403) | 330 | 0-0 | 0.54 | 0.95 | 0 / 13 / 3 | — |
| MID | Gallagher (519) | 291 | 1-0 | 1.38 | 0.19 | 12 / 21 / 6 | — |
| MID | Maddison (515) | 193 | 1-0 | 0.16 | 0.10 | 8 / 10 / 7 | — |
| MID | Bergvall (520) | 143 | 0-0 | 0.12 | 0.29 | 5 / 10 / 4 | — |
| MID | Moore (523) | 89 | 0-0 | 0.40 | 0.02 | 1 / 2 / 0 | — |
| MID | Kulusevski (521) | 17 | 0-0 | 0.05 | 0.01 | 2 / 2 / 0 | — |
| MID | Mudryk (578) | 16 | 0-0 | 0.00 | 0.00 | 0 / 0 / 0 | — |
| MID | Williams-Barnett (601) | 2 | 0-0 | 0.00 | 0.34 | 0 / 0 / 0 | — |
| MID | P.M.Sarr (518) | 0 | 0-0 | 0.00 | 0.00 | 0 / 0 / 0 | — |
| MID | Xavi (513) | 0 | 0-0 | 0.00 | 0.00 | 0 / 0 / 0 | — |
| MID | Odobert (517) | 0 | 0-0 | 0.00 | 0.00 | 0 / 0 / 0 | — |
| MID | Olusesi (524) | 0 | 0-0 | 0.00 | 0.00 | 0 / 0 / 0 | — |
| FWD | Marmoush (401) | 589 | 1-0 | 0.88 | 0.33 | 6 / 24 / 1 | — |
| FWD | Solanke (526) | 440 | 1-1 | 1.90 | 0.14 | 4 / 17 / 13 | — |
| FWD | Richarlison (527) | 67 | 0-0 | 0.00 | 0.00 | 0 / 0 / 1 | — |
| FWD | Scarlett (528) | 0 | 0-0 | 0.00 | 0.00 | 0 / 0 / 0 | — |

## Evidence-based observations, not ratings

### Goalkeepers

- **Kinsky** is the only goalkeeper with substantial minutes in the completed sample (810). The cache reports 20 saves and 10 goals conceded. That is a workload description, not a shot-stopping grade: shots faced, shot quality, goals prevented, pass distribution, cross opportunities, and sweeping context are not available in this player history.
- **Vicario, Austin, Gunter, and Dubravka** have no minutes in these nine completed rows. This establishes no evaluation evidence in this sample, not that they lack ability or are unavailable in the wider season.
- **Role status:** goalkeeper presence is verified by FPL category; fit for De Zerbi's build-up is unassessed.

### FPL defenders

- **Van Hecke** has the largest completed-sample minutes among FPL defenders (810) and the highest combined CBI count (59) in that group. He also has 2 goals, 1.63 xG, and 0.69 xA. These describe involvement only; CBI combines unlike defensive actions and the source has no progressive passing, pressure resistance, aerial-duel success, or exact position.
- **Van de Ven** (646 minutes) has 27 recoveries and 33 CBI; **Robertson** (574) has 2 assists and 1.32 xA; **Pedro Porro** (268) has 0.56 xG and 0.29 xA. These are possible defensive/creation signals, not proof of a centre-back, fullback, or inverted role.
- **Senesi** (178), **Udogie** (172), and **Tosin** (75) have too little exposure for a stable comparison. **Davies** (22) is also too low for a role evaluation; the single reported goal is not evidence of a repeatable attacking profile.
- **Byfield, Phillips, Rowswell, Romero, Souza, and Spence** have no minutes in the finished sample. Their assessment is incomplete.
- **Role status:** the FPL data classifies all of these players only as DEF. Do not split centre-backs from fullbacks without verified lineup/position data.

### FPL midfielders

- **Tonali** (787 minutes) leads this group in the recorded tackles (22) and recoveries (44), with 1.32 xA and one assist. This supports a provisional description of regular two-way involvement and chance contribution; it does not verify a 6/8 role, line-breaking, or press resistance.
- **Gray** (622) has 12 tackles, 27 recoveries, and one goal. **Fernandes** (449) has 16 tackles, 27 recoveries, one assist, and 0.93 xA. Both have enough sample for descriptive totals but not role-specific suitability.
- **Kudus** (452) records three assists, 1.23 xG, and 0.82 xA; **Sávio** (330) has 0.54 xG and 0.95 xA; **Tel** (435) has one goal, 0.66 xG, and 0.46 xA. These are creation/threat signals, but the dataset does not establish their actual lanes, shot volume, dribble success, or pressing contributions.
- **Bentancur** (381) has 15 tackles, 24 recoveries, and 23 CBI. **Gallagher** (291) has one goal and 1.38 xG alongside 12 tackles and 21 recoveries. **Maddison** (193) and **Bergvall** (143) have low exposure. None can be classified as the pivot, 8, or 10 from FPL category alone.
- **Moore** (89), **Kulusevski** (17), **Mudryk** (16), and **Williams-Barnett** (2) have very limited exposure. The nonzero xA for Williams-Barnett is on two minutes and must not be treated as a stable rate.
- **P.M.Sarr, Xavi, Odobert, and Olusesi** have no minutes in the finished sample.
- **Role status:** all are FPL MID; this category can encompass several tactical roles. Press resistance, progression, between-lines receptions, and pressing are unavailable.

### FPL forwards

- **Marmoush** (589 minutes) has one goal, 0.88 xG, 0.33 xA, and 24 recoveries. **Solanke** (440) has one goal, one assist, 1.90 xG, and 0.14 xA. These support only a preliminary output description. Solanke's goal count below xG in this short run is not evidence of a finishing weakness.
- **Richarlison** has 67 minutes and **Scarlett** has none. Neither can be meaningfully evaluated from this sample.
- **Role status:** FPL FWD does not distinguish a central nine, second striker, or wide forward. Hold-up play, progressive passes received, aerial/ground duel outcomes, and pressing are not measured here.

## Overall suitability status

No player receives a numerical role rating. All role suitability assessments remain **incomplete** because the current Tottenham source lacks the defining measures for De Zerbi's high-value roles: build-up passing and pressure outcomes for goalkeeper/defenders/pivots; exact positions and role exposure; progressive carries; chance-creation events and locations; and pressing/counter-pressing. The players with the largest descriptive samples are Kinsky; Van Hecke, Van de Ven, and Robertson; Tonali, Gray, Kudus, and Fernandes; and Marmoush and Solanke. This is an evidence-coverage ordering, not a ranking of quality or fit.

For role requirements and metric definitions, see [DE_ZERBI_ROLE_PROFILES.md](./DE_ZERBI_ROLE_PROFILES.md) and [DE_ZERBI_ROLE_METRICS.md](./DE_ZERBI_ROLE_METRICS.md).
