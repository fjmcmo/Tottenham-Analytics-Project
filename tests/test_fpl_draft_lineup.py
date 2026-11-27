import unittest
from datetime import datetime, timezone

from fpl_draft.recommendations import recommend_starting_lineup


def _player(player_id, position, score=50, status="a", chance=100):
    now = datetime.now(timezone.utc).isoformat()
    return {
        "player_id": player_id,
        "name": f"Player {player_id}",
        "position": {1: "GKP", 2: "DEF", 3: "MID", 4: "FWD"}.get(
            position, "Unknown"
        ),
        "lineup_inputs": {
            "element_type": position,
            "minutes": 900,
            "points_per_game": score / 10,
            "ep_next": score / 10,
            "status": status,
            "chance_of_playing_next_round": chance,
            "availability_snapshot_age_hours": 1,
        },
        "long_term_outlook": {
            "recent": {
                "minutes_per_event": score * 0.9,
                "points_per_event": score / 10,
            },
            "history_fetched_at": now,
        },
        "observed": {
            "upcoming_fixtures_next_three": [
                {"event": 8, "difficulty": 3}
            ]
        },
    }


def _standard_roster():
    return (
        [_player(1, 1, 80), _player(2, 1, 40)]
        + [_player(player_id, 2, 70 - player_id) for player_id in range(3, 8)]
        + [_player(player_id, 3, 70 - player_id) for player_id in range(8, 13)]
        + [_player(player_id, 4, 70 - player_id) for player_id in range(13, 16)]
    )


class LineupRecommendationTests(unittest.TestCase):
    def test_selects_a_legal_formation_from_roster_positions(self):
        roster = _standard_roster()
        roster.append(_player(20, 5, 99))
        lineup = recommend_starting_lineup(
            roster,
            event_id=8,
            completed_event_count=10,
            bootstrap_fetched_at=datetime.now(timezone.utc).isoformat(),
        )

        self.assertEqual(lineup["status"], "ok")
        self.assertEqual(len(lineup["starting_xi"]), 11)
        counts = {
            position: sum(
                player["position"] == position
                for player in lineup["starting_xi"]
            )
            for position in ("GKP", "DEF", "MID", "FWD")
        }
        self.assertEqual(counts["GKP"], 1)
        self.assertTrue(3 <= counts["DEF"] <= 5)
        self.assertTrue(2 <= counts["MID"] <= 5)
        self.assertTrue(1 <= counts["FWD"] <= 3)
        self.assertEqual(
            lineup["formation"],
            f"{counts['DEF']}-{counts['MID']}-{counts['FWD']}",
        )
        self.assertIn(
            20,
            {player["player_id"] for player in lineup["excluded_players"]},
        )

    def test_unavailable_player_is_excluded_from_starting_xi(self):
        roster = _standard_roster()
        injured = next(player for player in roster if player["player_id"] == 13)
        injured["lineup_inputs"]["status"] = "i"
        injured["lineup_inputs"]["ep_next"] = 99

        lineup = recommend_starting_lineup(roster, event_id=8)

        self.assertNotIn(13, {player["player_id"] for player in lineup["starting_xi"]})
        self.assertIn(
            {"player_id": 13, "name": "Player 13", "position": "FWD",
             "reason": "Unavailable status: i."},
            lineup["excluded_players"],
        )

    def test_zero_chance_of_playing_is_excluded(self):
        roster = _standard_roster()
        unavailable = next(player for player in roster if player["player_id"] == 13)
        unavailable["lineup_inputs"]["chance_of_playing_next_round"] = 0

        lineup = recommend_starting_lineup(roster, event_id=8)

        self.assertNotIn(
            13, {player["player_id"] for player in lineup["starting_xi"]}
        )
        self.assertIn(
            "Chance of playing is 0%.",
            next(
                player["reason"]
                for player in lineup["excluded_players"]
                if player["player_id"] == 13
            ),
        )

    def test_missing_and_stale_data_are_reported(self):
        roster = _standard_roster()
        player = roster[2]
        player["lineup_inputs"].update(
            {
                "minutes": None,
                "ep_next": None,
                "availability_snapshot_age_hours": 30,
                "availability_news_stale": True,
            }
        )
        player["long_term_outlook"] = {
            "recent": {},
            "history_fetched_at": "2000-01-01T00:00:00+00:00",
        }

        lineup = recommend_starting_lineup(
            roster,
            event_id=8,
            bootstrap_fetched_at="2000-01-01T00:00:00+00:00",
        )
        subject = next(
            item
            for item in lineup["starting_xi"] + lineup["bench"]
            if item["player_id"] == player["player_id"]
        )

        self.assertTrue(any("Missing lineup inputs" in warning for warning in subject["uncertainty"]))
        self.assertTrue(any("over 24 hours old" in warning for warning in subject["uncertainty"]))
        self.assertTrue(any("over 48 hours old" in warning for warning in subject["uncertainty"]))
        self.assertTrue(any("Player news is more than seven days old" in warning for warning in subject["uncertainty"]))

    def test_ties_are_deterministic_and_bench_order_is_score_then_id(self):
        roster = [
            _player(player_id, position, 50)
            for position, player_ids in (
                (1, (1, 2)),
                (2, (3, 4, 5, 6, 7)),
                (3, (8, 9, 10, 11, 12)),
                (4, (13, 14, 15)),
            )
            for player_id in player_ids
        ]

        first = recommend_starting_lineup(roster, event_id=8)
        second = recommend_starting_lineup(roster, event_id=8)

        self.assertEqual(first, second)
        self.assertEqual(first["formation"], "5-4-1")
        self.assertEqual(
            [player["player_id"] for player in first["bench"]],
            [12, 14, 15, 2],
        )
        self.assertTrue(first["close_calls"])

    def test_missing_expected_points_still_uses_available_inputs(self):
        roster = _standard_roster()
        for player in roster:
            player["lineup_inputs"]["ep_next"] = None

        lineup = recommend_starting_lineup(roster, event_id=8)

        self.assertEqual(lineup["status"], "ok")
        self.assertEqual(len(lineup["starting_xi"]), 11)
        self.assertTrue(
            any(
                "expected points" in warning
                for player in lineup["starting_xi"] + lineup["bench"]
                for warning in player["uncertainty"]
            )
        )

    def test_doubtful_status_is_not_overridden_by_full_chance_percentage(self):
        confirmed = _player(30, 4, 50, status="a", chance=100)
        doubtful = _player(31, 4, 50, status="d", chance=100)
        roster = _standard_roster() + [confirmed, doubtful]

        lineup = recommend_starting_lineup(roster, event_id=8)

        confirmed_lineup_player = next(
            player
            for player in lineup["starting_xi"] + lineup["bench"]
            if player["player_id"] == 30
        )
        doubtful_lineup_player = next(
            player
            for player in lineup["starting_xi"] + lineup["bench"]
            if player["player_id"] == 31
        )
        self.assertEqual(
            confirmed_lineup_player["factor_details"]["availability"]["score"],
            100,
        )
        self.assertLess(
            doubtful_lineup_player["factor_details"]["availability"]["score"],
            100,
        )
        self.assertTrue(
            any("doubtful" in warning for warning in doubtful_lineup_player["uncertainty"])
        )

    def test_fixture_score_is_target_event_only_and_uses_full_scale(self):
        roster = _standard_roster()
        player = next(item for item in roster if item["player_id"] == 13)
        player["observed"]["upcoming_fixtures_next_three"] = [
            {"event": 8, "difficulty": 1},
            {"event": 9, "difficulty": 5},
        ]

        selected_event = recommend_starting_lineup(roster, event_id=8)
        no_event_context = recommend_starting_lineup(roster, event_id=None)
        selected_player = next(
            item
            for item in selected_event["starting_xi"] + selected_event["bench"]
            if item["player_id"] == 13
        )
        unscoped_player = next(
            item
            for item in no_event_context["starting_xi"] + no_event_context["bench"]
            if item["player_id"] == 13
        )

        self.assertEqual(
            selected_player["factor_details"]["fixture"]["score"],
            100,
        )
        self.assertEqual(selected_player["target_event_fixture_count"], 1)
        self.assertIsNone(
            unscoped_player["factor_details"]["fixture"]["score"]
        )

    def test_close_call_exposes_effective_factor_contributions(self):
        roster = [
            _player(player_id, position, 50)
            for position, player_ids in (
                (1, (1, 2)),
                (2, (3, 4, 5, 6, 7)),
                (3, (8, 9, 10, 11, 12)),
                (4, (13, 14, 15)),
            )
            for player_id in player_ids
        ]

        lineup = recommend_starting_lineup(roster, event_id=8)
        close_call = lineup["close_calls"][0]

        self.assertIn("expected_minutes", close_call["factor_comparison"])
        factor = close_call["factor_comparison"]["availability"]
        self.assertIsNotNone(factor["starter"]["score"])
        self.assertIsNotNone(factor["starter"]["weighted_contribution"])
        self.assertIsNotNone(factor["weighted_contribution_difference"])
        first_starter = lineup["starting_xi"][0]
        self.assertAlmostEqual(
            sum(
                detail["weighted_contribution"] or 0
                for detail in first_starter["factor_details"].values()
            ),
            first_starter["score"],
            delta=0.1,
        )

    def test_target_event_history_override_excludes_unavailable_history(self):
        roster = _standard_roster()
        player = next(item for item in roster if item["player_id"] == 13)
        player["long_term_outlook"]["recent"]["minutes_per_event"] = 90

        lineup = recommend_starting_lineup(
            roster,
            event_id=8,
            completed_event_count=0,
            recent_history_by_player={13: None},
        )
        result = next(
            item
            for item in lineup["starting_xi"] + lineup["bench"]
            if item["player_id"] == 13
        )

        self.assertIsNone(
            result["factor_details"]["expected_minutes"]["score"]
        )

    def test_incomplete_roster_does_not_fabricate_a_lineup(self):
        lineup = recommend_starting_lineup(
            [_player(1, 1), _player(2, 2), _player(3, 3)]
        )

        self.assertEqual(lineup["status"], "insufficient_eligible_roster")
        self.assertEqual(lineup["starting_xi"], [])
        self.assertIsNone(lineup["formation"])

    def test_lineup_works_without_history_or_advanced_forecasts(self):
        roster = _standard_roster()
        for player in roster:
            player["lineup_inputs"].update(
                {
                    "minutes": None,
                    "points_per_game": None,
                    "ep_next": None,
                    "availability_snapshot_age_hours": None,
                }
            )
            player["long_term_outlook"] = {}
            player["observed"] = {"upcoming_fixtures_next_three": []}

        lineup = recommend_starting_lineup(roster, event_id=8)

        self.assertEqual(lineup["status"], "ok")
        self.assertEqual(len(lineup["starting_xi"]), 11)
        self.assertTrue(
            all(
                any("Missing lineup inputs" in warning for warning in player["uncertainty"])
                and any("freshness is unknown" in warning for warning in player["uncertainty"])
                for player in lineup["starting_xi"]
            )
        )


if __name__ == "__main__":
    unittest.main()
