"""Local, source-aware Tottenham squad and team analysis."""

from __future__ import annotations

import csv
import math
from datetime import datetime
from pathlib import Path
from typing import Any

from app.scouting import ROLE_PROFILES, evaluate_player_for_role


PROJECT_ROOT = Path(__file__).resolve().parents[1]
FOOTBALL_DATA_PATH = (
    PROJECT_ROOT / "data" / "raw" / "football_data" / "2026-2027" / "E0.csv"
)
FOTMOB_TEAM_SNAPSHOT_PATH = (
    PROJECT_ROOT
    / "data"
    / "derived"
    / "fotmob_team"
    / "2026-2027"
    / "tottenham_team_snapshot.csv"
)

ROLE_ORDER = (
    "goalkeeper",
    "centre-back",
    "fullback",
    "defensive-midfielder",
    "central-midfielder",
    "attacking-midfielder",
    "winger",
    "striker",
)

ROLE_POSITION_TERMS = {
    "goalkeeper": ("keeper", "goalkeeper"),
    "centre-back": ("center-back", "centre-back", "center back", "centre back"),
    "fullback": (
        "left-back",
        "right-back",
        "full-back",
        "fullback",
        "wing-back",
        "wing back",
        "wingback",
    ),
    "defensive-midfielder": ("defensive midfielder", "defensive-midfielder"),
    "central-midfielder": ("central midfielder", "central-midfielder"),
    "attacking-midfielder": ("attacking midfielder", "attacking-midfielder"),
    "winger": ("winger",),
    "striker": ("striker", "centre-forward", "center-forward", "centre forward", "center forward"),
}

TACTICAL_PRINCIPLES: tuple[dict[str, Any], ...] = (
    {
        "key": "build-up",
        "label": "Build-up and press resistance",
        "roles": ("goalkeeper", "centre-back", "defensive-midfielder"),
        "requirement": (
            "The goalkeeper, centre-backs, and deep midfield options must "
            "offer safe short outlets, progress through a press, and recognize "
            "when a longer route is preferable."
        ),
        "team_evidence": (
            "FotMob reports 62.9% possession, 507.6 accurate passes per match, "
            "and 16.5 accurate long balls per match. These team-level snapshot "
            "figures describe possession/distribution volume, not pressure "
            "resistance or individual responsibility."
        ),
        "gaps": (
            "No verified pressured-reception outcomes, turnovers under "
            "pressure, pass direction/zone splits, keeper distribution choices, "
            "or match-position/lineup data."
        ),
    },
    {
        "key": "midfield",
        "label": "Pivot structure and midfield connections",
        "roles": (
            "defensive-midfielder",
            "central-midfielder",
            "attacking-midfielder",
        ),
        "requirement": (
            "A stable deep base must connect to players receiving between "
            "opposition lines, progress possession, and cover central space "
            "when teammates rotate forward."
        ),
        "team_evidence": (
            "The 24 reviewed reports contain provider-labelled line-breaking "
            "passes, passing, recovery, and chance-creation fields for some "
            "players. The source position labels identify possible candidates "
            "only; they do not establish a pivot, a double-pivot structure, or "
            "between-lines reception."
        ),
        "gaps": (
            "No lineup/formation spells, actual player positions, reception "
            "locations, pressure context, progressive carries, or role-specific "
            "defensive coverage."
        ),
    },
    {
        "key": "attacking",
        "label": "Attacking links and chance production",
        "roles": ("attacking-midfielder", "winger", "striker"),
        "requirement": (
            "Wide forwards should threaten inside channels, midfielders should "
            "connect and create, and the striker should link play as well as "
            "finish chances."
        ),
        "team_evidence": (
            "Football-Data records 10 goals, 148 shots, 40 shots on target, "
            "and 11.63 xG across nine matches. FotMob separately reports "
            "23 big chances, 18 missed, 318 opposition-box touches, and "
            "12.4 xG; its exact fixture window is not documented."
        ),
        "gaps": (
            "No validated player-level chance sequences, shot locations, "
            "passes received, link-up events, role assignment, or common xG "
            "definition across the sources."
        ),
    },
    {
        "key": "defensive",
        "label": "Pressing, transitions, and defensive organization",
        "roles": (
            "goalkeeper",
            "centre-back",
            "fullback",
            "defensive-midfielder",
            "central-midfielder",
            "attacking-midfielder",
            "winger",
            "striker",
        ),
        "requirement": (
            "The front line must coordinate pressure, midfielders must react "
            "to central turnovers, and the back line must protect space and "
            "remain organized during transitions."
        ),
        "team_evidence": (
            "Football-Data records 10 goals conceded and 10.05 xG conceded "
            "in nine matches. FotMob reports 7.5 interceptions, 17.5 tackles, "
            "20.4 clearances, and 4.6 final-third possession wins per match; "
            "these are team-level counts/averages, not measures of pressing "
            "quality or transition control."
        ),
        "gaps": (
            "No pressure events, counter-press outcomes, high-turnover "
            "sequences, transition-state data, tracking, or defensive-shape "
            "observations."
        ),
    },
)


def _number(value: str, field: str, *, integer: bool = False) -> float | int:
    try:
        parsed = float(value)
    except (TypeError, ValueError) as error:
        raise ValueError(f"Invalid Football-Data value for {field}: {value!r}.") from error
    if not math.isfinite(parsed):
        raise ValueError(f"Non-finite Football-Data value for {field}.")
    if integer:
        if not parsed.is_integer():
            raise ValueError(f"Expected an integer Football-Data value for {field}.")
        return int(parsed)
    return parsed


def _mean(total: float | int, matches: int) -> float:
    return round(total / matches, 2)


def load_football_data_summary(
    path: Path = FOOTBALL_DATA_PATH,
) -> dict[str, Any]:
    required = {
        "Date",
        "HomeTeam",
        "AwayTeam",
        "FTHG",
        "FTAG",
        "HxG",
        "AxG",
        "HS",
        "AS",
        "HST",
        "AST",
        "HC",
        "AC",
        "HF",
        "AF",
        "HY",
        "AY",
        "HR",
        "AR",
    }
    matches: list[dict[str, Any]] = []
    with path.open("r", encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source)
        missing = required - set(reader.fieldnames or [])
        if missing:
            raise ValueError(
                "Football-Data E0.csv is missing columns: "
                + ", ".join(sorted(missing))
            )
        for row in reader:
            if row["HomeTeam"] != "Tottenham" and row["AwayTeam"] != "Tottenham":
                continue
            home = row["HomeTeam"] == "Tottenham"
            try:
                played = datetime.strptime(row["Date"], "%d/%m/%Y")
            except ValueError as error:
                raise ValueError(
                    f"Invalid Tottenham fixture date in Football-Data: {row['Date']!r}."
                ) from error
            matches.append(
                {
                    "date": played,
                    "date_display": played.strftime("%d %b %Y"),
                    "opponent": row["AwayTeam"] if home else row["HomeTeam"],
                    "venue": "Home" if home else "Away",
                    "goals_for": _number(row["FTHG"] if home else row["FTAG"], "goals", integer=True),
                    "goals_against": _number(row["FTAG"] if home else row["FTHG"], "goals against", integer=True),
                    "xg_for": _number(row["HxG"] if home else row["AxG"], "xG"),
                    "xg_against": _number(row["AxG"] if home else row["HxG"], "xGA"),
                    "shots": _number(row["HS"] if home else row["AS"], "shots", integer=True),
                    "shots_on_target": _number(row["HST"] if home else row["AST"], "shots on target", integer=True),
                    "corners": _number(row["HC"] if home else row["AC"], "corners", integer=True),
                    "fouls": _number(row["HF"] if home else row["AF"], "fouls", integer=True),
                    "yellow_cards": _number(row["HY"] if home else row["AY"], "yellow cards", integer=True),
                    "red_cards": _number(row["HR"] if home else row["AR"], "red cards", integer=True),
                }
            )

    matches.sort(key=lambda match: match["date"])
    if not matches:
        raise ValueError("Football-Data E0.csv contains no Tottenham fixtures.")
    if len({match["date"] for match in matches}) != len(matches):
        raise ValueError("Football-Data E0.csv contains duplicate Tottenham dates.")

    totals: dict[str, float | int] = {
        key: sum(match[key] for match in matches)
        for key in (
            "goals_for",
            "goals_against",
            "xg_for",
            "xg_against",
            "shots",
            "shots_on_target",
            "corners",
            "fouls",
            "yellow_cards",
            "red_cards",
        )
    }
    totals["clean_sheets"] = sum(match["goals_against"] == 0 for match in matches)
    totals["wins"] = sum(match["goals_for"] > match["goals_against"] for match in matches)
    totals["draws"] = sum(match["goals_for"] == match["goals_against"] for match in matches)
    totals["losses"] = sum(match["goals_for"] < match["goals_against"] for match in matches)
    match_count = len(matches)
    averages = {
        key: _mean(totals[key], match_count)
        for key in (
            "goals_for",
            "goals_against",
            "xg_for",
            "xg_against",
            "shots",
            "shots_on_target",
            "corners",
            "fouls",
        )
    }
    return {
        "source": "data/raw/football_data/2026-2027/E0.csv",
        "competition": "Premier League",
        "season": "2026/27",
        "match_count": match_count,
        "date_from": matches[0]["date_display"],
        "date_to": matches[-1]["date_display"],
        "totals": totals,
        "averages": averages,
        "matches": matches,
    }


def load_fotmob_team_snapshot(
    path: Path = FOTMOB_TEAM_SNAPSHOT_PATH,
) -> list[dict[str, str]]:
    with path.open("r", encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source)
        required = {
            "metric_key",
            "metric",
            "value",
            "unit",
            "aggregation",
            "group",
            "definition_note",
            "coverage_note",
            "source",
            "source_url",
            "season",
            "snapshot_date",
        }
        missing = required - set(reader.fieldnames or [])
        if missing:
            raise ValueError(
                "FotMob team snapshot is missing columns: "
                + ", ".join(sorted(missing))
            )
        rows = list(reader)
    if not rows:
        raise ValueError("FotMob team snapshot contains no metrics.")
    keys = [row["metric_key"] for row in rows]
    if len(set(keys)) != len(keys):
        raise ValueError("FotMob team snapshot contains duplicate metric keys.")
    return rows


def _role_candidates(
    players: list[dict[str, Any]], role_key: str
) -> list[dict[str, Any]]:
    candidates: list[dict[str, Any]] = []
    for player in players:
        positions = (
            player["primary_position"],
            player["secondary_positions"],
        )
        if not any(
            term in position.casefold()
            for position in positions
            for term in ROLE_POSITION_TERMS[role_key]
        ):
            continue
        evaluation = evaluate_player_for_role(player, role_key)
        candidates.append(
            {
                "id": player["id"],
                "name": player["name"],
                "position": player["primary_position"],
                "secondary_positions": player["secondary_positions"],
                "minutes": player["minutes_display"],
                "appearances": player["appearances_display"],
                "observed_count": evaluation["available_count"],
                "coverage_label": evaluation["coverage_label"],
                "signals": evaluation["signals"],
                "current_report_available": player.get("current_report_available", True),
            }
        )
    return candidates


def _build_team_comparisons(team: dict[str, Any], snapshot: list[dict[str, str]]) -> list[dict[str, str]]:
    snapshot_by_key = {row["metric_key"]: row for row in snapshot}
    pairs = (
        ("Goals per match", "goals_for", "goals_per_match", "rate"),
        ("Goals conceded per match", "goals_against", "goals_conceded_per_match", "rate"),
        ("Shots on target per match", "shots_on_target", "shots_on_target_per_match", "rate"),
        ("xG total", "xg_for", "expected_goals", "total"),
        ("xG conceded total", "xg_against", "expected_goals_conceded", "total"),
        ("Clean sheets", "clean_sheets", "clean_sheets", "count"),
        ("Corners", "corners", "corners", "count"),
    )
    comparisons: list[dict[str, str]] = []
    for label, field, snapshot_key, kind in pairs:
        row = snapshot_by_key[snapshot_key]
        if kind == "rate":
            local = team["averages"][field]
            local_label = f"{local:.2f} / match"
            fotmob_label = f"{float(row['value']):.1f} / match"
            note = (
                "Both are per-match figures, but the FotMob fixture window is "
                "unknown; the difference is descriptive, not a reconciled delta."
            )
        elif kind == "total":
            local = team["totals"][field]
            local_label = f"{local:.2f}"
            fotmob_label = row["value"]
            note = (
                "Both are totals, but their fixture coverage is not aligned or "
                "documented; no numerical difference is calculated."
            )
        else:
            local = team["totals"][field]
            local_label = str(local)
            fotmob_label = row["value"]
            note = (
                "The counts happen to match, but the FotMob fixture coverage "
                "is unknown; this does not verify equivalent coverage."
            )
        comparisons.append(
            {
                "metric": label,
                "football_data": local_label,
                "fotmob": fotmob_label,
                "note": note,
            }
        )
    return comparisons


def build_squad_analysis(
    players: list[dict[str, Any]],
    *,
    supplemental_players: list[dict[str, Any]] | None = None,
    football_data_path: Path = FOOTBALL_DATA_PATH,
    fotmob_snapshot_path: Path = FOTMOB_TEAM_SNAPSHOT_PATH,
) -> dict[str, Any]:
    team = load_football_data_summary(football_data_path)
    snapshot = load_fotmob_team_snapshot(fotmob_snapshot_path)
    supplemental_players = supplemental_players or []
    roles: list[dict[str, Any]] = []
    candidates_by_role: dict[str, list[dict[str, Any]]] = {}
    for role_key in ROLE_ORDER:
        role = ROLE_PROFILES[role_key]
        candidates = _role_candidates(players, role_key)
        candidates_by_role[role_key] = candidates
        supplemental_candidates = _role_candidates(supplemental_players, role_key)
        roles.append(
            {
                "key": role_key,
                "label": role["label"],
                "summary": role["summary"],
                "requirements": role["requirements"],
                "unmeasured_signals": [
                    signal["label"] for signal in role["signals"] if signal["field"] is None
                ],
                "candidates": candidates + supplemental_candidates,
                "candidate_count": len(candidates),
                "supplemental_count": len(supplemental_candidates),
                "covered_candidate_count": sum(
                    candidate["observed_count"] > 0 for candidate in candidates
                ),
            }
        )

    principles = []
    for principle in TACTICAL_PRINCIPLES:
        candidate_ids = {
            candidate["id"]
            for role_key in principle["roles"]
            for candidate in candidates_by_role[role_key]
        }
        principles.append(
            {
                **principle,
                "candidate_names": [
                    player["name"]
                    for player in players
                    if player["id"] in candidate_ids
                ],
            }
        )

    unique_report_ids = {player["id"] for player in players}
    mapped_ids = {
        candidate["id"]
        for role in roles
        for candidate in role["candidates"]
    }
    return {
        "team": team,
        "team_snapshot": snapshot,
        "team_comparisons": _build_team_comparisons(team, snapshot),
        "roles": roles,
        "principles": principles,
        "report_player_count": len(unique_report_ids),
        "player_options": [
            {
                "id": player["id"],
                "name": player["name"],
                "position": player["primary_position"],
                "current_report_available": player.get("current_report_available", True),
            }
            for player in players + supplemental_players
        ],
        "unmapped_players": [
            player
            for player in players + supplemental_players
            if player["id"] not in mapped_ids
        ],
        "supplemental_count": len(supplemental_players),
        "roster_count": None,
        "sufficient_evidence_count": None,
        "roster_status": (
            "A complete current Tottenham roster is not available from a "
            "rights-cleared source in this project. The cached FPL roster is "
            "not used because its reuse permission is unresolved."
        ),
        "sample_status": (
            "The reviewed FotMob PDF reports are a subset, not a complete "
            "squad census. Position labels suggest candidate roles only; "
            "they do not verify match deployment."
        ),
        "evidence_status": (
            "A role-specific minutes/coverage threshold has not been defined, "
            "so no player is classified as having sufficient evidence."
        ),
        "snapshot_groups": tuple(dict.fromkeys(row["group"] for row in snapshot)),
    }
