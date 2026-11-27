# Player scouting engine: audit and implementation plan

**Audit date:** 2026-11-11  
**Status:** Planning and read-only audit; no scouting engine, provider contact,
database migration, data acquisition, or deployment was performed.

## Current architecture

- The Flask application in `app/main.py` renders Jinja templates with shared
  styling in `public/style.css`; the combined **Squad Overview** uses
  `/squad-analysis`. The older `/scouting` route and player profiles remain
  available, and are not an external recruitment search.
- `app/scouting.py` defines eight reusable role summaries and signal
  descriptions; `app/squad_analysis.py` uses these for the existing local
  Tottenham reports. A position label indicates
  a candidate role, not a confirmed tactical assignment.
- `app/db.py` provides a TLS-verified TiDB/MySQL connection. The repository's
  `fpl_draft/schema.sql` defines FPL Draft storage, not a normalized
  five-league scouting schema. The separate PDF extraction script defines a
  local PDF database. No live database was accessed, so its deployed schema
  was not verified. Do not modify production tables.
- `.vercelignore` excludes `data/**` from packaging, and the current
  restricted-data routes return 404 on Vercel. These measures are not a
  public-use license; any new path must enforce its own rights rules.

## Available data and gaps

| Source | Available evidence | Decision for this project |
|---|---|---|
| `player_seasons.csv` | 5,693 player-team rows, 220 columns; all five requested leagues and both seasons appear. It includes minutes, goals, assists, xG/xA, passing, dribbling, duels and goalkeeping fields from multiple sources. | **Quarantine:** original source files, retrieval provenance and permissions are not established. Do not ingest, train, evaluate, rank or publish it until verified. Row counts do not prove complete coverage or correct joins. |
| FotMob PDFs | 29 report identities, including 24 current Premier League reports, four earlier Premier League reports and one Premier League 2 report. | Local use was stated by the user; public display and derived-metric permissions remain unconfirmed. Not a five-league comparison population. |
| OpenPlay | Local raw event shards and derived target-club data include Brighton 2022/23–2023/24 and Marseille 2024/25. The release describes wider historical coverage through 2025/26. | The downloaded targets are not a five-league scouting population. The release claims CC BY, but its stated WhoScored/Opta upstream rights are unverified; do not assume public use is cleared. |
| FPL, FotMob leaderboards and Football-Data | FPL has a limited current Premier League snapshot; saved FotMob topstats are leaderboard snippets; Football-Data is team match data. | FPL database/reuse approval is not documented; the other sources do not supply the necessary comparable player population. Public access is not permission. |
| OpenFootball | Public-domain match results, including local Marseille 2024/25 fixtures. | Useful for result checks, not player statistics or tactical screening. |

Read-only CSV inventory, using nonblank cells rather than verified metric
validity:

| League | 2024/25 rows | 2025/26 rows |
|---|---:|---:|
| Premier League | 574 | 551 |
| La Liga | 601 | 611 |
| Bundesliga | 492 | 507 |
| Serie A | 634 | 609 |
| Ligue 1 | 553 | 561 |

The file has 606 rows marked multi-club and 144 repeated
league/season/SofaScore-ID keys; repeated IDs may reflect club stints and
must not be discarded as duplicates without reconciliation. SofaScore IDs
are populated in 5,450 rows, and Understat xG/xA fields in 5,377. Populated
cells—including zeroes—do not establish correct values, comparable scope or
rights. Of rows with both values populated, `playing_time_min` differs from
`us_minutes` in 4,902/5,377 and from `ss_minutesPlayed` in 4,856/5,450.
The file contains no column explicitly named for progressive passing,
progressive carries or pressure. Its `age` and game-derived `fifa_age`
need a documented reference date; birth year alone cannot establish exact
age at a season date. Game ratings, simulated contract/value fields and
similar columns are not verified real-world scouting evidence.

Pressured receptions, pressing assignments, movement, role deployment and
reliable progressive carries are not established by this file. Even with
licensed source statistics, video and role-exposure evidence are needed.

## Role measurement starting point

Reuse `DE_ZERBI_ROLE_PROFILES.md` and `DE_ZERBI_ROLE_METRICS.md`; these are
adjustable tactical hypotheses, not a fixed formation. Possible observations
below require provider definitions, denominators, appropriate peers and video;
absence is unknown, not a negative result.

| Role | Core observations to validate | Secondary / video-dependent questions |
|---|---|---|
| Goalkeeper | Short and long passing outcomes, saves and shot-quality context | Distribution choices under pressure, sweeping and cross opportunities |
| Centre-back | Passing and defined progressive passes; duel outcomes | Press-resistant reception, high-line cover and recovery decisions |
| Fullback / wingback | Progression, chance delivery and wide duel outcomes | Lane, overlap/underlap timing, recovery and repeat running |
| No. 6 | Progression, passing, recoveries and duel outcomes | Pressured receptions, screening and rest-defence coverage |
| No. 8 | Progression, creation and defensive actions | Half-turn receiving, rotations, box arrival and cover |
| No. 10 | Chance creation, xA and shot threat | Between-lines receptions, striker combinations and press screening |
| Winger / inside forward | Take-on attempts/success, creation and shot threat | Lane use, progressive carries, turnover context and pressing |
| Striker | Non-penalty xG, shot volume, box involvement and duel outcomes | Lay-offs, pinning, runs behind and coordinated pressing |

Count metrics may be expressed per 90 only with the same provider's matching
minutes; percentages use their own attempts. No dribble count is a carry,
defensive action count is a pressure, or listed position is actual role proof.
Inverted fullback is a task-dependent variant to validate, not an assumed
requirement for every De Zerbi fullback.

## Staged implementation plan

1. **Rights and source selection:** Ask for a season-by-league-by-field
   coverage matrix, definitions, IDs, player-club stints and a small sample.
   Obtain written rights separately for internal storage/analysis, derived
   metrics and public display, including attribution, retention, termination
   and redistribution. Existing Sportmonks and Hudl Wyscout drafts in
   `../PHASE-4.5-PROVIDER-INQUIRY-REVIEW.md` cover an older Premier
   League/striker scope and must be revised for the five leagues, both
   requested seasons and eight roles before any user-approved contact.
2. **Foundation, after source choice:** Design provider-scoped identities,
   competitions/seasons, clubs, player-club-season stints, source records,
   metric definitions/observations and explicit missingness with
   provenance/permissions. Keep transfer stints separate; never join people
   by name alone. Store source-specific minutes and age reference dates.
   Develop and test with synthetic fixtures locally; no production migration.
3. **Validation before assessment:** Verify season/league population,
   provider IDs, stint uniqueness, source denominators, age dates and
   definitions. Preserve raw inputs separately from normalized observations
   and derived per-90 values. Suppress unsupported fields and unsuitable
   peer comparisons instead of filling gaps.
4. **Role evidence, not premature scores:** Define role-specific peer
   eligibility, minimum sample and missingness policies with the source
   data. Show per-metric distributions/percentiles and sample sizes only
   when meaningful, with provider and season context. Validate any later
   weights and require explicit documentation before ranking by a score.
5. **Local interface after validation:** Add a separate recruitment route,
   preserving Squad stats and the existing assessment; implement the requested
   filters, comparisons, season views and a shortlist only for licensed,
   validated records. Link from assessment needs without treating a potential
   investment as a confirmed weakness. Compare Tottenham players only where
   definitions, populations and permissions are compatible.
6. **Publication gate:** Keep the entire feature local until rights for each
   displayed source and derived output are confirmed and the user explicitly
   approves deployment. Public output must not leak restricted data via
   templates, APIs, static assets or deployment bundles.

## Verification when implemented

Use focused tests for provider/stint keys, query and filter behavior,
cross-season separation, age reference dates, per-90 and zero-minute handling,
missing values, role/peer eligibility, permissions, profile and comparison
rendering, navigation and responsive interaction. Run existing squad and
profile tests to detect regressions. Confirm actual peer counts, metric
coverage and license permissions before enabling comparisons or publication.

## Recommended next step

Obtain a rights-cleared five-league sample and its data dictionary, or the
original source files plus written rights for `player_seasons.csv`. Review
and update the provider inquiry drafts with the user before sending anything.
Until then, no defensible five-league ranking or public scouting dataset can
be produced from the available evidence.
