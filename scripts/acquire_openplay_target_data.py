from __future__ import annotations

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
RAW_ROOT = ROOT / "data" / "raw" / "openplay" / "data-v0.1.0"
MANIFEST_PATH = ROOT / "data" / "raw" / "manifest.json"
RELEASE_API_URL = (
    "https://api.github.com/repos/nlbair/openplay/releases/tags/data-v0.1.0"
)
RELEASE_TAG = "data-v0.1.0"
SOURCE_REPOSITORY = "https://github.com/nlbair/openplay"
LICENSE_URL = "https://raw.githubusercontent.com/nlbair/openplay/data-v0.1.0/LICENSE"
LICENSE_NAME = "CC-BY-4.0"
REQUEST_INTERVAL_SECONDS = 0.5
TIMEOUT_SECONDS = 90
RETRIES = 2
ASSET_NAMES = (
    "checksums.json",
    "coverage.csv",
    "known_gaps.csv",
    "data_issues.csv",
    "qualifier_dictionary.csv",
    "events_eng_2223.parquet",
    "events_eng_2324.parquet",
    "events_fra_2425.parquet",
    "matches.parquet",
    "lineups.parquet",
    "player_match_stats.parquet",
    "team_match_stats.parquet",
    "players.parquet",
    "teams.parquet",
    "formations.parquet",
)
DOCUMENT_NAMES = ("README.md", "LICENSE", "DATA_DICTIONARY.md")

_last_request_at = 0.0


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _logger() -> logging.Logger:
    logger = logging.getLogger("openplay_acquisition")
    logger.setLevel(logging.INFO)
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s"))
        logger.addHandler(handler)
    return logger


def _wait_for_request_slot() -> None:
    global _last_request_at
    elapsed = time.monotonic() - _last_request_at
    if elapsed < REQUEST_INTERVAL_SECONDS:
        time.sleep(REQUEST_INTERVAL_SECONDS - elapsed)
    _last_request_at = time.monotonic()


def _request(url: str) -> bytes:
    last_error: Exception | None = None
    for attempt in range(RETRIES + 1):
        _wait_for_request_slot()
        request = Request(
            url,
            headers={
                "Accept": "application/vnd.github+json, application/octet-stream, */*",
                "User-Agent": "Tottenham-Analytics-Project/1.0 (read-only research)",
            },
        )
        try:
            with urlopen(request, timeout=TIMEOUT_SECONDS) as response:
                return response.read()
        except HTTPError as error:
            last_error = error
            if error.code == 429 or 500 <= error.code <= 599:
                if attempt < RETRIES:
                    time.sleep(2**attempt)
                    continue
            raise
        except (URLError, TimeoutError, OSError) as error:
            last_error = error
            if attempt < RETRIES:
                time.sleep(2**attempt)
                continue
            raise
    raise RuntimeError(f"Request failed for {url}: {last_error}")


def _save_immutable(path: Path, body: bytes, expected_sha256: str | None = None) -> str:
    digest = _sha256(body)
    if expected_sha256 and digest.lower() != expected_sha256.lower():
        raise ValueError(
            f"SHA-256 mismatch for {path.name}: expected {expected_sha256}, got {digest}"
        )
    if path.exists():
        existing_digest = _sha256(path.read_bytes())
        if existing_digest != digest:
            raise FileExistsError(
                f"Refusing to overwrite {path}; existing SHA-256 "
                f"{existing_digest} differs from downloaded {digest}"
            )
        return digest

    path.parent.mkdir(parents=True, exist_ok=True)
    temporary_path = path.with_name(path.name + ".tmp")
    temporary_path.write_bytes(body)
    temporary_path.replace(path)
    return digest


def _relative(path: Path) -> str:
    return str(path.relative_to(ROOT)).replace("\\", "/")


def _download_release(logger: logging.Logger) -> dict[str, Any]:
    release_path = RAW_ROOT / "release_metadata.json"
    if release_path.exists():
        release_bytes = release_path.read_bytes()
    else:
        release_bytes = _request(RELEASE_API_URL)
    release = json.loads(release_bytes)
    if release.get("tag_name") != RELEASE_TAG:
        raise ValueError(
            f"Expected release tag {RELEASE_TAG}, got {release.get('tag_name')!r}"
        )
    _save_immutable(release_path, release_bytes)
    assets = {asset["name"]: asset for asset in release.get("assets", [])}
    missing = sorted(set(ASSET_NAMES) - set(assets))
    if missing:
        raise ValueError(f"Release is missing required assets: {', '.join(missing)}")

    downloaded: dict[str, dict[str, Any]] = {
        "release_metadata.json": {
            "url": RELEASE_API_URL,
            "path": _relative(release_path),
            "sha256": _sha256(release_bytes),
            "bytes": len(release_bytes),
        }
    }

    checksum_asset = assets["checksums.json"]
    checksum_path = RAW_ROOT / "checksums.json"
    expected_checksum_asset = _asset_digest(checksum_asset)
    if checksum_path.exists():
        checksum_body = checksum_path.read_bytes()
        _save_immutable(checksum_path, checksum_body, expected_checksum_asset)
    else:
        checksum_body = _request(checksum_asset["browser_download_url"])
        _save_immutable(checksum_path, checksum_body, expected_checksum_asset)
    checksum_map = json.loads(checksum_body)
    downloaded["checksums.json"] = {
        "url": checksum_asset["browser_download_url"],
        "path": _relative(checksum_path),
        "sha256": _sha256(checksum_body),
        "bytes": len(checksum_body),
    }

    for name in ASSET_NAMES:
        if name == "checksums.json":
            continue
        asset = assets[name]
        expected_digest = _asset_digest(asset) or _checksum_value(checksum_map, name)
        asset_path = RAW_ROOT / name
        if asset_path.exists():
            body = asset_path.read_bytes()
            digest = _save_immutable(asset_path, body, expected_digest)
        else:
            body = _request(asset["browser_download_url"])
            digest = _save_immutable(asset_path, body, expected_digest)
        downloaded[name] = {
            "url": asset["browser_download_url"],
            "path": _relative(asset_path),
            "sha256": digest,
            "bytes": len(body),
        }
        logger.info("Verified %s (%s bytes)", name, len(body))

    for name in DOCUMENT_NAMES:
        url = f"https://raw.githubusercontent.com/nlbair/openplay/{RELEASE_TAG}/{name}"
        document_path = RAW_ROOT / name
        if document_path.exists():
            body = document_path.read_bytes()
            digest = _sha256(body)
        else:
            body = _request(url)
            digest = _save_immutable(document_path, body)
        downloaded[name] = {
            "url": url,
            "path": _relative(document_path),
            "sha256": digest,
            "bytes": len(body),
        }

    return {
        "release": release,
        "assets": downloaded,
        "license_url": LICENSE_URL,
        "retrieved_at_utc": _utc_now(),
    }


def _asset_digest(asset: dict[str, Any]) -> str | None:
    digest = asset.get("digest")
    if isinstance(digest, str) and digest.startswith("sha256:"):
        return digest.split(":", 1)[1]
    return None


def _checksum_value(checksum_map: Any, name: str) -> str | None:
    if isinstance(checksum_map, dict):
        value = checksum_map.get(name)
        if isinstance(value, str):
            return value.removeprefix("sha256:")
        if isinstance(value, dict) and isinstance(value.get("sha256"), str):
            return value["sha256"].removeprefix("sha256:")
    return None


def _quote_identifier(identifier: str) -> str:
    return '"' + identifier.replace('"', '""') + '"'


def _write_query(
    connection: Any,
    query: str,
    destination: Path,
    *,
    file_format: str = "CSV",
) -> str:
    destination.parent.mkdir(parents=True, exist_ok=True)
    temporary_path = destination.with_name(destination.name + ".tmp")
    if file_format == "CSV":
        connection.execute(
            "COPY (" + query + ") TO ? (HEADER, DELIMITER ',')",
            [str(temporary_path)],
        )
    elif file_format == "PARQUET":
        connection.execute(
            "COPY (" + query + ") TO ? (FORMAT PARQUET, COMPRESSION ZSTD)",
            [str(temporary_path)],
        )
    else:
        raise ValueError(f"Unsupported output format: {file_format}")

    generated_digest = _sha256(temporary_path.read_bytes())
    if destination.exists():
        existing_digest = _sha256(destination.read_bytes())
        if existing_digest == generated_digest:
            temporary_path.unlink()
            return existing_digest

    temporary_path.replace(destination)
    return generated_digest


def _normalize_target_data() -> dict[str, Any]:
    try:
        import duckdb
    except ImportError as error:
        raise RuntimeError(
            "DuckDB is required to normalize the Parquet release. Install it in "
            "the project environment with "
            "`python -m pip install -r data/requirements-data.txt`."
        ) from error

    output_root = ROOT / "data" / "derived" / "openplay"
    connection = duckdb.connect()
    raw_files = {
        "matches": RAW_ROOT / "matches.parquet",
        "lineups": RAW_ROOT / "lineups.parquet",
        "player_stats": RAW_ROOT / "player_match_stats.parquet",
        "team_stats": RAW_ROOT / "team_match_stats.parquet",
        "formations": RAW_ROOT / "formations.parquet",
    }
    for view_name, path in raw_files.items():
        connection.execute(
            f"CREATE TEMP TABLE {view_name} AS SELECT * FROM read_parquet(?)",
            [str(path)],
        )

    event_paths = [
        RAW_ROOT / "events_eng_2223.parquet",
        RAW_ROOT / "events_eng_2324.parquet",
        RAW_ROOT / "events_fra_2425.parquet",
    ]
    connection.execute(
        "CREATE TEMP TABLE events AS SELECT * FROM read_parquet(?, union_by_name=true)",
        [[str(path) for path in event_paths]],
    )
    connection.execute(
        """
        CREATE TEMP TABLE target_matches AS
        SELECT *,
            CASE
                WHEN comp IN ('eng', 'fra') AND season = '2223' THEN 'Brighton'
                WHEN comp = 'eng' AND season = '2324' THEN 'Brighton'
                WHEN comp = 'fra' AND season = '2425' THEN 'Marseille'
            END AS target_team,
            CASE
                WHEN home_team IN ('Brighton', 'Marseille') THEN home_team_id
                ELSE away_team_id
            END AS target_team_id
        FROM matches
        WHERE (comp = 'eng' AND season = '2223'
                AND (home_team = 'Brighton' OR away_team = 'Brighton'))
           OR (comp = 'eng' AND season = '2324'
                AND (home_team = 'Brighton' OR away_team = 'Brighton'))
           OR (comp = 'fra' AND season = '2425'
                AND (home_team = 'Marseille' OR away_team = 'Marseille'))
        """
    )
    for target_table, source_table in (
        ("target_lineups", "lineups"),
        ("target_player_stats", "player_stats"),
        ("target_team_stats", "team_stats"),
        ("target_formations", "formations"),
    ):
        connection.execute(
            f"""
            CREATE TEMP TABLE {target_table} AS
            SELECT s.*, m.target_team
            FROM {source_table} s
            JOIN target_matches m
              ON s.match_id = m.match_id AND s.team_id = m.target_team_id
            """
        )
    connection.execute(
        """
        CREATE TEMP TABLE target_events AS
        SELECT e.*,
            m.target_team,
            'openplay (Noah Bair)' AS source_provider,
            'data-v0.1.0' AS source_release,
            CASE
                WHEN e.comp = 'eng' AND e.season = '2223'
                    THEN 'data/raw/openplay/data-v0.1.0/events_eng_2223.parquet'
                WHEN e.comp = 'eng' AND e.season = '2324'
                    THEN 'data/raw/openplay/data-v0.1.0/events_eng_2324.parquet'
                ELSE 'data/raw/openplay/data-v0.1.0/events_fra_2425.parquet'
            END AS source_raw_file
        FROM events e
        JOIN target_matches m ON e.match_id = m.match_id
        """
    )

    excluded = {
        "match_id",
        "comp",
        "season",
        "date",
        "team_id",
        "opponent_id",
        "player_id",
        "minute_on",
        "minute_off",
        "minutes_played",
        "pass_pct",
    }
    stats_description = connection.execute(
        "DESCRIBE SELECT * FROM player_stats"
    ).fetchall()
    metric_columns = [
        row[0]
        for row in stats_description
        if row[0] not in excluded
        and any(
            kind in row[1].upper()
            for kind in ("INT", "FLOAT", "DOUBLE", "DECIMAL")
        )
    ]
    additive_sums = ",\n                ".join(
        f"coalesce(sum(s.{_quote_identifier(name)}), 0) "
        f"AS {_quote_identifier(name)}"
        for name in metric_columns
    )
    coalesced_metrics = ",\n            ".join(
        f"coalesce(p.{_quote_identifier(name)}, 0) "
        f"AS {_quote_identifier(name)}"
        for name in metric_columns
    )
    player_season_query = f"""
        WITH player_stats AS (
            SELECT comp, season, team_id, player_id,
                {additive_sums},
                100.0 * sum(passes_completed) / nullif(sum(passes), 0)
                    AS pass_pct
            FROM target_player_stats s
            GROUP BY comp, season, team_id, player_id
        )
        , lineup_stats AS (
            SELECT comp, season, team_id, target_team, player_id, player,
                count(*) AS squad_selections,
                count(*) FILTER (WHERE played) AS appearances,
                sum(CASE WHEN is_starter THEN 1 ELSE 0 END) AS starts,
                sum(minutes_played) AS minutes_played,
                mode(position) FILTER (
                    WHERE is_starter AND position <> 'Sub'
                ) AS primary_starting_position
            FROM target_lineups
            GROUP BY comp, season, team_id, target_team, player_id, player
        )
        SELECT
            'openplay (Noah Bair)' AS source_provider,
            'data-v0.1.0' AS source_release,
            'CC-BY-4.0' AS source_license,
            'openplay (Noah Bair), https://github.com/nlbair/openplay'
                AS attribution,
            'https://github.com/nlbair/openplay/releases/tag/data-v0.1.0'
                AS source_url,
            'data/raw/openplay/data-v0.1.0/player_match_stats.parquet; '
                || 'data/raw/openplay/data-v0.1.0/lineups.parquet'
                AS raw_response_files,
            'data/raw/openplay/data-v0.1.0/DATA_DICTIONARY.md'
                AS metric_definitions_file,
            l.comp, l.season, l.team_id, l.target_team AS team,
            l.player_id, l.player, l.squad_selections, l.appearances,
            l.starts, l.minutes_played, l.primary_starting_position,
            {coalesced_metrics},
            p.pass_pct AS pass_pct
        FROM lineup_stats l
        LEFT JOIN player_stats p
          ON l.comp = p.comp AND l.season = p.season
         AND l.team_id = p.team_id AND l.player_id = p.player_id
        ORDER BY l.comp, l.season, l.target_team, l.player
    """
    queries = {
        "player_season_stats.csv": (player_season_query, "CSV"),
        "player_match_stats.csv": (
            """
                SELECT 'openplay (Noah Bair)' AS source_provider,
                    'data-v0.1.0' AS source_release, 'CC-BY-4.0' AS source_license,
                    'openplay (Noah Bair), https://github.com/nlbair/openplay' AS attribution,
                    * FROM target_player_stats ORDER BY comp, season, date, player
            """,
            "CSV",
        ),
        "lineups.csv": (
            """
            SELECT 'openplay (Noah Bair)' AS source_provider,
                'data-v0.1.0' AS source_release, 'CC-BY-4.0' AS source_license,
                'openplay (Noah Bair), https://github.com/nlbair/openplay' AS attribution,
                * FROM target_lineups ORDER BY comp, season, date, team, player
            """,
            "CSV",
        ),
        "matches.csv": (
            """
            SELECT 'openplay (Noah Bair)' AS source_provider,
                'data-v0.1.0' AS source_release, 'CC-BY-4.0' AS source_license,
                'openplay (Noah Bair), https://github.com/nlbair/openplay' AS attribution,
                * FROM target_matches ORDER BY comp, season, date
            """,
            "CSV",
        ),
        "team_match_stats.csv": (
            """
            SELECT 'openplay (Noah Bair)' AS source_provider,
                'data-v0.1.0' AS source_release, 'CC-BY-4.0' AS source_license,
                'openplay (Noah Bair), https://github.com/nlbair/openplay' AS attribution,
                * FROM target_team_stats ORDER BY comp, season, date, target_team
            """,
            "CSV",
        ),
        "formations.csv": (
            """
            SELECT 'openplay (Noah Bair)' AS source_provider,
                'data-v0.1.0' AS source_release, 'CC-BY-4.0' AS source_license,
                'openplay (Noah Bair), https://github.com/nlbair/openplay' AS attribution,
                * FROM target_formations
                ORDER BY match_id, period, start_expanded_minute
            """,
            "CSV",
        ),
        "target_match_events.parquet": (
            "SELECT * FROM target_events "
            "ORDER BY comp, season, match_id, expanded_minute, event_id",
            "PARQUET",
        ),
    }
    derived_assets: dict[str, dict[str, Any]] = {}
    for name, (query, file_format) in queries.items():
        destination = output_root / name
        digest = _write_query(
            connection,
            query,
            destination,
            file_format=file_format,
        )
        count_query = (
            "SELECT count(*) FROM read_parquet(?)"
            if file_format == "PARQUET"
            else "SELECT count(*) FROM read_csv_auto(?)"
        )
        rows = connection.execute(count_query, [str(destination)]).fetchone()[0]
        derived_assets[name] = {
            "path": _relative(destination),
            "sha256": digest,
            "bytes": destination.stat().st_size,
            "rows": rows,
        }

    expected_matches = {("eng", "2223"): 38, ("eng", "2324"): 38, ("fra", "2425"): 34}
    validation: dict[str, Any] = {}
    issues_path = RAW_ROOT / "data_issues.csv"
    for comp, season in expected_matches:
        match_summary = connection.execute(
            """
            SELECT count(DISTINCT match_id),
                   count(DISTINCT match_id) FILTER (WHERE n_events > 0),
                   count(DISTINCT match_id) FILTER (WHERE score_matches_events)
            FROM target_matches WHERE comp = ? AND season = ?
            """,
            [comp, season],
        ).fetchone()
        lineup_summary = connection.execute(
            """
            SELECT count(*), count(DISTINCT player_id),
                   count(*) FILTER (WHERE is_starter),
                   count(*) FILTER (WHERE played),
                   count(*) FILTER (WHERE player_id IS NULL),
                   count(DISTINCT match_id) FILTER (WHERE is_starter)
            FROM target_lineups WHERE comp = ? AND season = ?
            """,
            [comp, season],
        ).fetchone()
        bad_starter_matches = connection.execute(
            """
            SELECT count(*) FROM (
                SELECT match_id, count(*) FILTER (WHERE is_starter) AS starts
                FROM target_lineups WHERE comp = ? AND season = ?
                GROUP BY match_id HAVING starts <> 11
            )
            """,
            [comp, season],
        ).fetchone()[0]
        player_summary = connection.execute(
            """
            SELECT count(*), count(DISTINCT player_id),
                   count(*) FILTER (WHERE player_id IS NULL),
                   count(*) FILTER (WHERE pass_pct IS NULL),
                   count(DISTINCT match_id)
            FROM target_player_stats WHERE comp = ? AND season = ?
            """,
            [comp, season],
        ).fetchone()
        duplicate_player_matches = connection.execute(
            """
            SELECT count(*) FROM (
                SELECT match_id, player_id
                FROM target_player_stats WHERE comp = ? AND season = ?
                GROUP BY match_id, player_id HAVING count(*) > 1
            )
            """,
            [comp, season],
        ).fetchone()[0]
        unlinked_player_rows = connection.execute(
            """
            SELECT count(*)
            FROM target_player_stats s
            LEFT JOIN target_lineups l
              ON s.match_id = l.match_id AND s.player_id = l.player_id
             AND s.team_id = l.team_id
            WHERE s.comp = ? AND s.season = ? AND l.player_id IS NULL
            """,
            [comp, season],
        ).fetchone()[0]
        issue_count = connection.execute(
            """
            SELECT count(*) FROM read_csv_auto(?)
            WHERE comp = ? AND season = ?
              AND (lower(home_team) LIKE '%brighton%'
                OR lower(away_team) LIKE '%brighton%'
                OR lower(home_team) LIKE '%marseille%'
                OR lower(away_team) LIKE '%marseille%')
            """,
            [str(issues_path), comp, season],
        ).fetchone()[0]
        key = f"{comp}_{season}"
        expected = expected_matches[(comp, season)]
        validation[key] = {
            "matches": match_summary[0],
            "matches_with_events": match_summary[1],
            "matches_reconciled_to_event_scores": match_summary[2],
            "matchday_squad_rows": lineup_summary[0],
            "unique_matchday_squad_players": lineup_summary[1],
            "starter_rows": lineup_summary[2],
            "played_lineup_rows": lineup_summary[3],
            "missing_lineup_player_ids": lineup_summary[4],
            "matches_with_starters": lineup_summary[5],
            "matches_with_invalid_starter_count": bad_starter_matches,
            "player_match_rows": player_summary[0],
            "unique_players_with_player_match_stats": player_summary[1],
            "missing_player_match_ids": player_summary[2],
            "player_match_rows_missing_pass_pct": player_summary[3],
            "matches_with_player_stats": player_summary[4],
            "duplicate_player_match_keys": duplicate_player_matches,
            "player_stats_without_lineup_record": unlinked_player_rows,
            "data_issue_rows": issue_count,
            "expected_matches": expected,
        }
        if (
            match_summary[0] != expected
            or match_summary[1] != expected
            or match_summary[2] != expected
            or lineup_summary[4] != 0
            or lineup_summary[5] != expected
            or bad_starter_matches != 0
            or player_summary[2] != 0
            or duplicate_player_matches != 0
            or unlinked_player_rows != 0
            or issue_count != 0
        ):
            raise ValueError(f"Target coverage validation failed for {key}")

    validation_record = {
        "validated_at_utc": _utc_now(),
        "release": RELEASE_TAG,
        "target_seasons": validation,
        "derived_assets": derived_assets,
        "player_season_metric_columns": metric_columns,
        "metric_aggregation": (
            "Count statistics and xG/xA are summed from player-match rows; "
            "appearances, starts, squad selections, minutes, and primary starting "
            "position are derived from lineups. Season pass_pct is weighted as "
            "100 * summed passes_completed / summed passes. Unused substitutes "
            "remain in the squad population with zero appearance metrics."
        ),
    }
    validation_path = output_root / "validation_summary.json"
    validation_text = json.dumps(validation_record, ensure_ascii=False, indent=2) + "\n"
    if validation_path.exists():
        existing = json.loads(validation_path.read_text(encoding="utf-8"))
        if existing["target_seasons"] != validation:
            raise ValueError(f"Existing validation results conflict with {validation_path}")
    validation_path.parent.mkdir(parents=True, exist_ok=True)
    temporary_path = validation_path.with_name(validation_path.name + ".tmp")
    temporary_path.write_text(validation_text, encoding="utf-8", newline="\n")
    temporary_path.replace(validation_path)
    derived_assets["validation_summary.json"] = {
        "path": _relative(validation_path),
        "sha256": _sha256(validation_path.read_bytes()),
        "bytes": validation_path.stat().st_size,
    }
    connection.close()
    return {
        "derived_assets": derived_assets,
        "validation": validation,
        "metric_columns": metric_columns,
    }


def _update_manifest(
    acquisition: dict[str, Any], normalized: dict[str, Any]
) -> None:
    with MANIFEST_PATH.open("r", encoding="utf-8") as file:
        manifest = json.load(file)
    entries = manifest.setdefault("openplay", [])
    release = acquisition["release"]
    record = {
        "provider": "openplay (Noah Bair)",
        "release": RELEASE_TAG,
        "release_url": release.get("html_url"),
        "repository_url": SOURCE_REPOSITORY,
        "source_data_description": (
            "Release states source match-event data was collected from public "
            "WhoScored.com match pages displaying Opta (Stats Perform) feed data."
        ),
        "license": LICENSE_NAME,
        "license_url": acquisition["license_url"],
        "attribution": "openplay (Noah Bair), https://github.com/nlbair/openplay",
        "underlying_rights_note": (
            "The release author publishes the dataset under CC BY 4.0; underlying "
            "WhoScored/Opta rights were not independently confirmed. Preserve "
            "attribution and review terms before external redistribution."
        ),
        "target_coverage": [
            {
                "team": "Brighton & Hove Albion",
                "competition": "Premier League",
                "season": "2022/2023",
                "event_file": _relative(RAW_ROOT / "events_eng_2223.parquet"),
            },
            {
                "team": "Brighton & Hove Albion",
                "competition": "Premier League",
                "season": "2023/2024",
                "event_file": _relative(RAW_ROOT / "events_eng_2324.parquet"),
            },
            {
                "team": "Olympique de Marseille",
                "competition": "Ligue 1",
                "season": "2024/2025",
                "event_file": _relative(RAW_ROOT / "events_fra_2425.parquet"),
            },
            {
                "team": "Tottenham Hotspur",
                "competition": "Premier League",
                "season": "2026/2027",
                "coverage": "Not included; release ends at 2025/2026.",
            },
        ],
        "metric_definitions_file": _relative(RAW_ROOT / "DATA_DICTIONARY.md"),
        "data_issues_file": _relative(RAW_ROOT / "data_issues.csv"),
        "known_gaps_file": _relative(RAW_ROOT / "known_gaps.csv"),
        "coverage_file": _relative(RAW_ROOT / "coverage.csv"),
        "derived_assets": normalized["derived_assets"],
        "target_validation": normalized["validation"],
        "season_stat_metric_columns": normalized["metric_columns"],
        "assets": acquisition["assets"],
        "retrieved_at_utc": acquisition["retrieved_at_utc"],
    }
    existing = next(
        (entry for entry in entries if entry.get("release") == RELEASE_TAG), None
    )
    if existing is None:
        entries.append(record)
    else:
        existing.update(record)

    temporary_path = MANIFEST_PATH.with_suffix(".json.tmp")
    with temporary_path.open("w", encoding="utf-8", newline="\n") as file:
        json.dump(manifest, file, ensure_ascii=False, indent=2)
        file.write("\n")
    temporary_path.replace(MANIFEST_PATH)


def main() -> None:
    logger = _logger()
    acquisition = _download_release(logger)
    normalized = _normalize_target_data()
    _update_manifest(acquisition, normalized)
    logger.info(
        "Acquired %s OpenPlay assets and wrote %s derived datasets into %s",
        len(acquisition["assets"]),
        len(normalized["derived_assets"]),
        ROOT / "data" / "derived" / "openplay",
    )


if __name__ == "__main__":
    main()
