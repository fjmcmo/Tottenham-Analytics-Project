import unittest
from unittest.mock import patch

from app import main as web


class SitePageTests(unittest.TestCase):
    def setUp(self):
        self.client = web.app.test_client()

    def test_every_public_page_loads_with_one_shared_nav(self):
        for path in ["/", "/discovery", "/investigations", "/cases", "/recruitment-history", "/demo", "/about"]:
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.data.count(b'class="site-nav"'), 1)
                if path != "/demo":  # the demo is linked from the home page, not the nav
                    self.assertIn(b'aria-current="page"', response.data)

    def test_old_static_addresses_redirect_and_keep_handoff_ids(self):
        response = self.client.get("/recruitment-intelligence.html?investigation=abc")
        self.assertEqual(response.status_code, 301)
        self.assertEqual(response.headers["Location"], "/cases?investigation=abc")
        self.assertEqual(self.client.get("/scouting-data.html").headers["Location"], "/discovery")
        self.assertEqual(self.client.get("/tottenham-analysis.html").headers["Location"], "/")

    def test_bundled_player_data_is_served(self):
        response = self.client.get("/data/player_seasons.csv")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data.startswith(b"league,season"))
        response.close()

    def test_discovery_may_fetch_its_own_data(self):
        self.assertIn(b"connect-src 'self'", self.client.get("/discovery").data)

    def test_public_deployment_hides_local_only_squad_link(self):
        with patch.dict("os.environ", {"VERCEL": "1"}):
            home = self.client.get("/")
        self.assertNotIn(b'href="/squad-analysis"', home.data)
        self.assertIn(b"can't be republished here", home.data)

    def test_unknown_page_gets_friendly_404(self):
        response = self.client.get("/no-such-page")
        self.assertEqual(response.status_code, 404)
        self.assertIn(b"That page doesn't exist", response.data)


if __name__ == "__main__":
    unittest.main()
