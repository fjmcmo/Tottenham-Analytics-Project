"""Targeted weekly decision reports built from the local FPL Draft cache."""

import json
from datetime import datetime, timezone
from pathlib import Path

from fpl_draft.api import ApiClient, ApiError, ApiNotFound, endpoint_for_player
from fpl_draft.pipeline import PLAYER_DETAIL_TTL
from fpl_draft.recommendations import RecommendationEngine


SHORTLIST_SIZE = 30
MIN_SHORTLIST_SIZE = 20
MAX_REFRESH_PLAYERS = 40


class DecisionReportError(ValueError):
    """A shortlist or targeted refresh input is invalid."""


def load_shortlist_ids(path: Path) -> list[int]:
    try:
        value = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise DecisionReportError(f"Cannot read shortlist JSON: {error}") from error
    if isinstance(value, dict):
        value = value.get("player_ids")
    if not isinstance(value, list) or not MIN_SHORTLIST_SIZE <= len(value) <= MAX_REFRESH_PLAYERS:
        raise DecisionReportError(
            f"Shortlist must contain {MIN_SHORTLIST_SIZE} to "
            f"{MAX_REFRESH_PLAYERS} player IDs."
        )
    if len(value) > MAX_REFRESH_PLAYERS:
        raise DecisionReportError(
            f"Shortlist may contain at most {MAX_REFRESH_PLAYERS} player IDs."
        )
    if any(not isinstance(player_id, int) or isinstance(player_id, bool) for player_id in value):
        raise DecisionReportError("Every shortlist player ID must be an integer.")
    if len(set(value)) != len(value):
        raise DecisionReportError("Shortlist player IDs must be unique.")
    return value


def refresh_shortlist(
    player_ids: list[int],
    cache_dir: Path,
    api_client=None,
) -> list[dict]:
    """Refresh only explicitly supplied players' public fixture summaries."""
    if not MIN_SHORTLIST_SIZE <= len(player_ids) <= MAX_REFRESH_PLAYERS:
        raise DecisionReportError(
            f"Provide between {MIN_SHORTLIST_SIZE} and "
            f"{MAX_REFRESH_PLAYERS} player IDs to refresh."
        )
    if any(not isinstance(player_id, int) or isinstance(player_id, bool) for player_id in player_ids):
        raise DecisionReportError("Every refresh player ID must be an integer.")
    if len(set(player_ids)) != len(player_ids):
        raise DecisionReportError("Refresh player IDs must be unique.")

    client = api_client or ApiClient(cache_dir=cache_dir)
    results = []
    for player_id in player_ids:
        endpoint = endpoint_for_player(player_id)
        try:
            result = client.get(endpoint, cache_ttl=PLAYER_DETAIL_TTL)
            payload = result.payload
            if (
                not isinstance(payload, dict)
                or not isinstance(payload.get("fixtures"), list)
                or any(
                    not isinstance(fixture, dict)
                    or not isinstance(fixture.get("id"), int)
                    for fixture in payload["fixtures"]
                )
            ):
                raise DecisionReportError(
                    f"Malformed response for {endpoint}: expected fixtures list "
                    "with integer fixture IDs."
                )
            results.append(
                {
                    "player_id": player_id,
                    "endpoint": endpoint,
                    "status": "ok",
                    "from_cache": result.from_cache,
                    "network_requested": not result.from_cache,
                    "fetched_at": result.fetched_at,
                    "fixture_count": len(payload["fixtures"]),
                }
            )
        except ApiNotFound as error:
            results.append(
                {
                    "player_id": player_id,
                    "endpoint": endpoint,
                    "status": "unavailable_404",
                    "from_cache": error.from_cache,
                    "network_requested": not error.from_cache,
                    "fetched_at": error.fetched_at,
                    "error": str(error),
                }
            )
        except ApiError as error:
            results.append(
                {
                    "player_id": player_id,
                    "endpoint": endpoint,
                    "status": "failed",
                    "network_requested": True,
                    "from_cache": False,
                    "error": str(error),
                }
            )
        except DecisionReportError as error:
            results.append(
                {
                    "player_id": player_id,
                    "endpoint": endpoint,
                    "status": "failed",
                    "network_requested": not result.from_cache,
                    "from_cache": result.from_cache,
                    "error": str(error),
                }
            )
    return results


def _data_freshness(timestamp: str | None, max_age_hours: float) -> dict:
    if not isinstance(timestamp, str):
        return {"status": "missing_timestamp", "age_hours": None}
    try:
        parsed = datetime.fromisoformat(timestamp.replace("Z", "+00:00"))
    except ValueError:
        return {"status": "invalid_timestamp", "age_hours": None}
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    age_hours = (datetime.now(timezone.utc) - parsed.astimezone(timezone.utc)).total_seconds() / 3600
    if age_hours < 0:
        return {"status": "future_timestamp", "age_hours": round(age_hours, 1)}
    return {
        "status": "stale" if age_hours > max_age_hours else "current",
        "age_hours": round(age_hours, 1),
    }


def _role_label(player: dict) -> str:
    minutes = player.get("observed", {}).get("minutes")
    if not isinstance(minutes, (int, float)):
        return "minutes missing"
    if minutes < 270:
        return "limited sample; role uncertain"
    if minutes < 540:
        return "developing sample"
    return "established season sample"


def _long_term_with_freshness(player: dict) -> dict:
    long_term_outlook = dict(player.get("long_term_outlook") or {})
    long_term_outlook["history_freshness"] = _data_freshness(
        long_term_outlook.get("history_fetched_at"),
        max_age_hours=PLAYER_DETAIL_TTL / 3600,
    )
    return long_term_outlook


def _shortlist_player(player: dict, fixture_detail_timestamp: str | None) -> dict:
    return {
        "rank": player["rank"],
        "player_id": player["player_id"],
        "name": player["name"],
        "position": player["position"],
        "team_id": player.get("team_id"),
        "heuristic_score": player.get("score"),
        "component_scores": player.get("component_scores"),
        "observed": player.get("observed"),
        "long_term_outlook": _long_term_with_freshness(player),
        "availability_risk_points": player.get("availability_risk_points"),
        "availability_risk_reasons": player.get("availability_risk_reasons"),
        "data_coverage": player.get("data_coverage"),
        "fixture_detail_freshness": _data_freshness(
            fixture_detail_timestamp,
            max_age_hours=PLAYER_DETAIL_TTL / 3600,
        ),
        "missing_fields": player.get("missing_fields"),
        "null_fields": player.get("null_fields"),
        "role_and_sample": _role_label(player),
        "confidence": player.get("confidence"),
    }


def _select_shortlist(
    free_agents: list[dict],
    shortlist_size: int,
    candidate_ids: set[int] | None = None,
) -> list[dict]:
    return [
        player
        for player in free_agents
        if player["position"] in {"GKP", "DEF", "MID", "FWD"}
        and player["score"] is not None
        and (candidate_ids is None or player["player_id"] in candidate_ids)
    ][:shortlist_size]


def _enrich_move_freshness(move: dict, detail_times: dict) -> dict:
    result = dict(move)
    evidence = dict(move["evidence"])
    coverage = dict(move["data_coverage"])
    for side in ("add", "drop"):
        coverage[side] = dict(coverage[side])
        player_id = move[side]["player_id"]
        outlook_key = f"{side}_long_term_outlook"
        evidence[outlook_key] = _long_term_with_freshness(
            {"long_term_outlook": evidence.get(outlook_key)}
        )
        coverage[side]["fixture_detail_freshness"] = _data_freshness(
            detail_times.get(f"element-summary/{player_id}"),
            max_age_hours=PLAYER_DETAIL_TTL / 3600,
        )
    result["data_coverage"] = coverage
    result["evidence"] = evidence
    return result


def _shortlist_waiver_context(waiver: dict) -> dict:
    return {
        "recorded_priority": waiver.get("your_recorded_priority"),
        "manager_priority_order": waiver.get("manager_priority_order"),
        "cached_waivers": waiver.get("your_cached_waiver_count"),
        "latest_cached_waiver_event": waiver.get("latest_waiver_event_in_cache"),
        "opportunity_cost": (
            "Using priority 1 may forgo its advantage on a later, scarcer target. "
            "Waiting preserves that option but risks losing this target if another "
            "manager claims them; the cached data cannot establish competitor intent."
        ),
        "player_quality_is_separate": True,
        "no_transaction_submitted": True,
    }


def generate_decision_report(
    cache_dir: Path,
    shortlist_size: int = SHORTLIST_SIZE,
    refresh_results: list[dict] | None = None,
    candidate_ids: list[int] | None = None,
) -> dict:
    if not MIN_SHORTLIST_SIZE <= shortlist_size <= MAX_REFRESH_PLAYERS:
        raise DecisionReportError(
            f"Shortlist size must be between {MIN_SHORTLIST_SIZE} and "
            f"{MAX_REFRESH_PLAYERS}."
        )
    base = RecommendationEngine(cache_dir).generate()
    shortlisted = _select_shortlist(
        base["free_agent_rankings"],
        shortlist_size,
        set(candidate_ids) if candidate_ids is not None else None,
    )
    detail_times = base["data_snapshot_times"].get(
        "player_fixtures_for_free_agents", {}
    )
    roster_detail_times = base["data_snapshot_times"].get(
        "player_fixtures_for_roster", {}
    )
    all_detail_times = {**detail_times, **roster_detail_times}
    top_moves = [
        _enrich_move_freshness(move, all_detail_times)
        for move in RecommendationEngine._recommend_moves(
            base["roster_evaluation"], shortlisted
        )[:3]
    ]
    limitations = list(base["limitations"])
    if len(shortlisted) < shortlist_size:
        requested_count = (
            len(candidate_ids) if candidate_ids is not None else shortlist_size
        )
        limitations.append(
            f"Only {len(shortlisted)} eligible free agents have enough observed "
            f"data for a score; requested candidate count was {requested_count}."
        )
    long_term_watchlist = sorted(
        (
            player
            for player in shortlisted
            if player.get("long_term_outlook", {}).get("score") is not None
        ),
        key=lambda player: (
            -player["long_term_outlook"]["score"],
            player["rank"],
        ),
    )
    shortlist_records = [
        _shortlist_player(
            player,
            detail_times.get(f"element-summary/{player['player_id']}"),
        )
        for player in shortlisted
    ]
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "team_id": base["team_id"],
        "league_id": base["league_id"],
        "gameweek": base["gameweek"],
        "scoring_method": base["scoring_method"],
        "data_freshness": {
            endpoint: _data_freshness(timestamp, max_age_hours=24)
            for endpoint, timestamp in base["data_snapshot_times"].items()
            if isinstance(timestamp, str)
        },
        "eligibility_filters": [
            "Player is explicitly listed as unowned, available, and not in an accepted trade.",
            "Player ID exists in bootstrap data and has a recognized position.",
            "Low season minutes do not disqualify a player; they are marked as uncertain samples.",
        ],
        "ranking_criteria": (
            "Existing position-relative heuristic from available season minutes, "
            "form/points-per-game, position-specific underlying rates, fixture "
            "difficulty when cached, and a separate availability risk adjustment. "
            "Null or missing evidence is excluded from the relevant component, not "
            "treated as zero. This is not a points projection. A separate long-term "
            "trajectory signal uses cached gameweek history for minutes per event, "
            "start rate, and underlying rates; it does not change weekly rankings "
            "and is not a points projection."
        ),
        "shortlist_count": len(shortlisted),
        "full_ranked_shortlist": shortlist_records,
        "long_term_watchlist": [
            {
                "player_id": player["player_id"],
                "name": player["name"],
                "position": player["position"],
                "long_term_outlook": _long_term_with_freshness(player),
            }
            for player in long_term_watchlist
        ],
        "lineup_recommendation": base["lineup_recommendation"],
        "long_term_data_limitations": [
            "Bootstrap data has no player age field, so age-based development or peak-age adjustments are unavailable.",
            "Cached element-summary history covers only cached players and a short season-to-date window; uncached history is missing, not zero.",
            "Minutes and starts do not distinguish an injury return from rotation, selection, or tactical changes; availability/news must be interpreted separately.",
            "Long-term outlook scores are position-relative descriptive heuristics over players with cached history, not projections of points, career ceiling, or future role.",
        ],
        "roster_long_term_outlook": [
            {
                "player_id": player["player_id"],
                "name": player["name"],
                "position": player["position"],
                "long_term_outlook": _long_term_with_freshness(player),
            }
            for player in base["roster_evaluation"]
        ],
        "top_three_add_drop_decisions": top_moves,
        "waiver_priority": _shortlist_waiver_context(base["waiver_strategy"]),
        "data_quality": {
            **base["data_quality"],
            "shortlisted_with_fixture_difficulty": sum(
                player["data_coverage"]["fixtures"]["difficulty_count"] > 0
                for player in shortlisted
            ),
            "shortlisted_with_schedule": sum(
                player["data_coverage"]["fixtures"]["upcoming_schedule_count"] > 0
                for player in shortlisted
            ),
            "shortlisted_with_cached_history": sum(
                player["long_term_outlook"]["status"] == "available"
                for player in shortlist_records
            ),
            "shortlisted_with_current_history": sum(
                player.get("long_term_outlook", {})
                .get("history_freshness", {})
                .get("status")
                == "current"
                for player in shortlist_records
            ),
        },
        "limitations": limitations,
        "refresh": {
            "mode_invoked": refresh_results is not None,
            "network_requested": any(
                result.get("network_requested", False)
                for result in refresh_results or []
            ),
            "network_request_count": sum(
                result.get("network_requested", False)
                for result in refresh_results or []
            ),
            "results": refresh_results or [],
            "instruction": (
                "Normal report generation is cache-only. Use --refresh-shortlist "
                "with a JSON file of player IDs to explicitly refresh those IDs."
            ),
        },
    }


def validate_refresh_shortlist(cache_dir: Path, player_ids: list[int]) -> None:
    """Reject IDs that are not explicitly eligible free agents in the cache."""
    base = RecommendationEngine(cache_dir).generate()
    eligible_ids = {
        player["player_id"] for player in base["free_agent_rankings"]
    }
    invalid_ids = sorted(set(player_ids) - eligible_ids)
    if invalid_ids:
        raise DecisionReportError(
            "Refresh shortlist contains IDs that are not cached eligible free "
            f"agents: {invalid_ids}"
        )
