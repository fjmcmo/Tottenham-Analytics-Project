import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock
from unittest.mock import patch
from urllib.error import HTTPError

from fpl_draft.api import ApiClient, ApiNotFound, FetchResult
from fpl_draft.config import DATABASE_NAME, LEAGUE_ID, TEAM_ID
from fpl_draft.pipeline import Pipeline, ResponseShapeError


class ApiClientTests(unittest.TestCase):
    def test_successful_response_is_cached(self):
        with tempfile.TemporaryDirectory() as temporary_dir:
            response = Mock()
            response.__enter__ = Mock(return_value=response)
            response.__exit__ = Mock(return_value=False)
            response.read.return_value = b'{"ok": true}'
            opener = Mock(return_value=response)
            client = ApiClient(
                cache_dir=Path(temporary_dir),
                min_request_interval=0,
                opener=opener,
                sleep=Mock(),
            )

            first = client.get("bootstrap-static", cache_ttl=60)
            second = client.get("bootstrap-static", cache_ttl=60)

            self.assertEqual(first.payload, {"ok": True})
            self.assertFalse(first.from_cache)
            self.assertTrue(second.from_cache)
            opener.assert_called_once()
            request = opener.call_args.args[0]
            self.assertEqual(
                request.full_url,
                "https://draft.premierleague.com/api/bootstrap-static",
            )
            self.assertIsNone(request.get_header("Authorization"))
            self.assertIsNone(request.get_header("Cookie"))

    def test_404_is_reported_as_unavailable(self):
        error = HTTPError(
            "https://draft.premierleague.com/api/example",
            404,
            "not found",
            {},
            None,
        )
        with tempfile.TemporaryDirectory() as temporary_dir:
            opener = Mock(side_effect=error)
            client = ApiClient(
                cache_dir=Path(temporary_dir),
                min_request_interval=0,
                opener=opener,
                sleep=Mock(),
            )
            with self.assertRaises(ApiNotFound):
                client.get("example", cache_ttl=60)
            with self.assertRaises(ApiNotFound):
                client.get("example", cache_ttl=60)
            opener.assert_called_once()
        error.close()

    def test_malformed_json_is_rejected(self):
        response = Mock()
        response.__enter__ = Mock(return_value=response)
        response.__exit__ = Mock(return_value=False)
        response.read.return_value = b"not json"
        with tempfile.TemporaryDirectory() as temporary_dir:
            client = ApiClient(
                cache_dir=Path(temporary_dir),
                min_request_interval=0,
                opener=Mock(return_value=response),
                sleep=Mock(),
            )
            with self.assertRaisesRegex(Exception, "Malformed JSON"):
                client.get("example", cache_ttl=60)

    def test_429_is_retried(self):
        rate_limit = HTTPError(
            "https://draft.premierleague.com/api/example",
            429,
            "too many requests",
            {"Retry-After": "0"},
            None,
        )
        response = Mock()
        response.__enter__ = Mock(return_value=response)
        response.__exit__ = Mock(return_value=False)
        response.read.return_value = b'{"ok": true}'
        opener = Mock(side_effect=[rate_limit, response])
        with tempfile.TemporaryDirectory() as temporary_dir:
            client = ApiClient(
                cache_dir=Path(temporary_dir),
                min_request_interval=0,
                opener=opener,
                sleep=Mock(),
            )
            result = client.get("example", cache_ttl=60)
        self.assertEqual(result.payload, {"ok": True})
        self.assertEqual(opener.call_count, 2)
        rate_limit.close()

    def test_timeout_is_retried(self):
        response = Mock()
        response.__enter__ = Mock(return_value=response)
        response.__exit__ = Mock(return_value=False)
        response.read.return_value = b'{"ok": true}'
        opener = Mock(side_effect=[TimeoutError("slow response"), response])
        with tempfile.TemporaryDirectory() as temporary_dir:
            client = ApiClient(
                cache_dir=Path(temporary_dir),
                min_request_interval=0,
                opener=opener,
                sleep=Mock(),
            )
            result = client.get("example", cache_ttl=60)
        self.assertEqual(result.payload, {"ok": True})
        self.assertEqual(opener.call_count, 2)


class PipelineTests(unittest.TestCase):
    def test_bad_top_level_shape_is_rejected(self):
        pipeline = Pipeline(api_client=Mock(), sleep=Mock())
        with self.assertRaises(ResponseShapeError):
            pipeline._bootstrap(
                type(
                    "Result",
                    (),
                    {
                        "payload": {"elements": {}, "events": []},
                        "endpoint": "bootstrap-static",
                    },
                )()
            )

    def test_pipeline_collects_validated_records(self):
        payloads = {
                "bootstrap-static": {
                    "elements": [{"id": 1, "web_name": "Player", "status": "a"}],
                    "events": {
                        "current": 2,
                        "next": None,
                        "data": [{"id": 2, "name": "Gameweek 2"}],
                    },
                    "fixtures": {
                        "3": [{"id": 8, "event": 3, "kickoff_time": "2026-10-01T12:00:00Z"}]
                    },
                },
                f"entry/{TEAM_ID}/public": {
                    "entry": {
                        "id": TEAM_ID,
                        "name": "Team",
                        "league_set": [LEAGUE_ID],
                    }
                },
                f"league/{LEAGUE_ID}/details": {
                    "league": {"id": LEAGUE_ID, "name": "League"},
                    "league_entries": [
                        {
                            "entry_id": TEAM_ID,
                            "entry_name": "Team",
                            "waiver_pick": 1,
                        }
                    ],
                },
                f"league/{LEAGUE_ID}/element-status": {
                    "element_status": [{"element": 1, "owner": TEAM_ID, "status": "o"}]
                },
                f"draft/league/{LEAGUE_ID}/transactions": {"transactions": []},
                f"entry/{TEAM_ID}/event/2": {
                    "picks": [{"element": 1, "position": 1}]
                },
                "element-summary/1": {
                    "fixtures": [
                        {"id": 4, "event": 3, "kickoff_time": "2026-10-01T12:00:00Z"}
                    ]
                },
        }

        class FakeApi:
                def get(self, endpoint, cache_ttl):
                    return FetchResult(
                        endpoint,
                        payloads[endpoint],
                        "2026-01-01T00:00:00+00:00",
                        False,
                    )

        pipeline = Pipeline(api_client=FakeApi(), sleep=Mock())
        report = pipeline.sync()

        self.assertEqual(report["outcome"], "success")
        self.assertEqual(report["record_counts"]["player"], 1)
        self.assertEqual(report["record_counts"]["squad_pick"], 1)
        self.assertEqual(report["record_counts"]["player_fixture"], 1)
        self.assertEqual(report["record_counts"]["fixture"], 1)
        self.assertEqual(len(pipeline.snapshots), 7)

    def test_database_is_hard_isolated(self):
        self.assertEqual(DATABASE_NAME, "fpl_draft")
        schema = Path(__file__).parents[1] / "fpl_draft" / "schema.sql"
        sql = schema.read_text(encoding="utf-8").lower()
        self.assertIn("fpl_draft_current", sql)
        self.assertIn("fpl_draft_snapshots", sql)
        self.assertIn("fpl_draft_sync_runs", sql)
        self.assertNotIn("spurs", sql)
        self.assertNotIn("drop table", sql)

    def test_database_connection_ignores_spurs_settings(self):
        from fpl_draft.db import connect

        fake_mysql = Mock()
        connection = Mock()
        cursor = Mock()
        cursor.__enter__ = Mock(return_value=cursor)
        cursor.__exit__ = Mock(return_value=False)
        cursor.fetchone.return_value = (DATABASE_NAME,)
        connection.cursor.return_value = cursor
        fake_mysql.connect.return_value = connection
        environment = {
            "FPL_DB_HOST": "db.example.invalid",
            "FPL_DB_PORT": "4000",
            "FPL_DB_USER": "fpl_test",
            "FPL_DB_PASSWORD": "test-only-not-secret",
            "DB_NAME": "spurs",
        }
        with (
            patch.dict(os.environ, environment),
            patch.dict(sys.modules, {"pymysql": fake_mysql}),
        ):
            connect()

        self.assertEqual(
            fake_mysql.connect.call_args.kwargs["database"], "fpl_draft"
        )

    def test_dry_run_does_not_connect_to_database(self):
        from fpl_draft import __main__ as cli

        pipeline = Mock()
        pipeline.sync.return_value = {
            "run_id": "test",
            "started_at": "2026-01-01T00:00:00+00:00",
            "completed_at": "2026-01-01T00:00:01+00:00",
            "outcome": "success",
        }
        with (
            patch.object(cli, "Pipeline", return_value=pipeline),
            patch.object(cli, "connect") as connect,
            patch.object(sys, "argv", ["fpl_draft", "--dry-run"]),
            patch("builtins.print"),
        ):
            cli.main()
        connect.assert_not_called()


if __name__ == "__main__":
    unittest.main()
