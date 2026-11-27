"""Local, source-preserving player scouting views."""

from __future__ import annotations

import csv
import math
import os
from pathlib import Path
from typing import Any


PROJECT_ROOT = Path(__file__).resolve().parents[1]
PLAYER_STATS_PATH = (
    PROJECT_ROOT
    / "data"
    / "derived"
    / "fotmob_pdf"
    / "player_season_stats.csv"
)

# This reviewed source-ID list is the 2026/27 Premier League subset documented
# in PDF_DATA_INTEGRATION_REPORT.md; other seasons and PL2 rows are excluded.
TOT_PLAYER_NAMES: dict[int, str] = {
    620618: "Rodrigo Bentancur",
    1386775: "Lucas Bergvall",
    276121: "Ben Davies",
    1356312: "Mateus Fernandes",
    966027: "Conor Gallagher",
    1323305: "Archie Gray",
    891743: "Mohammed Kudus",
    1341475: "Antonin Kinsky",
    935379: "Dejan Kulusevski",
    493165: "James Maddison",
    839204: "Omar Marmoush",
    976506: "Mykhaylo Mudryk",
    357880: "Andrew Robertson",
    1174337: "Savio",
    785411: "Marcos Senesi",
    941573: "Pedro Porro",
    654908: "Richarlison",
    591734: "Dominic Solanke",
    1288111: "Mathys Tel",
    867414: "Sandro Tonali",
    683402: "Tosin Adarabioyo",
    1097466: "Micky van de Ven",
    974618: "Jan Paul van Hecke",
    1052898: "Destiny Udogie",
}

SUPPLEMENTAL_PLAYER_NAMES: dict[int, str] = {
    862993: "Brandon Austin",
    7224: "Martin Dubravka",
    1341387: "Wilson Odobert",
    1173787: "Xavi Simons",
    1636112: "Luca Williams-Barnett",
}

METRIC_FIELDS: dict[str, dict[str, Any]] = {
    "headline_goals": {"label": "Goals", "kind": "count", "per90": True},
    "headline_assists": {"label": "Assists", "kind": "count", "per90": True},
    "expected_goals": {"label": "xG", "kind": "total", "per90": True},
    "non_penalty_xg": {"label": "Non-penalty xG", "kind": "total", "per90": True},
    "xg_on_target": {"label": "xG on target", "kind": "total", "per90": True},
    "shots": {"label": "Shots", "kind": "count", "per90": True},
    "shots_on_target": {"label": "Shots on target", "kind": "count", "per90": True},
    "expected_assists": {"label": "xA", "kind": "total", "per90": True},
    "successful_passes": {"label": "Successful passes", "kind": "count", "per90": True},
    "successful_passes_pct": {"label": "Successful passes %", "kind": "percent"},
    "accurate_long_balls": {"label": "Accurate long balls", "kind": "count", "per90": True},
    "accurate_long_balls_pct": {"label": "Accurate long balls %", "kind": "percent"},
    "line_breaking_passes": {
        "label": "Line-breaking passes",
        "kind": "count",
        "per90": True,
    },
    "chances_created": {"label": "Chances created", "kind": "count", "per90": True},
    "big_chances_created": {
        "label": "Big chances created",
        "kind": "count",
        "per90": True,
    },
    "successful_crosses": {
        "label": "Successful crosses",
        "kind": "count",
        "per90": True,
    },
    "successful_crosses_pct": {"label": "Successful crosses %", "kind": "percent"},
    "successful_dribbles": {
        "label": "Successful dribbles",
        "kind": "count",
        "per90": True,
    },
    "successful_dribbles_pct": {
        "label": "Successful dribbles %",
        "kind": "percent",
    },
    "duels_won": {"label": "Duels won", "kind": "count", "per90": True},
    "duels_won_pct": {"label": "Duels won %", "kind": "percent"},
    "aerial_duels_won": {"label": "Aerial duels won", "kind": "count", "per90": True},
    "aerial_duels_won_pct": {"label": "Aerial duels won %", "kind": "percent"},
    "touches": {"label": "Touches", "kind": "count", "per90": True},
    "touches_in_opposition_box": {
        "label": "Touches in opposition box",
        "kind": "count",
        "per90": True,
    },
    "dispossessed": {"label": "Dispossessed", "kind": "count", "per90": True},
    "defensive_contributions": {
        "label": "Defensive contributions",
        "kind": "count",
        "per90": True,
    },
    "tackles": {"label": "Tackles", "kind": "count", "per90": True},
    "interceptions": {"label": "Interceptions", "kind": "count", "per90": True},
    "blocked_shots": {"label": "Blocked shots", "kind": "count", "per90": True},
    "recoveries": {"label": "Recoveries", "kind": "count", "per90": True},
    "possession_won_final_third": {
        "label": "Possession won in final third",
        "kind": "count",
        "per90": True,
    },
    "dribbled_past": {"label": "Dribbled past", "kind": "count", "per90": True},
    "clearances": {"label": "Clearances", "kind": "count", "per90": True},
    "saves": {"label": "Saves", "kind": "count", "per90": True},
    "save_percentage": {"label": "Save percentage", "kind": "percent"},
    "goals_prevented": {"label": "Goals prevented", "kind": "total", "per90": True},
    "acted_as_sweeper": {
        "label": "Sweeper actions",
        "kind": "count",
        "per90": True,
    },
    "high_claims": {"label": "High claims", "kind": "count", "per90": True},
    "top_speed": {"label": "Top speed (source unit)", "kind": "physical"},
    "distance_covered": {
        "label": "Distance covered (source unit)",
        "kind": "physical",
    },
    "running_distance": {
        "label": "Running distance (source unit)",
        "kind": "physical",
    },
    "sprinting_distance": {
        "label": "Sprinting distance (source unit)",
        "kind": "physical",
    },
    "number_of_sprints": {
        "label": "Number of sprints",
        "kind": "count",
        "per90": True,
    },
}


def _signal(
    label: str,
    quality: str,
    field: str | None,
    why: str,
    *,
    limitation: str = "",
) -> dict[str, str | None]:
    return {
        "label": label,
        "quality": quality,
        "field": field,
        "why": why,
        "limitation": limitation,
    }


ROLE_PROFILES: dict[str, dict[str, Any]] = {
    "goalkeeper": {
        "label": "Goalkeeper",
        "summary": "Support first-phase build-up, vary distribution to beat the press, and protect space behind a high line.",
        "requirements": [
            "Calm short distribution and an effective longer option.",
            "Reliable shot-stopping, sweeping decisions, and cross handling.",
        ],
        "signals": [
            _signal("Passing security", "Possession / build-up", "successful_passes_pct", "Shows general pass completion.", limitation="The report does not separate short passes or passes under pressure."),
            _signal("Long distribution", "Possession / build-up", "accurate_long_balls_pct", "Shows source-reported long-ball accuracy.", limitation="Target quality and second-ball retention are not captured."),
            _signal("Shot-stopping", "Defending", "save_percentage", "Reports save percentage; evaluate alongside shots faced and shot quality."),
            _signal("Goals prevented", "Defending", "goals_prevented", "Source-specific estimate; its method is not independently validated."),
            _signal("Sweeping", "Defending", "acted_as_sweeper", "Shows reported sweeper actions, not the full opportunity set."),
            _signal("High claims", "Defending", "high_claims", "Shows reported claims, without crosses faced as denominator."),
            _signal("Movement output", "Physical", "top_speed", "Source-reported top speed.", limitation="The unit and collection method are not validated; top speed is not acceleration."),
            _signal("Distribution under pressure", "Essential but not measured", None, "Needs pressured receptions and outcomes."),
        ],
    },
    "centre-back": {
        "label": "Centre-back",
        "summary": "Progress through or around the first press, defend space behind the line, and protect the box.",
        "requirements": [
            "Secure receiving, line-breaking progression, and the judgment to carry or bypass pressure.",
            "Anticipation, recovery defending, and reliable aerial/ground duels.",
        ],
        "signals": [
            _signal("Pass completion", "Possession / build-up", "successful_passes_pct", "General distribution security.", limitation="Not adjusted for pass difficulty or pressure."),
            _signal("Line-breaking passes", "Possession / build-up", "line_breaking_passes", "Source label indicates forward progression.", limitation="FotMob's report does not provide a definition; do not treat as equivalent to OpenPlay progressive passes."),
            _signal("Accurate long balls", "Possession / build-up", "accurate_long_balls_pct", "Can indicate an option over a committed press.", limitation="Does not measure target quality or second balls."),
            _signal("Tackles", "Defending", "tackles", "Defensive action volume, not duel success or positioning."),
            _signal("Interceptions", "Defending", "interceptions", "Anticipatory action count; depends on opportunity and team context."),
            _signal("Aerial duel success", "Defending", "aerial_duels_won_pct", "Source-reported aerial success percentage.", limitation="Attempt count/context may be unavailable."),
            _signal("Clearances", "Defending", "clearances", "Clearance volume; higher is not inherently better."),
            _signal("Recovery speed proxy", "Physical", "top_speed", "Source-reported top speed.", limitation="Unit and collection method are not validated; this does not measure recovery decisions."),
            _signal("Passing under pressure", "Essential but not measured", None, "Needs pressure context and turnover outcomes."),
        ],
    },
    "fullback": {
        "label": "Fullback / wingback",
        "summary": "Create width or enter an inside lane, support overlaps/underlaps, and recover when possession turns over.",
        "requirements": [
            "Progressive passing/carrying and useful final-third delivery.",
            "One-versus-one defending, recovery, and repeat running.",
        ],
        "signals": [
            _signal("Line-breaking passes", "Possession / build-up", "line_breaking_passes", "Source-reported progression.", limitation="Definition is not supplied."),
            _signal("Cross delivery", "Attacking", "successful_crosses_pct", "Source-reported cross success.", limitation="Attempts and delivery locations may be unavailable."),
            _signal("Successful dribbles", "Attacking", "successful_dribbles_pct", "Measures take-on success, not all progressive carries."),
            _signal("Box involvement", "Attacking", "touches_in_opposition_box", "Shows touches in the opposition box."),
            _signal("Tackles and interceptions", "Defending", "tackles", "Tackles only; interceptions are shown separately below."),
            _signal("Interceptions", "Defending", "interceptions", "Defensive action count, not pressing or positioning."),
            _signal("Repeat high-intensity work", "Physical", "number_of_sprints", "Reported sprint count per 90 where minutes are available.", limitation="Unit/collection rules are not validated and match context is missing."),
            _signal("Overlap / underlap timing", "Essential but not measured", None, "Needs video or tracking annotation."),
            _signal("Progressive carries", "Essential but not measured", None, "Take-ons cannot substitute for carry progression."),
        ],
    },
    "defensive-midfielder": {
        "label": "Defensive midfielder / No. 6",
        "summary": "Offer a deep build-up outlet, connect or bypass pressure, and screen transitions behind advancing players.",
        "requirements": [
            "Press-resistant reception and progressive passing/carrying.",
            "Central screening, recovery, and cover when the fullbacks advance.",
        ],
        "signals": [
            _signal("Pass completion", "Possession / build-up", "successful_passes_pct", "General security; not pressure-adjusted."),
            _signal("Line-breaking passes", "Possession / build-up", "line_breaking_passes", "Source-reported progression.", limitation="Definition is not supplied."),
            _signal("Long-ball accuracy", "Possession / build-up", "accurate_long_balls_pct", "Can show an alternate route through a press.", limitation="Does not capture target or second-ball outcome."),
            _signal("Recoveries", "Defending", "recoveries", "Regain count; no location or opponent-possession denominator."),
            _signal("Interceptions", "Defending", "interceptions", "Anticipation count; not screening quality."),
            _signal("Tackles", "Defending", "tackles", "Action volume; duel attempts/outcomes may be unavailable."),
            _signal("Running output", "Physical", "running_distance", "Source-reported running distance.", limitation="Unit and accumulation method are not validated."),
            _signal("Pressured reception", "Essential but not measured", None, "Needs pressure/reception event labels."),
            _signal("Progressive carries", "Essential but not measured", None, "Requires validated carry sequences."),
            _signal("Rest-defence positioning", "Essential but not measured", None, "Requires tracking or structured video review."),
        ],
    },
    "central-midfielder": {
        "label": "Central midfielder / No. 8",
        "summary": "Connect the deep base to the front line, advance possession, support rotations, and recover after loss.",
        "requirements": [
            "Half-turn receiving, progressive actions, and combinations between lines.",
            "Counter-press response and positional cover for rotating teammates.",
        ],
        "signals": [
            _signal("Line-breaking passes", "Possession / build-up", "line_breaking_passes", "Source-reported progression.", limitation="Definition is not supplied."),
            _signal("Chance creation", "Attacking", "expected_assists", "xA is a provider estimate; models differ by source."),
            _signal("Chances created", "Attacking", "chances_created", "Source-labeled chance creation; definition is not supplied."),
            _signal("Successful dribbles", "Possession / build-up", "successful_dribbles_pct", "Take-on success, not progressive carrying."),
            _signal("Recoveries", "Defending", "recoveries", "Recovery count; no phase or possession adjustment."),
            _signal("Tackles", "Defending", "tackles", "Action volume, not pressing intensity."),
            _signal("Repeat running", "Physical", "number_of_sprints", "Reported sprint count per 90 where minutes are available.", limitation="Unit/collection rules are not validated and role context is missing."),
            _signal("Progressive carries", "Essential but not measured", None, "Requires validated carry sequences."),
            _signal("Pressing and cover", "Essential but not measured", None, "Requires pressure events or video annotation."),
        ],
    },
    "attacking-midfielder": {
        "label": "Attacking midfielder / No. 10",
        "summary": "Receive between the lines, link to the striker and wide attackers, create chances, and help screen the opposing pivot.",
        "requirements": [
            "Scanning, half-turn control, and combination play in tight spaces.",
            "Chance creation/threat plus disciplined pressing and counter-pressing.",
        ],
        "signals": [
            _signal("Expected assists", "Attacking", "expected_assists", "Provider-model estimate of chance creation."),
            _signal("Chances created", "Attacking", "chances_created", "Source-labeled creation count; definition is not supplied."),
            _signal("Big chances created", "Attacking", "big_chances_created", "Source-labeled high-value creation; definition is not supplied."),
            _signal("Goal threat", "Attacking", "non_penalty_xg", "Non-penalty xG, source-specific."),
            _signal("Dribble success", "Possession / build-up", "successful_dribbles_pct", "Take-on success; no pressure context."),
            _signal("Sprint output", "Physical", "sprinting_distance", "Source-reported sprinting distance.", limitation="Unit and collection method are not validated."),
            _signal("Between-lines receptions", "Essential but not measured", None, "Needs player locations and opponent-line context."),
            _signal("Press screening", "Essential but not measured", None, "Tackles are not pressure or screen outcomes."),
        ],
    },
    "winger": {
        "label": "Winger / inside forward",
        "summary": "Stretch the back line, attack inside channels, create or finish, and contribute to the press.",
        "requirements": [
            "One-versus-one threat and decision-making between outside and inside routes.",
            "Chance threat/creation, pressing angles, and recovery effort.",
        ],
        "signals": [
            _signal("Successful dribbles", "Possession / build-up", "successful_dribbles_pct", "Take-on success; not all carries."),
            _signal("Non-penalty xG", "Attacking", "non_penalty_xg", "Source-specific chance value."),
            _signal("Expected assists", "Attacking", "expected_assists", "Source-specific creation model."),
            _signal("Chance creation", "Attacking", "chances_created", "Source-labeled chance creation; definition is not supplied."),
            _signal("Cross delivery", "Attacking", "successful_crosses_pct", "Cross success; attempt count/location may be unavailable."),
            _signal("Box involvement", "Attacking", "touches_in_opposition_box", "Touches in the opposition box."),
            _signal("Sprint output", "Physical", "sprinting_distance", "Source-reported sprinting distance.", limitation="Unit and collection method are not validated."),
            _signal("Top speed", "Physical", "top_speed", "Source-reported top speed.", limitation="Unit and collection method are not validated; it does not measure acceleration."),
            _signal("Pressing actions", "Essential but not measured", None, "Needs pressure events and team context."),
            _signal("Progressive carries", "Essential but not measured", None, "Requires validated carry sequences."),
        ],
    },
    "striker": {
        "label": "Striker",
        "summary": "Pin defenders, link or lay off direct passes, rotate with the No. 10, threaten in behind, and lead the press.",
        "requirements": [
            "Secure link play and varied movement as a short or long build-up target.",
            "Open-play chance threat, pressing coordination, and duel competence.",
        ],
        "signals": [
            _signal("Non-penalty xG", "Attacking", "non_penalty_xg", "Source-specific chance value."),
            _signal("Goals", "Attacking", "headline_goals", "Outcome count; short samples are noisy."),
            _signal("Shots on target", "Attacking", "shots_on_target", "Volume/outcome signal; shot quality needs xG and locations."),
            _signal("Expected assists", "Attacking", "expected_assists", "Source-specific creation model."),
            _signal("Successful passes", "Possession / build-up", "successful_passes", "General passing volume, not specifically lay-offs or hold-up play."),
            _signal("Pass completion", "Possession / build-up", "successful_passes_pct", "General passing accuracy.", limitation="Does not identify pressure, pass difficulty, or link-up quality."),
            _signal("Box involvement", "Attacking", "touches_in_opposition_box", "Touches in the opposition box."),
            _signal("Aerial duels won", "Possession / build-up", "aerial_duels_won", "Aerial wins depend on opportunities and role."),
            _signal("Aerial duel success", "Possession / build-up", "aerial_duels_won_pct", "Source-reported aerial success; attempt count/context may be absent."),
            _signal("Dispossessed", "Possession / build-up", "dispossessed", "Times dispossessed, not a direct measure of hold-up ability.", limitation="Depends on touches, pressure, and role; fewer is not automatically better."),
            _signal("Repeat sprint output", "Physical", "number_of_sprints", "Reported sprint count per 90 where minutes are available.", limitation="Unit/collection rules are not validated and movement intent is unknown."),
            _signal("Link-up under pressure", "Essential but not measured", None, "Needs receptions, lay-offs, and turnover context."),
            _signal("Progressive passes received", "Essential but not measured", None, "Needs pass-reception locations and runner context."),
            _signal("Pressing contribution", "Essential but not measured", None, "Goals, tackles, or recoveries cannot substitute for pressure events."),
        ],
    },
}

POSITION_ROLE_MATCHES: tuple[tuple[str, str], ...] = (
    ("keeper", "goalkeeper"),
    ("goalkeeper", "goalkeeper"),
    ("center-back", "centre-back"),
    ("centre-back", "centre-back"),
    ("left-back", "fullback"),
    ("right-back", "fullback"),
    ("wing back", "fullback"),
    ("wing-back", "fullback"),
    ("defensive midfielder", "defensive-midfielder"),
    ("central midfielder", "central-midfielder"),
    ("attacking midfielder", "attacking-midfielder"),
    ("left winger", "winger"),
    ("right winger", "winger"),
    ("striker", "striker"),
    ("forward", "striker"),
)


def is_local_scouting_enabled() -> bool:
    """Keep supplied PDF-derived metrics off Vercel until wider rights exist."""
    return os.environ.get("VERCEL") != "1"


def _parse_number(raw_value: str | None) -> tuple[float | None, str]:
    if raw_value is None or not raw_value.strip():
        return None, "not_reported"
    try:
        value = float(raw_value.strip().replace(",", ""))
    except ValueError:
        return None, "unparseable"
    if not math.isfinite(value):
        return None, "unparseable"
    return value, "reported"


def _display_number(value: float | None, kind: str) -> str:
    if value is None:
        return "Not reported"
    if kind == "percent":
        return f"{value:g}%"
    if value.is_integer():
        return f"{value:,.0f}"
    return f"{value:,.2f}"


def _position_group(position: str) -> str:
    value = position.lower()
    if "keeper" in value or "goalkeeper" in value:
        return "Goalkeeper"
    if "back" in value or "center-back" in value or "centre-back" in value:
        return "Defence"
    if "winger" in value or "midfielder" in value:
        return "Midfield"
    if "striker" in value or "forward" in value:
        return "Forward"
    return "Unclassified"


def _candidate_roles(position_text: str) -> list[str]:
    lowered = position_text.lower()
    matches = [
        role_key
        for token, role_key in POSITION_ROLE_MATCHES
        if token in lowered
    ]
    return list(dict.fromkeys(matches))


def _preferred_role(player: dict[str, Any]) -> str | None:
    primary = player["primary_position"].lower()
    ordered_matches = [
        (token, role_key)
        for token, role_key in POSITION_ROLE_MATCHES
        if token in primary
    ]
    return ordered_matches[0][1] if ordered_matches else None


def load_scouting_players(
    path: Path = PLAYER_STATS_PATH,
    *,
    include_supplemental: bool = False,
) -> list[dict[str, Any]]:
    """Read the reviewed current cohort, optionally including other supplied reports."""
    with path.open("r", encoding="utf-8-sig", newline="") as source:
        reader = csv.DictReader(source)
        required_columns = {
            "fotmob_player_id",
            "player_name",
            "season",
            "competition",
            "primary_position",
            "headline_minutes",
            "snapshot_at",
        }
        missing_columns = required_columns - set(reader.fieldnames or [])
        if missing_columns:
            raise ValueError(
                "Player report CSV is missing required columns: "
                + ", ".join(sorted(missing_columns))
            )

        selected: dict[int, dict[str, Any]] = {}
        other_reports: dict[int, list[dict[str, Any]]] = {}
        seen: set[tuple[int, str, str]] = set()
        reviewed_names = {**TOT_PLAYER_NAMES, **SUPPLEMENTAL_PLAYER_NAMES}
        for row in reader:
            current = row["season"] == "2026/2027" and row["competition"] == "Premier League"
            other = (
                row["season"] in ("2024/2025", "2025/2026")
                and row["competition"] == "Premier League"
            ) or (row["season"] == "2026/2027" and row["competition"] == "Premier League 2")
            if not current and not (include_supplemental and other):
                continue
            try:
                player_id = int(row["fotmob_player_id"])
            except (TypeError, ValueError):
                raise ValueError("A current-season report has an invalid FotMob ID.")
            if player_id not in (reviewed_names if include_supplemental else TOT_PLAYER_NAMES):
                continue
            key = (player_id, row["season"], row["competition"])
            if key in seen:
                raise ValueError(f"Duplicate player-season report: {key}.")
            seen.add(key)
            if row["player_name"].strip() != reviewed_names[player_id]:
                raise ValueError(
                    f"Name mismatch for FotMob ID {player_id}; review the source mapping."
                )

            metrics: dict[str, float | None] = {}
            metric_status: dict[str, str] = {}
            for field in METRIC_FIELDS:
                value, status = _parse_number(row.get(field))
                if (
                    player_id == 493165
                    and field == "non_penalty_xg"
                    and value == 15
                    and row["snapshot_at"].startswith("2026-11-09")
                ):
                    value, status = None, "unparseable"
                metrics[field] = value
                metric_status[field] = status

            minutes, minutes_status = _parse_number(row.get("headline_minutes"))
            if minutes_status == "not_reported":
                minutes, minutes_status = _parse_number(
                    row.get("minutes_played_detail")
                )

            position = (row.get("primary_position") or "").strip()
            secondary_position = (row.get("secondary_positions") or "").strip()
            position_text = " ".join((position, secondary_position)).strip()
            candidate_roles = _candidate_roles(position_text)

            player: dict[str, Any] = {
                "id": player_id,
                "name": row["player_name"].strip(),
                "age": _parse_number(row.get("age_years"))[0],
                "primary_position": position or "Not reported",
                "secondary_positions": secondary_position or "Not reported",
                "position_group": _position_group(position),
                "position_text": position_text or "Position not reported",
                "candidate_roles": candidate_roles,
                "preferred_role": None,
                "season": row["season"],
                "competition": row["competition"],
                "snapshot_at": row["snapshot_at"],
                "latest_match_date": row.get("latest_match_date") or "",
                "minutes": minutes,
                "minutes_status": minutes_status,
                "appearances": _parse_number(row.get("appearances"))[0],
                "starts": _parse_number(row.get("starts"))[0],
                "rating": _parse_number(row.get("fotmob_rating"))[0],
                "metrics": metrics,
                "metric_status": metric_status,
                "extraction_note": row.get("metric_extraction_notes") or "",
            }
            player["preferred_role"] = _preferred_role(player)
            if current:
                selected[player_id] = player
            else:
                other_reports.setdefault(player_id, []).append(player)

    missing_ids = set(TOT_PLAYER_NAMES) - set(selected)
    if missing_ids:
        raise ValueError(
            "Reviewed Tottenham report rows are missing for FotMob IDs: "
            + ", ".join(str(player_id) for player_id in sorted(missing_ids))
        )
    if include_supplemental:
        missing_supplemental = set(SUPPLEMENTAL_PLAYER_NAMES) - set(selected) - set(other_reports)
        if missing_supplemental:
            raise ValueError(
                "Supplied player reports are missing for FotMob IDs: "
                + ", ".join(str(player_id) for player_id in sorted(missing_supplemental))
            )
        for player_id, reports in other_reports.items():
            if player_id not in selected:
                source_report = max(reports, key=lambda report: report["season"])
                selected[player_id] = {
                    **source_report,
                    "season": "2026/2027",
                    "competition": "Premier League",
                    "minutes": None,
                    "minutes_status": "not_reported",
                    "appearances": None,
                    "starts": None,
                    "rating": None,
                    "metrics": {field: None for field in METRIC_FIELDS},
                    "metric_status": {field: "not_reported" for field in METRIC_FIELDS},
                    "latest_match_date": "",
                    "extraction_note": "",
                    "current_report_available": False,
                }
        for player_id, player in selected.items():
            player.setdefault("current_report_available", True)
            player["other_reports"] = sorted(
                other_reports.get(player_id, []),
                key=lambda report: (report["season"], report["competition"]),
            )
    return sorted(
        selected.values(),
        key=lambda player: (
            player["minutes"] is None,
            -(player["minutes"] or 0),
            player["name"].casefold(),
        ),
    )


def evaluate_player_for_role(
    player: dict[str, Any], role_key: str
) -> dict[str, Any]:
    role = ROLE_PROFILES[role_key]
    rows: list[dict[str, Any]] = []
    available = 0
    for signal in role["signals"]:
        field = signal["field"]
        if field is None:
            rows.append(
                {
                    **signal,
                    "value": "Not measured in this dataset",
                    "per90": None,
                    "status": "missing",
                }
            )
            continue

        value = player["metrics"].get(field)
        status = player["metric_status"].get(field, "not_reported")
        metadata = METRIC_FIELDS[field]
        if status == "unparseable":
            value_text = "Source value needs review"
            status_label = "Review source"
        elif value is None:
            value_text = "Not reported in this player report"
            status_label = "Not reported"
        else:
            available += 1
            value_text = _display_number(value, metadata["kind"])
            status_label = "Observed; no role benchmark"

        per90: str | None = None
        minutes = player["minutes"]
        if (
            value is not None
            and metadata.get("per90")
            and minutes is not None
            and minutes > 0
        ):
            per90 = f"{(value * 90 / minutes):.2f} / 90"

        limitation = signal["limitation"]
        if metadata["kind"] == "physical":
            limitation = (
                f"{limitation} " if limitation else ""
            ) + "The report's unit/collection method is not validated; do not compare across providers."
        rows.append(
            {
                **signal,
                "value": value_text,
                "per90": per90,
                "status": status_label,
                "limitation": limitation,
            }
        )

    return {
        "key": role_key,
        "label": role["label"],
        "summary": role["summary"],
        "requirements": role["requirements"],
        "signals": rows,
        "available_count": available,
        "signal_count": len(role["signals"]),
        "coverage_label": f"{available} of {len(role['signals'])} signals reported",
        "position_match": role_key in player["candidate_roles"],
    }


def player_card_highlights(player: dict[str, Any]) -> list[dict[str, str]]:
    role_key = player["preferred_role"]
    if role_key is None:
        fields = ["headline_goals", "expected_goals", "expected_assists"]
    else:
        fields = [
            signal["field"]
            for signal in ROLE_PROFILES[role_key]["signals"]
            if signal["field"] is not None
        ]
    highlights: list[dict[str, str]] = []
    for field in fields:
        value = player["metrics"].get(field)
        if value is None:
            continue
        metadata = METRIC_FIELDS[field]
        per90 = None
        if (
            metadata.get("per90")
            and player["minutes"] is not None
            and player["minutes"] > 0
        ):
            per90 = f"{(value * 90 / player['minutes']):.2f}/90"
        highlights.append(
            {
                "label": metadata["label"],
                "value": _display_number(value, metadata["kind"]),
                "per90": per90 or "",
            }
        )
        if len(highlights) == 3:
            break
    return highlights


def attach_dashboard_fields(players: list[dict[str, Any]]) -> list[dict[str, Any]]:
    max_minutes = max(
        (player["minutes"] or 0 for player in players),
        default=0,
    )
    for player in players:
        player["minutes_display"] = (
            _display_number(player["minutes"], "count")
            if player["minutes"] is not None
            else "Not reported"
        )
        player["appearances_display"] = _display_number(
            player["appearances"], "count"
        )
        player["starts_display"] = _display_number(player["starts"], "count")
        player["age_display"] = _display_number(player["age"], "count")
        player["rating_display"] = _display_number(player["rating"], "decimal")
        player["minutes_bar_percent"] = (
            round((player["minutes"] or 0) * 100 / max_minutes)
            if max_minutes
            else 0
        )
        player["highlights"] = player_card_highlights(player)
        default_role = player["preferred_role"]
        if default_role:
            evaluation = evaluate_player_for_role(player, default_role)
            player["coverage_label"] = evaluation["coverage_label"]
            player["default_role_label"] = evaluation["label"]
        else:
            player["coverage_label"] = "Position/role mapping incomplete"
            player["default_role_label"] = "Role not inferred"
        player["search_text"] = (
            f"{player['name']} {player['primary_position']} "
            f"{player['secondary_positions']}"
        ).casefold()
        for report in player.get("other_reports", []):
            report["minutes_display"] = _display_number(report["minutes"], "count")
            report["appearances_display"] = _display_number(report["appearances"], "count")
            report["starts_display"] = _display_number(report["starts"], "count")
            report["display_metrics"] = [
                {
                    "label": metadata["label"],
                    "value": _display_number(report["metrics"][field], metadata["kind"]),
                }
                for field, metadata in METRIC_FIELDS.items()
                if metadata["kind"] != "physical"
                and field != "number_of_sprints"
                and report["metrics"][field] is not None
            ]
    return players
