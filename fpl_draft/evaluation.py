"""Deterministic, data-source-agnostic FPL Draft evaluation helpers."""

from __future__ import annotations

import math
from datetime import datetime
from statistics import mean
from typing import Any, Iterable, Mapping, Sequence


class EvaluationDataError(ValueError):
    """Evaluation inputs are malformed or violate point-in-time constraints."""


def _timestamp(value: Any, field_name: str) -> datetime:
    if not isinstance(value, str):
        raise EvaluationDataError(f"{field_name} must be an ISO timestamp.")
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as error:
        raise EvaluationDataError(f"{field_name} must be an ISO timestamp.") from error
    if parsed.tzinfo is None or parsed.utcoffset() is None:
        raise EvaluationDataError(f"{field_name} must include a timezone.")
    return parsed


def _numeric(value: Any) -> bool:
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(value)
    )


def aggregate_fixture_outcomes(
    fixture_records: Iterable[Mapping[str, Any]],
    expected_player_events: Iterable[tuple[int, int]] = (),
    expected_fixtures: Iterable[tuple[int, int, int]] = (),
    additive_fields: Sequence[str] = ("points", "minutes"),
) -> dict[str, Any]:
    """Aggregate complete fixture rows to player-event outcomes.

    Rows use ``player_id``, ``event``, ``fixture_id``, additive fields, and an
    optional ``complete`` flag (defaulting to true). Expected player-event pairs
    allow the caller to represent an outcome that is entirely absent. Expected
    fixture triples let the caller detect partially missing multi-fixture events.
    Duplicate fixture IDs invalidate that player-event rather than being summed.
    """
    grouped: dict[tuple[int, int], list[Mapping[str, Any]]] = {}
    duplicate_fixtures: list[dict[str, Any]] = []
    invalid_rows: list[dict[str, Any]] = []
    seen: set[tuple[int, int, int]] = set()
    duplicated_events: set[tuple[int, int]] = set()

    for index, record in enumerate(fixture_records):
        player_id = record.get("player_id")
        event = record.get("event")
        fixture_id = record.get("fixture_id")
        if not all(isinstance(value, int) and not isinstance(value, bool)
                   for value in (player_id, event, fixture_id)):
            invalid_rows.append({"row_index": index, "reason": "invalid_identity"})
            continue
        event_key = (player_id, event)
        fixture_key = (player_id, event, fixture_id)
        if fixture_key in seen:
            duplicate_fixtures.append(
                {
                    "player_id": player_id,
                    "event": event,
                    "fixture_id": fixture_id,
                }
            )
            duplicated_events.add(event_key)
            continue
        seen.add(fixture_key)
        grouped.setdefault(event_key, []).append(record)

    expected = set()
    for pair in expected_player_events:
        if (
            not isinstance(pair, tuple)
            or len(pair) != 2
            or any(
                not isinstance(value, int) or isinstance(value, bool)
                for value in pair
            )
        ):
            raise EvaluationDataError(
                "Expected player-event keys must be pairs of integer IDs."
            )
        expected.add(pair)
    expected_fixture_ids: dict[tuple[int, int], set[int]] = {}
    for triple in expected_fixtures:
        if (
            not isinstance(triple, tuple)
            or len(triple) != 3
            or any(
                not isinstance(value, int) or isinstance(value, bool)
                for value in triple
            )
        ):
            raise EvaluationDataError(
                "Expected fixture keys must be player-event-fixture integer triples."
            )
        player_id, event, fixture_id = triple
        expected.add((player_id, event))
        expected_fixture_ids.setdefault((player_id, event), set()).add(fixture_id)
    keys = sorted(set(grouped) | expected)
    outcomes = []
    missing_outcomes = []
    incomplete_outcomes = []
    for player_id, event in keys:
        records = grouped.get((player_id, event), [])
        if not records:
            missing_outcomes.append({"player_id": player_id, "event": event})
            continue
        if (player_id, event) in duplicated_events:
            incomplete_outcomes.append(
                {
                    "player_id": player_id,
                    "event": event,
                    "reason": "duplicate_fixture_records",
                }
            )
            continue
        expected_ids = expected_fixture_ids.get((player_id, event))
        observed_ids = {record["fixture_id"] for record in records}
        if expected_ids is not None and expected_ids != observed_ids:
            incomplete_outcomes.append(
                {
                    "player_id": player_id,
                    "event": event,
                    "reason": (
                        "unexpected_fixture_records"
                        if expected_ids.issubset(observed_ids)
                        else "missing_fixture_records"
                        if observed_ids.issubset(expected_ids)
                        else "fixture_set_mismatch"
                    ),
                }
            )
            continue
        if any(record.get("complete", True) is not True for record in records):
            incomplete_outcomes.append(
                {"player_id": player_id, "event": event, "reason": "incomplete_row"}
            )
            continue
        if any(
            not _numeric(record.get(field))
            for record in records
            for field in additive_fields
        ):
            incomplete_outcomes.append(
                {
                    "player_id": player_id,
                    "event": event,
                    "reason": "missing_or_invalid_additive_value",
                }
            )
            continue
        totals = {
            field: sum(record[field] for record in records)
            for field in additive_fields
        }
        outcomes.append(
            {
                "player_id": player_id,
                "event": event,
                **totals,
                "status": "complete",
            }
        )
    return {
        "outcomes": outcomes,
        "missing_outcomes": missing_outcomes,
        "incomplete_outcomes": incomplete_outcomes,
        "duplicate_fixtures": duplicate_fixtures,
        "invalid_rows": invalid_rows,
    }


def validate_feature_snapshots(
    feature_snapshots: Iterable[Mapping[str, Any]],
    prediction_cutoffs: Mapping[int, str],
    *,
    reject_late: bool = True,
) -> dict[str, Any]:
    """Validate explicit feature observation times against event cutoffs.

    Rows require an integer ``event`` and a timezone-aware ``observed_at``.
    Late rows raise by default; callers may instead exclude and report them.
    """
    accepted = []
    excluded = []
    parsed_cutoffs = {
        event: _timestamp(cutoff, f"cutoff for event {event}")
        for event, cutoff in prediction_cutoffs.items()
    }
    for index, feature in enumerate(feature_snapshots):
        event = feature.get("event")
        player_id = feature.get("player_id")
        if (
            not isinstance(player_id, int)
            or isinstance(player_id, bool)
            or not isinstance(event, int)
            or isinstance(event, bool)
            or event not in parsed_cutoffs
        ):
            raise EvaluationDataError(
                f"Feature row {index} requires an integer player ID and matching cutoff."
            )
        observed_at = _timestamp(feature.get("observed_at"), "observed_at")
        if observed_at > parsed_cutoffs[event]:
            if reject_late:
                raise EvaluationDataError(
                    f"Feature row {index} was observed after the event cutoff."
                )
            excluded.append(
                {"row_index": index, "event": event, "reason": "observed_after_cutoff"}
            )
        else:
            accepted.append(dict(feature))
    return {"accepted": accepted, "excluded": excluded}


def _rank(values: Sequence[float]) -> list[float]:
    ordered = sorted(enumerate(values), key=lambda item: (item[1], item[0]))
    ranks = [0.0] * len(values)
    start = 0
    while start < len(ordered):
        end = start + 1
        while end < len(ordered) and ordered[end][1] == ordered[start][1]:
            end += 1
        average_rank = ((start + 1) + end) / 2
        for position in range(start, end):
            ranks[ordered[position][0]] = average_rank
        start = end
    return ranks


def _spearman(predicted: Sequence[float], actual: Sequence[float]) -> float | None:
    if len(predicted) < 2:
        return None
    predicted_ranks = _rank(predicted)
    actual_ranks = _rank(actual)
    predicted_mean = mean(predicted_ranks)
    actual_mean = mean(actual_ranks)
    covariance = sum(
        (left - predicted_mean) * (right - actual_mean)
        for left, right in zip(predicted_ranks, actual_ranks)
    )
    left_variance = sum((value - predicted_mean) ** 2 for value in predicted_ranks)
    right_variance = sum((value - actual_mean) ** 2 for value in actual_ranks)
    if left_variance == 0 or right_variance == 0:
        return None
    return covariance / math.sqrt(left_variance * right_variance)


def _metrics(
    predictions: list[dict[str, Any]],
    candidate_count: int,
    cold_start_count: int,
    missing_outcome_count: int,
    incomplete_outcome_count: int,
    candidate_events: set[int],
) -> dict[str, Any]:
    by_event: dict[int, list[dict[str, Any]]] = {}
    for prediction in predictions:
        by_event.setdefault(prediction["event"], []).append(prediction)

    event_ranks = {}
    defined_ranks = []
    for event in sorted(candidate_events):
        rows = by_event.get(event, [])
        correlation = _spearman(
            [row["prediction"] for row in rows],
            [row["actual"] for row in rows],
        )
        event_ranks[event] = {
            "spearman": correlation,
            "sample_size": len(rows),
            "undefined_reason": (
                "fewer_than_two_predictions"
                if len(rows) < 2
                else "constant_rank_values"
                if correlation is None
                else None
            ),
        }
        if correlation is not None:
            defined_ranks.append(correlation)

    errors = [row["prediction"] - row["actual"] for row in predictions]
    sample_size = len(errors)
    return {
        "mae": sum(abs(error) for error in errors) / sample_size if sample_size else None,
        "rmse": math.sqrt(sum(error * error for error in errors) / sample_size)
        if sample_size
        else None,
        "mean_event_spearman": mean(defined_ranks) if defined_ranks else None,
        "event_spearman": event_ranks,
        "sample_size": sample_size,
        "candidate_count": candidate_count,
        "coverage_count": sample_size,
        "coverage_rate": sample_size / candidate_count if candidate_count else None,
        "cold_start_exclusions": cold_start_count,
        "missing_outcome_count": missing_outcome_count,
        "incomplete_outcome_count": incomplete_outcome_count,
        "events_with_undefined_spearman": sum(
            result["spearman"] is None for result in event_ranks.values()
        ),
    }


def evaluate_baselines(
    outcomes: Iterable[Mapping[str, Any]],
    candidate_player_events: Iterable[tuple[int, int]],
    prediction_cutoffs: Mapping[int, str],
    season_id: str | int,
) -> dict[str, Any]:
    """Run season-mean and trailing-three rolling-origin baseline forecasts.

    Complete outcomes require numeric ``points`` and a timezone-aware
    ``completed_at`` timestamp. Candidate pairs define the forecast pool.
    Each call requires an explicit season ID, which must match every outcome;
    callers partition multi-season datasets because gameweek numbers restart.
    """
    if not isinstance(season_id, (str, int)) or isinstance(season_id, bool):
        raise EvaluationDataError("season_id must be a string or integer.")
    cutoffs = {
        event: _timestamp(cutoff, f"cutoff for event {event}")
        for event, cutoff in prediction_cutoffs.items()
    }
    outcome_by_key: dict[tuple[int, int], Mapping[str, Any]] = {}
    for outcome in outcomes:
        if outcome.get("season_id") != season_id:
            raise EvaluationDataError(
                f"Every outcome must match evaluation season {season_id!r}."
            )
        player_id = outcome.get("player_id")
        event = outcome.get("event")
        if (
            not isinstance(player_id, int)
            or isinstance(player_id, bool)
            or not isinstance(event, int)
            or isinstance(event, bool)
        ):
            raise EvaluationDataError("Outcome rows require integer player_id and event.")
        key = (player_id, event)
        if key in outcome_by_key:
            raise EvaluationDataError(f"Duplicate player-event outcome: {key}.")
        status = outcome.get("status")
        if status == "complete":
            if not _numeric(outcome.get("points")):
                raise EvaluationDataError(f"Complete outcome {key} requires numeric points.")
            _timestamp(outcome.get("completed_at"), "completed_at")
        elif status not in {"missing", "incomplete"}:
            raise EvaluationDataError(
                f"Outcome {key} status must be complete, missing, or incomplete."
            )
        outcome_by_key[key] = outcome

    candidates = []
    seen_candidates = set()
    for candidate in candidate_player_events:
        if (
            not isinstance(candidate, tuple)
            or len(candidate) != 2
            or any(
                not isinstance(value, int) or isinstance(value, bool)
                for value in candidate
            )
        ):
            raise EvaluationDataError(
                "Candidate keys must be player-event pairs of integer IDs."
            )
        if candidate in seen_candidates:
            raise EvaluationDataError(f"Duplicate candidate player-event: {candidate}.")
        seen_candidates.add(candidate)
        candidates.append(candidate)
    candidates.sort(key=lambda item: (item[1], item[0]))
    candidate_events = {event for _, event in candidates}
    predictions_by_baseline: dict[str, list[dict[str, Any]]] = {
        "season_to_date_mean": [],
        "trailing_three_mean": [],
    }
    cold_starts = {name: 0 for name in predictions_by_baseline}
    missing_counts = {name: 0 for name in predictions_by_baseline}
    incomplete_counts = {name: 0 for name in predictions_by_baseline}
    candidate_counts = {name: 0 for name in predictions_by_baseline}

    for player_id, event in candidates:
        if event not in cutoffs:
            raise EvaluationDataError(f"Missing prediction cutoff for event {event}.")
        candidate_counts = {name: count + 1 for name, count in candidate_counts.items()}
        cutoff = cutoffs[event]
        target = outcome_by_key.get((player_id, event))
        if target is not None and target.get("status") == "complete":
            if _timestamp(target["completed_at"], "completed_at") <= cutoff:
                raise EvaluationDataError(
                    f"Target outcome {(player_id, event)} was completed by its prediction cutoff."
                )
        for baseline_name in predictions_by_baseline:
            if target is None or target.get("status") == "missing":
                missing_counts[baseline_name] += 1
            elif target.get("status") == "incomplete":
                incomplete_counts[baseline_name] += 1

        prior = []
        for (prior_player_id, prior_event), outcome in outcome_by_key.items():
            if (
                prior_player_id == player_id
                and prior_event < event
                and outcome.get("status") == "complete"
                and _timestamp(outcome["completed_at"], "completed_at") <= cutoff
            ):
                prior.append(outcome)
        prior.sort(key=lambda row: row["event"])

        for baseline_name, history in (
            ("season_to_date_mean", prior),
            ("trailing_three_mean", prior[-3:]),
        ):
            if not history:
                cold_starts[baseline_name] += 1
                continue
            if target is None or target.get("status") != "complete":
                continue
            forecast = mean([row["points"] for row in history])
            predictions_by_baseline[baseline_name].append(
                {
                    "player_id": player_id,
                    "event": event,
                    "prediction": forecast,
                    "actual": target["points"],
                }
            )

    return {
        "season_id": season_id,
        "baselines": {
            name: _metrics(
                rows,
                candidate_counts[name],
                cold_starts[name],
                missing_counts[name],
                incomplete_counts[name],
                candidate_events,
            )
            for name, rows in predictions_by_baseline.items()
        }
    }
