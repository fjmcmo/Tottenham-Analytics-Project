import argparse
import json
from pathlib import Path

from fpl_draft.db import apply_schema, connect, write_sync
from fpl_draft.pipeline import Pipeline


SCHEMA_PATH = Path(__file__).with_name("schema.sql")


def main():
    parser = argparse.ArgumentParser(
        description="Fetch public FPL Draft data; dry-run is the default."
    )
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument(
        "--write-db",
        action="store_true",
        help="Upsert fetched data to the isolated fpl_draft database.",
    )
    mode.add_argument(
        "--dry-run",
        action="store_true",
        help="Fetch and report data without connecting to TiDB (the default).",
    )
    parser.add_argument(
        "--apply-schema",
        action="store_true",
        help="Create the fpl_draft tables (requires --write-db).",
    )
    parser.add_argument(
        "--report",
        type=Path,
        help="Also write the data-quality report to this JSON file.",
    )
    args = parser.parse_args()
    if args.apply_schema and not args.write_db:
        parser.error("--apply-schema requires --write-db")

    pipeline = Pipeline()
    report = pipeline.sync()
    if args.write_db and report["outcome"] != "failed":
        connection = connect()
        try:
            if args.apply_schema:
                apply_schema(connection, SCHEMA_PATH)
            write_sync(
                connection,
                list(pipeline.rows.values()),
                pipeline.snapshots,
                report,
            )
        finally:
            connection.close()

    rendered = json.dumps(report, ensure_ascii=False, indent=2)
    print(rendered)
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(rendered + "\n", encoding="utf-8")
    if report["outcome"] == "failed":
        raise SystemExit(1)


if __name__ == "__main__":
    main()
