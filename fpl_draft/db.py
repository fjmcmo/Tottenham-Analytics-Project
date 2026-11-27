import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

from fpl_draft.config import DATABASE_NAME, database_settings


def connect():
    settings = database_settings()
    try:
        import pymysql
    except ImportError as error:
        raise RuntimeError(
            "Install PyMySQL in the chosen environment before enabling database writes."
        ) from error

    connection = pymysql.connect(
        **settings,
        database=DATABASE_NAME,
        charset="utf8mb4",
        autocommit=False,
        connect_timeout=10,
        ssl={"check_hostname": True},
    )
    with connection.cursor() as cursor:
        cursor.execute("SELECT DATABASE()")
        actual_database = cursor.fetchone()[0]
    if actual_database != DATABASE_NAME:
        connection.close()
        raise RuntimeError(
            f"Database safety check failed: connected to {actual_database!r}, "
            f"expected {DATABASE_NAME!r}."
        )
    return connection


def apply_schema(connection, schema_path: Path):
    sql = schema_path.read_text(encoding="utf-8")
    with connection.cursor() as cursor:
        for statement in sql.split(";"):
            statement = statement.strip()
            if statement:
                cursor.execute(statement)
    connection.commit()


def write_sync(connection, rows, snapshots, report):
    run_id = report["run_id"]
    with connection.cursor() as cursor:
        for row in rows:
            refreshed_at = datetime.fromisoformat(row["fetched_at"])
            if refreshed_at.tzinfo is not None:
                refreshed_at = refreshed_at.astimezone(timezone.utc).replace(tzinfo=None)
            cursor.execute(
                """
                INSERT INTO fpl_draft_current
                    (entity_type, entity_key, payload, refreshed_at)
                VALUES (%s, %s, %s, %s)
                ON DUPLICATE KEY UPDATE
                    payload = VALUES(payload),
                    refreshed_at = VALUES(refreshed_at)
                """,
                (
                    row["entity_type"],
                    row["entity_key"],
                    json.dumps(row["payload"], ensure_ascii=False),
                    refreshed_at,
                ),
            )

        for snapshot in snapshots:
            payload_text = json.dumps(snapshot["payload"], ensure_ascii=False)
            cursor.execute(
                """
                INSERT INTO fpl_draft_snapshots
                    (endpoint, fetched_at, payload_sha256, payload)
                VALUES (%s, %s, %s, %s)
                """,
                (
                    snapshot["endpoint"],
                    snapshot["fetched_at"].replace("T", " ")[:26],
                    hashlib.sha256(payload_text.encode("utf-8")).hexdigest(),
                    payload_text,
                ),
            )

        cursor.execute(
            """
            INSERT INTO fpl_draft_sync_runs
                (run_id, started_at, completed_at, outcome, report)
            VALUES (%s, %s, %s, %s, %s)
            """,
            (
                run_id,
                report["started_at"].replace("T", " ")[:26],
                report["completed_at"].replace("T", " ")[:26],
                report["outcome"],
                json.dumps(report, ensure_ascii=False),
            ),
        )
    connection.commit()
