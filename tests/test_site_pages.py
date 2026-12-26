import unittest
from unittest.mock import patch

from app import main as web


class SitePageTests(unittest.TestCase):
    def setUp(self):
        self.client = web.app.test_client()

    def test_every_public_page_loads_with_one_shared_nav(self):
        for path in ["/", "/squad", "/discovery", "/investigations", "/cases", "/identity", "/about"]:
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.data.count(b'class="site-nav"'), 1)
                self.assertIn(b'aria-current="page"', response.data)

    def test_old_static_addresses_redirect_and_keep_handoff_ids(self):
        response = self.client.get("/recruitment-intelligence.html?investigation=abc")
        self.assertEqual(response.status_code, 301)
        self.assertEqual(response.headers["Location"], "/cases?investigation=abc")
        self.assertEqual(self.client.get("/scouting-data.html").headers["Location"], "/discovery")
        self.assertEqual(self.client.get("/tottenham-analysis.html").headers["Location"], "/")
        self.assertEqual(self.client.get("/demo").headers["Location"], "/discovery")  # demo removed

    def test_bundled_player_data_is_served(self):
        response = self.client.get("/data/player_seasons.csv")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data.startswith(b"league,season"))
        response.close()

    def test_discovery_may_fetch_its_own_data(self):
        self.assertIn(b"connect-src 'self'", self.client.get("/discovery").data)

    def test_public_site_shows_the_2026_27_squad_review_but_not_the_local_snapshot(self):
        with patch.dict("os.environ", {"VERCEL": "1"}):
            home = self.client.get("/")
            squad = self.client.get("/squad")
            snapshot = self.client.get("/squad-analysis")
        self.assertIn(b'<a href="/squad">Squad</a>', home.data)
        self.assertNotIn(b'href="/squad-analysis"', home.data)
        self.assertEqual(squad.status_code, 200)
        self.assertIn(b"Positions ranked by how strongly the data flags them", squad.data)
        self.assertNotIn(b"November snapshot review", squad.data)
        self.assertEqual(snapshot.status_code, 404)

    def test_home_facts_are_live_numbers_from_the_squad_review(self):
        home = self.client.get("/").get_data(as_text=True)
        squad = web.load_squad_review()
        high = sum(position["need"] == "High" for position in squad["positions"])
        self.assertIn(f"{high} high", home)
        self.assertEqual(home.count('class="need-block need-block-'), len(squad["positions"]))
        self.assertIn(f"{squad['spursMatches']} Spurs matches", home)

    def test_home_page_findings_come_from_the_squad_review(self):
        review = web.load_squad_review()
        flagged = [position for position in review["positions"] if position["flags"]][:3]
        home = self.client.get("/").get_data(as_text=True)
        for position in flagged:
            self.assertIn(f"{position['label']} (data signal: {position['need'].lower()})", home)

    def test_my_take_only_appears_at_the_end_of_the_squad_page(self):
        take = web.load_my_take()
        home = self.client.get("/").get_data(as_text=True)
        squad = self.client.get("/squad").get_data(as_text=True)
        self.assertNotIn(take["summary"], home)
        self.assertIn('id="my-take"', squad)
        # After every data section, including "How players are rated".
        self.assertGreater(squad.index('id="my-take"'), squad.index('id="method"'))
        for text in [take["summary"], *take["positions"].values()]:
            self.assertEqual(squad.count(text), 1)

    def test_identity_page_shows_playing_style_roles_and_recruitment(self):
        page = self.client.get("/identity").get_data(as_text=True)
        self.assertIn("How De Zerbi likes to play", page)
        self.assertIn("Build from the goalkeeper", page)
        for role in ["Goalkeeper", "Centre-back", "Full-back / wing-back", "Striker"]:
            self.assertIn(f"<h3>{role}</h3>", page)
        self.assertIn('href="/discovery?need=ST"', page)
        self.assertIn("Who Spurs sign", page)
        self.assertIn('id="identity-records"', page)  # the recruitment sample still renders here
        old = self.client.get("/recruitment-history")
        self.assertEqual(old.status_code, 301)
        self.assertEqual(old.headers["Location"], "/identity")

    def test_nav_follows_the_recruitment_process_and_each_page_points_to_the_next(self):
        home = self.client.get("/").get_data(as_text=True)
        order = ["/identity\">Tottenham identity", "/squad\">Squad", "/cases\">Research cases",
                 "/discovery\">Player discovery", "/investigations\">Shortlist", "/reports\">Reports", "/about\">About"]
        positions = [home.index(label) for label in order]
        self.assertEqual(positions, sorted(positions))
        for page, target in [("/", "/identity"), ("/identity", "/squad"), ("/squad", "/cases"),
                             ("/cases", "/discovery"), ("/discovery", "/investigations"), ("/investigations", "/cases")]:
            with self.subTest(page=page):
                html = self.client.get(page).get_data(as_text=True)
                nav = html[html.index('class="next-step'):]
                self.assertIn(f'href="{target}"', nav[:300])

    def test_squad_review_offers_a_research_case_for_each_position(self):
        page = self.client.get("/squad").get_data(as_text=True)
        self.assertIn('href="/cases?need=LB"', page)
        self.assertIn('href="/discovery?need=LB"', page)

    def test_squad_review_lists_every_position(self):
        page = self.client.get("/squad").get_data(as_text=True)
        for label in ["Goalkeeper", "Centre-back", "Right-back", "Left-back", "Central midfield", "Attacking midfield", "Wingers", "Striker"]:
            self.assertIn(f">{label}</a>", page)

    def test_header_shows_the_spurs_crest_and_photo_credits_stay_on_about(self):
        home = self.client.get("/").get_data(as_text=True)
        self.assertIn('src="/images/crests/tottenham.png"', home)
        self.assertEqual(self.client.get("/images/crests/tottenham.png").status_code, 200)
        self.assertNotIn("photo-credit", home)
        # The stadium photos are CC BY-SA: crediting them is a licence condition.
        about = self.client.get("/about").get_data(as_text=True)
        self.assertIn("Acabashi", about)
        self.assertIn("creativecommons.org/licenses/by-sa/4.0", about)

    def test_unknown_page_gets_friendly_404(self):
        response = self.client.get("/no-such-page")
        self.assertEqual(response.status_code, 404)
        self.assertIn(b"That page doesn't exist", response.data)




class ReportsPageTests(unittest.TestCase):
    def test_reports_page_loads_its_scripts_and_explains_how_to_file_one(self):
        page = web.app.test_client().get("/reports").get_data(as_text=True)
        self.assertIn("<h1>Reports</h1>", page)
        for script in ["recruitment-cases-core.js", "investigation-core.js", "reports.js"]:
            self.assertIn(f'src="/{script}"', page)
        self.assertIn('aria-current="page">Reports', page.replace("\n", ""))

    def test_case_page_has_the_write_up_step_and_folding_steps(self):
        page = web.app.test_client().get("/cases").get_data(as_text=True)
        self.assertIn('<details class="panel recruitment-section case-step" id="step-details">', page)
        self.assertIn('<details class="panel recruitment-section case-step" id="step-search">', page)
        self.assertIn('id="report-complete"', page)


if __name__ == "__main__":
    unittest.main()
