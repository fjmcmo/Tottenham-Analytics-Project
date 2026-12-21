import json
from pathlib import Path

from flask import Flask, abort, redirect, render_template, request, url_for

from app.scouting import (
    PLAYER_STATS_PATH,
    ROLE_PROFILES,
    attach_dashboard_fields,
    evaluate_player_for_role,
    is_local_scouting_enabled,
    load_scouting_players,
)
from app.squad_analysis import build_squad_analysis

app = Flask(__name__, static_folder="../public", static_url_path="")

# Built by scripts/build_squad_2026_27.cjs from the 2026/27 match data and past seasons.
SQUAD_REVIEW_PATH = Path(__file__).resolve().parent / "data" / "squad_2026_27.json"


def load_squad_review():
    return json.loads(SQUAD_REVIEW_PATH.read_text(encoding="utf-8"))


# Positions from back to front, used for the pitch map and the coverage matrix.
PITCH_ORDER = ["GK", "LB", "CB", "RB", "CM", "AM", "W", "ST"]
SEASONS = ["2024/25", "2025/26", "2026/27"]


def coverage_matrix(squad):
    """Every player the review rates, with his combined percentile at each position he's listed for."""
    positions = {position["key"]: position for position in squad["positions"]}
    rows = {}
    for key in PITCH_ORDER:
        for player in positions[key]["players"]:
            row = rows.setdefault(player["name"], {"name": player["name"], "cells": {}})
            row["cells"][key] = {"score": player["combined"], "cover": player["role"] == "cover"}
    return {"columns": [positions[key] for key in PITCH_ORDER], "rows": list(rows.values())}


def season_trend(player):
    """A player's per-season percentiles as points for a small trend chart.

    A season split across two clubs keeps both points rather than being averaged, so the
    chart never shows a number the review didn't calculate. Lines only join seasons that
    have exactly one point each.
    """
    points, single = [], {}
    for index, label in enumerate(SEASONS):
        rows = [season for season in player["seasons"] if season["season"] == label and season["score"] is not None]
        for season in rows:
            point = {"x": index, "score": season["score"], "label": f"{label}, {season['club']}: {season['score']} ({season['minutes']} min)"}
            points.append(point)
            if len(rows) == 1:
                single[index] = point
    segments = [(single[i], single[i + 1]) for i in range(len(SEASONS) - 1) if i in single and i + 1 in single]
    return {"points": points, "segments": segments}


# The site author's own opinion, written by hand and always shown apart from the data.
MY_TAKE_PATH = Path(__file__).resolve().parent / "data" / "my_take.json"


def load_my_take():
    return json.loads(MY_TAKE_PATH.read_text(encoding="utf-8"))


@app.context_processor
def navigation():
    """One list of nav links for every page, so the menu can't drift between pages."""
    # In the order a recruitment department works: playing model, squad audit,
    # brief, search, shortlist, and finally the written-up report.
    links = [
        ("home", "Home"),
        ("identity", "Tottenham identity"),
        ("squad", "Squad"),
        ("cases", "Research cases"),
        ("discovery", "Player discovery"),
        ("investigations", "Shortlist"),
        ("reports", "Reports"),
        ("about", "About"),
    ]
    return {
        "nav_links": links,
        "next_step": NEXT_STEPS.get(request.endpoint),
        "local_data": is_local_scouting_enabled(),
    }


# The link at the bottom of each page that leads to the next step of the process.
NEXT_STEPS = {
    "home": ("identity", "Start with how Spurs want to play"),
    "identity": ("squad", "See how the current squad measures up"),
    "squad": ("cases", "Turn a gap into a research case"),
    "cases": ("discovery", "Search for players who fit the brief"),
    "discovery": ("investigations", "Review your shortlist"),
    "investigations": ("cases", "Add shortlisted players to a research case"),
}


@app.route("/")
def home():
    return render_template("index.html", squad=load_squad_review())


@app.route("/squad")
def squad():
    review = load_squad_review()
    for position in review["positions"]:
        for player in position["players"]:
            player["trend"] = season_trend(player)
            # The seasons whose full profile can be opened, newest first; each points at
            # its exact data row (sourceKey), so no player is ever matched by name.
            player["profiles"] = [
                {"label": f"{season['season']} · {season['club']}", "key": season["sourceKey"]}
                for season in sorted(player["seasons"], key=lambda s: SEASONS.index(s["season"]), reverse=True)
            ]
    return render_template(
        "squad.html",
        squad=review,
        my_take=load_my_take(),
        by_key={position["key"]: position for position in review["positions"]},
        coverage=coverage_matrix(review),
    )


@app.route("/discovery")
def discovery():
    return render_template("discovery.html")


@app.route("/investigations")
def investigations():
    return render_template("investigations.html")


@app.route("/cases")
def cases():
    return render_template("cases.html")


@app.route("/reports")
def reports():
    return render_template("reports.html")


# How De Zerbi likes to play, written by hand from the project's research notes.
PLAYING_STYLE_PATH = Path(__file__).resolve().parent / "data" / "playing_style.json"


@app.route("/identity")
def identity():
    style = json.loads(PLAYING_STYLE_PATH.read_text(encoding="utf-8"))
    return render_template("identity.html", style=style)


@app.route("/about")
def about():
    return render_template("about.html")


# Old static-page addresses, kept working so saved bookmarks and links still land somewhere.
OLD_PAGE_ADDRESSES = {
    "/scouting-data.html": "discovery",
    "/player-investigation.html": "investigations",
    "/recruitment-intelligence.html": "cases",
    "/recruitment-identity.html": "identity",
    "/recruitment-history": "identity",
    "/recruitment.html": "discovery",  # the old fictional demo
    "/demo": "discovery",
    "/tottenham-analysis.html": "home",
}
for old_path, endpoint in OLD_PAGE_ADDRESSES.items():
    app.add_url_rule(
        old_path,
        # Named after the old path, since two old addresses can lead to the same page.
        endpoint=f"old:{old_path}",
        # Default argument pins this loop's endpoint; the query string carries handoff IDs.
        view_func=lambda endpoint=endpoint: redirect(
            url_for(endpoint) + (f"?{request.query_string.decode()}" if request.query_string else ""),
            code=301,
        ),
    )


def _local_players_or_unavailable(*, include_supplemental=False):
    if not is_local_scouting_enabled():
        abort(404, description="local-only")
    try:
        if include_supplemental:
            players = load_scouting_players(include_supplemental=True)
        else:
            players = load_scouting_players()
        return attach_dashboard_fields(players), None
    except FileNotFoundError:
        return None, f"Local scouting file not found: {PLAYER_STATS_PATH}"


@app.errorhandler(404)
def not_found(error):
    local_only = getattr(error, "description", "") == "local-only"
    return render_template("not_found.html", local_only=local_only), 404


@app.route("/scouting")
def scouting():
    players, error = _local_players_or_unavailable(include_supplemental=True)
    if error:
        return render_template("scouting_unavailable.html", message=error), 503

    positions = ["All positions", "Goalkeeper", "Defence", "Midfield", "Forward"]
    position_counts = {
        position: sum(player["position_group"] == position for player in players)
        for position in positions[1:]
    }
    minutes_leaders = [
        player for player in players if player["minutes"] is not None
    ][:10]
    return render_template(
        "scouting.html",
        players=players,
        positions=positions,
        position_counts=position_counts,
        minutes_leaders=minutes_leaders,
        total_players=len(players),
        current_report_count=sum(player.get("current_report_available", True) for player in players),
    )


@app.route("/squad-analysis")
def squad_analysis():
    players, error = _local_players_or_unavailable(include_supplemental=True)
    if error:
        return render_template("scouting_unavailable.html", message=error), 503
    current_players = [player for player in players if player.get("current_report_available", True)]
    supplemental_players = [player for player in players if not player.get("current_report_available", True)]
    try:
        analysis = build_squad_analysis(current_players, supplemental_players=supplemental_players)
    except FileNotFoundError as error:
        missing_source = error.filename or str(error)
        return (
            render_template(
                "scouting_unavailable.html",
                message=f"Required local squad-analysis source file not found: {missing_source}",
            ),
            503,
        )
    return render_template("squad_analysis.html", **analysis)


@app.route("/scouting/players/<int:player_id>")
def player_profile(player_id: int):
    players, error = _local_players_or_unavailable(include_supplemental=True)
    if error:
        return render_template("scouting_unavailable.html", message=error), 503
    player = next((item for item in players if item["id"] == player_id), None)
    if player is None:
        abort(404)

    requested_role = request.args.get("role")
    if requested_role and requested_role not in ROLE_PROFILES:
        abort(400, description="Unknown scouting role.")
    selected_role = requested_role or player["preferred_role"]
    evaluation = (
        evaluate_player_for_role(player, selected_role)
        if selected_role
        else None
    )
    return render_template(
        "player_profile.html",
        player=player,
        roles=ROLE_PROFILES,
        evaluation=evaluation,
        selected_role=selected_role,
    )


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000)
