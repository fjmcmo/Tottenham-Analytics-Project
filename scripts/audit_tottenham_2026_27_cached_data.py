from __future__ import annotations

import csv
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
RAW_FPL = ROOT / "data" / "raw" / "fpl"
SEASON_RAW = RAW_FPL / "2026-2027"
SEASON_DERIVED = ROOT / "data" / "derived" / "fpl" / "2026-2027"


def _read_json(path: Path) -> Any:
    with path.open(encoding="utf-8-sig") as file:
        return json.load(file)


def _read_csv(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8-sig", newline="") as file:
        return list(csv.DictReader(file))


def audit() -> dict[str, Any]:
    bootstrap = _read_json(RAW_FPL / "bootstrap-static.json")
    fixtures = _read_json(SEASON_RAW / "fixtures.json")
    manifest = _read_json(RAW_FPL.parent / "manifest.json")
    teams = bootstrap["teams"]
    spurs = next(team for team in teams if team.get("short_name") == "TOT")
    spurs_id = int(spurs["id"])
    players = bootstrap["elements"]
    current_spurs = [player for player in players if player.get("team") == spurs_id]
    spurs_fixtures = [
        fixture for fixture in fixtures
        if spurs_id in (fixture.get("team_h"), fixture.get("team_a"))
    ]
    finished_fixtures = [fixture for fixture in spurs_fixtures if fixture.get("finished")]
    stale_finished_schedule = [
        {
            "fixture_id": fixture.get("id"),
            "kickoff_time": fixture.get("kickoff_time"),
            "started": fixture.get("started"),
            "finished": fixture.get("finished"),
        }
        for fixture in spurs_fixtures
        if (fixture.get("kickoff_time") or "")[:10] <= datetime.now(timezone.utc).date().isoformat()
        and not fixture.get("finished")
    ]
    summary_dir = SEASON_RAW / "element_summaries"
    summary_ids = {
        int(path.stem) for path in summary_dir.glob("*.json")
        if path.stem.isdigit()
    }
    fixtures_by_id = {int(fixture["id"]): fixture for fixture in spurs_fixtures}
    player_appearances: dict[int, set[int]] = {}
    for player_id in sorted(summary_ids):
        summary = _read_json(summary_dir / f"{player_id}.json")
        appearances: set[int] = set()
        for history in summary.get("history", []):
            fixture_id = history.get("fixture")
            if fixture_id is None or int(fixture_id) not in fixtures_by_id:
                continue
            fixture = fixtures_by_id[int(fixture_id)]
            opponent_id = (
                fixture["team_a"] if fixture.get("team_h") == spurs_id else fixture["team_h"]
            )
            if (
                isinstance(history.get("minutes"), (int, float))
                and history["minutes"] > 0
                and history.get("opponent_team") == opponent_id
            ):
                appearances.add(int(fixture_id))
        if appearances:
            player_appearances[player_id] = appearances

    season_csv = SEASON_DERIVED / "premier_league_player_season_stats.csv"
    player_season_rows = _read_csv(season_csv)
    current_ids = {int(player["id"]) for player in current_spurs}
    stored_spurs_rows = [
        row for row in player_season_rows
        if row.get("current_team_name_at_retrieval") == spurs.get("name")
    ]
    minutes_field = "minutes"
    players_with_minutes = [
        row for row in stored_spurs_rows
        if float(row.get(minutes_field) or 0) > 0
    ]

    player_match_csv = (
        SEASON_DERIVED / "tottenham_player_match_stats_with_fixture_context.csv"
    )
    player_match_rows = _read_csv(player_match_csv)
    appearance_rows = [
        row for row in player_match_rows
        if row.get("team_id_for_fixture") == str(spurs_id)
        and float(row.get("minutes") or 0) > 0
    ]

    fpl_manifest_entry = next(
        entry for entry in manifest["fpl"]
        if entry.get("season") == "2026/2027" and entry.get("team_id") == spurs_id
    )
    retrieval_times = [
        fpl_manifest_entry["bootstrap_retrieved_at_utc"],
        fpl_manifest_entry["fixtures_retrieved_at_utc"],
    ]
    latest_completed = max(
        (fixture for fixture in finished_fixtures),
        key=lambda fixture: fixture.get("kickoff_time") or "",
        default=None,
    )
    return {
        "audit_run_at_utc": datetime.now(timezone.utc).isoformat(),
        "source": "Existing local Official Fantasy Premier League API snapshots",
        "source_snapshot_retrieved_at_utc": retrieval_times,
        "premier_league_player_rows": len(players),
        "current_tottenham_roster_rows": len(current_spurs),
        "current_tottenham_roster_players_with_season_minutes": sum(
            float(player.get("minutes") or 0) > 0 for player in current_spurs
        ),
        "season_player_csv_rows": len(player_season_rows),
        "stored_tottenham_current_roster_rows": len(stored_spurs_rows),
        "stored_tottenham_current_roster_players_with_minutes": len(players_with_minutes),
        "cached_player_history_files": len(summary_ids),
        "histories_missing_for_current_spurs_roster": sorted(current_ids - summary_ids),
        "cached_histories_identifying_tottenham_appearances": len(player_appearances),
        "cached_tottenham_player_fixture_appearance_rows": len(appearance_rows),
        "tottenham_fixtures_in_schedule": len(spurs_fixtures),
        "completed_tottenham_fixtures_in_cached_snapshot": len(finished_fixtures),
        "latest_completed_tottenham_fixture": (
            {
                "fixture_id": latest_completed.get("id"),
                "kickoff_time": latest_completed.get("kickoff_time"),
            }
            if latest_completed
            else None
        ),
        "past_or_current_unfinished_fixtures_in_cached_snapshot": stale_finished_schedule,
        "comprehensive_appearance_population_verified": False,
        "reason_not_comprehensive": (
            "Only current-roster player histories were saved; players who appeared "
            "for Tottenham but are not on the current roster were not exhaustively "
            "checked. The fixture snapshot is also stale relative to the audit date."
        ),
        "acquisition_status": (
            "No bulk acquisition or player-season extraction was made. A single "
            "read-only web access check was made; the Premier League Terms of Use "
            "require prior written approval to create a database from its material."
        ),
    }


if __name__ == "__main__":
    print(json.dumps(audit(), ensure_ascii=False, indent=2))
