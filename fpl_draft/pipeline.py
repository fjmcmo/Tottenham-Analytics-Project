import time
import uuid
from datetime import datetime, timezone

from fpl_draft.api import ApiClient, ApiError, ApiNotFound, endpoint_for_player
from fpl_draft.config import LEAGUE_ID, TEAM_ID


BOOTSTRAP_TTL = 3600
LEAGUE_TTL = 900
SQUAD_TTL = 21600
PLAYER_DETAIL_TTL = 43200
TRANSACTION_TTL = 900


class ResponseShapeError(ValueError):
    """An endpoint returned JSON that does not match the expected structure."""


class Pipeline:
    def __init__(self, api_client=None, sleep=time.sleep):
        self.api = api_client or ApiClient()
        self.sleep = sleep
        self.endpoint_results = {}
        self.missing_fields = {}
        self.null_fields = {}
        self.rows = {}
        self.snapshots = []

    def sync(self):
        started_at = datetime.now(timezone.utc).isoformat()
        self._fetch_core("bootstrap-static", BOOTSTRAP_TTL, self._bootstrap)
        self._fetch_core(f"entry/{TEAM_ID}/public", LEAGUE_TTL, self._public_entry)
        self._fetch_core(f"league/{LEAGUE_ID}/details", LEAGUE_TTL, self._league)
        self._fetch_core(
            f"league/{LEAGUE_ID}/element-status", LEAGUE_TTL, self._ownership
        )
        self._fetch_core(
            f"draft/league/{LEAGUE_ID}/transactions",
            TRANSACTION_TTL,
            self._transactions,
        )

        event_id = self._current_event_id()
        manager_ids = sorted(self._get_manager_entry_ids())
        if event_id is not None:
            for entry_id in manager_ids:
                endpoint = f"entry/{entry_id}/event/{event_id}"
                self._fetch_optional(
                    endpoint,
                    SQUAD_TTL,
                    lambda result, entry_id=entry_id: self._squad(
                        result, entry_id, event_id
                    ),
                )

        player_ids = sorted(self._squad_player_ids())
        for player_id in player_ids:
            endpoint = endpoint_for_player(player_id)
            self._fetch_optional(
                endpoint,
                PLAYER_DETAIL_TTL,
                lambda result, player_id=player_id: self._player_detail(
                    result, player_id
                ),
            )

        completed_at = datetime.now(timezone.utc).isoformat()
        outcomes = [result["status"] for result in self.endpoint_results.values()]
        failures = any(status == "failed" for status in outcomes)
        unavailable = any(status == "unavailable_404" for status in outcomes)
        outcome = "partial" if failures or unavailable else "success"
        if not self.rows:
            outcome = "failed"

        return {
            "run_id": str(uuid.uuid4()),
            "team_id": TEAM_ID,
            "league_id": LEAGUE_ID,
            "started_at": started_at,
            "completed_at": completed_at,
            "outcome": outcome,
            "endpoint_results": self.endpoint_results,
            "record_counts": self._record_counts(),
            "missing_fields": self.missing_fields,
            "null_fields": self.null_fields,
            "limitations": self._limitations(),
        }

    def _fetch_core(self, endpoint, ttl, consumer):
        self._fetch(endpoint, ttl, consumer)

    def _fetch_optional(self, endpoint, ttl, consumer):
        self._fetch(endpoint, ttl, consumer)

    def _fetch(self, endpoint, ttl, consumer):
        try:
            result = self.api.get(endpoint, cache_ttl=ttl)
            consumer(result)
            self.endpoint_results[endpoint] = {
                "status": "cached" if result.from_cache else "fetched",
                "fetched_at": result.fetched_at,
                "record_count": self.endpoint_results.get(endpoint, {}).get(
                    "record_count", 0
                ),
            }
            if not result.from_cache:
                self.snapshots.append(
                    {
                        "endpoint": endpoint,
                        "fetched_at": result.fetched_at,
                        "payload": result.payload,
                    }
                )
        except ApiNotFound as error:
            self.endpoint_results[endpoint] = {
                "status": "unavailable_404",
                "error": str(error),
                "record_count": 0,
                "fetched_at": error.fetched_at,
                "from_cache": error.from_cache,
            }
        except (ApiError, ResponseShapeError, TypeError, ValueError) as error:
            self.endpoint_results[endpoint] = {
                "status": "failed",
                "error": str(error),
                "record_count": 0,
            }

    def _bootstrap(self, result):
        payload = self._object(result.payload, result.endpoint)
        elements = self._list(payload.get("elements"), "elements", result.endpoint)
        event_data = payload.get("events")
        current_event_id = None
        next_event_id = None
        if isinstance(event_data, dict):
            events = self._list(
                event_data.get("data"), "events.data", result.endpoint
            )
            current_event_id = event_data.get("current")
            next_event_id = event_data.get("next")
        elif isinstance(event_data, list):
            events = event_data
        else:
            raise ResponseShapeError(
                f"{result.endpoint}: events must be an object or list"
            )
        self.endpoint_results.setdefault(result.endpoint, {})["record_count"] = len(
            elements
        )
        self._note_missing(result.endpoint, payload, ("elements", "events"))
        self._bootstrap_events = events
        self._bootstrap_current_event = current_event_id
        self._bootstrap_next_event = next_event_id
        for player in elements:
            if not self._has_id(player, "id", result.endpoint):
                continue
            player_id = player["id"]
            self._note_missing(
                result.endpoint,
                player,
                (
                    "web_name",
                    "status",
                    "news",
                    "chance_of_playing_next_round",
                    "total_points",
                ),
            )
            self._add("player", player_id, player, result.fetched_at)

        fixtures_by_event = payload.get("fixtures")
        if isinstance(fixtures_by_event, list):
            fixtures = fixtures_by_event
        elif isinstance(fixtures_by_event, dict):
            fixtures = [
                fixture
                for event_fixtures in fixtures_by_event.values()
                if isinstance(event_fixtures, list)
                for fixture in event_fixtures
            ]
        else:
            fixtures = []
            self._note_missing(
                result.endpoint, payload, ("fixtures",)
            )
        for fixture in fixtures:
            if not isinstance(fixture, dict) or not self._has_id(
                fixture, "id", result.endpoint
            ):
                continue
            fixture_id = fixture["id"]
            self._note_missing(
                result.endpoint,
                fixture,
                ("id", "event", "kickoff_time"),
            )
            self._add("fixture", fixture_id, fixture, result.fetched_at)

    def _public_entry(self, result):
        payload = self._object(result.payload, result.endpoint)
        entry = self._object(payload.get("entry"), result.endpoint, "entry")
        if entry.get("id") != TEAM_ID:
            raise ResponseShapeError(
                f"{result.endpoint}: returned entry ID does not match {TEAM_ID}"
            )
        leagues = payload.get("league_set")
        if leagues is None:
            leagues = entry.get("league_set")
        if not isinstance(leagues, list):
            raise ResponseShapeError(f"{result.endpoint}: missing league_set list")
        if LEAGUE_ID not in leagues:
            raise ResponseShapeError(
                f"{result.endpoint}: expected league {LEAGUE_ID} not listed"
            )
        self.endpoint_results.setdefault(result.endpoint, {})["record_count"] = 1
        self._note_missing(
            result.endpoint,
            entry,
            ("id", "name", "league_set"),
        )
        self._add("team_entry", TEAM_ID, entry, result.fetched_at)

    def _league(self, result):
        payload = self._object(result.payload, result.endpoint)
        league = self._object(payload.get("league"), result.endpoint, "league")
        if league.get("id") != LEAGUE_ID:
            raise ResponseShapeError(
                f"{result.endpoint}: returned league ID does not match {LEAGUE_ID}"
            )
        entries = self._list(payload.get("league_entries"), "league_entries", result.endpoint)
        self.endpoint_results.setdefault(result.endpoint, {})["record_count"] = len(entries)
        self._note_missing(result.endpoint, league, ("id", "name"))
        self._add("league", LEAGUE_ID, league, result.fetched_at)
        valid_manager_ids = set()
        for manager in entries:
            if not isinstance(manager, dict) or not self._has_id(
                manager, "entry_id", result.endpoint
            ):
                continue
            entry_id = manager["entry_id"]
            valid_manager_ids.add(entry_id)
            self._note_missing(
                result.endpoint,
                manager,
                ("entry_id", "entry_name", "waiver_pick"),
            )
            self._add("manager", f"{LEAGUE_ID}:{entry_id}", manager, result.fetched_at)
        self._manager_entry_id_set = valid_manager_ids
        if TEAM_ID not in valid_manager_ids:
            raise ResponseShapeError(
                f"{result.endpoint}: team {TEAM_ID} is not a league manager"
            )

    def _ownership(self, result):
        payload = self._object(result.payload, result.endpoint)
        statuses = self._list(payload.get("element_status"), "element_status", result.endpoint)
        self.endpoint_results.setdefault(result.endpoint, {})["record_count"] = len(statuses)
        for status in statuses:
            if not isinstance(status, dict) or not self._has_id(
                status, "element", result.endpoint
            ):
                continue
            element_id = status["element"]
            self._note_missing(
                result.endpoint,
                status,
                ("element", "owner", "status"),
            )
            self._add(
                "ownership",
                f"{LEAGUE_ID}:{element_id}",
                status,
                result.fetched_at,
            )

    def _transactions(self, result):
        payload = self._object(result.payload, result.endpoint)
        transactions = self._list(payload.get("transactions"), "transactions", result.endpoint)
        self.endpoint_results.setdefault(result.endpoint, {})["record_count"] = len(transactions)
        for transaction in transactions:
            if not isinstance(transaction, dict) or not self._has_id(
                transaction, "id", result.endpoint
            ):
                continue
            transaction_id = transaction["id"]
            self._note_missing(
                result.endpoint,
                transaction,
                ("id", "entry", "event", "kind", "result"),
            )
            self._add("transaction", transaction_id, transaction, result.fetched_at)

    def _squad(self, result, entry_id, event_id):
        payload = self._object(result.payload, result.endpoint)
        picks = self._list(payload.get("picks"), "picks", result.endpoint)
        self.endpoint_results.setdefault(result.endpoint, {})["record_count"] = len(picks)
        for pick in picks:
            if not isinstance(pick, dict) or not self._has_id(
                pick, "element", result.endpoint
            ):
                continue
            element_id = pick["element"]
            self._note_missing(
                result.endpoint,
                pick,
                ("element", "position"),
            )
            self._add(
                "squad_pick",
                f"{LEAGUE_ID}:{entry_id}:{event_id}:{element_id}",
                {
                    "league_id": LEAGUE_ID,
                    "entry_id": entry_id,
                    "event_id": event_id,
                    **pick,
                },
                result.fetched_at,
            )

    def _player_detail(self, result, player_id):
        payload = self._object(result.payload, result.endpoint)
        fixtures = self._list(payload.get("fixtures"), "fixtures", result.endpoint)
        self.endpoint_results.setdefault(result.endpoint, {})["record_count"] = len(fixtures)
        self._note_missing(result.endpoint, payload, ("fixtures",))
        for fixture in fixtures:
            if not isinstance(fixture, dict) or not self._has_id(
                fixture, "id", result.endpoint
            ):
                continue
            fixture_id = fixture["id"]
            self._note_missing(
                result.endpoint,
                fixture,
                ("id", "event", "kickoff_time"),
            )
            self._add(
                "player_fixture",
                f"{player_id}:{fixture_id}",
                fixture,
                result.fetched_at,
            )

    def _current_event_id(self):
        current = getattr(self, "_bootstrap_current_event", None)
        if isinstance(current, int):
            return current
        next_event = getattr(self, "_bootstrap_next_event", None)
        if isinstance(next_event, int):
            return next_event
        for event in getattr(self, "_bootstrap_events", []):
            if isinstance(event, dict) and event.get("is_current") is True:
                return event.get("id")
        for event in getattr(self, "_bootstrap_events", []):
            if isinstance(event, dict) and event.get("is_next") is True:
                return event.get("id")
        return None

    def _get_manager_entry_ids(self):
        return getattr(self, "_manager_entry_id_set", set())

    def _squad_player_ids(self):
        return {
            row["payload"]["element"]
            for row in self.rows.values()
            if row["entity_type"] == "squad_pick"
        }

    def _record_counts(self):
        counts = {}
        for row in self.rows.values():
            entity_type = row["entity_type"]
            counts[entity_type] = counts.get(entity_type, 0) + 1
        return counts

    def _limitations(self):
        limitations = [
            "Squads are fetched for the current gameweek, or the next gameweek if no current gameweek is marked.",
            "Player fixture details are fetched for players found in available manager squads, not the entire player pool.",
            "Unpublished gameweeks may return HTTP 404 and are reported as unavailable.",
            "API availability, undocumented response fields, and rate limits can change.",
            "No authenticated endpoints or account-changing operations are used.",
        ]
        if not getattr(self, "_bootstrap_events", None):
            limitations.append("No usable gameweek list was returned by bootstrap-static.")
        return limitations

    @staticmethod
    def _object(value, endpoint, name="response"):
        if not isinstance(value, dict):
            raise ResponseShapeError(f"{endpoint}: {name} must be an object")
        return value

    @staticmethod
    def _list(value, name, endpoint):
        if not isinstance(value, list):
            raise ResponseShapeError(f"{endpoint}: {name} must be a list")
        return value

    def _has_id(self, record, key, endpoint):
        if key not in record or not isinstance(record[key], int):
            self._note_missing(endpoint, record, (key,))
            return False
        return True

    def _note_missing(self, endpoint, record, fields):
        missing = [field for field in fields if field not in record]
        null = [field for field in fields if field in record and record[field] is None]
        if missing:
            endpoint_missing = self.missing_fields.setdefault(endpoint, {})
            for field in missing:
                endpoint_missing[field] = endpoint_missing.get(field, 0) + 1
        if null:
            endpoint_nulls = self.null_fields.setdefault(endpoint, {})
            for field in null:
                endpoint_nulls[field] = endpoint_nulls.get(field, 0) + 1

    def _add(self, entity_type, entity_key, payload, fetched_at):
        self.rows[(entity_type, str(entity_key))] = {
            "entity_type": entity_type,
            "entity_key": str(entity_key),
            "payload": payload,
            "fetched_at": fetched_at,
        }
