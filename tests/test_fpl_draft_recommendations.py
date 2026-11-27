import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from fpl_draft.config import LEAGUE_ID, TEAM_ID
from fpl_draft.recommendations import (
    RecommendationDataError,
    RecommendationEngine,
    _join_bootstrap_fixtures,
    _history_profile,
    _merge_player_fixture_details,
    _playing_time_score,
    _score_long_term_profiles,
)


def _write_cache(
    cache_dir,
    endpoint,
    payload,
    fetched_at="2026-10-22T03:00:00+00:00",
):
    key = hashlib.sha256(endpoint.encode("utf-8")).hexdigest()
    path = Path(cache_dir) / f"{key}.json"
    path.write_text(
        json.dumps(
            {
                "fetched_at": fetched_at,
                "payload": payload,
                "status": 200,
            }
        ),
        encoding="utf-8",
    )


def _player(player_id, minutes, form, xgi, status="a"):
    return {
        "id": player_id,
        "web_name": f"Player {player_id}",
        "element_type": 4,
        "team": 1,
        "minutes": minutes,
        "starts": minutes // 90 if minutes else 0,
        "form": form,
        "points_per_game": form,
        "total_points": minutes // 10,
        "expected_goal_involvements": xgi,
        "expected_goals": xgi / 2 if xgi is not None else None,
        "expected_assists": xgi / 2 if xgi is not None else None,
        "chance_of_playing_next_round": 100,
        "status": status,
        "news": "",
    }


def _fixture_cache(cache_dir, player_id):
    _write_cache(
        cache_dir,
        f"element-summary/{player_id}",
        {
            "fixtures": [
                {
                    "id": player_id * 10 + offset,
                    "event": 8 + offset,
                    "difficulty": 2 + (offset % 2),
                }
                for offset in range(3)
            ]
        },
    )


class RecommendationEngineTests(unittest.TestCase):
    def _engine(self, cache_dir):
        players = [
            _player(1, 900, "6.0", 5.0),
            _player(2, 180, "1.0", 0.2),
            _player(3, 720, "4.0", 3.0),
            _player(4, 900, "7.0", 7.0),
            _player(5, 0, "0.0", 0.0),
            _player(6, 600, "3.0", 2.0),
            _player(7, 600, "3.0", 2.0),
        ]
        _write_cache(
            cache_dir,
            "bootstrap-static",
            {
                "elements": players,
                "element_types": [
                    {
                        "id": 1,
                        "singular_name": "Goalkeeper",
                        "singular_name_short": "GKP",
                    },
                    {
                        "id": 2,
                        "singular_name": "Defender",
                        "singular_name_short": "DEF",
                    },
                    {
                        "id": 3,
                        "singular_name": "Midfielder",
                        "singular_name_short": "MID",
                    },
                    {
                        "id": 4,
                        "singular_name": "Forward",
                        "singular_name_short": "FWD",
                    },
                ],
                "events": {"current": 7, "next": 8, "data": [{"id": 7}]},
                "fixtures": {
                    "8": [
                        {
                            "id": 81,
                            "event": 8,
                            "team_h": 1,
                            "team_a": 2,
                            "kickoff_time": "2026-10-23T12:00:00Z",
                            "finished": False,
                        }
                    ],
                    "9": [
                        {
                            "id": 82,
                            "event": 9,
                            "team_h": 2,
                            "team_a": 1,
                            "kickoff_time": "2026-10-30T12:00:00Z",
                            "finished": False,
                        }
                    ],
                    "10": [
                        {
                            "id": 83,
                            "event": 10,
                            "team_h": 1,
                            "team_a": 3,
                            "kickoff_time": "2026-11-06T12:00:00Z",
                            "finished": False,
                        }
                    ],
                },
                "teams": [
                    {"id": 1, "short_name": "ARS"},
                    {"id": 2, "short_name": "AVL"},
                    {"id": 3, "short_name": "BHA"},
                ],
            },
        )
        _write_cache(
            cache_dir,
            f"league/{LEAGUE_ID}/details",
            {
                "league": {"id": LEAGUE_ID, "name": "Test League"},
                "league_entries": [
                    {
                        "entry_id": TEAM_ID,
                        "entry_name": "My Team",
                        "waiver_pick": 1,
                    },
                    {
                        "entry_id": 200,
                        "entry_name": "Rival One",
                        "waiver_pick": 2,
                    },
                    {
                        "entry_id": 300,
                        "entry_name": "Rival Two",
                        "waiver_pick": 3,
                    },
                ],
            },
        )
        _write_cache(
            cache_dir,
            f"league/{LEAGUE_ID}/element-status",
            {
                "element_status": [
                    {"element": 1, "owner": TEAM_ID, "status": "o"},
                    {"element": 2, "owner": TEAM_ID, "status": "o"},
                    {"element": 3, "owner": 200, "status": "o"},
                    {
                        "element": 4,
                        "owner": None,
                        "status": "a",
                        "in_accepted_trade": False,
                    },
                    {"element": 5, "status": "a"},
                    {"element": 6, "owner": None, "status": "o"},
                    {
                        "element": 7,
                        "owner": None,
                        "status": "a",
                        "in_accepted_trade": True,
                    },
                ]
            },
        )
        _write_cache(
            cache_dir,
            f"draft/league/{LEAGUE_ID}/transactions",
            {
                "transactions": [
                    {"id": 1, "entry": TEAM_ID, "event": 6, "kind": "w"}
                ]
            },
        )
        _write_cache(
            cache_dir,
            f"entry/{TEAM_ID}/event/7",
            {"picks": [{"element": 1, "position": 1}, {"element": 2, "position": 2}]},
        )
        _write_cache(
            cache_dir,
            "entry/200/event/7",
            {"picks": [{"element": 3, "position": 1}]},
        )
        _write_cache(
            cache_dir,
            "entry/300/event/7",
            {"picks": []},
        )
        for player_id in (1, 2, 3):
            _fixture_cache(cache_dir, player_id)
        return RecommendationEngine(cache_dir)

    def test_free_agent_ranking_is_descending_and_eligibility_is_strict(self):
        with tempfile.TemporaryDirectory() as cache_dir:
            report = self._engine(cache_dir).generate()

        ranking = report["free_agent_rankings"]
        self.assertEqual([player["player_id"] for player in ranking], [4])
        self.assertTrue(all(player["is_free_agent"] for player in ranking))
        self.assertEqual(
            [player["score"] for player in ranking],
            sorted(
                [player["score"] for player in ranking],
                reverse=True,
            ),
        )
        self.assertEqual(ranking[0]["rank"], 1)
        self.assertEqual(
            ranking[0]["data_coverage"]["fixtures"]["coverage_status"],
            "schedule_only_no_difficulty",
        )
        self.assertEqual(
            ranking[0]["data_coverage"]["fixtures"]["upcoming_schedule_count"],
            3,
        )
        self.assertTrue(ranking[0]["data_coverage"]["minutes"]["available"])
        self.assertEqual(
            ranking[0]["data_coverage"]["form"]["available_count"], 2
        )
        self.assertIn(
            "snapshot_age_hours",
            ranking[0]["data_coverage"]["availability"],
        )

    def test_roster_only_contains_my_entry_squad(self):
        with tempfile.TemporaryDirectory() as cache_dir:
            report = self._engine(cache_dir).generate()

        roster_ids = {
            player["player_id"] for player in report["roster_evaluation"]
        }
        self.assertEqual(roster_ids, {1, 2})
        self.assertNotIn(3, roster_ids)
        self.assertNotIn(4, roster_ids)

    def test_move_candidates_only_add_free_agents_and_drop_roster_players(self):
        with tempfile.TemporaryDirectory() as cache_dir:
            report = self._engine(cache_dir).generate()

        roster_ids = {
            player["player_id"] for player in report["roster_evaluation"]
        }
        roster_by_id = {
            player["player_id"]: player
            for player in report["roster_evaluation"]
        }
        free_agents_by_id = {
            player["player_id"]: player
            for player in report["free_agent_rankings"]
        }
        for recommendation in report["recommendations"]:
            add_id = recommendation["add"]["player_id"]
            drop_id = recommendation["drop"]["player_id"]
            self.assertIn(add_id, free_agents_by_id)
            self.assertIn(recommendation["drop"]["player_id"], roster_ids)
            self.assertEqual(
                free_agents_by_id[add_id]["position"],
                roster_by_id[drop_id]["position"],
            )
            self.assertIn("add", recommendation["data_coverage"])
            self.assertIn("drop", recommendation["data_coverage"])
            self.assertIn("shared_components", recommendation["comparison_basis"])
            self.assertTrue(
                recommendation["comparison_basis"]["not_projected_points"]
            )

    def test_waiver_priority_and_transaction_history_are_reported(self):
        with tempfile.TemporaryDirectory() as cache_dir:
            report = self._engine(cache_dir).generate()

        waiver = report["waiver_strategy"]
        self.assertEqual(waiver["your_recorded_priority"], 1)
        self.assertEqual(waiver["your_cached_transaction_count"], 1)
        self.assertEqual(waiver["latest_waiver_event_in_cache"], 6)
        self.assertTrue(waiver["no_transaction_submitted"])

    def test_missing_and_null_are_not_treated_as_numeric_zero(self):
        record = _player(99, 0, None, 0.0)
        record.pop("minutes")
        record["chance_of_playing_next_round"] = None
        evaluated = RecommendationEngine._evaluate(
            record,
            [],
            [record],
            ["GKP", "DEF", "MID", "FWD"],
            None,
            True,
        )

        self.assertIsNone(evaluated["component_scores"]["playing_time"])
        self.assertIn("minutes", evaluated["missing_fields"])
        self.assertIn(
            "chance_of_playing_next_round", evaluated["null_fields"]
        )
        self.assertEqual(evaluated["observed"]["expected_goal_involvements"], 0.0)
        self.assertIn("upcoming_fixtures", evaluated["missing_fields"])
        self.assertEqual(evaluated["confidence"], "low")

    def test_zero_minutes_is_preserved_as_observed_zero(self):
        record = _player(99, 0, "0.0", 0.0)
        evaluated = RecommendationEngine._evaluate(
            record,
            [],
            [record],
            ["GKP", "DEF", "MID", "FWD"],
            None,
            True,
        )

        self.assertEqual(evaluated["observed"]["minutes"], 0)
        self.assertEqual(evaluated["observed"]["expected_goal_involvements"], 0.0)
        self.assertEqual(evaluated["component_scores"]["playing_time"], 50.0)
        self.assertNotIn("minutes", evaluated["missing_fields"])

    def test_playing_time_score_uses_exposure_not_minutes_per_start(self):
        limited_sample = _player(99, 125, "4.0", 2.0)
        established_sample = _player(100, 900, "4.0", 2.0)

        self.assertAlmostEqual(_playing_time_score(limited_sample), 13.9, places=1)
        self.assertEqual(_playing_time_score(established_sample), 100.0)

        evaluated = RecommendationEngine._evaluate(
            limited_sample,
            [],
            [limited_sample],
            ["GKP", "DEF", "MID", "FWD"],
            None,
            True,
        )
        self.assertEqual(
            evaluated["data_coverage"]["minutes"]["sample_band"],
            "limited_under_270",
        )
        self.assertEqual(evaluated["confidence"], "low")

    def test_old_news_timestamp_without_news_text_is_not_called_stale_news(self):
        record = _player(99, 450, "4.0", 2.0)
        record["news_updated"] = "2026-09-01T00:00:00Z"
        evaluated = RecommendationEngine._evaluate(
            record,
            [],
            [record],
            ["GKP", "DEF", "MID", "FWD"],
            None,
            True,
            "2026-10-22T03:00:00+00:00",
        )

        self.assertEqual(
            evaluated["data_coverage"]["availability"]["news_freshness"],
            "no_news_text_update_over_7_days",
        )

    def test_history_profile_separates_recent_and_prior_observed_trends(self):
        history = [
            {
                "event": event,
                "minutes": 90 if event <= 4 else 60,
                "starts": 1 if event <= 4 else 0,
                "total_points": event,
                "expected_goal_involvements": 0.2 if event <= 4 else 0.6,
                "saves": 0,
            }
            for event in range(1, 8)
        ]

        profile = _history_profile(history)

        self.assertEqual(profile["gameweek_count"], 7)
        self.assertEqual(profile["recent"]["event_count"], 3)
        self.assertEqual(profile["recent"]["minutes"], 180)
        self.assertEqual(profile["recent"]["minutes_per_event"], 60)
        self.assertEqual(profile["prior"]["minutes_per_event"], 90)
        self.assertEqual(profile["season"]["points"], 28)
        self.assertAlmostEqual(profile["recent"]["xgi_per_90"], 0.9)
        self.assertAlmostEqual(profile["prior"]["xgi_per_90"], 0.2)
        self.assertFalse(profile["is_prediction"])
        self.assertIsNone(profile["age"])

    def test_history_profile_preserves_zero_and_missing_metrics(self):
        profile = _history_profile(
            [
                {
                    "event": 1,
                    "minutes": 0,
                    "starts": 0,
                    "total_points": 0,
                    "expected_goal_involvements": 0,
                },
                {
                    "event": 2,
                    "minutes": 0,
                    "starts": 0,
                    "total_points": 0,
                    "expected_goal_involvements": 0,
                },
                {
                    "event": 3,
                    "minutes": 0,
                    "starts": 0,
                    "total_points": 0,
                    "expected_goal_involvements": 0,
                },
            ]
        )

        self.assertEqual(profile["season"]["minutes"], 0)
        self.assertEqual(profile["season"]["points"], 0)
        self.assertEqual(profile["recent"]["xgi"], 0)
        self.assertIsNone(profile["recent"]["xgi_per_90"])
        self.assertIsNone(profile["recent"]["saves_per_90"])

    def test_long_term_signal_is_position_relative_and_marks_small_samples_low(self):
        profiles = {
            1: _history_profile(
                [
                    {
                        "event": event,
                        "minutes": 90,
                        "starts": 1,
                        "expected_goal_involvements": 0.2,
                    }
                    for event in range(1, 8)
                ]
            ),
            2: _history_profile(
                [
                    {
                        "event": event,
                        "minutes": 20,
                        "starts": 0,
                        "expected_goal_involvements": 0.01,
                    }
                    for event in range(1, 4)
                ]
            ),
        }
        _score_long_term_profiles(
            profiles,
            {
                1: {"element_type": 3},
                2: {"element_type": 3},
            },
        )

        self.assertIsNotNone(profiles[1]["score"])
        self.assertEqual(profiles[1]["confidence"], "medium")
        self.assertEqual(profiles[2]["confidence"], "low")
        self.assertGreater(profiles[1]["score"], profiles[2]["score"])
        self.assertTrue(profiles[1]["peer_sample_counts"])

    def test_completed_fixtures_do_not_count_as_upcoming(self):
        record = _player(99, 450, "4.0", 2.0)
        evaluated = RecommendationEngine._evaluate(
            record,
            [{"event": 1, "difficulty": 1, "finished": True}],
            [record],
            ["GKP", "DEF", "MID", "FWD"],
            None,
            True,
        )

        self.assertIsNone(evaluated["component_scores"]["fixtures"])
        self.assertEqual(
            evaluated["observed"]["fixture_difficulties_next_three"], []
        )

    def test_bootstrap_fixture_join_assigns_home_and_away_opponents(self):
        players = [
            {"id": 10, "team": 1},
            {"id": 20, "team": 2},
        ]
        grouped_fixtures = {
            "8": [
                {
                    "id": 80,
                    "event": 8,
                    "team_h": 1,
                    "team_a": 2,
                    "kickoff_time": "2026-10-23T12:00:00Z",
                    "finished": False,
                }
            ]
        }
        joined, quality = _join_bootstrap_fixtures(
            players,
            grouped_fixtures,
            7,
            [{"id": 1, "short_name": "ARS"}, {"id": 2, "short_name": "AVL"}],
        )

        home_fixture = joined[10][0]
        away_fixture = joined[20][0]
        self.assertTrue(home_fixture["is_home"])
        self.assertEqual(home_fixture["opponent"], 2)
        self.assertEqual(home_fixture["opponent_name"], "AVL")
        self.assertFalse(away_fixture["is_home"])
        self.assertEqual(away_fixture["opponent"], 1)
        self.assertEqual(away_fixture["opponent_name"], "ARS")
        self.assertIsNone(home_fixture["difficulty"])
        self.assertEqual(quality["usable_fixture_records"], 1)

    def test_blank_and_incomplete_fixture_records_are_not_joined(self):
        players = [{"id": 10, "team": 1}]
        joined, quality = _join_bootstrap_fixtures(
            players,
            {"8": [None, {}, {"id": 1, "event": 8, "team_h": 1}]},
            7,
        )

        self.assertEqual(joined, {})
        self.assertEqual(quality["incomplete_fixture_records"], 3)
        self.assertEqual(quality["usable_fixture_records"], 0)

    def test_completed_and_past_fixtures_do_not_join(self):
        players = [{"id": 10, "team": 1}]
        joined, quality = _join_bootstrap_fixtures(
            players,
            {
                "6": [
                    {
                        "id": 60,
                        "event": 6,
                        "team_h": 1,
                        "team_a": 2,
                    }
                ],
                "7": [
                    {
                        "id": 70,
                        "event": 7,
                        "team_h": 1,
                        "team_a": 2,
                        "finished": True,
                    }
                ],
            },
            7,
        )

        self.assertEqual(joined, {})
        self.assertEqual(quality["completed_fixture_records_skipped"], 1)

    def test_fixture_detail_difficulty_joins_by_fixture_id_only(self):
        schedule = {
            10: [
                {
                    "id": 80,
                    "event": 8,
                    "opponent": 2,
                    "is_home": True,
                    "difficulty": None,
                }
            ]
        }
        details = {
            10: [
                {"id": 80, "event": 8, "difficulty": 3},
                {"id": 81, "event": 8, "difficulty": 5},
            ]
        }

        merged = _merge_player_fixture_details(schedule, details)

        by_id = {fixture["id"]: fixture for fixture in merged[10]}
        self.assertEqual(by_id[80]["difficulty"], 3)
        self.assertEqual(by_id[80]["opponent"], 2)
        self.assertTrue(by_id[80]["is_home"])
        self.assertNotIn("opponent", by_id[81])

    def test_player_with_no_upcoming_fixture_keeps_fixture_score_null(self):
        record = _player(99, 450, "4.0", 2.0)
        evaluated = RecommendationEngine._evaluate(
            record,
            [],
            [record],
            ["GKP", "DEF", "MID", "FWD"],
            None,
            True,
            "2026-10-22T03:00:00+00:00",
        )

        self.assertIsNone(evaluated["component_scores"]["fixtures"])
        self.assertEqual(
            evaluated["data_coverage"]["fixtures"]["coverage_status"],
            "no_upcoming_fixtures",
        )
        self.assertIn("upcoming_fixtures", evaluated["missing_fields"])

    def test_schedule_without_difficulty_is_null_and_lowers_confidence(self):
        record = _player(99, 450, "4.0", 2.0)
        schedule_fixture = {
            "id": 80,
            "event": 8,
            "finished": False,
            "opponent": 2,
            "opponent_name": "AVL",
            "is_home": True,
            "kickoff_time": "2026-10-23T12:00:00Z",
            "difficulty": None,
        }
        evaluated = RecommendationEngine._evaluate(
            record,
            [schedule_fixture],
            [record],
            ["GKP", "DEF", "MID", "FWD"],
            None,
            True,
            "2026-10-22T03:00:00+00:00",
        )

        self.assertIn("fixture_difficulty", evaluated["null_fields"])
        self.assertNotIn("fixture_difficulty", evaluated["missing_fields"])
        self.assertIsNone(evaluated["component_scores"]["fixtures"])
        self.assertEqual(evaluated["confidence"], "low")
        self.assertEqual(
            evaluated["observed"]["upcoming_fixtures_next_three"][0]["opponent"],
            "AVL",
        )

    def test_old_nonempty_news_reduces_confidence(self):
        record = _player(99, 450, "4.0", 2.0)
        record["news"] = "Review prior availability update"
        record["news_updated"] = "2026-09-01T00:00:00Z"
        evaluated = RecommendationEngine._evaluate(
            record,
            [
                {"id": 1, "event": 8, "finished": False, "difficulty": 2},
                {"id": 2, "event": 9, "finished": False, "difficulty": 2},
                {"id": 3, "event": 10, "finished": False, "difficulty": 2},
            ],
            [record],
            ["GKP", "DEF", "MID", "FWD"],
            None,
            True,
            "2026-10-22T03:00:00+00:00",
        )

        self.assertEqual(
            evaluated["data_coverage"]["availability"]["news_freshness"],
            "stale_over_7_days",
        )
        self.assertEqual(evaluated["confidence"], "low")

    def test_absent_required_cache_is_reported(self):
        with tempfile.TemporaryDirectory() as cache_dir:
            with self.assertRaises(RecommendationDataError):
                RecommendationEngine(cache_dir).generate()


if __name__ == "__main__":
    unittest.main()
