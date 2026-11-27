# FPL Draft data pipeline

This package fetches public, read-only Official FPL Draft data for team
`130273` and league `6395`. It does not use FPL login credentials, cookies, or
tokens, and it does not make account changes.

## Run without database writes

From the repository root:

```powershell
python -m fpl_draft --dry-run --report fpl_draft/data-quality.json
```

Dry-run is also the default. Responses are cached in the ignored
`fpl_draft/.cache/` directory. Bootstrap data is cached for an hour, league and
transaction data for 15 minutes, squad data for six hours, and player fixture
details for 12 hours. A 404 for an unpublished resource is cached for that
endpoint's normal TTL. Requests are spaced apart and retry temporary failures.

## TiDB isolation

The pipeline always connects to the database named `fpl_draft`; it does not
read the Spurs app's `DB_*` settings or import its database helper. Create this
as a separate TiDB database/schema before enabling writes. Do not point the
FPL variables at the Spurs schema.

Set these environment variables locally:

- `FPL_DB_HOST`
- `FPL_DB_PORT`
- `FPL_DB_USER`
- `FPL_DB_PASSWORD`

PyMySQL must be installed in the runtime environment before database writes;
dry-run does not require it.

The account should be scoped to `fpl_draft` only. `--apply-schema` requires
`CREATE` and `INDEX`; syncing requires `INSERT` and `UPDATE`. `SELECT` may be
granted on this schema for read-only analytics queries. The pipeline does not
need or use permissions on the Spurs schema.

After the separate database exists and the restricted account is configured,
initialize the three tables and run the sync:

```powershell
python -m fpl_draft --write-db --apply-schema
```

Later refreshes need only:

```powershell
python -m fpl_draft --write-db
```

The tables are:

- `fpl_draft_current`: latest player, league, manager, ownership, squad,
  transaction, and fixture records, keyed by entity type and entity key.
- `fpl_draft_snapshots`: timestamped raw responses for network-fetched
  endpoints, with a SHA-256 payload hash.
- `fpl_draft_sync_runs`: run timestamps, endpoint outcomes, counts, and
  missing/null-field report.

The report marks missing keys separately from explicit `null` values. A 404
for an unpublished gameweek is recorded as unavailable; other endpoint errors
are reported and successful data can still be retained.

## Automatic refresh

Use Windows Task Scheduler to run `python -m fpl_draft --write-db` on a modest
schedule, such as once every few hours. The per-endpoint cache prevents
unnecessary repeated requests if a task runs early or is retried. Use
`--report` to save a JSON quality report for each scheduled run.

## Weekly decision report

Generate a concise top-three add/drop report and a full ranked shortlist of up
to 30 eligible free agents from the local cache:

```powershell
python -m fpl_draft.recommend
```

This normal command is cache-only. The report separates strict free-agent and
position eligibility from ranking criteria. Low season minutes do not exclude
a player; they are labeled as a limited sample with role uncertainty. Scores
are comparative heuristics, not projected points. It reports observed player
evidence, missing/null data, fixture difficulty when cached, and data age.
Waiver priority is discussed separately from player quality; competitor
behavior is not predicted.

The report includes a separate roster-only starting-lineup recommendation:
legal formation, starting XI, outfield bench order, reserve goalkeeper, close
calls, and availability/data-quality warnings. Its transparent 0-100 heuristic
uses recent or season minutes (45%), availability (25%), available expected
points (15%), recent form (10%), and selected-event fixture difficulty (5%).
Minutes are capped at 90 per event; expected points and form at 8 points per
event; fixture difficulty 1-5 maps linearly from 100 to 0. Missing inputs are
omitted and remaining weights renormalized, with the effective weights shown
for each player. Availability combines status and chance-to-play risk. Recent
history is restricted to completed events before the selected event. Fixture
difficulty averages same-event fixtures and does not separately credit the
extra appearance in a double gameweek. The existing event selector may choose
the current event, and the report does not verify that its deadline is still
ahead. This is not a validated points projection. Lineup advice does not
submit or recommend automatic transactions.

The report also includes a separate long-term trajectory watchlist when
cached player-summary history is available. It compares recent and prior
gameweek minutes, starts, points, and underlying rates, and provides
position-relative signal scores. These are small-sample descriptive heuristics,
not future-point forecasts or a measured player ceiling. Player age is not
available in the current cached bootstrap data and is explicitly reported as a
limitation. Missing history is not treated as zero.

### Explicit, targeted fixture refresh

The only optional report refresh is an anonymous GET to the already-used public
endpoint:

```text
GET https://draft.premierleague.com/api/element-summary/{player_id}
```

Create a JSON file containing **20-40 eligible free-agent IDs** from the
current cached shortlist. Replace the illustrative IDs below with those IDs:

```json
{"player_ids": [101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120]}
```

The refresh command enforces the minimum of 20 and maximum of 40 IDs. Invoke it
explicitly:

```powershell
python -m fpl_draft.recommend --refresh-shortlist fpl_draft/refresh-shortlist.json
```

The code first validates every ID against cached current free-agent eligibility.
It then makes at most one GET per supplied player; fresh cache entries (12-hour
TTL) avoid a network request. For 20-40 uncached/stale IDs, the maximum is
20-40 endpoint requests (with up to two retries per endpoint after transient
failures). Requests are separated by at least 250 ms and use the existing
bounded retry handling for 429/5xx, `Retry-After`, and temporary network
failures. A 404 is reported as unpublished; malformed payloads and other
failures are reported per player without pretending they succeeded.

The response must be an object with a `fixtures` list whose records contain
integer `id` fields. Difficulty is used only when provided. A player-summary
fixture is matched to the cached bootstrap schedule by fixture ID; home/away
and opponent remain sourced from the schedule. No credentials or private
endpoints are used. No live refresh is performed by ordinary report generation.
