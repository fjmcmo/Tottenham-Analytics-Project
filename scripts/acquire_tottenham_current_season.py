from __future__ import annotations

import csv
import hashlib
import json
import logging
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parents[1]
RAW_ROOT = ROOT / "data" / "raw"
API_ROOT = "https://fantasy.premierleague.com/api"
USER_AGENT = "Tottenham-Analytics-Project/1.0 (read-only data acquisition)"
MIN_REQUEST_INTERVAL_SECONDS = 1.0
RETRIES = 2
TIMEOUT_SECONDS = 30

_last_request_at = 0.0


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _file_time_utc(path: Path) -> str:
    return datetime.fromtimestamp(path.stat().st_mtime, timezone.utc).isoformat()


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as file:
        for chunk in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _logger(log_path: Path) -> logging.Logger:
    logger = logging.getLogger("tottenham_fpl_acquisition")
    logger.setLevel(logging.INFO)
    if not logger.handlers:
        log_path.parent.mkdir(parents=True, exist_ok=True)
        formatter = logging.Formatter("%(asctime)s %(levelname)s %(message)s")
        stream = logging.StreamHandler()
        stream.setFormatter(formatter)
        file_handler = logging.FileHandler(log_path, encoding="utf-8")
        file_handler.setFormatter(formatter)
        logger.addHandler(stream)
        logger.addHandler(file_handler)
    return logger


def _wait_for_interval() -> None:
    global _last_request_at
    elapsed = time.monotonic() - _last_request_at
    if elapsed < MIN_REQUEST_INTERVAL_SECONDS:
        time.sleep(MIN_REQUEST_INTERVAL_SECONDS - elapsed)
    _last_request_at = time.monotonic()


def _request_json(url: str, logger: logging.Logger) -> tuple[bytes, Any]:
    last_error: Exception | None = None
    for attempt in range(RETRIES + 1):
        _wait_for_interval()
        request = Request(
            url,
            headers={
                "Accept": "application/json",
                "User-Agent": USER_AGENT,
            },
        )
        try:
            with urlopen(request, timeout=TIMEOUT_SECONDS) as response:
                body = response.read()
            payload = json.loads(body)
            return body, payload
        except HTTPError as error:
            if error.code == 429 or 500 <= error.code <= 599:
                last_error = error
                if attempt < RETRIES:
                    delay = max(1.0, 2**attempt)
                    logger.warning(
                        "HTTP %s for %s; retrying in %.1f seconds",
                        error.code,
                        url,
                        delay,
                    )
                    time.sleep(delay)
                    continue
            logger.error("HTTP %s while fetching %s", error.code, url)
            raise
        except (URLError, TimeoutError, OSError, json.JSONDecodeError) as error:
            last_error = error
            if attempt < RETRIES:
                delay = 2**attempt
                logger.warning(
                    "Request failed for %s (%s); retrying in %s seconds",
                    url,
                    error,
                    delay,
                )
                time.sleep(delay)
                continue
            logger.exception("Request failed for %s", url)
            raise
    raise RuntimeError(f"Request failed for {url}: {last_error}")


def _load_or_download(
    url: str, path: Path, logger: logging.Logger
) -> tuple[Any, str, bool]:
    if path.exists():
        try:
            body = path.read_bytes()
            payload = json.loads(body)
        except (OSError, json.JSONDecodeError) as error:
            raise RuntimeError(f"Existing raw response is invalid: {path}") from error
        logger.info("Using existing raw response without overwriting: %s", path)
        return payload, hashlib.sha256(body).hexdigest(), False

    body, payload = _request_json(url, logger)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("xb") as file:
        file.write(body)
    logger.info("Saved raw response: %s (%s bytes)", path, len(body))
    return payload, hashlib.sha256(body).hexdigest(), True


def _write_csv(path: Path, rows: list[dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if not rows:
        raise RuntimeError(f"Refusing to write an empty derived dataset: {path}")
    if path.exists():
        logging.getLogger("tottenham_fpl_acquisition").info(
            "Preserving existing derived dataset without overwriting: %s", path
        )
        return

    columns: list[str] = []
    seen: set[str] = set()
    for row in rows:
        for key in row:
            if key not in seen:
                columns.append(key)
                seen.add(key)

    with path.open("x", encoding="utf-8-sig", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=columns, extrasaction="raise")
        writer.writeheader()
        for row in rows:
            writer.writerow(
                {
                    key: json.dumps(value, ensure_ascii=False)
                    if isinstance(value, (dict, list))
                    else value
                    for key, value in row.items()
                }
            )


def _football_data_target_rows(
    manifest: dict[str, Any],
) -> list[dict[str, Any]]:
    target_files = [
        ("2022/2023", "E0", "Brighton", "Brighton"),
        ("2023/2024", "E0", "Brighton", "Brighton"),
        ("2026/2027", "E0", "Tottenham", "Tottenham"),
    ]
    source_entries = {
        (entry.get("season"), entry.get("league_code")): entry
        for entry in manifest.get("football_data", [])
    }
    rows: list[dict[str, Any]] = []
    for season, league_code, target_team, csv_team in target_files:
        entry = source_entries.get((season, league_code))
        if not entry:
            raise RuntimeError(
                f"Football-Data manifest entry missing for {season} {league_code}"
            )
        raw_path = ROOT / entry["file"]
        try:
            with raw_path.open(encoding="utf-8-sig", newline="") as file:
                reader = csv.DictReader(file)
                source_rows = list(reader)
        except (OSError, csv.Error) as error:
            raise RuntimeError(f"Could not read Football-Data file {raw_path}") from error

        club_rows = [
            row
            for row in source_rows
            if row.get("HomeTeam") == csv_team or row.get("AwayTeam") == csv_team
        ]
        if target_team == "Brighton" and len(club_rows) != 38:
            raise RuntimeError(
                f"Expected 38 Brighton league matches in {raw_path}, "
                f"found {len(club_rows)}"
            )
        if target_team == "Tottenham" and not club_rows:
            raise RuntimeError(f"No Tottenham match rows found in {raw_path}")

        for row in club_rows:
            rows.append(
                {
                    "source": "Football-Data.co.uk",
                    "competition": "Premier League",
                    "season": season,
                    "target_team": target_team,
                    "raw_response_file": raw_path.relative_to(ROOT).as_posix(),
                    "retrieved_at_utc": _file_time_utc(raw_path),
                    "source_url": entry["url"],
                    **row,
                }
            )
    return rows


def _season_from_events(events: list[dict[str, Any]]) -> tuple[str, str]:
    deadlines = [
        event.get("deadline_time")
        for event in events
        if isinstance(event.get("deadline_time"), str)
    ]
    if not deadlines:
        raise RuntimeError("FPL bootstrap did not include season event deadlines")
    first_date = min(datetime.fromisoformat(value.replace("Z", "+00:00")) for value in deadlines)
    start_year = first_date.year if first_date.month >= 6 else first_date.year - 1
    return f"{start_year}/{start_year + 1}", f"{start_year}-{start_year + 1}"


def _manifest_path() -> Path:
    return RAW_ROOT / "manifest.json"


def main() -> None:
    season_dir = RAW_ROOT / "fpl"
    log_path = season_dir / "acquisition.log"
    logger = _logger(log_path)

    bootstrap_url = f"{API_ROOT}/bootstrap-static/"
    bootstrap_path = season_dir / "bootstrap-static.json"
    bootstrap, bootstrap_hash, bootstrap_downloaded = _load_or_download(
        bootstrap_url, bootstrap_path, logger
    )
    if not isinstance(bootstrap, dict):
        raise RuntimeError("Unexpected FPL bootstrap response shape")

    season_label, season_dir_label = _season_from_events(bootstrap.get("events", []))
    target_dir = season_dir / season_dir_label
    target_dir.mkdir(parents=True, exist_ok=True)

    teams = bootstrap.get("teams", [])
    team = next(
        (
            item
            for item in teams
            if item.get("short_name") == "TOT"
            or item.get("name", "").casefold() in {"spurs", "tottenham hotspur"}
        ),
        None,
    )
    if not team:
        raise RuntimeError("Tottenham team was not present in the FPL bootstrap")

    players = bootstrap.get("elements", [])
    team_players = [
        player
        for player in players
        if player.get("team") == team.get("id")
    ]
    if not team_players:
        raise RuntimeError("No current Tottenham players were present in FPL data")

    fixtures_url = f"{API_ROOT}/fixtures/"
    fixtures_path = target_dir / "fixtures.json"
    fixtures, fixtures_hash, fixtures_downloaded = _load_or_download(
        fixtures_url, fixtures_path, logger
    )
    if not isinstance(fixtures, list):
        raise RuntimeError("Unexpected FPL fixtures response shape")

    team_fixtures = [
        fixture
        for fixture in fixtures
        if team["id"] in (fixture.get("team_h"), fixture.get("team_a"))
    ]
    if not team_fixtures:
        raise RuntimeError("No Tottenham fixtures were present in FPL fixture data")
    fixture_by_id = {
        int(fixture["id"]): fixture
        for fixture in team_fixtures
        if fixture.get("id") is not None
    }

    summary_dir = target_dir / "element_summaries"
    summary_entries: list[dict[str, Any]] = []
    match_rows: list[dict[str, Any]] = []
    match_player_fixture_keys: set[tuple[int, int]] = set()
    summary_failures: list[dict[str, str]] = []

    for player in sorted(team_players, key=lambda item: int(item["id"])):
        player_id = int(player["id"])
        summary_url = f"{API_ROOT}/element-summary/{player_id}/"
        summary_path = summary_dir / f"{player_id}.json"
        try:
            summary, payload_hash, downloaded = _load_or_download(
                summary_url, summary_path, logger
            )
        except Exception as error:
            summary_failures.append(
                {"player_id": str(player_id), "error": str(error)}
            )
            logger.error("Could not retrieve player history for ID %s: %s", player_id, error)
            continue
        if not isinstance(summary, dict) or not isinstance(summary.get("history"), list):
            summary_failures.append(
                {"player_id": str(player_id), "error": "Invalid element-summary shape"}
            )
            logger.error("Invalid element-summary shape for player ID %s", player_id)
            continue

        summary_entries.append(
            {
                "player_id": player_id,
                "url": summary_url,
                "file": summary_path.relative_to(ROOT).as_posix(),
                "sha256": payload_hash,
                "retrieved_at_utc": _file_time_utc(summary_path),
                "downloaded_this_run": downloaded,
                "history_rows": len(summary["history"]),
            }
        )
        for history in summary["history"]:
            fixture_id = history.get("fixture")
            if fixture_id is None:
                continue
            fixture_id = int(fixture_id)
            fixture = fixture_by_id.get(fixture_id)
            if fixture is None:
                continue
            if history.get("element") not in (None, player_id):
                raise RuntimeError(
                    f"FPL history player ID mismatch for fixture {fixture_id}"
                )

            match_player_fixture_keys.add((player_id, fixture_id))
            home_team = next(
                (
                    item
                    for item in teams
                    if item.get("id") == fixture.get("team_h")
                ),
                {},
            )
            away_team = next(
                (
                    item
                    for item in teams
                    if item.get("id") == fixture.get("team_a")
                ),
                {},
            )
            match_rows.append(
                {
                    "source": "official_fpl_api",
                    "season": season_label,
                    "competition": "Premier League",
                    "player_id": player_id,
                    "player_name": player.get("web_name"),
                    "team_id_for_fixture": team["id"],
                    "team_name_for_fixture": team.get("name"),
                    "fixture_id": fixture_id,
                    "fixture_event": fixture.get("event"),
                    "fixture_kickoff_time": fixture.get("kickoff_time"),
                    "fixture_started": fixture.get("started"),
                    "fixture_finished": fixture.get("finished"),
                    "fixture_home_team_id": fixture.get("team_h"),
                    "fixture_home_team_name": home_team.get("name"),
                    "fixture_away_team_id": fixture.get("team_a"),
                    "fixture_away_team_name": away_team.get("name"),
                    "fixture_home_score": fixture.get("team_h_score"),
                    "fixture_away_score": fixture.get("team_a_score"),
                    "source_url": summary_url,
                    "raw_response_file": summary_path.relative_to(ROOT).as_posix(),
                    "retrieved_at_utc": _file_time_utc(summary_path),
                    **history,
                }
            )

    season_rows: list[dict[str, Any]] = []
    for player in players:
        team_info = next(
            (item for item in teams if item.get("id") == player.get("team")),
            {},
        )
        season_rows.append(
            {
                "source": "official_fpl_api",
                "season": season_label,
                "competition": "Premier League",
                "player_id": player.get("id"),
                "current_team_id_at_retrieval": player.get("team"),
                "current_team_name_at_retrieval": team_info.get("name"),
                "is_tottenham_roster_at_retrieval": player.get("team") == team["id"],
                "source_url": bootstrap_url,
                "raw_response_file": bootstrap_path.relative_to(ROOT).as_posix(),
                "retrieved_at_utc": _file_time_utc(bootstrap_path),
                **player,
            }
        )

    derived_dir = ROOT / "data" / "derived" / "fpl" / season_dir_label
    season_csv = derived_dir / "premier_league_player_season_stats.csv"
    match_csv = derived_dir / "tottenham_player_match_stats_with_fixture_context.csv"
    fixture_csv = derived_dir / "tottenham_fixtures.csv"
    _write_csv(season_csv, season_rows)

    if match_rows:
        _write_csv(match_csv, match_rows)
    else:
        logger.warning("No Tottenham player-match rows were present in FPL histories")

    fixture_rows = [
        {
            "source": "official_fpl_api",
            "season": season_label,
            "competition": "Premier League",
            "team_id": team["id"],
            "team_name": team.get("name"),
            "source_url": fixtures_url,
            "raw_response_file": fixtures_path.relative_to(ROOT).as_posix(),
            "retrieved_at_utc": _file_time_utc(fixtures_path),
            **fixture,
        }
        for fixture in team_fixtures
    ]
    _write_csv(fixture_csv, fixture_rows)

    manifest_path = _manifest_path()
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if not isinstance(manifest, dict):
        raise RuntimeError("Raw data manifest must be a JSON object")
    target_matches = _football_data_target_rows(manifest)
    target_matches_path = (
        ROOT / "data" / "derived" / "football_data" / "target_club_matches.csv"
    )
    _write_csv(target_matches_path, target_matches)
    existing = manifest.setdefault("fpl", [])
    manifest_entry = {
        "provider": "Official Fantasy Premier League API",
        "season": season_label,
        "team": team.get("name"),
        "team_id": team.get("id"),
        "bootstrap_url": bootstrap_url,
        "bootstrap_file": bootstrap_path.relative_to(ROOT).as_posix(),
        "bootstrap_sha256": bootstrap_hash,
        "bootstrap_retrieved_at_utc": _file_time_utc(bootstrap_path),
        "bootstrap_downloaded_this_run": bootstrap_downloaded,
        "fixtures_url": fixtures_url,
        "fixtures_file": fixtures_path.relative_to(ROOT).as_posix(),
        "fixtures_sha256": fixtures_hash,
        "fixtures_retrieved_at_utc": _file_time_utc(fixtures_path),
        "fixtures_downloaded_this_run": fixtures_downloaded,
        "element_summaries": summary_entries,
        "element_summary_failures": summary_failures,
        "season_stats_file": season_csv.relative_to(ROOT).as_posix(),
        "player_match_stats_file": (
            match_csv.relative_to(ROOT).as_posix() if match_rows else None
        ),
        "team_fixtures_file": fixture_csv.relative_to(ROOT).as_posix(),
        "football_data_target_matches_file": target_matches_path.relative_to(ROOT).as_posix(),
        "football_data_target_matches_rows": len(target_matches),
        "counts": {
            "premier_league_players_in_bootstrap": len(players),
            "current_tottenham_roster_players": len(team_players),
            "player_season_rows": len(season_rows),
            "successful_element_summaries": len(summary_entries),
            "element_summary_failures": len(summary_failures),
            "tottenham_fixture_rows": len(team_fixtures),
            "completed_tottenham_fixtures": sum(
                bool(fixture.get("finished")) for fixture in team_fixtures
            ),
            "started_unfinished_tottenham_fixtures": sum(
                bool(fixture.get("started")) and not bool(fixture.get("finished"))
                for fixture in team_fixtures
            ),
            "unique_tottenham_player_fixture_rows": len(match_player_fixture_keys),
            "player_match_rows": len(match_rows),
            "player_match_rows_with_minutes": sum(
                int(row.get("minutes") or 0) > 0 for row in match_rows
            ),
        },
        "acquisition_run_at_utc": _utc_now(),
        "metric_scope_note": (
            "Bootstrap player season totals are competition-level player totals; "
            "current team is recorded only as roster-at-retrieval and does not "
            "attribute prior appearances to that team."
        ),
    }
    existing[:] = [
        entry
        for entry in existing
        if not (
            entry.get("provider") == manifest_entry["provider"]
            and entry.get("season") == season_label
            and entry.get("team_id") == team.get("id")
        )
    ]
    existing.append(manifest_entry)
    legacy_path = ROOT / "public" / "data" / "player_seasons.csv"
    if legacy_path.exists():
        with legacy_path.open(encoding="utf-8-sig", newline="") as file:
            legacy_reader = csv.DictReader(file)
            legacy_rows = list(legacy_reader)
            legacy_columns = legacy_reader.fieldnames or []
        by_season: dict[str, int] = {}
        by_league_season: dict[str, int] = {}
        for row in legacy_rows:
            season = row.get("season_label", "")
            league = row.get("league", "")
            by_season[season] = by_season.get(season, 0) + 1
            key = f"{league} {season}".strip()
            by_league_season[key] = by_league_season.get(key, 0) + 1
        related = manifest.setdefault("related_existing_datasets", [])
        related[:] = [
            item
            for item in related
            if item.get("file") != legacy_path.relative_to(ROOT).as_posix()
        ]
        related.append(
            {
                "file": legacy_path.relative_to(ROOT).as_posix(),
                "sha256": _sha256(legacy_path),
                "bytes": legacy_path.stat().st_size,
                "row_count": len(legacy_rows),
                "column_count": len(legacy_columns),
                "seasons": sorted(by_season),
                "rows_by_season": by_season,
                "rows_by_league_and_season": by_league_season,
                "provenance_note": (
                    "Existing merged multi-provider dataset; original acquisition "
                    "timestamps and source-file provenance are not available in "
                    "the raw-data manifest. It was inspected but not modified."
                ),
            }
        )
    manifest_path.write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )

    logger.info(
        "Acquisition complete: season=%s roster=%s player-season rows=%s "
        "team fixtures=%s completed=%s player-match rows=%s failed histories=%s",
        season_label,
        len(team_players),
        len(season_rows),
        len(team_fixtures),
        manifest_entry["counts"]["completed_tottenham_fixtures"],
        len(match_rows),
        len(summary_failures),
    )


if __name__ == "__main__":
    main()
