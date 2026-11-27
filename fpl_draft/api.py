import hashlib
import json
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

from fpl_draft.config import API_BASE_URL, CACHE_DIR


class ApiError(RuntimeError):
    """An API response was unavailable or invalid."""


class ApiNotFound(ApiError):
    """The API does not currently publish the requested resource."""

    def __init__(self, message, fetched_at=None, from_cache=False):
        super().__init__(message)
        self.fetched_at = fetched_at
        self.from_cache = from_cache


@dataclass(frozen=True)
class FetchResult:
    endpoint: str
    payload: object
    fetched_at: str
    from_cache: bool


class ApiClient:
    def __init__(
        self,
        cache_dir: Path = CACHE_DIR,
        timeout: float = 15,
        retries: int = 2,
        min_request_interval: float = 0.25,
        opener=urlopen,
        sleep=time.sleep,
    ):
        self.cache_dir = Path(cache_dir)
        self.timeout = timeout
        self.retries = retries
        self.min_request_interval = min_request_interval
        self.opener = opener
        self.sleep = sleep
        self._last_request_at = 0.0

    def get(self, endpoint: str, cache_ttl: int) -> FetchResult:
        endpoint = endpoint.lstrip("/")
        cache_path = self._cache_path(endpoint)
        cached = self._read_cache(cache_path, cache_ttl)
        if cached is not None:
            payload, fetched_at, status = cached
            if status == 404:
                raise ApiNotFound(
                    f"Not published (cached HTTP 404): {endpoint}",
                    fetched_at=fetched_at,
                    from_cache=True,
                )
            return FetchResult(endpoint, payload, fetched_at, True)

        url = f"{API_BASE_URL}/{endpoint}"
        request = Request(
            url,
            headers={
                "Accept": "application/json",
                "User-Agent": "FPL-Draft-Analytics/1.0 (read-only)",
            },
        )
        last_error = None
        for attempt in range(self.retries + 1):
            self._wait_for_request_interval()
            try:
                with self.opener(request, timeout=self.timeout) as response:
                    body = response.read()
                try:
                    payload = json.loads(body)
                except (UnicodeDecodeError, json.JSONDecodeError) as error:
                    raise ApiError(f"Malformed JSON from {endpoint}") from error
                fetched_at = datetime.now(timezone.utc).isoformat()
                self._write_cache(cache_path, payload, fetched_at, status=200)
                return FetchResult(endpoint, payload, fetched_at, False)
            except HTTPError as error:
                if error.code == 404:
                    fetched_at = datetime.now(timezone.utc).isoformat()
                    self._write_cache(
                        cache_path,
                        {"error": "not found"},
                        fetched_at,
                        status=404,
                    )
                    raise ApiNotFound(
                        f"Not published (HTTP 404): {endpoint}",
                        fetched_at=fetched_at,
                    ) from error
                if error.code == 429 or 500 <= error.code <= 599:
                    last_error = error
                    if attempt < self.retries:
                        delay = self._retry_delay(error, attempt)
                        self.sleep(delay)
                        continue
                raise ApiError(
                    f"HTTP {error.code} while fetching {endpoint}"
                ) from error
            except (URLError, TimeoutError, OSError) as error:
                last_error = error
                if attempt < self.retries:
                    self.sleep(0.5 * (2**attempt))
                    continue
                break
        raise ApiError(f"Request failed for {endpoint}: {last_error}") from last_error

    def _wait_for_request_interval(self):
        now = time.monotonic()
        wait = self.min_request_interval - (now - self._last_request_at)
        if wait > 0:
            self.sleep(wait)
        self._last_request_at = time.monotonic()

    @staticmethod
    def _retry_delay(error: HTTPError, attempt: int) -> float:
        retry_after = error.headers.get("Retry-After") if error.headers else None
        if retry_after:
            try:
                return min(30.0, max(0.0, float(retry_after)))
            except ValueError:
                try:
                    retry_at = parsedate_to_datetime(retry_after)
                    return min(
                        30.0,
                        max(
                            0.0,
                            (retry_at - datetime.now(timezone.utc)).total_seconds(),
                        ),
                    )
                except (TypeError, ValueError):
                    pass
        return 0.5 * (2**attempt)

    def _cache_path(self, endpoint: str) -> Path:
        key = hashlib.sha256(endpoint.encode("utf-8")).hexdigest()
        return self.cache_dir / f"{key}.json"

    @staticmethod
    def _read_cache(cache_path: Path, cache_ttl: int):
        try:
            envelope = json.loads(cache_path.read_text(encoding="utf-8"))
            fetched_at = datetime.fromisoformat(envelope["fetched_at"])
            age = (datetime.now(timezone.utc) - fetched_at).total_seconds()
            if age < 0 or age > cache_ttl:
                return None
            return (
                envelope["payload"],
                envelope["fetched_at"],
                envelope.get("status", 200),
            )
        except (OSError, KeyError, TypeError, ValueError, json.JSONDecodeError):
            return None

    def _write_cache(self, cache_path: Path, payload, fetched_at: str, status: int):
        cache_path.parent.mkdir(parents=True, exist_ok=True)
        temporary_path = cache_path.with_suffix(".tmp")
        temporary_path.write_text(
            json.dumps(
                {"fetched_at": fetched_at, "payload": payload, "status": status},
                ensure_ascii=False,
                separators=(",", ":"),
            ),
            encoding="utf-8",
        )
        temporary_path.replace(cache_path)


def endpoint_for_player(player_id: int) -> str:
    return f"element-summary/{quote(str(player_id), safe='')}"
