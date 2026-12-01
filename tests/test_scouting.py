import csv
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from app import main as web
from app.scouting import (
    METRIC_FIELDS,
    TOT_PLAYER_NAMES,
    attach_dashboard_fields,
    evaluate_player_for_role,
    load_scouting_players,
)

# The FotMob reports are local-only (git-ignored), so tests that read them
# run on the owner's computer and are skipped on GitHub.
HAS_LOCAL_DATA = (Path(__file__).resolve().parents[1] / "data" / "derived").is_dir()
needs_local_data = unittest.skipUnless(HAS_LOCAL_DATA, "needs the local-only data/derived folder")


def report_row(player_id: int, name: str) -> dict[str, str]:
    row = {
        "fotmob_player_id": str(player_id),
        "player_name": name,
        "season": "2026/2027",
        "competition": "Premier League",
        "primary_position": "Striker",
        "secondary_positions": "",
        "age_years": "",
        "headline_minutes": "90",
        "minutes_played_detail": "",
        "appearances": "",
        "starts": "",
        "fotmob_rating": "",
        "snapshot_at": "2026-11-09T17:55",
        "latest_match_date": "2026-11-07",
        "metric_extraction_notes": "Test fixture only.",
    }
    row.update({field: "" for field in METRIC_FIELDS})
    return row


def sample_player(player_id: int, name: str) -> dict:
    rows = [
        report_row(reviewed_id, reviewed_name)
        for reviewed_id, reviewed_name in TOT_PLAYER_NAMES.items()
    ]
    with tempfile.NamedTemporaryFile(
        mode="w", encoding="utf-8", newline="", suffix=".csv", delete=False
    ) as temporary:
        writer = csv.DictWriter(temporary, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)
        path = Path(temporary.name)
    try:
        return next(
            player
            for player in load_scouting_players(path)
            if player["id"] == player_id and player["name"] == name
        )
    finally:
        path.unlink()


class ScoutingDataTests(unittest.TestCase):
    def write_report_csv(self, rows: list[dict[str, str]]) -> Path:
        temporary = tempfile.NamedTemporaryFile(
            mode="w", encoding="utf-8", newline="", suffix=".csv", delete=False
        )
        self.addCleanup(Path(temporary.name).unlink, missing_ok=True)
        fieldnames = list(rows[0])
        writer = csv.DictWriter(temporary, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)
        temporary.close()
        return Path(temporary.name)

    def test_loader_returns_only_reviewed_current_premier_league_rows(self):
        rows = [report_row(player_id, name) for player_id, name in TOT_PLAYER_NAMES.items()]
        other_season = report_row(620618, "Rodrigo Bentancur")
        other_season["season"] = "2025/2026"
        other_competition = report_row(620618, "Rodrigo Bentancur")
        other_competition["competition"] = "Premier League 2"
        path = self.write_report_csv(rows + [other_season, other_competition])

        players = load_scouting_players(path)

        self.assertEqual(len(players), 24)
        self.assertEqual({player["id"] for player in players}, set(TOT_PLAYER_NAMES))

    def test_loader_rejects_duplicate_and_missing_reviewed_rows(self):
        rows = [report_row(player_id, name) for player_id, name in TOT_PLAYER_NAMES.items()]
        duplicate_path = self.write_report_csv(rows + [rows[0]])
        with self.assertRaisesRegex(ValueError, "Duplicate"):
            load_scouting_players(duplicate_path)

        missing_path = self.write_report_csv(rows[1:])
        with self.assertRaisesRegex(ValueError, "missing"):
            load_scouting_players(missing_path)

    def test_blank_metric_is_not_zero_and_count_is_normalized_to_per90(self):
        player = sample_player(591734, "Dominic Solanke")
        player["metrics"]["headline_goals"] = 2.0
        player["metric_status"]["headline_goals"] = "reported"
        player["metrics"]["non_penalty_xg"] = None
        player["metric_status"]["non_penalty_xg"] = "not_reported"
        player["minutes"] = 180.0

        evaluation = evaluate_player_for_role(player, "striker")
        goals = next(row for row in evaluation["signals"] if row["label"] == "Goals")
        xg = next(row for row in evaluation["signals"] if row["label"] == "Non-penalty xG")

        self.assertEqual(goals["value"], "2")
        self.assertEqual(goals["per90"], "1.00 / 90")
        self.assertEqual(xg["value"], "Not reported in this player report")
        self.assertEqual(xg["status"], "Not reported")
        self.assertEqual(evaluation["available_count"], 1)

    def test_known_maddison_ocr_anomaly_is_excluded_from_all_role_views(self):
        rows = [report_row(player_id, name) for player_id, name in TOT_PLAYER_NAMES.items()]
        maddison_row = next(row for row in rows if row["fotmob_player_id"] == "493165")
        maddison_row["non_penalty_xg"] = "15"
        player = next(player for player in load_scouting_players(self.write_report_csv(rows)) if player["id"] == 493165)

        self.assertIsNone(player["metrics"]["non_penalty_xg"])
        self.assertEqual(player["metric_status"]["non_penalty_xg"], "unparseable")
        for role in ("attacking-midfielder", "winger", "striker"):
            signal = next(item for item in evaluate_player_for_role(player, role)["signals"] if item["field"] == "non_penalty_xg")
            self.assertEqual(signal["value"], "Source value needs review")
            self.assertIsNone(signal["per90"])

    @needs_local_data
    def test_supplemental_reports_do_not_become_current_season_stats(self):
        players = attach_dashboard_fields(load_scouting_players(include_supplemental=True))
        by_name = {player["name"]: player for player in players}
        self.assertEqual(len(players), 29)
        for name in ("Brandon Austin", "Martin Dubravka", "Wilson Odobert", "Xavi Simons", "Luca Williams-Barnett"):
            player = by_name[name]
            self.assertFalse(player["current_report_available"])
            self.assertIsNone(player["minutes"])
            self.assertTrue(all(value is None for value in player["metrics"].values()))
        dubravka = by_name["Martin Dubravka"]["other_reports"][0]
        self.assertEqual((dubravka["season"], dubravka["competition"], dubravka["minutes"]), ("2025/2026", "Premier League", 3150))
        williams = by_name["Luca Williams-Barnett"]["other_reports"][0]
        self.assertEqual(williams["competition"], "Premier League 2")


class ScoutingRouteTests(unittest.TestCase):
    def setUp(self):
        self.client = web.app.test_client()
        self.players = attach_dashboard_fields(
            [
                sample_player(player_id, name)
                for player_id, name in TOT_PLAYER_NAMES.items()
            ]
        )

    def test_dashboard_and_overview_load(self):
        with patch("app.main.load_scouting_players", return_value=self.players):
            overview = self.client.get("/")
            dashboard = self.client.get("/scouting")

        self.assertEqual(overview.status_code, 200)
        self.assertIn(b'<a href="/discovery">Player discovery</a>', overview.data)
        self.assertIn(b'<a href="/squad">Squad</a>', overview.data)
        self.assertEqual(dashboard.status_code, 200)
        self.assertIn(b"<h1>Squad stats</h1>", dashboard.data)
        self.assertIn(b"24 supplied player identities", dashboard.data)
        self.assertIn(b"not a complete squad census", dashboard.data)

    def test_every_reviewed_player_profile_loads(self):
        with patch("app.main.load_scouting_players", return_value=self.players):
            for player_id, name in TOT_PLAYER_NAMES.items():
                with self.subTest(player=name):
                    response = self.client.get(f"/scouting/players/{player_id}")
                    self.assertEqual(response.status_code, 200)
                    self.assertIn(name.encode(), response.data)
                    self.assertIn(b"Data coverage", response.data)

    def test_role_selection_and_invalid_requests(self):
        with patch("app.main.load_scouting_players", return_value=self.players):
            selected = self.client.get("/scouting/players/591734?role=striker")
            invalid_role = self.client.get("/scouting/players/591734?role=unknown")
            missing_player = self.client.get("/scouting/players/1")

        self.assertEqual(selected.status_code, 200)
        self.assertIn(b"Non-penalty xG", selected.data)
        self.assertIn(b"Back to squad overview", selected.data)
        self.assertEqual(invalid_role.status_code, 400)
        self.assertEqual(missing_player.status_code, 404)

    def test_vercel_never_loads_local_report_data(self):
        with patch.dict("os.environ", {"VERCEL": "1"}):
            with patch("app.main.load_scouting_players") as load_data:
                response = self.client.get("/scouting")

        self.assertEqual(response.status_code, 404)
        self.assertIn(b"only runs on the project owner", response.data)
        load_data.assert_not_called()

    def test_missing_local_file_is_reported(self):
        with patch(
            "app.main.load_scouting_players",
            side_effect=FileNotFoundError("missing report"),
        ):
            response = self.client.get("/scouting")

        self.assertEqual(response.status_code, 503)
        self.assertIn(b"Local scouting file not found", response.data)

    @needs_local_data
    def test_additional_players_and_historical_reports_render_separately(self):
        dashboard = self.client.get("/scouting")
        self.assertIn(b"29 supplied player identities", dashboard.data)
        for name in ("Brandon Austin", "Martin Dubravka", "Wilson Odobert", "Xavi Simons", "Luca Williams-Barnett"):
            self.assertIn(name.encode(), dashboard.data)
        profile = self.client.get("/scouting/players/7224")
        self.assertEqual(profile.status_code, 200)
        self.assertIn(b"No 2026/27 Premier League report", profile.data)
        self.assertIn(b"2025/2026", profile.data)
        self.assertIn(b"3,150 minutes", profile.data)
        self.assertIn(b"Club for this season not verified", profile.data)
        self.assertIn(b"2024/2025 Premier League:</strong> No report supplied", profile.data)
        pl2 = self.client.get("/scouting/players/1636112")
        self.assertIn(b"Premier League 2", pl2.data)


if __name__ == "__main__":
    unittest.main()
