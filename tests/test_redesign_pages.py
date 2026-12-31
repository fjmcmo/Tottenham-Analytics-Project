import json
import unittest

from app import main as web


class SquadDirectoryTests(unittest.TestCase):
    def setUp(self):
        self.review = web.load_squad_review()
        self.photos = web.load_player_photos()

    def test_every_player_appears_once_in_one_of_four_lines(self):
        for position in self.review["positions"]:
            for player in position["players"]:
                player.setdefault("profiles", [])
        groups = web.squad_directory(self.review, self.photos)
        self.assertEqual([group["key"] for group in groups], ["GK", "DEF", "MID", "ATT"])
        names = [card["name"] for group in groups for card in group["players"]]
        reviewed = {player["name"] for position in self.review["positions"] for player in position["players"]}
        unplaced = {player["name"] for player in self.review["unassigned"]}
        self.assertEqual(len(names), len(set(names)), "nobody is listed twice")
        self.assertEqual(set(names), reviewed | unplaced)

    def test_squad_page_shows_cards_with_free_photos_and_one_profile_dialog(self):
        page = web.app.test_client().get("/squad").get_data(as_text=True)
        self.assertIn('id="directory"', page)
        self.assertIn('class="depth-board hub-panel"', page)
        self.assertEqual(page.count('id="profile-directory"'), 1)
        for name, photo in self.photos.items():
            with self.subTest(name=name):
                self.assertIn(f'src="{photo["file"]}"', page)
        self.assertIn('src="/squad-directory.js"', page)
        # The review half of the page is still there.
        self.assertIn("Positions ranked by how strongly the data flags them", page)

    def test_nationality_comes_from_the_players_own_rows(self):
        # Every code shown must be one recorded on one of the player's own seasons, and the
        # server must not need public/ (Vercel doesn't bundle it with the Python code).
        shown = 0
        for position in self.review["positions"]:
            for player in position["players"]:
                code = web.nation_of(player)
                if code:
                    shown += 1
                    self.assertIn(code, [season.get("nation") for season in player["seasons"]])
        self.assertGreater(shown, 20)
        self.assertNotIn("player_seasons.csv", open(web.__file__, encoding="utf-8").read())

    def test_every_photo_is_free_licensed_and_credited_on_about(self):
        about = web.app.test_client().get("/about").get_data(as_text=True)
        for name, photo in self.photos.items():
            with self.subTest(name=name):
                self.assertRegex(photo["licence"], r"^(CC BY|CC0|Public domain)")
                self.assertIn(photo["source"], about)
                self.assertIn(f"{name}: ", about)

    def test_notes_page_photos_are_keyed_by_exact_row(self):
        index = web.photos_by_row(self.review, self.photos)
        keys = {season["sourceKey"] for position in self.review["positions"] for player in position["players"] for season in player["seasons"]}
        self.assertTrue(index)
        self.assertTrue(set(index) <= keys)
        page = web.app.test_client().get("/investigations").get_data(as_text=True)
        self.assertIn("data-photos=", page)
        self.assertIn('id="report-fields"', page)
        self.assertIn('id="dossier-document"', page)


    def test_depth_chart_places_every_rated_player_once(self):
        directory = web.squad_directory(self.review, self.photos)
        rated = {card["name"] for group in directory for card in group["players"] if not card.get("unplaced")}
        spots = web.depth_chart(directory)
        placed = [p["name"] for spot in spots for p in spot["players"]]
        self.assertEqual(len(spots), 11)
        self.assertEqual(len(placed), len(set(placed)), "nobody is on two spots")
        self.assertEqual(set(placed), rated)
        for spot in spots:
            for p in spot["players"]:
                self.assertEqual(p["key"], spot["key"], "each player sits at his own main position")

    def test_short_names_keep_surname_particles(self):
        self.assertEqual(web.short_name("Micky van de Ven"), "M. van de Ven")
        self.assertEqual(web.short_name("Jan Paul van Hecke"), "J. van Hecke")
        self.assertEqual(web.short_name("Savinho"), "Savinho")

class IdentityProfileTests(unittest.TestCase):
    def test_identity_page_has_the_club_profile_chapters(self):
        page = web.app.test_client().get("/identity").get_data(as_text=True)
        for anchor in ["style", "roles", "composition", "recruitment", "priorities"]:
            self.assertIn(f'id="{anchor}"', page)
        self.assertIn('class="identity-facts"', page)
        self.assertIn("not from anything the club has said", page)
        # Every marker on the tactics board links to a role card on the same page.
        import re
        for role in set(re.findall(r'class="tactic-spot [^"]+" href="#role-(\w+)"', page)):
            self.assertIn(f'id="role-{role}"', page)
        self.assertEqual(page.count('class="tactic-spot '), 11)

    def test_priorities_follow_the_rule_codes(self):
        review = web.load_squad_review()
        priorities = web.data_priorities(review)
        codes = {p["key"]: {flag["code"] for flag in p["flags"]} for p in review["positions"]}
        for item in priorities["now"]:
            self.assertTrue(codes[item["key"]] & {"quality", "backup"})
        for item in priorities["later"]:
            self.assertIn("age", codes[item["key"]])

    def test_composition_shares_are_of_minutes_played(self):
        composition = web.squad_composition(web.load_squad_review())
        self.assertAlmostEqual(sum(line["share"] for line in composition["lines"]), 100, delta=2)
        self.assertGreater(composition["weighted_age"], 17)


if __name__ == "__main__":
    unittest.main()
