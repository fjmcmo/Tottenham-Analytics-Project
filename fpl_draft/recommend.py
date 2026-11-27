import argparse
import json
from pathlib import Path

from fpl_draft.config import CACHE_DIR
from fpl_draft.decision_report import (
    DecisionReportError,
    generate_decision_report,
    load_shortlist_ids,
    refresh_shortlist,
    validate_refresh_shortlist,
)
from fpl_draft.recommendations import RecommendationDataError


DEFAULT_REPORT = Path(__file__).with_name("weekly-decision-report.json")


def main():
    parser = argparse.ArgumentParser(
        description=(
            "Generate a cache-only weekly FPL Draft decision report. "
            "Network refreshes require an explicit shortlist."
        )
    )
    parser.add_argument(
        "--report",
        type=Path,
        default=DEFAULT_REPORT,
        help=f"Write the concise weekly report here (default: {DEFAULT_REPORT}).",
    )
    parser.add_argument(
        "--cache-dir",
        type=Path,
        default=CACHE_DIR,
        help="Read cached public API responses from this directory.",
    )
    parser.add_argument(
        "--refresh-shortlist",
        type=Path,
        help=(
            "Explicitly refresh only the 20-40 eligible player IDs in this JSON "
            "file before generating the report. Omit for cache-only execution."
        ),
    )
    args = parser.parse_args()
    try:
        refresh_results = None
        if args.refresh_shortlist is not None:
            player_ids = load_shortlist_ids(args.refresh_shortlist)
            validate_refresh_shortlist(args.cache_dir, player_ids)
            refresh_results = refresh_shortlist(player_ids, args.cache_dir)
        report = generate_decision_report(
            args.cache_dir,
            refresh_results=refresh_results,
            candidate_ids=player_ids if refresh_results is not None else None,
        )
    except (DecisionReportError, RecommendationDataError) as error:
        parser.exit(1, f"Cannot generate weekly decision report: {error}\n")

    rendered = json.dumps(report, ensure_ascii=False, indent=2)
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(rendered + "\n", encoding="utf-8")
    print(
        json.dumps(
            {
                "report_path": str(args.report.resolve()),
                "gameweek": report["gameweek"],
                "shortlist_count": report["shortlist_count"],
                "top_three_decisions": [
                    {
                        "add": move["add"]["name"],
                        "drop": move["drop"]["name"],
                        "heuristic_score_gain": move["heuristic_score_gain"],
                        "confidence": move["confidence"],
                    }
                    for move in report["top_three_add_drop_decisions"]
                ],
                "lineup_recommendation": report["lineup_recommendation"],
                "refresh": report["refresh"],
                "data_freshness": report["data_freshness"],
            },
            ensure_ascii=False,
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
