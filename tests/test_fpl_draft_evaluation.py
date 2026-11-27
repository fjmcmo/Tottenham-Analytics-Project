import unittest

from fpl_draft.evaluation import (
    EvaluationDataError,
    aggregate_fixture_outcomes,
    evaluate_baselines as _evaluate_baselines,
    validate_feature_snapshots,
)


def evaluate_baselines(outcomes, candidates, cutoffs):
    season_id = "test-season"
    season_outcomes = [
        {**outcome, "season_id": outcome.get("season_id", season_id)}
        for outcome in outcomes
    ]
    return _evaluate_baselines(
        season_outcomes,
        candidates,
        cutoffs,
        season_id=season_id,
    )


class FixtureAggregationTests(unittest.TestCase):
    def test_double_gameweek_additive_fields_are_summed(self):
        result = aggregate_fixture_outcomes(
            [
                {
                    "player_id": 1,
                    "event": 2,
                    "fixture_id": 20,
                    "points": 5,
                    "minutes": 90,
                },
                {
                    "player_id": 1,
                    "event": 2,
                    "fixture_id": 21,
                    "points": 8,
                    "minutes": 30,
                },
            ],
            expected_player_events=[(1, 2)],
            expected_fixtures=[(1, 2, 20), (1, 2, 21)],
        )

        self.assertEqual(
            result["outcomes"],
            [
                {
                    "player_id": 1,
                    "event": 2,
                    "points": 13,
                    "minutes": 120,
                    "status": "complete",
                }
            ],
        )
        self.assertEqual(result["missing_outcomes"], [])

    def test_partially_missing_double_gameweek_is_incomplete(self):
        result = aggregate_fixture_outcomes(
            [
                {
                    "player_id": 1,
                    "event": 2,
                    "fixture_id": 20,
                    "points": 5,
                    "minutes": 90,
                }
            ],
            expected_fixtures=[(1, 2, 20), (1, 2, 21)],
        )

        self.assertEqual(result["outcomes"], [])
        self.assertEqual(
            result["incomplete_outcomes"][0]["reason"],
            "missing_fixture_records",
        )

    def test_unexpected_fixture_in_expected_set_is_incomplete(self):
        result = aggregate_fixture_outcomes(
            [
                {
                    "player_id": 1,
                    "event": 2,
                    "fixture_id": fixture_id,
                    "points": 5,
                    "minutes": 90,
                }
                for fixture_id in (20, 21)
            ],
            expected_fixtures=[(1, 2, 20)],
        )

        self.assertEqual(result["outcomes"], [])
        self.assertEqual(
            result["incomplete_outcomes"][0]["reason"],
            "unexpected_fixture_records",
        )

    def test_non_finite_values_cannot_be_complete_outcomes(self):
        for invalid_points in (float("nan"), float("inf"), float("-inf")):
            with self.subTest(points=invalid_points):
                result = aggregate_fixture_outcomes(
                    [
                        {
                            "player_id": 1,
                            "event": 1,
                            "fixture_id": 10,
                            "points": invalid_points,
                            "minutes": 0,
                        }
                    ]
                )
                self.assertEqual(result["outcomes"], [])
                self.assertEqual(
                    result["incomplete_outcomes"][0]["reason"],
                    "missing_or_invalid_additive_value",
                )

    def test_duplicate_fixture_invalidates_event_instead_of_double_counting(self):
        fixture = {
            "player_id": 1,
            "event": 2,
            "fixture_id": 20,
            "points": 5,
            "minutes": 90,
        }
        result = aggregate_fixture_outcomes([fixture, dict(fixture)])

        self.assertEqual(result["outcomes"], [])
        self.assertEqual(len(result["duplicate_fixtures"]), 1)
        self.assertEqual(
            result["incomplete_outcomes"][0]["reason"],
            "duplicate_fixture_records",
        )

    def test_zero_points_is_complete_but_absence_and_partial_rows_are_not(self):
        result = aggregate_fixture_outcomes(
            [
                {
                    "player_id": 1,
                    "event": 1,
                    "fixture_id": 10,
                    "points": 0,
                    "minutes": 0,
                },
                {
                    "player_id": 2,
                    "event": 1,
                    "fixture_id": 11,
                    "points": 3,
                    "minutes": 90,
                    "complete": False,
                },
            ],
            expected_player_events=[(1, 1), (2, 1), (3, 1)],
        )

        self.assertEqual(result["outcomes"][0]["points"], 0)
        self.assertEqual(result["incomplete_outcomes"][0]["player_id"], 2)
        self.assertEqual(result["missing_outcomes"], [{"player_id": 3, "event": 1}])


class BaselineEvaluationTests(unittest.TestCase):
    def test_season_mean_and_trailing_three_use_only_prior_events(self):
        outcomes = [
            {
                "player_id": 1,
                "event": event,
                "points": points,
                "status": "complete",
                "completed_at": f"2026-09-{event:02d}T20:00:00Z",
            }
            for event, points in enumerate((2, 4, 9, 12), start=1)
        ]
        outcomes.append(
            {
                "player_id": 1,
                "event": 5,
                "points": 99,
                "status": "complete",
                "completed_at": "2026-10-10T20:00:00Z",
            }
        )
        result = evaluate_baselines(
            outcomes,
            [(1, 5)],
            {5: "2026-10-10T12:00:00Z"},
        )

        self.assertEqual(
            result["baselines"]["season_to_date_mean"]["mae"],
            99 - (2 + 4 + 9 + 12) / 4,
        )
        self.assertAlmostEqual(
            result["baselines"]["trailing_three_mean"]["mae"],
            99 - (4 + 9 + 12) / 3,
        )

    def test_cold_start_is_reported_and_not_forecast_as_zero(self):
        result = evaluate_baselines(
            [],
            [(7, 1)],
            {1: "2026-08-15T10:00:00Z"},
        )

        for metrics in result["baselines"].values():
            self.assertEqual(metrics["sample_size"], 0)
            self.assertIsNone(metrics["mae"])
            self.assertEqual(metrics["cold_start_exclusions"], 1)
            self.assertEqual(metrics["coverage_count"], 0)
            self.assertEqual(
                metrics["event_spearman"][1]["undefined_reason"],
                "fewer_than_two_predictions",
            )

    def test_prior_event_completed_after_cutoff_is_excluded(self):
        outcomes = [
            {
                "player_id": 1,
                "event": 1,
                "points": 10,
                "status": "complete",
                "completed_at": "2026-08-20T20:00:00Z",
            },
            {
                "player_id": 1,
                "event": 2,
                "points": 100,
                "status": "complete",
                "completed_at": "2026-08-28T20:00:00Z",
            },
            {
                "player_id": 1,
                "event": 3,
                "points": 0,
                "status": "complete",
                "completed_at": "2026-08-29T20:00:00Z",
            },
        ]
        result = evaluate_baselines(
            outcomes,
            [(1, 3)],
            {3: "2026-08-28T10:00:00Z"},
        )

        metrics = result["baselines"]["season_to_date_mean"]
        self.assertEqual(metrics["mae"], 10.0)
        self.assertEqual(metrics["cold_start_exclusions"], 0)

    def test_target_cannot_be_complete_before_its_prediction_cutoff(self):
        with self.assertRaisesRegex(EvaluationDataError, "completed by its prediction cutoff"):
            evaluate_baselines(
                [
                    {
                        "player_id": 1,
                        "event": 1,
                        "points": 3,
                        "status": "complete",
                        "completed_at": "2026-08-20T10:00:00Z",
                    }
                ],
                [(1, 1)],
                {1: "2026-08-20T10:00:00Z"},
            )

    def test_mixed_seasons_are_rejected(self):
        with self.assertRaisesRegex(EvaluationDataError, "match evaluation season"):
            _evaluate_baselines(
                [
                    {
                        "season_id": "2025-26",
                        "player_id": 1,
                        "event": 1,
                        "points": 5,
                        "status": "complete",
                        "completed_at": "2026-08-20T20:00:00Z",
                    }
                ],
                [(1, 2)],
                {2: "2026-08-27T10:00:00Z"},
                season_id="2026-27",
            )

    def test_known_point_errors_and_spearman(self):
        outcomes = []
        for player_id, prior_points, target_points in (
            (1, 1, 30),
            (2, 2, 20),
            (3, 3, 10),
        ):
            outcomes.extend(
                [
                    {
                        "player_id": player_id,
                        "event": 1,
                        "points": prior_points,
                        "status": "complete",
                        "completed_at": "2026-08-20T20:00:00Z",
                    },
                    {
                        "player_id": player_id,
                        "event": 2,
                        "points": target_points,
                        "status": "complete",
                        "completed_at": "2026-08-27T20:00:00Z",
                    },
                ]
            )
        result = evaluate_baselines(
            outcomes,
            [(1, 2), (2, 2), (3, 2)],
            {2: "2026-08-27T10:00:00Z"},
        )

        metrics = result["baselines"]["season_to_date_mean"]
        self.assertAlmostEqual(metrics["mae"], 18.0)
        self.assertAlmostEqual(metrics["rmse"], (1214 / 3) ** 0.5)
        self.assertAlmostEqual(metrics["event_spearman"][2]["spearman"], -1.0)
        self.assertEqual(metrics["sample_size"], 3)
        self.assertEqual(metrics["candidate_count"], 3)
        self.assertEqual(metrics["coverage_rate"], 1.0)

    def test_missing_and_incomplete_targets_are_counted_not_scored(self):
        outcomes = [
            {
                "player_id": 1,
                "event": 1,
                "points": 4,
                "status": "complete",
                "completed_at": "2026-08-20T20:00:00Z",
            },
            {"player_id": 1, "event": 2, "status": "missing"},
            {
                "player_id": 2,
                "event": 1,
                "points": 2,
                "status": "complete",
                "completed_at": "2026-08-20T20:00:00Z",
            },
            {"player_id": 2, "event": 2, "status": "incomplete"},
        ]
        result = evaluate_baselines(
            outcomes,
            [(1, 2), (2, 2)],
            {2: "2026-08-27T10:00:00Z"},
        )

        for metrics in result["baselines"].values():
            self.assertEqual(metrics["sample_size"], 0)
            self.assertEqual(metrics["missing_outcome_count"], 1)
            self.assertEqual(metrics["incomplete_outcome_count"], 1)

    def test_ranking_is_undefined_with_fewer_than_two_valid_predictions(self):
        outcomes = [
            {
                "player_id": 1,
                "event": 1,
                "points": 5,
                "status": "complete",
                "completed_at": "2026-08-20T20:00:00Z",
            },
            {
                "player_id": 1,
                "event": 2,
                "points": 4,
                "status": "complete",
                "completed_at": "2026-08-27T20:00:00Z",
            },
        ]
        result = evaluate_baselines(
            outcomes,
            [(1, 2)],
            {2: "2026-08-27T10:00:00Z"},
        )

        metrics = result["baselines"]["season_to_date_mean"]
        self.assertEqual(metrics["event_spearman"][2]["spearman"], None)
        self.assertEqual(
            metrics["event_spearman"][2]["undefined_reason"],
            "fewer_than_two_predictions",
        )
        self.assertEqual(metrics["events_with_undefined_spearman"], 1)

    def test_late_feature_is_rejected_or_reported_as_excluded(self):
        snapshots = [
            {"player_id": 1, "event": 2, "observed_at": "2026-08-27T09:00:00Z"},
            {"player_id": 1, "event": 2, "observed_at": "2026-08-27T11:00:00Z"},
        ]
        cutoffs = {2: "2026-08-27T10:00:00Z"}

        with self.assertRaisesRegex(EvaluationDataError, "after the event cutoff"):
            validate_feature_snapshots(snapshots, cutoffs)
        result = validate_feature_snapshots(
            snapshots,
            cutoffs,
            reject_late=False,
        )
        self.assertEqual(len(result["accepted"]), 1)
        self.assertEqual(len(result["excluded"]), 1)

    def test_naive_timestamps_are_rejected_and_offsets_compare_as_instants(self):
        with self.assertRaisesRegex(EvaluationDataError, "include a timezone"):
            validate_feature_snapshots(
                [{"player_id": 1, "event": 2, "observed_at": "2026-08-27T09:00:00"}],
                {2: "2026-08-27T10:00:00Z"},
            )

        result = validate_feature_snapshots(
            [
                {
                    "player_id": 1,
                    "event": 2,
                    "observed_at": "2026-08-27T12:00:00+02:00",
                }
            ],
            {2: "2026-08-27T10:00:00Z"},
        )
        self.assertEqual(len(result["accepted"]), 1)

    def test_duplicate_candidate_keys_are_rejected(self):
        with self.assertRaisesRegex(EvaluationDataError, "Duplicate candidate"):
            evaluate_baselines(
                [],
                [(1, 2), (1, 2)],
                {2: "2026-08-27T10:00:00Z"},
            )

    def test_repeated_evaluation_is_deterministic(self):
        outcomes = [
            {
                "player_id": player_id,
                "event": event,
                "points": points,
                "status": "complete",
                "completed_at": (
                    "2026-08-20T20:00:00Z"
                    if event == 1
                    else "2026-08-28T20:00:00Z"
                ),
            }
            for player_id, points in ((1, 4), (2, 8))
            for event in (1, 2)
        ]
        arguments = (
            outcomes,
            [(1, 2), (2, 2)],
            {2: "2026-08-27T10:00:00Z"},
        )

        self.assertEqual(
            evaluate_baselines(*arguments),
            evaluate_baselines(*arguments),
        )


if __name__ == "__main__":
    unittest.main()
