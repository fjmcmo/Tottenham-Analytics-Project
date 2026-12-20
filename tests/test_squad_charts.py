import csv
import json
import unittest
from collections import Counter
from pathlib import Path

from app import main as web


class SquadChartTests(unittest.TestCase):
    """The pitch map, coverage matrix and season trends only re-arrange numbers the review
    already calculated; these tests check they never invent or average anything."""

    def setUp(self):
        self.squad = web.load_squad_review()

    def test_coverage_matrix_lists_each_player_once_with_every_position_he_is_rated_at(self):
        matrix = web.coverage_matrix(self.squad)
        self.assertEqual([column["key"] for column in matrix["columns"]], web.PITCH_ORDER)
        names = [row["name"] for row in matrix["rows"]]
        self.assertEqual(len(names), len(set(names)), "one row per player")
        for position in self.squad["positions"]:
            for player in position["players"]:
                row = next(row for row in matrix["rows"] if row["name"] == player["name"])
                cell = row["cells"][position["key"]]
                self.assertEqual(cell["score"], player["combined"])
                self.assertEqual(cell["cover"], player["role"] == "cover")

    def test_season_trend_keeps_both_points_when_a_season_was_split_between_clubs(self):
        for position in self.squad["positions"]:
            for player in position["players"]:
                trend = web.season_trend(player)
                scored = [season for season in player["seasons"] if season["score"] is not None]
                self.assertEqual(len(trend["points"]), len(scored), player["name"])
                self.assertEqual(sorted(p["score"] for p in trend["points"]), sorted(s["score"] for s in scored))
                for a, b in trend["segments"]:
                    self.assertEqual(b["x"], a["x"] + 1, "lines only join neighbouring seasons")
                    for point in (a, b):
                        same_season = [p for p in trend["points"] if p["x"] == point["x"]]
                        self.assertEqual(len(same_season), 1, "no line through a split season")

    def test_every_season_points_at_exactly_one_row_of_the_published_data(self):
        # The Squad page opens a player's profile by this key, never by matching his name.
        keys = []
        for name in ("player_seasons.csv", "player_seasons_2026_27.csv"):
            path = Path(__file__).resolve().parents[1] / "public" / "data" / name
            with path.open(encoding="utf-8", newline="") as file:
                for row in csv.DictReader(file):
                    # Same form as JSON.stringify in the build script: no spaces, accents kept.
                    keys.append(json.dumps([row["league"], row["season_label"], row["team"], row["player"]], separators=(",", ":"), ensure_ascii=False))
        counts = Counter(keys)
        for position in self.squad["positions"]:
            for player in position["players"]:
                for season in player["seasons"]:
                    self.assertEqual(counts[season["sourceKey"]], 1, f"{player['name']} {season['season']}")

    def test_seasons_are_scored_only_on_their_own_numbers(self):
        for position in self.squad["positions"]:
            for player in position["players"]:
                for season in player["seasons"]:
                    if season["score"] is None:
                        continue
                    known = [metric for metric in season["metrics"] if metric["percentile"] is not None]
                    self.assertGreaterEqual(len(known), len(season["metrics"]) / 2, f"{player['name']} {season['season']} {season['club']}")
        # Marmoush moved from Frankfurt to City in 2024/25. The file's detailed stats are his
        # Frankfurt spell, so his City spell must not reuse them.
        wingers = next(position for position in self.squad["positions"] if position["key"] == "W")
        marmoush = next(player for player in wingers["players"] if player["name"] == "Omar Marmoush")
        city = next(season for season in marmoush["seasons"] if season["season"] == "2024/25" and season["club"] == "Manchester City")
        frankfurt = next(season for season in marmoush["seasons"] if season["season"] == "2024/25" and season["club"] == "Frankfurt")
        self.assertIsNone(city["score"])
        self.assertIsNotNone(frankfurt["score"])

    def test_squad_page_shows_the_pitch_matrix_and_trends(self):
        page = web.app.test_client().get("/squad").get_data(as_text=True)
        self.assertEqual(page.count('class="pitch-slot'), 9, "8 positions, wingers on both flanks")
        self.assertIn("not a predicted line-up", page)
        self.assertIn('class="coverage-matrix"', page)
        self.assertGreater(page.count('class="chart-trend"'), 20)
        # Player names open the same profile charts as the Shortlist notes.
        self.assertGreater(page.count('class="profile-open"'), 20)
        self.assertIn('src="/player-profile.js"', page)
        self.assertIn('src="/squad-profiles.js"', page)


if __name__ == "__main__":
    unittest.main()
