import unittest
from pathlib import Path
from unittest.mock import patch

from app import main as web
from app.scouting import attach_dashboard_fields, load_scouting_players
from app.squad_analysis import (
    build_squad_analysis,
    load_football_data_summary,
    load_fotmob_team_snapshot,
)

# The FotMob reports and Football-Data files are local-only (git-ignored), so
# these tests run on the owner's computer and are skipped on GitHub.
HAS_LOCAL_DATA = (Path(__file__).resolve().parents[1] / "data" / "derived").is_dir()
needs_local_data = unittest.skipUnless(HAS_LOCAL_DATA, "needs the local-only data/derived folder")


@needs_local_data
class SquadAnalysisDataTests(unittest.TestCase):
    def test_football_data_summary_uses_spurs_match_rows_and_home_away_context(self):
        summary = load_football_data_summary()

        self.assertEqual(summary["match_count"], 9)
        self.assertEqual(summary["date_from"], "22 Aug 2026")
        self.assertEqual(summary["date_to"], "31 Oct 2026")
        self.assertEqual(summary["totals"]["goals_for"], 10)
        self.assertEqual(summary["totals"]["goals_against"], 10)
        self.assertEqual(summary["totals"]["shots"], 148)
        self.assertEqual(summary["totals"]["shots_on_target"], 40)
        self.assertAlmostEqual(summary["totals"]["xg_for"], 11.63)
        self.assertAlmostEqual(summary["totals"]["xg_against"], 10.05)
        self.assertEqual(summary["totals"]["clean_sheets"], 4)
        self.assertEqual(summary["totals"]["wins"], 3)
        self.assertEqual(summary["totals"]["draws"], 3)
        self.assertEqual(summary["totals"]["losses"], 3)

    def test_fotmob_snapshot_has_29_unique_audited_team_metrics(self):
        snapshot = load_fotmob_team_snapshot()

        self.assertEqual(len(snapshot), 29)
        self.assertEqual(len({row["metric_key"] for row in snapshot}), 29)
        self.assertEqual(
            next(row["value"] for row in snapshot if row["metric_key"] == "average_possession"),
            "62.9",
        )
        self.assertIn("fixture count", snapshot[0]["coverage_note"])
        self.assertEqual(snapshot[0]["season"], "2026/27 Premier League")
        self.assertEqual(snapshot[0]["snapshot_date"], "Not recorded")
        self.assertTrue(snapshot[0]["source_url"].startswith("https://www.fotmob.com/"))

    def test_role_depth_is_a_report_subset_and_broad_positions_stay_unmapped(self):
        players = attach_dashboard_fields(load_scouting_players())
        analysis = build_squad_analysis(players)
        roles = {role["key"]: role for role in analysis["roles"]}

        self.assertEqual(analysis["report_player_count"], 24)
        self.assertIsNone(analysis["roster_count"])
        self.assertIsNone(analysis["sufficient_evidence_count"])
        self.assertEqual(roles["goalkeeper"]["candidate_count"], 1)
        self.assertEqual(roles["centre-back"]["candidate_count"], 5)
        self.assertEqual(roles["striker"]["candidate_count"], 4)
        unmapped_names = {player["name"] for player in analysis["unmapped_players"]}
        self.assertEqual(unmapped_names, {"Dejan Kulusevski", "Mykhaylo Mudryk"})
        striker_names = {player["name"] for player in roles["striker"]["candidates"]}
        self.assertNotIn("Mykhaylo Mudryk", striker_names)

    def test_team_comparison_does_not_merge_different_fixture_windows(self):
        players = attach_dashboard_fields(load_scouting_players())
        analysis = build_squad_analysis(players)
        goals = next(
            row for row in analysis["team_comparisons"] if row["metric"] == "Goals per match"
        )
        xg = next(row for row in analysis["team_comparisons"] if row["metric"] == "xG total")

        self.assertIn("fixture window is unknown", goals["note"])
        self.assertIn("no numerical difference", xg["note"])
        self.assertEqual(
            analysis["team"]["source"],
            "data/raw/football_data/2026-2027/E0.csv",
        )

    def test_role_candidates_share_signals_and_supplemental_reports_stay_separate(self):
        players = attach_dashboard_fields(load_scouting_players(include_supplemental=True))
        current = [player for player in players if player["current_report_available"]]
        supplemental = [player for player in players if not player["current_report_available"]]
        analysis = build_squad_analysis(current, supplemental_players=supplemental)
        self.assertEqual(analysis["report_player_count"], 24)
        self.assertEqual(analysis["supplemental_count"], 5)
        for role in analysis["roles"]:
            expected = [[signal["label"] for signal in player["signals"]] for player in role["candidates"]]
            for labels in expected[1:]:
                self.assertEqual(labels, expected[0])
            self.assertEqual(role["candidate_count"], sum(player["current_report_available"] for player in role["candidates"]))
            for player in role["candidates"]:
                if not player["current_report_available"]:
                    self.assertTrue(all(signal["status"] in {"Not reported", "missing"} for signal in player["signals"]))
        listed = {player["id"] for role in analysis["roles"] for player in role["candidates"]}
        listed.update(player["id"] for player in analysis["unmapped_players"])
        self.assertEqual(listed, {player["id"] for player in players})

    def test_published_investment_snapshot_matches_its_source_figures(self):
        players = {player["name"]: player for player in load_scouting_players()}
        expected = {
            "Omar Marmoush": (659, {"non_penalty_xg": 1.05, "aerial_duels_won_pct": 23.1}),
            "Dominic Solanke": (490, {"non_penalty_xg": 1.91, "aerial_duels_won_pct": 28.6}),
            "Pedro Porro": (334, {"successful_passes_pct": 74.8, "duels_won_pct": 38.5}),
            "Antonin Kinsky": (900, {"save_percentage": 66.7, "goals_prevented": -1.91}),
        }
        for name, (minutes, metrics) in expected.items():
            with self.subTest(player=name):
                player = players[name]
                self.assertEqual(player["minutes"], minutes)
                self.assertTrue(player["snapshot_at"].startswith("2026-11-09"))
                for field, value in metrics.items():
                    self.assertEqual(player["metric_status"][field], "reported")
                    self.assertEqual(player["metrics"][field], value)
        self.assertIn("Right-Back", players["Archie Gray"]["secondary_positions"])
        self.assertEqual(round(players["Omar Marmoush"]["metrics"]["non_penalty_xg"] * 90 / 659, 2), 0.14)
        self.assertEqual(round(players["Dominic Solanke"]["metrics"]["non_penalty_xg"] * 90 / 490, 2), 0.35)
        additional = load_scouting_players(include_supplemental=True)
        older_keepers = {player["name"] for player in additional if not player["current_report_available"] and player["primary_position"] == "Keeper"}
        self.assertEqual(older_keepers, {"Brandon Austin", "Martin Dubravka"})


class SquadAnalysisRouteTests(unittest.TestCase):
    def setUp(self):
        self.client = web.app.test_client()

    @needs_local_data
    def test_removed_assessment_is_not_routed_or_linked(self):
        self.assertEqual(self.client.get("/squad-assessment").status_code, 404)
        self.assertNotIn(b"/squad-assessment", self.client.get("/").data)
        self.assertEqual(self.client.get("/squad-analysis").status_code, 200)

    @needs_local_data
    def test_squad_analysis_route_renders_depth_findings_and_snapshot(self):
        response = self.client.get("/squad-analysis")

        self.assertEqual(response.status_code, 200)
        self.assertIn(b"Full squad census unavailable", response.data)
        self.assertIn(b"Goalkeeper", response.data)
        self.assertIn(b"Build-up and press resistance", response.data)
        self.assertIn(b"Football-Data match sample", response.data)
        self.assertIn(b"62.9", response.data)
        self.assertIn(b"Not assessable; no need confirmed.", response.data)
        self.assertIn(b"<h1>Squad overview</h1>", response.data)
        self.assertIn(b"Recruitment research questions", response.data)
        self.assertIn(b"Evidence still needed:", response.data)
        self.assertIn(b"Successful passes", response.data)
        self.assertIn(b"Dispossessed", response.data)
        self.assertIn(b"No current Premier League report", response.data)
        self.assertIn(b"Link-up under pressure", response.data)
        self.assertIn(b"Not measured in this dataset", response.data)
        self.assertIn(b"Where to investigate investment", response.data)
        self.assertIn(b"not an automatically updated ranking", response.data)
        self.assertIn(b"74.8% pass completion and 38.5% duels won", response.data)
        self.assertLess(response.data.index(b"Where to investigate investment"), response.data.index(b"Sources and coverage"))

    def test_squad_analysis_route_is_local_only(self):
        with patch("app.main.is_local_scouting_enabled", return_value=False):
            response = self.client.get("/squad-analysis")

        self.assertEqual(response.status_code, 404)

    @needs_local_data
    def test_missing_local_team_source_is_reported_as_unavailable(self):
        error = FileNotFoundError(2, "No such file", "team_snapshot.csv")
        with patch("app.main.build_squad_analysis", side_effect=error):
            response = self.client.get("/squad-analysis")

        self.assertEqual(response.status_code, 503)
        self.assertIn(b"team_snapshot.csv", response.data)


if __name__ == "__main__":
    unittest.main()
