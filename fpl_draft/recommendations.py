"""Explainable read-only FPL Draft roster and free-agent evaluation."""

import hashlib
import itertools
import json
from datetime import datetime, timezone
from pathlib import Path

from fpl_draft.config import CACHE_DIR, LEAGUE_ID, TEAM_ID


MINIMUM_MOVE_GAIN = 8.0
COMPONENT_WEIGHTS = {
    "playing_time": 0.30,
    "form": 0.25,
    "underlying": 0.25,
    "fixtures": 0.20,
}
LINEUP_COMPONENT_WEIGHTS = {
    "expected_minutes": 0.45,
    "availability": 0.25,
    "expected_points": 0.15,
    "recent_form": 0.10,
    "fixture": 0.05,
}


class RecommendationDataError(RuntimeError):
    """Cached FPL data is missing or inconsistent."""


def cached_payload(endpoint: str, cache_dir: Path = CACHE_DIR):
    cache_key = hashlib.sha256(endpoint.lstrip("/").encode("utf-8")).hexdigest()
    cache_path = Path(cache_dir) / f"{cache_key}.json"
    try:
        envelope = json.loads(cache_path.read_text(encoding="utf-8"))
        if envelope.get("status", 200) != 200:
            raise RecommendationDataError(f"Cached endpoint unavailable: {endpoint}")
        payload = envelope["payload"]
        if not isinstance(payload, (dict, list)):
            raise RecommendationDataError(f"Invalid cached response: {endpoint}")
        return payload, envelope.get("fetched_at")
    except (OSError, KeyError, TypeError, ValueError, json.JSONDecodeError) as error:
        if isinstance(error, RecommendationDataError):
            raise
        raise RecommendationDataError(
            f"Required cached endpoint is missing or invalid: {endpoint}"
        ) from error


def _number(record, field):
    value = record.get(field)
    if value is None or isinstance(value, bool):
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _clamp(value, lower=0.0, upper=100.0):
    return max(lower, min(upper, value))


def _percentile_score(value, population):
    if value is None or not population:
        return None
    less = sum(item < value for item in population)
    equal = sum(item == value for item in population)
    return 100.0 * (less + 0.5 * equal) / len(population)


def _playing_time_score(player):
    minutes = _number(player, "minutes")
    if minutes is None:
        return None
    if minutes == 0:
        return 0.0
    return _clamp(minutes / 900.0 * 100.0)


def _form_score(player):
    form = _number(player, "form")
    ppg = _number(player, "points_per_game")
    values = [value for value in (form, ppg) if value is not None]
    return _clamp(sum(values) / len(values) / 8.0 * 100.0) if values else None


def _underlying_rates(player):
    minutes = _number(player, "minutes")
    if minutes is None or minutes <= 0:
        return {}

    position = player.get("element_type")
    if position == 1:
        fields = ("saves", "penalties_saved")
    elif position == 2:
        fields = ("expected_goal_involvements", "defensive_contribution")
    else:
        fields = ("expected_goal_involvements", "expected_goals", "expected_assists")

    return {
        field: value * 90.0 / minutes
        for field in fields
        if (value := _number(player, field)) is not None
    }


def _underlying_score(player, position_players):
    rates = _underlying_rates(player)
    metric_scores = []
    for field, value in rates.items():
        population = [
            rates[field]
            for candidate in position_players
            if (rates := _underlying_rates(candidate)).get(field) is not None
        ]
        score = _percentile_score(value, population)
        if score is not None:
            metric_scores.append(score)
    return (
        sum(metric_scores) / len(metric_scores)
        if metric_scores
        else None
    )


def _history_profile(history):
    if not isinstance(history, list):
        return None
    by_event = {}
    for record in history:
        if not isinstance(record, dict) or not isinstance(record.get("event"), int):
            continue
        event = record["event"]
        totals = by_event.setdefault(
            event,
            {
                "minutes": 0.0,
                "starts": 0.0,
                "points": 0.0,
                "points_rows": 0,
                "xgi": 0.0,
                "saves": 0.0,
                "minutes_rows": 0,
                "starts_rows": 0,
                "xgi_rows": 0,
                "saves_rows": 0,
            },
        )
        for source, target, count_key in (
            ("minutes", "minutes", "minutes_rows"),
            ("starts", "starts", "starts_rows"),
            ("total_points", "points", None),
            ("expected_goal_involvements", "xgi", "xgi_rows"),
            ("saves", "saves", "saves_rows"),
        ):
            value = _number(record, source)
            if value is None:
                continue
            totals[target] += value
            if count_key is not None:
                totals[count_key] += 1
            elif source == "total_points":
                totals["points_rows"] += 1

    events = sorted(by_event)
    if not events:
        return None
    recent_events = events[-3:]
    prior_events = events[-6:-3]

    def summarize(selected_events):
        records = [by_event[event] for event in selected_events]
        if not records:
            return {
                "event_count": 0,
                "minutes": None,
                "minutes_per_event": None,
                "starts": None,
                "start_rate": None,
                "points": None,
                "points_per_event": None,
                "xgi": None,
                "xgi_per_90": None,
                "saves": None,
                "saves_per_90": None,
            }
        minutes = sum(record["minutes"] for record in records)
        minutes_rows = sum(record["minutes_rows"] for record in records)
        starts = sum(record["starts"] for record in records)
        starts_rows = sum(record["starts_rows"] for record in records)
        points = (
            sum(record["points"] for record in records)
            if any(record["points_rows"] for record in records)
            else None
        )
        xgi_values = [
            record["xgi"]
            for record in records
            if record["xgi_rows"] > 0
        ]
        saves_values = [
            record["saves"]
            for record in records
            if record["saves_rows"] > 0
        ]
        xgi = sum(xgi_values) if xgi_values else None
        saves = sum(saves_values) if saves_values else None
        return {
            "event_count": len(selected_events),
            "minutes": minutes if minutes_rows else None,
            "minutes_per_event": (
                minutes / len(selected_events) if minutes_rows else None
            ),
            "starts": starts if starts_rows else None,
            "start_rate": starts / starts_rows if starts_rows else None,
            "points": points,
            "points_per_event": (
                points / len(selected_events) if points is not None else None
            ),
            "xgi": xgi,
            "xgi_per_90": (
                xgi * 90.0 / minutes
                if xgi is not None and minutes > 0
                else None
            ),
            "saves": saves,
            "saves_per_90": (
                saves * 90.0 / minutes
                if saves is not None and minutes > 0
                else None
            ),
        }

    season = summarize(events)
    recent = summarize(recent_events)
    prior = summarize(prior_events)
    return {
        "source": "cached element-summary history",
        "gameweeks_observed": events,
        "gameweek_count": len(events),
        "recent": recent,
        "prior": prior,
        "season": season,
        "recent_minus_prior": {
            field: (
                recent[field] - prior[field]
                if recent[field] is not None and prior[field] is not None
                else None
            )
            for field in (
                "minutes_per_event",
                "start_rate",
                "points_per_event",
                "xgi_per_90",
                "saves_per_90",
            )
        },
        "age": None,
        "age_limitation": (
            "Player age is not present in the cached bootstrap player records."
        ),
        "role_interpretation_limitation": (
            "Minutes and starts do not distinguish injury recovery from rotation, "
            "selection, or tactical changes."
        ),
        "is_prediction": False,
    }


def _score_long_term_profiles(profile_by_id, player_by_id):
    metrics_by_position = {}
    for player_id, profile in profile_by_id.items():
        player = player_by_id.get(player_id)
        if player is None:
            continue
        position = player.get("element_type")
        recent = profile["recent"]
        season = profile["season"]
        if position == 1:
            metrics = {
                "recent_minutes_per_event": recent["minutes_per_event"],
                "recent_start_rate": recent["start_rate"],
                "season_saves_per_90": season["saves_per_90"],
                "recent_saves_per_90": recent["saves_per_90"],
            }
        else:
            metrics = {
                "recent_minutes_per_event": recent["minutes_per_event"],
                "recent_start_rate": recent["start_rate"],
                "season_xgi_per_90": season["xgi_per_90"],
                "recent_xgi_per_90": recent["xgi_per_90"],
            }
        profile["score_metrics"] = metrics
        metrics_by_position.setdefault(position, []).append(metrics)

    for player_id, profile in profile_by_id.items():
        player = player_by_id.get(player_id)
        if player is None:
            continue
        peers = metrics_by_position.get(player.get("element_type"), [])
        components = {}
        for metric, value in profile.get("score_metrics", {}).items():
            population = [
                peer[metric]
                for peer in peers
                if peer.get(metric) is not None
            ]
            score = _percentile_score(value, population)
            if score is not None:
                components[metric] = round(score, 1)
        profile["score_components"] = components
        profile["score"] = (
            round(sum(components.values()) / len(components), 1)
            if components
            else None
        )
        recent = profile["recent"]
        profile["confidence"] = (
            "low"
            if profile["gameweek_count"] < 4
            or recent["event_count"] < 3
            or (recent["minutes"] is not None and recent["minutes"] < 180)
            else "medium"
        )
        profile["score_method"] = (
            "Equal-weight mean of position-relative percentiles for recent "
            "minutes per event, recent start rate, and available season/recent "
            "underlying rate. Descriptive signal only; not future points."
        )
        profile["status"] = (
            "available" if profile["score"] is not None else "insufficient_metrics"
        )
        profile["peer_sample_counts"] = {
            metric: sum(peer.get(metric) is not None for peer in peers)
            for metric in profile.get("score_metrics", {})
        }


def _fixture_score(fixtures):
    difficulties = []
    for fixture in fixtures:
        if fixture.get("finished") is True:
            continue
        difficulty = _number(fixture, "difficulty")
        if difficulty is not None and 1 <= difficulty <= 5:
            difficulties.append(difficulty)
    if not difficulties:
        return None
    average = sum(difficulties) / len(difficulties)
    return (5.0 - average) / 4.0 * 100.0


def _join_bootstrap_fixtures(
    players,
    fixtures_by_event,
    current_event,
    teams=None,
):
    """Join cached fixture schedules to players by club, retaining home/away."""
    if isinstance(fixtures_by_event, list):
        fixtures = fixtures_by_event
    elif isinstance(fixtures_by_event, dict):
        fixtures = [
            fixture
            for event_fixtures in fixtures_by_event.values()
            if isinstance(event_fixtures, list)
            for fixture in event_fixtures
        ]
    else:
        fixtures = []

    team_names = {
        team["id"]: team.get("short_name") or team.get("name")
        for team in teams or []
        if isinstance(team, dict) and isinstance(team.get("id"), int)
    }
    joined = {}
    incomplete_count = 0
    skipped_completed_count = 0
    usable_count = 0
    for fixture in fixtures:
        if not isinstance(fixture, dict):
            incomplete_count += 1
            continue
        if (
            not isinstance(fixture.get("id"), int)
            or not isinstance(fixture.get("event"), int)
            or not isinstance(fixture.get("team_h"), int)
            or not isinstance(fixture.get("team_a"), int)
        ):
            incomplete_count += 1
            continue
        if fixture.get("finished") is True:
            skipped_completed_count += 1
            continue
        if isinstance(current_event, int) and fixture["event"] < current_event:
            continue
        usable_count += 1

        for player in players:
            player_id = player.get("id")
            team_id = player.get("team")
            if not isinstance(player_id, int) or not isinstance(team_id, int):
                continue
            if team_id == fixture["team_h"]:
                opponent_id = fixture["team_a"]
                is_home = True
            elif team_id == fixture["team_a"]:
                opponent_id = fixture["team_h"]
                is_home = False
            else:
                continue
            joined.setdefault(player_id, []).append(
                {
                    "id": fixture["id"],
                    "event": fixture["event"],
                    "kickoff_time": fixture.get("kickoff_time"),
                    "finished": fixture.get("finished"),
                    "team_h": fixture["team_h"],
                    "team_a": fixture["team_a"],
                    "team_h_name": team_names.get(fixture["team_h"]),
                    "team_a_name": team_names.get(fixture["team_a"]),
                    "opponent": opponent_id,
                    "opponent_name": team_names.get(opponent_id),
                    "is_home": is_home,
                    "difficulty": None,
                    "difficulty_source": None,
                    "source": "bootstrap_fixture_join",
                }
            )

    for player_fixtures in joined.values():
        player_fixtures.sort(
            key=lambda fixture: (
                fixture["event"],
                fixture.get("kickoff_time") or "",
                fixture["id"],
            )
        )
    return joined, {
        "fixture_records": len(fixtures),
        "usable_fixture_records": usable_count,
        "incomplete_fixture_records": incomplete_count,
        "completed_fixture_records_skipped": skipped_completed_count,
    }


def _merge_player_fixture_details(schedule_by_player, detail_by_player):
    merged = {}
    for player_id in set(schedule_by_player) | set(detail_by_player):
        fixtures_by_id = {
            fixture["id"]: fixture
            for fixture in schedule_by_player.get(player_id, [])
        }
        for detail in detail_by_player.get(player_id, []):
            fixture_id = detail.get("id")
            if not isinstance(fixture_id, int):
                continue
            schedule = fixtures_by_id.get(fixture_id, {})
            combined = {**schedule, **detail}
            if "opponent" in schedule:
                combined["opponent"] = schedule["opponent"]
            if "is_home" in schedule:
                combined["is_home"] = schedule["is_home"]
            if detail.get("difficulty") is not None:
                combined["difficulty_source"] = "element_summary"
            fixtures_by_id[fixture_id] = combined
        merged[player_id] = sorted(
            fixtures_by_id.values(),
            key=lambda fixture: (
                fixture.get("event")
                if isinstance(fixture.get("event"), int)
                else 999,
                fixture.get("kickoff_time") or "",
                fixture.get("id")
                if isinstance(fixture.get("id"), int)
                else 999999999,
            ),
        )
    return merged


def _component_score(player, component_names):
    components = player["component_scores"]
    available = [
        (name, components[name])
        for name in component_names
        if components.get(name) is not None
    ]
    total_weight = sum(COMPONENT_WEIGHTS[name] for name, _ in available)
    if not total_weight:
        return None
    score = sum(
        COMPONENT_WEIGHTS[name] * value for name, value in available
    ) / total_weight
    return _clamp(score - player["availability_risk_points"])


def _timestamp_age_hours(timestamp):
    if not isinstance(timestamp, str):
        return None
    try:
        refreshed = datetime.fromisoformat(timestamp.replace("Z", "+00:00"))
    except ValueError:
        return None
    if refreshed.tzinfo is None:
        refreshed = refreshed.replace(tzinfo=timezone.utc)
    return max(
        0.0,
        (datetime.now(timezone.utc) - refreshed.astimezone(timezone.utc)).total_seconds()
        / 3600.0,
    )


def _availability(player):
    status = player.get("status")
    chance = _number(player, "chance_of_playing_next_round")
    news = player.get("news")
    news = news.strip() if isinstance(news, str) else ""
    risk = 0.0
    reasons = []

    if status == "a":
        pass
    elif status == "d":
        risk += 10.0
        reasons.append("doubtful status")
    elif status == "i":
        risk += 35.0
        reasons.append("injury status")
    elif status == "s":
        risk += 40.0
        reasons.append("suspension status")
    elif status == "u":
        risk += 30.0
        reasons.append("unavailable status")
    elif status == "n":
        risk += 25.0
        reasons.append("not-in-squad status")
    elif status is None:
        risk += 10.0
        reasons.append("status missing")
    else:
        risk += 15.0
        reasons.append(f"unrecognized status {status!r}")

    if chance is not None:
        risk += (100.0 - _clamp(chance)) * 0.4
        if chance < 75:
            reasons.append(f"{chance:g}% chance of playing")
    if news:
        reasons.append(news)
        if status == "a":
            risk += 5.0

    return _clamp(risk, 0.0, 60.0), reasons


def _player_label(player):
    return player.get("web_name") or "Unknown player"


def _position_label(player, position_names):
    element_type = player.get("element_type")
    if isinstance(element_type, int) and 1 <= element_type <= len(position_names):
        return position_names[element_type - 1]
    return f"Position {element_type}" if element_type is not None else "Position unknown"


def recommend_starting_lineup(
    roster,
    event_id=None,
    completed_event_count=0,
    bootstrap_fetched_at=None,
    close_call_threshold=10.0,
    recent_history_by_player=None,
):
    """Select a legal XI and bench from evaluated roster records only."""
    position_names = {1: "GKP", 2: "DEF", 3: "MID", 4: "FWD"}
    prepared = []
    excluded = []
    recent_history_by_player = recent_history_by_player or {}

    for player in sorted(roster, key=lambda item: item["player_id"]):
        inputs = player.get("lineup_inputs", {})
        position = inputs.get("element_type")
        status = inputs.get("status")
        chance = _number(inputs, "chance_of_playing_next_round")
        exclusion_reason = None
        if position not in position_names:
            exclusion_reason = "Position is missing or unrecognized."
        elif status in {"i", "s", "u", "n"}:
            exclusion_reason = f"Unavailable status: {status}."
        elif chance is not None and chance <= 0:
            exclusion_reason = "Chance of playing is 0%."
        if exclusion_reason:
            excluded.append(
                {
                    "player_id": player["player_id"],
                    "name": player["name"],
                    "position": position_names.get(position, player["position"]),
                    "reason": exclusion_reason,
                }
            )
            continue

        outlook = player.get("long_term_outlook", {})
        recent_profile = recent_history_by_player.get(
            player["player_id"],
            outlook,
        )
        recent = (
            recent_profile.get("recent", {})
            if isinstance(recent_profile, dict)
            else {}
        )
        recent_minutes = _number(recent, "minutes_per_event")
        if recent_minutes is None and completed_event_count > 0:
            season_minutes = _number(inputs, "minutes")
            if season_minutes is not None:
                recent_minutes = season_minutes / completed_event_count
        minutes_score = (
            _clamp(recent_minutes / 90.0 * 100.0)
            if recent_minutes is not None
            else None
        )
        if status is None and chance is None:
            availability_score = 50.0
        else:
            availability_risk = _number(player, "availability_risk_points")
            if availability_risk is None:
                availability_risk, _ = _availability(inputs)
            availability_score = _clamp(100.0 - availability_risk)
        expected_points = _number(inputs, "ep_next")
        expected_points_score = (
            _clamp(expected_points / 8.0 * 100.0)
            if expected_points is not None
            else None
        )
        recent_points = _number(recent, "points_per_event")
        if recent_points is None:
            recent_points = _number(inputs, "points_per_game")
        recent_form_score = (
            _clamp(recent_points / 8.0 * 100.0)
            if recent_points is not None
            else None
        )
        fixtures = player.get("observed", {}).get(
            "upcoming_fixtures_next_three", []
        )
        event_difficulties = [
            _number(fixture, "difficulty")
            for fixture in fixtures
            if isinstance(fixture, dict)
            and isinstance(event_id, int)
            and fixture.get("event") == event_id
            and _number(fixture, "difficulty") is not None
            and 1 <= _number(fixture, "difficulty") <= 5
        ]
        fixture_score = (
            _clamp(
                (5.0 - sum(event_difficulties) / len(event_difficulties))
                / 4.0
                * 100.0
            )
            if event_difficulties
            else None
        )
        components = {
            name: (value, LINEUP_COMPONENT_WEIGHTS[name])
            for name, value in (
                ("expected_minutes", minutes_score),
                ("availability", availability_score),
                ("expected_points", expected_points_score),
                ("recent_form", recent_form_score),
                ("fixture", fixture_score),
            )
        }
        available_components = {
            name: (score, weight)
            for name, (score, weight) in components.items()
            if score is not None
        }
        weight_total = sum(weight for _, weight in available_components.values())
        factor_details = {
            name: {
                "score": round(value, 1) if value is not None else None,
                "configured_weight": weight,
                "effective_weight": (
                    round(weight / weight_total, 4)
                    if value is not None and weight_total
                    else None
                ),
                "weighted_contribution": (
                    round(value * weight / weight_total, 2)
                    if value is not None and weight_total
                    else None
                ),
            }
            for name, (value, weight) in components.items()
        }
        score = (
            sum(value * weight for value, weight in available_components.values())
            / weight_total
            if weight_total
            else None
        )
        missing = [
            name
            for name, (value, _) in components.items()
            if value is None
        ]
        warnings = []
        if missing:
            warnings.append(
                "Missing lineup inputs: "
                + ", ".join(name.replace("_", " ") for name in missing)
                + "."
            )
        if status == "d":
            warnings.append("Availability is doubtful; selection is uncertain.")
        elif status is None:
            warnings.append("Availability status is missing.")
        if chance is not None and chance < 75:
            warnings.append(f"Only {chance:g}% chance of playing.")
        if inputs.get("availability_snapshot_age_hours") is None:
            warnings.append("Availability snapshot age is unknown.")
        elif inputs["availability_snapshot_age_hours"] > 24:
            warnings.append(
                "Bootstrap availability and expected-points data is over 24 hours old; stale values remain in the score."
            )
        if inputs.get("availability_news_stale"):
            warnings.append(
                "Player news is more than seven days old; treat availability with caution."
            )
        history_time = outlook.get("history_fetched_at")
        history_age = _timestamp_age_hours(history_time)
        if history_age is None:
            warnings.append("Recent history is unavailable or has no fetch timestamp.")
        elif history_age > 48:
            warnings.append("Recent-history cache is over 48 hours old.")
        bootstrap_age = _timestamp_age_hours(bootstrap_fetched_at)
        if bootstrap_age is None:
            warnings.append("Bootstrap data freshness is unknown.")
        elif bootstrap_age > 24:
            warnings.append("Bootstrap player/fixture data is over 24 hours old.")
        prepared.append(
            {
                **player,
                "_lineup_score": score,
                "_lineup_factor_details": factor_details,
                "_lineup_components": {
                    name: round(value, 1) if value is not None else None
                    for name, (value, _) in components.items()
                },
                "_lineup_warnings": warnings,
                "_lineup_position": position,
                "_lineup_event_fixture_count": len(event_difficulties),
            }
        )

    eligible = [player for player in prepared if player["_lineup_score"] is not None]
    goalkeepers = [player for player in eligible if player["_lineup_position"] == 1]
    outfield = [player for player in eligible if player["_lineup_position"] in {2, 3, 4}]
    if len(goalkeepers) == 0 or len(eligible) < 11:
        return {
            "status": "insufficient_eligible_roster",
            "gameweek": event_id,
            "formation": None,
            "starting_xi": [],
            "bench": [],
            "excluded_players": excluded,
            "close_calls": [],
            "limitations": [
                "A legal XI requires 11 eligible players, including a goalkeeper."
            ],
            "scoring_method": (
                "Transparent 0-100 heuristic, not expected points: recent/season "
                "minutes proxy (45%), availability (25%), available expected points "
                "(15%), recent form (10%), and current-event fixture difficulty (5%). "
                "Missing components are omitted and remaining weights are renormalized."
            ),
        }

    candidates = []
    for goalkeeper in goalkeepers:
        for outfield_xi in itertools.combinations(outfield, 10):
            counts = {
                position: sum(
                    player["_lineup_position"] == position
                    for player in outfield_xi
                )
                for position in (2, 3, 4)
            }
            if (
                3 <= counts[2] <= 5
                and 2 <= counts[3] <= 5
                and 1 <= counts[4] <= 3
            ):
                lineup = (goalkeeper, *outfield_xi)
                total_score = sum(
                    player["_lineup_score"] for player in lineup
                )
                player_ids = tuple(sorted(player["player_id"] for player in lineup))
                candidates.append((total_score, player_ids, lineup, counts))
    if not candidates:
        return {
            "status": "no_legal_formation",
            "gameweek": event_id,
            "formation": None,
            "starting_xi": [],
            "bench": [],
            "excluded_players": excluded,
            "close_calls": [],
            "limitations": [
                "The eligible roster does not contain a legal FPL Draft formation."
            ],
            "scoring_method": (
                "Transparent heuristic; it is not an expected-points model."
            ),
        }
    _, _, selected, formation_counts = min(
        candidates,
        key=lambda candidate: (-candidate[0], candidate[1]),
    )
    selected_ids = {player["player_id"] for player in selected}
    starting_xi = []
    for position in (1, 2, 3, 4):
        players = sorted(
            (
                player
                for player in selected
                if player["_lineup_position"] == position
            ),
            key=lambda player: (-player["_lineup_score"], player["player_id"]),
        )
        for player in players:
            parts = [
                f"{name.replace('_', ' ')} {value:g}"
                for name, value in player["_lineup_components"].items()
                if value is not None
            ]
            starting_xi.append(
                {
                    "player_id": player["player_id"],
                    "name": player["name"],
                    "position": position_names[position],
                    "score": round(player["_lineup_score"], 1),
                    "reason": (
                        "Selected by the highest-scoring legal formation; "
                        + (", ".join(parts) if parts else "no scored evidence")
                        + "."
                    ),
                    "factor_details": player["_lineup_factor_details"],
                    "target_event_fixture_count": player[
                        "_lineup_event_fixture_count"
                    ],
                    "uncertainty": player["_lineup_warnings"],
                }
            )

    bench_candidates = [player for player in prepared if player["player_id"] not in selected_ids]
    bench_goalkeepers = sorted(
        (player for player in bench_candidates if player["_lineup_position"] == 1),
        key=lambda player: (
            player["_lineup_score"] is None,
            -(player["_lineup_score"] or 0),
            player["player_id"],
        ),
    )
    bench_outfield = sorted(
        (
            player
            for player in bench_candidates
            if player["_lineup_position"] in {2, 3, 4}
        ),
        key=lambda player: (
            player["_lineup_score"] is None,
            -(player["_lineup_score"] or 0),
            player["player_id"],
        ),
    )
    starters_by_position = {
        position: sorted(
            (
                player
                for player in selected
                if player["_lineup_position"] == position
            ),
            key=lambda player: (-player["_lineup_score"], player["player_id"]),
        )
        for position in (2, 3, 4)
    }
    close_calls = []
    for benched in bench_outfield:
        same_position_starters = starters_by_position[benched["_lineup_position"]]
        if not same_position_starters:
            continue
        closest = same_position_starters[-1]
        margin = closest["_lineup_score"] - (
            benched["_lineup_score"] or 0.0
        )
        if margin <= close_call_threshold:
            factor_comparison = {}
            for name in LINEUP_COMPONENT_WEIGHTS:
                starter_factor = closest["_lineup_factor_details"][name]
                benched_factor = benched["_lineup_factor_details"][name]
                starter_contribution = starter_factor["weighted_contribution"]
                benched_contribution = benched_factor["weighted_contribution"]
                factor_comparison[name] = {
                    "starter": starter_factor,
                    "benched": benched_factor,
                    "weighted_contribution_difference": (
                        round(starter_contribution - benched_contribution, 2)
                        if starter_contribution is not None
                        and benched_contribution is not None
                        else None
                    ),
                }
            close_calls.append(
                {
                    "starter": closest["name"],
                    "starter_id": closest["player_id"],
                    "benched": benched["name"],
                    "benched_id": benched["player_id"],
                    "starter_score": round(closest["_lineup_score"], 1),
                    "benched_score": round(benched["_lineup_score"], 1),
                    "score_margin": round(margin, 1),
                    "factor_comparison": factor_comparison,
                    "note": (
                        "Close call on the same position. Factor scores and their "
                        "effective weighted contributions are shown for both players."
                    ),
                }
            )
    bench = []
    for priority, player in enumerate(bench_outfield, start=1):
        comparable_starters = starters_by_position[player["_lineup_position"]]
        if comparable_starters:
            preferred = comparable_starters[-1]
            reason = (
                "Not selected in the best-scoring legal formation; "
                f"{preferred['name']} was preferred at "
                f"{position_names[player['_lineup_position']]} "
                f"(score margin "
                f"{preferred['_lineup_score'] - (player['_lineup_score'] or 0.0):.1f})."
            )
        else:
            reason = (
                "Not selected because the best-scoring legal formation uses "
                f"no additional {position_names[player['_lineup_position']]}."
            )
        bench.append(
            {
                "player_id": player["player_id"],
                "name": player["name"],
                "position": position_names[player["_lineup_position"]],
                "score": (
                    round(player["_lineup_score"], 1)
                    if player["_lineup_score"] is not None
                    else None
                ),
                "priority": priority,
                "reason": reason,
                "factor_details": player["_lineup_factor_details"],
                "target_event_fixture_count": player[
                    "_lineup_event_fixture_count"
                ],
                "uncertainty": player["_lineup_warnings"],
            }
        )
    bench.extend(
        {
            "player_id": player["player_id"],
            "name": player["name"],
            "position": "GKP",
            "score": (
                round(player["_lineup_score"], 1)
                if player["_lineup_score"] is not None
                else None
            ),
            "priority": "goalkeeper_reserve",
            "factor_details": player["_lineup_factor_details"],
            "target_event_fixture_count": player[
                "_lineup_event_fixture_count"
            ],
            "reason": (
                "Reserve goalkeeper; the higher-scoring eligible goalkeeper "
                "starts."
            ),
            "uncertainty": player["_lineup_warnings"],
        }
        for player in bench_goalkeepers[:1]
    )
    return {
        "status": "ok",
        "gameweek": event_id,
        "formation": (
            f"{formation_counts[2]}-{formation_counts[3]}-{formation_counts[4]}"
        ),
        "starting_xi": starting_xi,
        "bench": bench,
        "excluded_players": excluded,
        "close_calls": close_calls,
        "limitations": [
            "This transparent heuristic is not a validated expected-points model.",
            "The available minutes and form measures are descriptive history, not guaranteed future playing time or performance.",
            "Fixture difficulty uses the mean difficulty of fixtures assigned to the selected event; it does not separately credit the additional appearance opportunity in a double gameweek.",
            "The existing event selection prefers the current event when one is marked current; the report does not verify that its deadline is still ahead.",
        ],
        "scoring_method": (
            "Transparent 0-100 heuristic, not expected points: recent/season "
            "minutes proxy (45%), availability (25%), available expected points "
            "(15%), recent form (10%), and selected-event fixture difficulty (5%). "
            "Minutes are capped at 90 per event; expected points and form are "
            "capped at 8 points per event; fixture difficulty 1-5 maps linearly "
            "from 100 to 0 and only fixtures in the selected event are included. "
            "Missing components are omitted and remaining weights are renormalized; "
            "factor details report each player's effective weights and contributions."
        ),
    }


class RecommendationEngine:
    def __init__(self, cache_dir: Path = CACHE_DIR):
        self.cache_dir = Path(cache_dir)
        self.player_history = {}
        self.player_detail_timestamps = {}

    def generate(self):
        self.player_history = {}
        self.player_detail_timestamps = {}
        bootstrap, bootstrap_time = cached_payload(
            "bootstrap-static", self.cache_dir
        )
        league, league_time = cached_payload(
            f"league/{LEAGUE_ID}/details", self.cache_dir
        )
        ownership_data, ownership_time = cached_payload(
            f"league/{LEAGUE_ID}/element-status", self.cache_dir
        )
        transaction_data, transactions_time = cached_payload(
            f"draft/league/{LEAGUE_ID}/transactions", self.cache_dir
        )

        self._validate_bootstrap(bootstrap)
        self._validate_league(league)
        ownership_records = ownership_data.get("element_status")
        if not isinstance(ownership_records, list):
            raise RecommendationDataError(
                "League ownership response must contain an element_status list."
            )
        for record in ownership_records:
            if not isinstance(record, dict) or not isinstance(
                record.get("element"), int
            ):
                raise RecommendationDataError(
                    "League ownership response contains a record without an integer element ID."
                )
        transactions = transaction_data.get("transactions")
        if not isinstance(transactions, list):
            raise RecommendationDataError(
                "Transaction response must contain a transactions list."
            )
        player_by_id = {player["id"]: player for player in bootstrap["elements"]}
        position_names = [
            position.get("singular_name_short", position.get("singular_name", ""))
            for position in bootstrap.get("element_types", [])
        ]
        manager_entries = {
            manager["entry_id"]: manager
            for manager in league["league_entries"]
            if isinstance(manager, dict) and isinstance(manager.get("entry_id"), int)
        }
        if TEAM_ID not in manager_entries:
            raise RecommendationDataError(
                f"Team {TEAM_ID} is not in league {LEAGUE_ID}."
            )

        event_id = self._event_id(bootstrap)
        squad_by_entry = self._load_squads(manager_entries, event_id)
        own_squad = squad_by_entry.get(TEAM_ID, [])
        owned_by = {
            item["element"]: item["owner"]
            for item in ownership_records
            if (
                isinstance(item, dict)
                and isinstance(item.get("element"), int)
                and "owner" in item
            )
        }
        ownership_by_id = {
            item["element"]: item
            for item in ownership_records
            if isinstance(item, dict) and isinstance(item.get("element"), int)
        }
        free_agent_ids = {
            element_id
            for element_id, owner in owned_by.items()
            if (
                owner is None
                and element_id in player_by_id
                and ownership_by_id[element_id].get("status") == "a"
                and ownership_by_id[element_id].get("in_accepted_trade") is False
            )
        }
        own_ids = {pick["element"] for pick in own_squad}
        free_agent_ids.difference_update(own_ids)

        schedule_by_player, schedule_quality = _join_bootstrap_fixtures(
            player_by_id.values(),
            bootstrap.get("fixtures"),
            event_id,
            bootstrap.get("teams"),
        )
        all_squad_picks = [
            pick for picks in squad_by_entry.values() for pick in picks
        ]
        detail_by_player, fixtures_time = self._load_player_fixtures(
            all_squad_picks
        )
        free_agent_detail_by_player, free_fixtures_time = self._load_player_fixtures(
            [{"element": player_id} for player_id in free_agent_ids]
        )
        player_detail_by_id = {
            **detail_by_player,
            **free_agent_detail_by_player,
        }
        all_fixtures = _merge_player_fixture_details(
            schedule_by_player,
            player_detail_by_id,
        )

        roster = [
            self._evaluate(
                player_by_id[player_id],
                all_fixtures.get(player_id, []),
                player_by_id.values(),
                position_names,
                owned_by.get(player_id),
                is_free_agent=False,
                availability_snapshot_at=bootstrap_time,
            )
            for player_id in sorted(own_ids)
            if player_id in player_by_id
        ]
        manager_evaluations = {
            entry_id: [
                self._evaluate(
                    player_by_id[pick["element"]],
                    all_fixtures.get(pick["element"], []),
                    player_by_id.values(),
                    position_names,
                    entry_id,
                    is_free_agent=False,
                    availability_snapshot_at=bootstrap_time,
                )
                for pick in picks
                if pick["element"] in player_by_id
            ]
            for entry_id, picks in squad_by_entry.items()
        }
        free_agents = [
            self._evaluate(
                player_by_id[player_id],
                all_fixtures.get(player_id, []),
                player_by_id.values(),
                position_names,
                owned_by.get(player_id),
                is_free_agent=True,
                availability_snapshot_at=bootstrap_time,
            )
            for player_id in free_agent_ids
            if player_id in player_by_id
        ]
        profile_by_id = {
            player_id: profile
            for player_id, history in self.player_history.items()
            if (profile := _history_profile(history)) is not None
        }
        _score_long_term_profiles(profile_by_id, player_by_id)
        for player_id, profile in profile_by_id.items():
            profile["history_fetched_at"] = self.player_detail_timestamps.get(
                f"element-summary/{player_id}"
            )
        for evaluations in [roster, free_agents, *manager_evaluations.values()]:
            for player in evaluations:
                player["long_term_outlook"] = profile_by_id.get(
                    player["player_id"],
                    {
                        "score": None,
                        "confidence": "low",
                        "status": "insufficient_cached_history",
                        "gameweek_count": 0,
                        "age": None,
                        "age_limitation": (
                            "Player age is not present in the cached bootstrap player records."
                        ),
                        "role_interpretation_limitation": (
                            "Minutes and starts do not distinguish injury recovery from rotation, "
                            "selection, or tactical changes."
                        ),
                        "is_prediction": False,
                    },
                )
        roster.sort(key=lambda item: (item["score"] is None, -(item["score"] or 0)))
        free_agents.sort(
            key=lambda item: (item["score"] is None, -(item["score"] or 0))
        )
        for rank, player in enumerate(free_agents, start=1):
            player["rank"] = rank

        manager_rosters = {
            str(entry_id): [
                {
                    "player_id": pick["element"],
                    "name": _player_label(player_by_id[pick["element"]]),
                    "position": _position_label(
                        player_by_id[pick["element"]], position_names
                    ),
                }
                for pick in picks
                if pick["element"] in player_by_id
            ]
            for entry_id, picks in squad_by_entry.items()
        }
        recommendations = self._recommend_moves(roster, free_agents)
        event_payload = bootstrap.get("events")
        event_records = (
            event_payload.get("data", [])
            if isinstance(event_payload, dict)
            else event_payload
        )
        completed_event_ids = (
            {
                event["id"]
                for event in event_records
                if (
                    isinstance(event, dict)
                    and isinstance(event.get("id"), int)
                    and isinstance(event_id, int)
                    and event["id"] < event_id
                    and event.get("finished") is True
                )
            }
            if isinstance(event_records, list)
            else set()
        )
        completed_event_count = len(completed_event_ids)
        recent_history_by_player = {
            player_id: _history_profile(
                [
                    record
                    for record in history
                    if record.get("event") in completed_event_ids
                ]
            )
            for player_id, history in self.player_history.items()
        }
        lineup_recommendation = recommend_starting_lineup(
            roster,
            event_id=event_id,
            completed_event_count=completed_event_count,
            bootstrap_fetched_at=bootstrap_time,
            recent_history_by_player=recent_history_by_player,
        )
        waiver_info = self._waiver_strategy(
            manager_entries[TEAM_ID], transactions, manager_entries
        )

        latest_snapshots = {
            "bootstrap-static": bootstrap_time,
            f"league/{LEAGUE_ID}/details": league_time,
            f"league/{LEAGUE_ID}/element-status": ownership_time,
            f"draft/league/{LEAGUE_ID}/transactions": transactions_time,
            "manager_squads_event": event_id,
            "player_fixtures_for_roster": fixtures_time,
            "player_fixtures_for_free_agents": free_fixtures_time,
            "bootstrap_fixture_schedule": bootstrap_time,
        }
        limitations = [
            "The cache has season-to-date aggregate statistics and an API-provided form field, but no per-gameweek history; recent-match trend claims are unavailable.",
            "No forecasted minutes, projected points, or authenticated/private league data are available. The heuristic score is comparative, not a point projection.",
            "A free agent must have an explicit owner=null, status='a', and no accepted-trade flag in the league ownership response. Missing owner/status fields are never treated as available.",
            "Bootstrap fixtures cover opponent and home/away schedules but contain no difficulty field. FPL difficulty is only available from cached element-summary responses, which exist only for rostered players.",
            "Replacement gains use only components available for both players; differing overall scores must not be compared as expected points.",
            "League squads and waiver priority reflect the cached gameweek-7 snapshots and may be stale.",
            "The report offers options for a human to review; it submits no waivers, adds, drops, or other account changes.",
        ]
        if TEAM_ID not in squad_by_entry:
            limitations.append(
                "Your current squad snapshot is not cached; roster evaluation and drop recommendations are unavailable."
            )
        free_agent_fixture_count = sum(
            bool(all_fixtures.get(player_id)) for player_id in free_agent_ids
        )
        free_agent_difficulty_count = sum(
            any(
                fixture.get("difficulty") is not None
                for fixture in all_fixtures.get(player_id, [])
            )
            for player_id in free_agent_ids
        )
        if free_agent_fixture_count < len(free_agent_ids):
            limitations.append(
                f"Bootstrap fixture joins covered {free_agent_fixture_count} of {len(free_agent_ids)} free agents."
            )
        if free_agent_difficulty_count < len(free_agent_ids):
            limitations.append(
                f"FPL fixture difficulty is available for only {free_agent_difficulty_count} of {len(free_agent_ids)} free agents; schedule opponents/home-away are not difficulty ratings."
            )
        if self.unavailable_squad_entries:
            limitations.append(
                "Some manager squad snapshots are unavailable; league-specific roster comparisons may be incomplete."
            )
        return {
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "team_id": TEAM_ID,
            "league_id": LEAGUE_ID,
            "gameweek": event_id,
            "data_snapshot_times": latest_snapshots,
            "scoring_method": {
                "scale": "Comparative heuristic, 0-100; not expected points.",
                "weights": COMPONENT_WEIGHTS,
                "playing_time": "Season minutes scaled to 900 minutes (10 full matches) and capped at 100; this is observed exposure, not a future-minutes estimate.",
                "form": "Mean of non-null form and points_per_game, scaled to 8 points per match.",
                "underlying": "Position-specific rates per 90: GKP saves and penalty saves; DEF expected goal involvements and defensive contributions; MID/FWD expected goal involvements, expected goals, and expected assists.",
                "fixtures": "Mean FPL difficulty for the next three available fixtures; lower difficulty scores higher.",
                "availability": "Separate capped risk adjustment from status, chance of playing, and non-empty news. It is not a clinical assessment.",
                "null_policy": "Missing/null inputs are excluded from component calculations and flagged; numeric zero is preserved. Available components are reweighted to sum to 100%.",
                "comparison": "Rate/volume component scores use percentile ranks against players with data at the same position.",
                "replacement_comparison": "Each proposed move is compared using only components available for both players; fixture difficulty is omitted when one side lacks it.",
                "future_points": "No expected-points values are produced.",
                "move_threshold": MINIMUM_MOVE_GAIN,
            },
            "data_quality": self._quality(
                bootstrap,
                ownership_data,
                league,
                squad_by_entry,
                all_fixtures,
                latest_snapshots,
                len(free_agent_ids),
                self.unavailable_squad_entries,
                schedule_quality,
                free_agent_fixture_count,
                free_agent_difficulty_count,
                free_agent_ids,
                all_fixtures,
            ),
            "league_context": {
                "league_name": league["league"].get("name"),
                "manager_count": len(manager_entries),
                "managers": [
                    {
                        "entry_id": entry_id,
                        "name": manager_entries[entry_id].get("entry_name"),
                        "waiver_pick": manager_entries[entry_id].get("waiver_pick"),
                        "squad_count": len(squad_by_entry.get(entry_id, [])),
                    }
                    for entry_id in sorted(manager_entries)
                ],
                "rosters": manager_rosters,
                "opportunities_against_rivals": self._league_opportunities(
                    manager_evaluations,
                    free_agents,
                    manager_entries,
                ),
            },
            "waiver_strategy": waiver_info,
            "roster_evaluation": roster,
            "lineup_recommendation": lineup_recommendation,
            "free_agent_rankings": free_agents,
            "recommendations": recommendations,
            "limitations": limitations,
        }

    @staticmethod
    def _validate_bootstrap(payload):
        if not isinstance(payload, dict):
            raise RecommendationDataError("bootstrap-static must be an object.")
        elements = payload.get("elements")
        positions = payload.get("element_types")
        if not isinstance(elements, list) or not isinstance(positions, list):
            raise RecommendationDataError(
                "bootstrap-static must contain elements and element_types lists."
            )
        seen = set()
        for player in elements:
            if not isinstance(player, dict) or not isinstance(player.get("id"), int):
                raise RecommendationDataError(
                    "bootstrap-static contains a player without an integer id."
                )
            if player["id"] in seen:
                raise RecommendationDataError(
                    f"bootstrap-static contains duplicate player id {player['id']}."
                )
            seen.add(player["id"])

    @staticmethod
    def _validate_league(payload):
        if not isinstance(payload, dict):
            raise RecommendationDataError("League details must be an object.")
        league = payload.get("league")
        entries = payload.get("league_entries")
        if not isinstance(league, dict) or league.get("id") != LEAGUE_ID:
            raise RecommendationDataError(
                f"League details do not match league {LEAGUE_ID}."
            )
        if not isinstance(entries, list):
            raise RecommendationDataError("league_entries must be a list.")
        for manager in entries:
            if not isinstance(manager, dict) or not isinstance(
                manager.get("entry_id"), int
            ):
                raise RecommendationDataError(
                    "league_entries contains a manager without an integer entry_id."
                )

    @staticmethod
    def _event_id(bootstrap):
        events = bootstrap.get("events")
        if isinstance(events, dict):
            current = events.get("current")
            if isinstance(current, int):
                return current
            upcoming = events.get("next")
            return upcoming if isinstance(upcoming, int) else None
        if isinstance(events, list):
            for event in events:
                if isinstance(event, dict) and event.get("is_current") is True:
                    return event.get("id")
            for event in events:
                if isinstance(event, dict) and event.get("is_next") is True:
                    return event.get("id")
        return None

    def _load_squads(self, managers, event_id):
        squads = {}
        self.unavailable_squad_entries = []
        if event_id is None:
            self.unavailable_squad_entries = list(managers)
            return squads
        for entry_id in managers:
            endpoint = f"entry/{entry_id}/event/{event_id}"
            try:
                payload, _ = cached_payload(endpoint, self.cache_dir)
            except RecommendationDataError:
                self.unavailable_squad_entries.append(entry_id)
                continue
            picks = payload.get("picks") if isinstance(payload, dict) else None
            if not isinstance(picks, list):
                self.unavailable_squad_entries.append(entry_id)
                continue
            valid_picks = [
                pick
                for pick in picks
                if isinstance(pick, dict) and isinstance(pick.get("element"), int)
            ]
            squads[entry_id] = valid_picks
        return squads

    def _load_player_fixtures(self, picks):
        fixtures_by_player = {}
        timestamps = {}
        for pick in picks:
            player_id = pick.get("element")
            if not isinstance(player_id, int):
                continue
            endpoint = f"element-summary/{player_id}"
            try:
                payload, fetched_at = cached_payload(endpoint, self.cache_dir)
            except RecommendationDataError:
                continue
            fixtures = payload.get("fixtures") if isinstance(payload, dict) else None
            if isinstance(fixtures, list) and all(
                isinstance(fixture, dict)
                and isinstance(fixture.get("id"), int)
                for fixture in fixtures
            ):
                fixtures_by_player[player_id] = fixtures
                timestamps[endpoint] = fetched_at
            history = payload.get("history") if isinstance(payload, dict) else None
            if isinstance(history, list):
                self.player_history[player_id] = [
                    record
                    for record in history
                    if isinstance(record, dict)
                    and isinstance(record.get("event"), int)
                ]
                self.player_detail_timestamps[endpoint] = fetched_at
        return fixtures_by_player, timestamps

    @staticmethod
    def _evaluate(
        player,
        fixtures,
        all_players,
        position_names,
        owner,
        is_free_agent,
        availability_snapshot_at=None,
    ):
        position = player.get("element_type")
        position_players = [
            candidate
            for candidate in all_players
            if candidate.get("element_type") == position
        ]
        time_raw = _playing_time_score(player)
        form_raw = _form_score(player)

        time_score = _percentile_score(
            time_raw,
            [
                score
                for candidate in position_players
                if (score := _playing_time_score(candidate)) is not None
            ],
        )
        form_score = _percentile_score(
            form_raw,
            [
                score
                for candidate in position_players
                if (score := _form_score(candidate)) is not None
            ],
        )
        underlying_score = _underlying_score(player, position_players)
        next_fixtures = sorted(
            [
                fixture
                for fixture in fixtures
                if fixture.get("finished") is not True
            ],
            key=lambda fixture: (
                fixture.get("event")
                if isinstance(fixture.get("event"), int)
                else 999
            ),
        )[:3]
        fixture_score = _fixture_score(next_fixtures)
        difficulty_fixture_count = sum(
            _number(fixture, "difficulty") is not None
            and 1 <= _number(fixture, "difficulty") <= 5
            for fixture in next_fixtures
        )
        raw_components = {
            "playing_time": time_score,
            "form": form_score,
            "underlying": underlying_score,
            "fixtures": fixture_score,
        }
        used = {
            name: value
            for name, value in raw_components.items()
            if value is not None
        }
        total_weight = sum(COMPONENT_WEIGHTS[name] for name in used)
        score = (
            sum(COMPONENT_WEIGHTS[name] * value for name, value in used.items())
            / total_weight
            if total_weight
            else None
        )
        risk, risk_reasons = _availability(player)
        if score is not None:
            score = _clamp(score - risk)

        missing = []
        null_fields = []
        for field in (
            "minutes",
            "starts",
            "form",
            "points_per_game",
            "expected_goal_involvements",
            "expected_goals",
            "expected_assists",
            "status",
            "chance_of_playing_next_round",
        ):
            if field not in player:
                missing.append(field)
            elif player[field] is None:
                null_fields.append(field)
        if time_raw is None:
            missing.append("playing_time_score")
        if not next_fixtures:
            missing.append("upcoming_fixtures")
        if next_fixtures and difficulty_fixture_count == 0:
            if any("difficulty" not in fixture for fixture in next_fixtures):
                missing.append("fixture_difficulty")
        if (
            next_fixtures
            and difficulty_fixture_count < len(next_fixtures)
            and any(
                fixture.get("difficulty") is None
                for fixture in next_fixtures
            )
        ):
            null_fields.append("fixture_difficulty")

        form_fields = ("form", "points_per_game")
        available_form_fields = [
            field
            for field in form_fields
            if field in player and player[field] is not None
        ]
        availability_updated_at = player.get("news_updated") or player.get(
            "news_added"
        )
        availability_age_hours = _timestamp_age_hours(availability_snapshot_at)
        news_age_hours = _timestamp_age_hours(availability_updated_at)
        availability_news_stale = (
            bool(player.get("news"))
            and news_age_hours is not None
            and news_age_hours > 24 * 7
        )

        evidence = {
            "minutes": player.get("minutes"),
            "starts": player.get("starts"),
            "form": player.get("form"),
            "points_per_game": player.get("points_per_game"),
            "total_points": player.get("total_points"),
            "expected_goal_involvements": player.get(
                "expected_goal_involvements"
            ),
            "expected_goals": player.get("expected_goals"),
            "expected_assists": player.get("expected_assists"),
            "underlying_rates_per_90": _underlying_rates(player),
            "status": player.get("status"),
            "chance_of_playing_next_round": player.get(
                "chance_of_playing_next_round"
            ),
            "news": player.get("news"),
            "fixture_difficulties_next_three": [
                fixture.get("difficulty") for fixture in next_fixtures
            ],
            "upcoming_fixtures_next_three": [
                {
                    "event": fixture.get("event"),
                    "opponent_id": fixture.get("opponent"),
                    "opponent": fixture.get("opponent_name"),
                    "is_home": fixture.get("is_home"),
                    "home_team": fixture.get("team_h_name"),
                    "away_team": fixture.get("team_a_name"),
                    "kickoff_time": fixture.get("kickoff_time"),
                    "difficulty": fixture.get("difficulty"),
                }
                for fixture in next_fixtures
            ],
        }
        observed = {
            "minutes": player.get("minutes"),
            "starts": player.get("starts"),
            "form": player.get("form"),
            "points_per_game": player.get("points_per_game"),
            "total_points": player.get("total_points"),
            "expected_goal_involvements": player.get(
                "expected_goal_involvements"
            ),
            "expected_goals": player.get("expected_goals"),
            "expected_assists": player.get("expected_assists"),
            "underlying_rates_per_90": evidence["underlying_rates_per_90"],
            "news": player.get("news"),
            "fixture_difficulties_next_three": evidence[
                "fixture_difficulties_next_three"
            ],
            "upcoming_fixtures_next_three": evidence[
                "upcoming_fixtures_next_three"
            ],
        }
        return {
            "player_id": player["id"],
            "name": _player_label(player),
            "position": _position_label(player, position_names),
            "team_id": player.get("team"),
            "is_free_agent": is_free_agent,
            "owner_entry_id": owner,
            "score": round(score, 1) if score is not None else None,
            "component_scores": {
                name: round(value, 1) if value is not None else None
                for name, value in raw_components.items()
            },
            "availability_risk_points": round(risk, 1),
            "availability_risk_reasons": risk_reasons,
            "lineup_inputs": {
                "element_type": position,
                "minutes": player.get("minutes"),
                "points_per_game": player.get("points_per_game"),
                "ep_next": player.get("ep_next"),
                "status": player.get("status"),
                "chance_of_playing_next_round": player.get(
                    "chance_of_playing_next_round"
                ),
                "availability_snapshot_age_hours": (
                    round(availability_age_hours, 1)
                    if availability_age_hours is not None
                    else None
                ),
                "availability_news_stale": availability_news_stale,
            },
            "observed": observed,
            "missing_fields": sorted(set(missing)),
            "null_fields": sorted(set(null_fields)),
            "data_coverage": {
                "minutes": {
                    "available": (
                        "minutes" in player
                        and _number(player, "minutes") is not None
                    ),
                    "observed_minutes": player.get("minutes"),
                    "sample_band": (
                        "missing"
                        if _number(player, "minutes") is None
                        else "limited_under_270"
                        if _number(player, "minutes") < 270
                        else "developing_under_540"
                        if _number(player, "minutes") < 540
                        else "established_540_plus"
                    ),
                },
                "form": {
                    "available_fields": available_form_fields,
                    "available_count": len(available_form_fields),
                    "field_count": len(form_fields),
                    "complete": len(available_form_fields) == len(form_fields),
                },
                "availability": {
                    "status_available": (
                        "status" in player and player.get("status") is not None
                    ),
                    "chance_of_playing_available": (
                        "chance_of_playing_next_round" in player
                        and player.get("chance_of_playing_next_round") is not None
                    ),
                    "news_updated_at": availability_updated_at,
                    "news_updated_age_hours": (
                        round(news_age_hours, 1)
                        if news_age_hours is not None
                        else None
                    ),
                    "news_freshness": (
                        "stale_over_7_days"
                        if availability_news_stale
                        else "no_news_text_update_over_7_days"
                        if news_age_hours is not None and news_age_hours > 24 * 7
                        else "timestamped"
                        if news_age_hours is not None
                        else "no_news_update_timestamp"
                    ),
                    "snapshot_at": availability_snapshot_at,
                    "snapshot_age_hours": (
                        round(availability_age_hours, 1)
                        if availability_age_hours is not None
                        else None
                    ),
                    "freshness_note": (
                        "Age is measured from the cached bootstrap response, not from a confirmed injury-news publication time."
                    ),
                },
                "fixtures": {
                    "upcoming_schedule_count": len(next_fixtures),
                    "difficulty_count": difficulty_fixture_count,
                    "difficulty_complete": (
                        bool(next_fixtures)
                        and difficulty_fixture_count == len(next_fixtures)
                    ),
                    "coverage_status": (
                        "no_upcoming_fixtures"
                        if not next_fixtures
                        else "difficulty_available"
                        if difficulty_fixture_count == len(next_fixtures)
                        else "schedule_only_no_difficulty"
                        if difficulty_fixture_count == 0
                        else "partial_difficulty"
                    ),
                    "source": (
                        "element-summary difficulty joined to cached bootstrap schedule"
                        if difficulty_fixture_count
                        else "cached bootstrap fixture schedule; FPL difficulty unavailable"
                    ),
                },
            },
            "confidence": (
                "low"
                if (
                    len(used) < 3
                    or time_raw is None
                    or (
                        _number(player, "minutes") is not None
                        and _number(player, "minutes") < 270
                    )
                    or difficulty_fixture_count == 0
                    or player.get("status") is None
                    or player.get("chance_of_playing_next_round") is None
                    or availability_news_stale
                    or (
                        availability_age_hours is not None
                        and availability_age_hours > 48
                    )
                )
                else "medium"
            ),
        }

    @staticmethod
    def _recommend_moves(roster, free_agents):
        candidates = []
        roster_by_position = {}
        free_by_position = {}
        for player in roster:
            roster_by_position.setdefault(player["position"], []).append(player)
        for player in free_agents:
            free_by_position.setdefault(player["position"], []).append(player)

        for position, roster_players in roster_by_position.items():
            available = free_by_position.get(position, [])
            if not available:
                continue
            drops = sorted(
                [player for player in roster_players if player["score"] is not None],
                key=lambda player: player["score"],
            )
            adds = sorted(
                [player for player in available if player["score"] is not None],
                key=lambda player: player["score"],
                reverse=True,
            )
            for add in adds[:10]:
                for drop in drops:
                    common_components = [
                        name
                        for name in COMPONENT_WEIGHTS
                        if (
                            add["component_scores"].get(name) is not None
                            and drop["component_scores"].get(name) is not None
                        )
                    ]
                    add_comparable_score = _component_score(
                        add, common_components
                    )
                    drop_comparable_score = _component_score(
                        drop, common_components
                    )
                    if (
                        add_comparable_score is None
                        or drop_comparable_score is None
                    ):
                        continue
                    gain = round(
                        add_comparable_score - drop_comparable_score, 1
                    )
                    if gain < MINIMUM_MOVE_GAIN:
                        continue
                    fixture_coverage_differs = (
                        add["data_coverage"]["fixtures"]["difficulty_complete"]
                        != drop["data_coverage"]["fixtures"]["difficulty_complete"]
                    )
                    confidence = (
                        "low"
                        if (
                            add["confidence"] == "low"
                            or drop["confidence"] == "low"
                            or add["availability_risk_points"] >= 25
                            or drop["availability_risk_points"] >= 25
                            or fixture_coverage_differs
                            or len(common_components) < len(COMPONENT_WEIGHTS)
                        )
                        else "medium"
                    )
                    candidates.append(
                        {
                            "add": {
                                "player_id": add["player_id"],
                                "name": add["name"],
                            },
                            "drop": {
                                "player_id": drop["player_id"],
                                "name": drop["name"],
                            },
                            "position": position,
                            "heuristic_score_gain": gain,
                            "comparison_basis": {
                                "shared_components": common_components,
                                "add_comparable_score": round(
                                    add_comparable_score, 1
                                ),
                                "drop_comparable_score": round(
                                    drop_comparable_score, 1
                                ),
                                "individual_overall_scores": {
                                    "add": add["score"],
                                    "drop": drop["score"],
                                },
                                "not_projected_points": True,
                            },
                            "confidence": confidence,
                            "reasoning": (
                                f"The free agent ranks {gain:.1f} heuristic points "
                                f"above the roster option at the same position. "
                                "This score is comparative, not projected FPL points."
                            ),
                            "evidence": {
                                "add_score": add["score"],
                                "drop_score": drop["score"],
                                "add_observed": add["observed"],
                                "drop_observed": drop["observed"],
                                "add_long_term_outlook": add.get(
                                    "long_term_outlook"
                                ),
                                "drop_long_term_outlook": drop.get(
                                    "long_term_outlook"
                                ),
                            },
                            "data_coverage": {
                                "add": add["data_coverage"],
                                "drop": drop["data_coverage"],
                                "fixtures_comparable": not fixture_coverage_differs,
                            },
                            "key_risks": sorted(
                                set(
                                    add["availability_risk_reasons"]
                                    + drop["availability_risk_reasons"]
                                    + add["missing_fields"]
                                    + drop["missing_fields"]
                                    + add["null_fields"]
                                    + drop["null_fields"]
                                )
                            ),
                        }
                    )
        candidates.sort(
            key=lambda move: (
                -move["heuristic_score_gain"],
                move["confidence"] == "low",
            )
        )
        return candidates[:10]

    @staticmethod
    def _league_opportunities(
        manager_evaluations,
        free_agents,
        managers,
    ):
        opportunities = []
        for entry_id, evaluations in manager_evaluations.items():
            if entry_id == TEAM_ID:
                continue
            scored = [player for player in evaluations if player["score"] is not None]
            weakest_by_position = {}
            for player in scored:
                position = player["position"]
                current = weakest_by_position.get(position)
                if current is None or player["score"] < current["score"]:
                    weakest_by_position[position] = player

            improvements = []
            for position, weakest in weakest_by_position.items():
                candidates = []
                for player in free_agents:
                    if player["position"] != position or player["score"] is None:
                        continue
                    common = [
                        name
                        for name in COMPONENT_WEIGHTS
                        if (
                            player["component_scores"].get(name) is not None
                            and weakest["component_scores"].get(name) is not None
                        )
                    ]
                    player_score = _component_score(player, common)
                    weakest_score = _component_score(weakest, common)
                    if player_score is None or weakest_score is None:
                        continue
                    gap = player_score - weakest_score
                    if gap >= MINIMUM_MOVE_GAIN:
                        candidates.append(
                            {
                                "player": player,
                                "gap": gap,
                                "shared_components": common,
                            }
                        )
                candidates.sort(key=lambda candidate: candidate["gap"], reverse=True)
                if candidates:
                    top_candidate = candidates[0]
                    top_player = top_candidate["player"]
                    improvements.append(
                        {
                            "position": position,
                            "rival_weakest_roster_player": {
                                "player_id": weakest["player_id"],
                                "name": weakest["name"],
                                "score": weakest["score"],
                            },
                            "top_available_player": {
                                "player_id": top_player["player_id"],
                                "name": top_player["name"],
                                "score": top_player["score"],
                            },
                            "comparable_heuristic_score_gap": round(
                                top_candidate["gap"], 1
                            ),
                            "shared_components": top_candidate[
                                "shared_components"
                            ],
                            "confidence": (
                                "low"
                                if top_player["confidence"] == "low"
                                or weakest["confidence"] == "low"
                                else "medium"
                            ),
                            "not_projected_points": True,
                        }
                    )
            manager = managers[entry_id]
            opportunities.append(
                {
                    "rival_entry_id": entry_id,
                    "rival_name": manager.get("entry_name"),
                    "lowest_scored_player_by_position": [
                        {
                            "position": position,
                            "player_id": player["player_id"],
                            "name": player["name"],
                            "score": player["score"],
                            "confidence": player["confidence"],
                        }
                        for position, player in sorted(
                            weakest_by_position.items(),
                            key=lambda item: item[0],
                        )
                    ],
                    "available_players_above_rival_threshold": improvements,
                    "interpretation": (
                        "This compares a free agent's heuristic score with the rival's "
                        "lowest-scored rostered player at the same position; it does "
                        "not imply that the rival can or will make that move."
                    ),
                }
            )
        return opportunities

    @staticmethod
    def _waiver_strategy(user_manager, transactions, managers):
        user_priority = user_manager.get("waiver_pick")
        priority = [
            {
                "entry_id": entry_id,
                "manager": manager.get("entry_name"),
                "waiver_pick": manager.get("waiver_pick"),
            }
            for entry_id, manager in managers.items()
        ]
        priority.sort(
            key=lambda item: (
                item["waiver_pick"] is None,
                item["waiver_pick"]
                if isinstance(item["waiver_pick"], int)
                else float("inf"),
            )
        )
        user_transactions = [
            transaction
            for transaction in transactions
            if isinstance(transaction, dict)
            and transaction.get("entry") == TEAM_ID
        ]
        waivers = [
            transaction
            for transaction in user_transactions
            if transaction.get("kind") == "w"
        ]
        latest_event = max(
            (transaction.get("event") for transaction in waivers if isinstance(transaction.get("event"), int)),
            default=None,
        )
        return {
            "your_recorded_priority": user_priority,
            "manager_priority_order": priority,
            "your_cached_transaction_count": len(user_transactions),
            "your_cached_waiver_count": len(waivers),
            "latest_waiver_event_in_cache": latest_event,
            "strategy": (
                "The cached details rank your waiver priority first, but priority is "
                "only valuable when you expect a scarce free agent to be claimed. "
                "Use it for a clear, durable upgrade with a meaningful role; wait "
                "when the move is marginal, the target is likely to remain available, "
                "or uncertainty is high. Historical priority/order mechanics are not "
                "modeled beyond the public transaction log."
            ),
            "no_transaction_submitted": True,
        }

    @staticmethod
    def _quality(
        bootstrap,
        ownership,
        league,
        squads,
        fixtures,
        timestamps,
        free_agent_count,
        unavailable_squad_entries,
        schedule_quality,
        free_agent_schedule_count,
        free_agent_difficulty_count,
        free_agent_ids,
        all_fixtures,
    ):
        null_counts = {}
        missing_counts = {}
        players = bootstrap["elements"]
        for field in (
            "minutes",
            "starts",
            "form",
            "points_per_game",
            "expected_goal_involvements",
            "expected_goals",
            "expected_assists",
            "status",
            "chance_of_playing_next_round",
        ):
            null_counts[field] = sum(
                field in player and player[field] is None
                for player in players
            )
            missing_counts[field] = sum(field not in player for player in players)
        ownership_records = ownership.get("element_status", [])
        null_counts["ownership.owner"] = sum(
            item.get("owner") is None
            for item in ownership_records
            if isinstance(item, dict) and "owner" in item
        )
        missing_counts["ownership.owner"] = sum(
            "owner" not in item
            for item in ownership_records
            if isinstance(item, dict)
        )
        return {
            "player_count": len(players),
            "league_manager_count": len(league["league_entries"]),
            "ownership_record_count": len(ownership_records),
            "eligible_free_agent_count": free_agent_count,
            "fixture_schedule_quality": schedule_quality,
            "free_agents_with_upcoming_schedule": free_agent_schedule_count,
            "free_agents_with_fixture_difficulty": free_agent_difficulty_count,
            "free_agents_missing_fixture_schedule": (
                free_agent_count - free_agent_schedule_count
            ),
            "free_agent_fixture_coverage": {
                str(player_id): {
                    "upcoming_schedule_count": len(
                        [
                            fixture
                            for fixture in all_fixtures.get(player_id, [])
                            if fixture.get("finished") is not True
                        ]
                    ),
                    "difficulty_count": sum(
                        _number(fixture, "difficulty") is not None
                        and 1 <= _number(fixture, "difficulty") <= 5
                        for fixture in all_fixtures.get(player_id, [])
                        if fixture.get("finished") is not True
                    ),
                }
                for player_id in sorted(free_agent_ids)
            },
            "squad_record_counts": {
                str(entry_id): len(picks) for entry_id, picks in squads.items()
            },
            "unavailable_squad_entries": unavailable_squad_entries,
            "fixture_player_record_counts": {
                str(player_id): len(player_fixtures)
                for player_id, player_fixtures in fixtures.items()
            },
            "null_counts": {
                key: value for key, value in null_counts.items() if value
            },
            "missing_counts": {
                key: value for key, value in missing_counts.items() if value
            },
            "snapshot_timestamps": timestamps,
        }
