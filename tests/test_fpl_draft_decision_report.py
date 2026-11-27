import json
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import Mock, patch

from fpl_draft.api import ApiError, ApiNotFound, FetchResult
from fpl_draft.decision_report import (
    DecisionReportError,
    _data_freshness,
    _role_label,
    _select_shortlist,
    generate_decision_report,
    load_shortlist_ids,
    refresh_shortlist,
    validate_refresh_shortlist,
)
from fpl_draft.recommendations import (
    RecommendationEngine,
    _merge_player_fixture_details,
)
from fpl_draft import recommend
from tests.test_fpl_draft_recommendations import (
    RecommendationEngineTests,
    _write_cache,
)


class DecisionReportTests(unittest.TestCase):
    def test_shortlist_keeps_low_minutes_and_requires_only_eligibility_and_score(self):
        agents = [
            {
                "position": "FWD",
                "score": 70,
                "observed": {"minutes": 45},
                "player_id": 1,
            },
            {"position": "UNKNOWN", "score": 99, "player_id": 2},
            {"position": "MID", "score": None, "player_id": 3},
            {
                "position": "MID",
                "score": 60,
                "observed": {"minutes": 900},
                "player_id": 4,
            },
        ]

        selected = _select_shortlist(agents, shortlist_size=30)

        self.assertEqual([player["player_id"] for player in selected], [1, 4])
        self.assertEqual(_role_label(selected[0]), "limited sample; role uncertain")
        self.assertEqual(_role_label(selected[1]), "established season sample")

    def test_refresh_report_shortlist_is_limited_to_supplied_candidates(self):
        agents = [
            {"position": "MID", "score": 99, "player_id": 1},
            {"position": "DEF", "score": 90, "player_id": 2},
            {"position": "DEF", "score": 80, "player_id": 3},
        ]

        selected = _select_shortlist(
            agents,
            shortlist_size=30,
            candidate_ids={2, 3},
        )

        self.assertEqual([player["player_id"] for player in selected], [2, 3])

    def test_shortlist_json_accepts_twenty_to_forty_unique_integer_ids(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "shortlist.json"
            ids = list(range(20, 40))
            path.write_text(json.dumps({"player_ids": ids}), encoding="utf-8")

            self.assertEqual(load_shortlist_ids(path), ids)

            path.write_text(json.dumps(ids + [40] * 21), encoding="utf-8")
            with self.assertRaises(DecisionReportError):
                load_shortlist_ids(path)

    def test_fixture_details_match_cached_schedule_by_fixture_id(self):
        merged = _merge_player_fixture_details(
            {
                7: [
                    {
                        "id": 101,
                        "event": 8,
                        "opponent": 2,
                        "is_home": True,
                        "difficulty": None,
                    }
                ]
            },
            {
                7: [
                    {"id": 101, "difficulty": 4},
                    {"id": 999, "difficulty": 2},
                ]
            },
        )

        self.assertEqual(len(merged[7]), 2)
        by_id = {fixture["id"]: fixture for fixture in merged[7]}
        self.assertEqual(by_id[101]["difficulty"], 4)
        self.assertEqual(by_id[101]["opponent"], 2)
        self.assertTrue(by_id[101]["is_home"])
        self.assertEqual(by_id[999]["difficulty"], 2)

    def test_stale_and_future_timestamps_are_explicit(self):
        self.assertEqual(
            _data_freshness("2000-01-01T00:00:00Z", 12)["status"],
            "stale",
        )
        future = _data_freshness("2999-01-01T00:00:00Z", 12)
        self.assertEqual(future["status"], "future_timestamp")
        self.assertLess(future["age_hours"], 0)
        self.assertEqual(_data_freshness(None, 12)["status"], "missing_timestamp")

    def test_refresh_requests_only_supplied_player_ids_and_validates_payload(self):
        ids = list(range(20, 40))
        fake_client = Mock()
        fake_client.get.side_effect = [
            FetchResult(
                endpoint=f"element-summary/{player_id}",
                payload={"fixtures": [{"id": 1000 + player_id, "difficulty": 3}]},
                fetched_at="2026-10-21T00:00:00+00:00",
                from_cache=False,
            )
            for player_id in ids
        ]

        result = refresh_shortlist(ids, Path("unused-cache"), api_client=fake_client)

        self.assertEqual(len(result), len(ids))
        self.assertTrue(all(item["status"] == "ok" for item in result))
        self.assertTrue(all(item["network_requested"] for item in result))
        self.assertEqual(
            [call.args[0] for call in fake_client.get.call_args_list],
            [f"element-summary/{player_id}" for player_id in ids],
        )
        self.assertTrue(
            all(call.kwargs["cache_ttl"] == 43200 for call in fake_client.get.call_args_list)
        )

    def test_refresh_reports_not_found_temporary_failure_and_malformed_payload(self):
        ids = list(range(20, 40))
        not_found = ApiNotFound("not published", fetched_at="2026-10-21T00:00:00Z")
        fake_client = Mock()
        fake_client.get.side_effect = [
            not_found,
            ApiError("temporary failure"),
            FetchResult(
                endpoint="element-summary/22",
                payload={"fixtures": [{"difficulty": 2}]},
                fetched_at="2026-10-21T00:00:00Z",
                from_cache=False,
            ),
        ] + [
            FetchResult(
                endpoint=f"element-summary/{player_id}",
                payload={"fixtures": []},
                fetched_at="2026-10-21T00:00:00Z",
                from_cache=True,
            )
            for player_id in ids[3:]
        ]

        result = refresh_shortlist(ids, Path("unused-cache"), api_client=fake_client)

        self.assertEqual(result[0]["status"], "unavailable_404")
        self.assertTrue(result[0]["network_requested"])
        self.assertEqual(result[1]["status"], "failed")
        self.assertTrue(result[1]["network_requested"])
        self.assertEqual(result[2]["status"], "failed")
        self.assertEqual(fake_client.get.call_count, len(ids))

    def test_invalid_refresh_size_and_duplicate_ids_are_rejected_before_requests(self):
        fake_client = Mock()
        with self.assertRaises(DecisionReportError):
            refresh_shortlist([1], Path("unused-cache"), api_client=fake_client)
        with self.assertRaises(DecisionReportError):
            refresh_shortlist(list(range(20)) + [0], Path("unused-cache"), api_client=fake_client)
        self.assertEqual(fake_client.get.call_count, 0)

    def test_refresh_requires_cached_eligible_free_agent_ids(self):
        with tempfile.TemporaryDirectory() as cache_dir:
            engine = RecommendationEngineTests()._engine(cache_dir)
            valid_ids = {player["player_id"] for player in engine.generate()["free_agent_rankings"]}

            if valid_ids:
                with self.assertRaises(DecisionReportError):
                    validate_refresh_shortlist(cache_dir, [1])

    def test_malformed_cached_fixture_details_do_not_break_report_loading(self):
        with tempfile.TemporaryDirectory() as cache_dir:
            RecommendationEngineTests()._engine(cache_dir)
            _write_cache(
                cache_dir,
                "element-summary/1",
                {"fixtures": [{"difficulty": 3}]},
            )

            fixtures, timestamps = RecommendationEngine(cache_dir)._load_player_fixtures(
                [{"element": 1}]
            )

        self.assertEqual(fixtures, {})
        self.assertEqual(timestamps, {})

    def test_report_includes_cached_history_outlook_without_claiming_prediction(self):
        with tempfile.TemporaryDirectory() as cache_dir:
            RecommendationEngineTests()._engine(cache_dir)
            _write_cache(
                cache_dir,
                "element-summary/4",
                {
                    "fixtures": [
                        {"id": 41, "event": 8, "difficulty": 2},
                        {"id": 42, "event": 9, "difficulty": 3},
                        {"id": 43, "event": 10, "difficulty": 2},
                    ],
                    "history": [
                        {
                            "event": event,
                            "minutes": 90,
                            "starts": 1,
                            "total_points": event,
                            "expected_goal_involvements": 0.2,
                        }
                        for event in range(1, 8)
                    ],
                },
                fetched_at=datetime.now(timezone.utc).isoformat(),
            )

            report = generate_decision_report(Path(cache_dir))

        player = report["full_ranked_shortlist"][0]
        outlook = player["long_term_outlook"]
        self.assertEqual(outlook["gameweek_count"], 7)
        self.assertEqual(outlook["status"], "available")
        self.assertFalse(outlook["is_prediction"])
        self.assertIsNone(outlook["age"])
        self.assertIn("injury recovery", outlook["role_interpretation_limitation"])
        self.assertEqual(outlook["history_freshness"]["status"], "current")
        self.assertEqual(len(report["long_term_watchlist"]), 1)
        self.assertEqual(len(report["roster_long_term_outlook"]), 2)
        self.assertTrue(report["long_term_data_limitations"])

    def test_default_report_generation_never_constructs_api_client(self):
        with tempfile.TemporaryDirectory() as cache_dir:
            RecommendationEngineTests()._engine(cache_dir)
            with patch("fpl_draft.decision_report.ApiClient", side_effect=AssertionError):
                report = generate_decision_report(Path(cache_dir))

        self.assertFalse(report["refresh"]["network_requested"])
        self.assertFalse(report["refresh"]["mode_invoked"])
        self.assertEqual(report["shortlist_count"], 1)
        self.assertIn("top_three_add_drop_decisions", report)
        self.assertEqual(
            report["lineup_recommendation"]["status"],
            "insufficient_eligible_roster",
        )

    def test_default_cli_execution_is_cache_only(self):
        with tempfile.TemporaryDirectory() as cache_dir:
            RecommendationEngineTests()._engine(cache_dir)
            report_path = Path(cache_dir) / "weekly.json"
            with (
                patch(
                    "sys.argv",
                    [
                        "recommend",
                        "--cache-dir",
                        cache_dir,
                        "--report",
                        str(report_path),
                    ],
                ),
                patch("fpl_draft.decision_report.ApiClient", side_effect=AssertionError),
                patch("builtins.print") as print_output,
            ):
                recommend.main()

            saved = json.loads(report_path.read_text(encoding="utf-8"))
            printed = json.loads(print_output.call_args.args[0])
        self.assertFalse(saved["refresh"]["network_requested"])
        self.assertFalse(saved["refresh"]["mode_invoked"])
        self.assertEqual(
            printed["lineup_recommendation"]["status"],
            "insufficient_eligible_roster",
        )


if __name__ == "__main__":
    unittest.main()
