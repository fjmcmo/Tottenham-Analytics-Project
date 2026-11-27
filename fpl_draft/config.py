import os
from pathlib import Path


API_BASE_URL = "https://draft.premierleague.com/api"
TEAM_ID = 130273
LEAGUE_ID = 6395
DATABASE_NAME = "fpl_draft"
CACHE_DIR = Path(__file__).resolve().parent / ".cache"


def database_settings():
    required = ("FPL_DB_HOST", "FPL_DB_PORT", "FPL_DB_USER", "FPL_DB_PASSWORD")
    missing = [name for name in required if not os.getenv(name)]
    if missing:
        raise RuntimeError(
            "Missing FPL database environment variables: " + ", ".join(missing)
        )
    return {
        "host": os.environ["FPL_DB_HOST"],
        "port": int(os.environ["FPL_DB_PORT"]),
        "user": os.environ["FPL_DB_USER"],
        "password": os.environ["FPL_DB_PASSWORD"],
    }
