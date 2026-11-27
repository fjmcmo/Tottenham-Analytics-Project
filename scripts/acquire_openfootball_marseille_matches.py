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
RAW_FILE = RAW_ROOT / "openfootball" / "france_ligue1_2024-2025.json"
DERIVED_FILE = (
    ROOT / "data" / "derived" / "openfootball" / "marseille_ligue1_2024-2025.csv"
)
MANIFEST_FILE = RAW_ROOT / "manifest.json"
SOURCE_URL = (
    "https://raw.githubusercontent.com/openfootball/football.json/"
    "master/2024-25/fr.1.json"
)
SOURCE_LICENSE_URL = "https://github.com/openfootball/football.json"
SOURCE_LICENSE = "Public domain, as stated by the OpenFootball repository"
MARSEILLE_NAME = "Olympique de Marseille"
EXPECTED_LEAGUE_MATCHES = 306
EXPECTED_MARSEILLE_MATCHES = 34
REQUEST_INTERVAL_SECONDS = 1.0
TIMEOUT_SECONDS = 30


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _logger() -> logging.Logger:
    logger = logging.getLogger("openfootball_marseille_acquisition")
    logger.setLevel(logging.INFO)
    if not logger.handlers:
        logger.addHandler(logging.StreamHandler())
    return logger


def _load_raw(logger: logging.Logger) -> tuple[bytes, dict[str, Any], bool]:
    if RAW_FILE.exists():
        body = RAW_FILE.read_bytes()
        return body, json.loads(body), False

    RAW_FILE.parent.mkdir(parents=True, exist_ok=True)
    time.sleep(REQUEST_INTERVAL_SECONDS)
    request = Request(
        SOURCE_URL,
        headers={
            "Accept": "application/json",
            "User-Agent": "Tottenham-Analytics-Project/1.0 (read-only acquisition)",
        },
    )
    try:
        with urlopen(request, timeout=TIMEOUT_SECONDS) as response:
            body = response.read()
    except (HTTPError, URLError, TimeoutError, OSError):
        logger.exception("Could not retrieve OpenFootball data from %s", SOURCE_URL)
        raise

    payload = json.loads(body)
    temporary_path = RAW_FILE.with_suffix(".json.tmp")
    temporary_path.write_bytes(body)
    temporary_path.replace(RAW_FILE)
    return body, payload, True


def _validate(payload: dict[str, Any]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    if payload.get("name") != "French Ligue 1 2024/25":
        raise ValueError(f"Unexpected competition/season: {payload.get('name')!r}")

    matches = payload.get("matches")
    if not isinstance(matches, list) or len(matches) != EXPECTED_LEAGUE_MATCHES:
        raise ValueError(
            "Expected 306 Ligue 1 matches; "
            f"received {len(matches) if isinstance(matches, list) else 'invalid payload'}"
        )

    keys: set[tuple[str, str, str]] = set()
    missing_scores: list[dict[str, Any]] = []
    marseille_matches: list[dict[str, Any]] = []
    for match in matches:
        key = (str(match.get("date")), str(match.get("team1")), str(match.get("team2")))
        if key in keys:
            raise ValueError(f"Duplicate fixture record: {key}")
        keys.add(key)

        score = match.get("score", {}).get("ft")
        if not isinstance(score, list) or len(score) != 2:
            missing_scores.append(match)
        if MARSEILLE_NAME in (match.get("team1"), match.get("team2")):
            marseille_matches.append(match)

    if missing_scores:
        raise ValueError(f"{len(missing_scores)} fixtures have no full-time score")
    if len(marseille_matches) != EXPECTED_MARSEILLE_MATCHES:
        raise ValueError(
            f"Expected 34 Marseille league fixtures; found {len(marseille_matches)}"
        )
    return matches, marseille_matches


def _derived_rows(
    matches: list[dict[str, Any]], raw_file: str, retrieved_at: str
) -> list[dict[str, Any]]:
    rows = []
    for match in matches:
        full_time = match["score"]["ft"]
        half_time = match.get("score", {}).get("ht", [])
        rows.append(
            {
                "source": "OpenFootball",
                "provider_match_id": "",
                "competition": "French Ligue 1",
                "season": "2024/2025",
                "matchday": match.get("round", ""),
                "date": match.get("date", ""),
                "time": match.get("time", ""),
                "home_team": match.get("team1", ""),
                "away_team": match.get("team2", ""),
                "home_score": full_time[0],
                "away_score": full_time[1],
                "home_half_time_score": half_time[0] if len(half_time) == 2 else "",
                "away_half_time_score": half_time[1] if len(half_time) == 2 else "",
                "source_url": SOURCE_URL,
                "source_license": SOURCE_LICENSE,
                "raw_response_file": raw_file,
                "retrieved_at_utc": retrieved_at,
            }
        )
    return rows


def _write_csv_without_overwrite(rows: list[dict[str, Any]]) -> None:
    DERIVED_FILE.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = list(rows[0])
    if DERIVED_FILE.exists():
        with DERIVED_FILE.open("r", newline="", encoding="utf-8-sig") as file:
            existing = list(csv.DictReader(file))
        expected = [
            {key: str(value) for key, value in row.items()} for row in rows
        ]
        if existing == expected:
            return
        raise FileExistsError(
            f"Refusing to overwrite existing derived dataset: {DERIVED_FILE}"
        )

    temporary_path = DERIVED_FILE.with_suffix(".csv.tmp")
    with temporary_path.open("w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)
    temporary_path.replace(DERIVED_FILE)


def _update_manifest(
    *,
    body: bytes,
    league_match_count: int,
    marseille_match_count: int,
    retrieved_at: str,
    cache_reused: bool,
) -> None:
    with MANIFEST_FILE.open("r", encoding="utf-8") as file:
        manifest = json.load(file)

    acquisitions = manifest.setdefault("openfootball", [])
    existing = next(
        (
            item
            for item in acquisitions
            if item.get("source_url") == SOURCE_URL
        ),
        None,
    )
    record = {
        "provider": "OpenFootball",
        "competition": "French Ligue 1",
        "season": "2024/2025",
        "source_url": SOURCE_URL,
        "license_url": SOURCE_LICENSE_URL,
        "license": SOURCE_LICENSE,
        "raw_file": str(RAW_FILE.relative_to(ROOT)).replace("\\", "/"),
        "raw_sha256": _sha256(body),
        "derived_marseille_matches_file": str(
            DERIVED_FILE.relative_to(ROOT)
        ).replace("\\", "/"),
        "league_match_rows": league_match_count,
        "marseille_match_rows": marseille_match_count,
        "provider_match_ids_available": False,
        "player_statistics_available": False,
        "lineups_or_events_available": False,
        "metric_definitions": {
            "date": "Match date as supplied by OpenFootball",
            "time": "Local kickoff time as supplied by OpenFootball",
            "home_score": "Home-team full-time goals",
            "away_score": "Away-team full-time goals",
            "home_half_time_score": "Home-team half-time goals, when supplied",
            "away_half_time_score": "Away-team half-time goals, when supplied",
            "matchday": "Source round label",
            "player_or_team_performance_metrics": "Not provided by this dataset",
        },
        "retrieved_at_utc": retrieved_at,
        "cache_reused_this_run": cache_reused,
    }
    if existing is None:
        acquisitions.append(record)
    else:
        existing.update(record)

    temporary_path = MANIFEST_FILE.with_suffix(".json.tmp")
    with temporary_path.open("w", encoding="utf-8", newline="\n") as file:
        json.dump(manifest, file, ensure_ascii=False, indent=2)
        file.write("\n")
    temporary_path.replace(MANIFEST_FILE)


def main() -> None:
    logger = _logger()
    body, payload, downloaded = _load_raw(logger)
    league_matches, marseille_matches = _validate(payload)
    retrieved_at = (
        datetime.fromtimestamp(RAW_FILE.stat().st_mtime, timezone.utc).isoformat()
    )
    raw_relative_path = str(RAW_FILE.relative_to(ROOT)).replace("\\", "/")
    rows = _derived_rows(marseille_matches, raw_relative_path, retrieved_at)

    _write_csv_without_overwrite(rows)
    _update_manifest(
        body=body,
        league_match_count=len(league_matches),
        marseille_match_count=len(rows),
        retrieved_at=retrieved_at,
        cache_reused=not downloaded,
    )
    logger.info(
        "Validated %s Ligue 1 matches and wrote %s Marseille matches",
        len(league_matches),
        len(rows),
    )


if __name__ == "__main__":
    main()
