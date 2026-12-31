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


def season_chips(player):
    """One small chip per season for the depth table: the season, the score and a hover note.

    Seasons go oldest to newest. A season split across two clubs keeps a chip for each club
    rather than being averaged, so the table never shows a number the review didn't calculate.
    """
    chips = []
    for label in SEASONS:
        for season in player["seasons"]:
            if season["season"] == label:
                score = season["score"]
                chips.append({
                    "short": label[2:],  # "24/25"
                    "score": score,
                    "title": f"{label}, {season['club']}: {score if score is not None else 'not enough data'} ({season['minutes']} min)",
                })
    return chips


# Freely licensed player photos, downloaded and credited by scripts/fetch_player_photos.cjs.
PLAYER_PHOTOS_PATH = Path(__file__).resolve().parent / "data" / "player_photos.json"


def load_player_photos():
    return json.loads(PLAYER_PHOTOS_PATH.read_text(encoding="utf-8"))


# The squad directory groups the review's eight positions into the four lines of a team.
GROUPS = [("GK", "Goalkeepers"), ("DEF", "Defenders"), ("MID", "Midfielders"), ("ATT", "Attackers")]
GROUP_OF = {"GK": "GK", "LB": "DEF", "CB": "DEF", "RB": "DEF", "CM": "MID", "AM": "MID", "W": "ATT", "ST": "ATT"}
# Players the review couldn't place are listed with a broad position only.
LISTED_GROUP = {"Keeper": "GK", "Goalkeeper": "GK", "Defender": "DEF", "Midfielder": "MID", "Forward": "ATT"}
# FPL availability codes: a = available; anything else is shown as a short label.
AVAILABILITY = {"d": "Doubtful", "i": "Injured", "s": "Suspended", "u": "Unavailable", "n": "Unavailable"}


def nation_of(player):
    # The 2026/27 rows have no nationality, so it comes from his own 2024/25 or 2025/26 row,
    # saved next to that row's sourceKey by the squad build script (never matched by name).
    return next((season["nation"] for season in player["seasons"] if season.get("nation")), "")


def initials(name):
    return "".join(part[0] for part in name.replace("-", " ").split()[:2]).upper()


# Surname particles that stay with the surname: "Micky van de Ven" -> "M. van de Ven".
PARTICLES = {"van", "de", "da", "dos", "der", "di", "del", "le", "la"}


def short_name(name):
    """A pitch label: first initial and surname. Display only; never used to match players."""
    parts = name.split()
    if len(parts) == 1:
        return name
    start = next((i for i, part in enumerate(parts[1:], 1) if part in PARTICLES), len(parts) - 1)
    return f"{parts[0][0]}. {' '.join(parts[start:])}"


def squad_directory(review, photos):
    """One card per squad player, grouped GK / DEF / MID / ATT, for the top of the squad page.

    A player listed at several positions keeps his main one (role "primary"), with the
    others shown as cover. Nothing here is new data: it regroups the squad review.
    """
    players = {}
    for position in review["positions"]:
        for player in position["players"]:
            card = players.setdefault(player["name"], {
                "name": player["name"], "short": short_name(player["name"]), "initials": initials(player["name"]), "photo": photos.get(player["name"]),
                "nation": nation_of(player), "age": player["age"], "share": player["share2627"], "minutes": player["minutes2627"],
                "availability": AVAILABILITY.get(player["status"]), "news": player["news"],
                "profiles": player.get("profiles", []), "covers": [],
            })
            if player["role"] == "primary" and "group" not in card:
                card.update(group=GROUP_OF[position["key"]], position=position["label"], key=position["key"], rating=player["combined"])
            else:
                card["covers"].append(position["key"])
    for card in players.values():
        if "group" not in card:  # only listed as cover: file him under the first position listed
            key = card["covers"].pop(0)
            label = next(position["label"] for position in review["positions"] if position["key"] == key)
            card.update(group=GROUP_OF[key], position=label, key=key, rating=None)
    for player in review["unassigned"]:
        players[player["name"]] = {
            "name": player["name"], "initials": initials(player["name"]), "photo": photos.get(player["name"]),
            "group": LISTED_GROUP.get(player["listed"], "MID"), "position": player["listed"], "key": "", "nation": "",
            "age": None, "share": 0, "minutes": 0, "rating": None, "availability": None, "news": "",
            "profiles": [], "covers": [], "unplaced": True,
        }
    return [
        {"key": key, "label": label, "players": sorted(
            (card for card in players.values() if card["group"] == key),
            key=lambda card: (-card["share"], card["name"]))}
        for key, label in GROUPS
    ]


# Age bands for the identity page's squad profile.
AGE_BANDS = [("Under 21", 0, 20), ("21–24", 21, 24), ("25–28", 25, 28), ("29 and over", 29, 99)]


def squad_composition(review):
    """The identity page's picture of the squad, worked out from the squad review.

    Shares are of the league minutes played by the squad's players this season, so a
    regular starter counts for more than an unused substitute.
    """
    groups = squad_directory(review, {})
    players = [card for group in groups for card in group["players"] if not card.get("unplaced")]
    total = sum(card["minutes"] for card in players) or 1
    aged = [card for card in players if card["age"] is not None and card["minutes"]]
    weighted_age = sum(card["age"] * card["minutes"] for card in aged) / (sum(card["minutes"] for card in aged) or 1)

    def band(label, low, high):
        members = [card for card in players if card["age"] is not None and low <= card["age"] <= high]
        return {"label": label, "players": len(members), "share": round(100 * sum(card["minutes"] for card in members) / total)}

    lines = [{"label": group["label"], "players": len([c for c in group["players"] if not c.get("unplaced")]),
              "share": round(100 * sum(card["minutes"] for card in group["players"]) / total)} for group in groups]
    return {
        "players": len(players),
        "weighted_age": round(weighted_age, 1),
        "ages": [band(*entry) for entry in AGE_BANDS],
        "lines": lines,
        "positions": [{"key": p["key"], "label": p["label"], "need": p["need"]} for p in review["positions"]],
        "high": len([p for p in review["positions"] if p["need"] == "High"]),
    }


def data_priorities(review):
    """What the squad review's fixed rules point to, split into now and later.

    Now: positions where the quality or backup rule fired. Later: positions where the age
    rule fired (succession). These are the rules' findings, not club statements.
    """
    now, later = [], []
    for position in review["positions"]:
        codes = {flag["code"] for flag in position["flags"]}
        entry = {"key": position["key"], "label": position["label"], "need": position["need"], "verdict": position["report"]["verdict"]}
        if codes & {"quality", "backup"}:
            now.append(entry)
        if "age" in codes:
            later.append({**entry, "reason": next(flag["text"] for flag in position["flags"] if flag["code"] == "age")})
    return {"now": now, "later": later}


# The pitch used by the squad depth chart and the identity tactics board: a 4-2-3-1, listed
# from the goalkeeper up. Each spot: (CSS spot name, squad review position, playing-style role).
# The review has one group each for centre-backs, central midfielders and wingers, so those
# groups fill two spots: the 1st, 3rd, 5th most-used on one, the 2nd, 4th on the other.
# That's an order of minutes, not a claim about which side anyone plays.
FORMATION = [
    ("gk", "GK", "GK"),
    ("lb", "LB", "FB"), ("lcb", "CB", "CB"), ("rcb", "CB", "CB"), ("rb", "RB", "FB"),
    ("lcm", "CM", "DM"), ("rcm", "CM", "CM"),
    ("lw", "W", "W"), ("am", "AM", "AM"), ("rw", "W", "W"),
    ("st", "ST", "ST"),
]


def depth_chart(directory):
    """The pitch spots with every rated player at his main position, most minutes first."""
    by_key = {}
    for group in directory:
        for card in group["players"]:
            if not card.get("unplaced"):
                by_key.setdefault(card["key"], []).append(card)
    spots = []
    for spot, key, role in FORMATION:
        players = by_key.get(key, [])
        shared = [s for s, k, _ in FORMATION if k == key]  # the spots this position fills
        spots.append({"spot": spot, "key": key, "role": role,
                      "players": players[shared.index(spot)::len(shared)]})
    return spots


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
            player["chips"] = season_chips(player)
            # The seasons whose full profile can be opened, newest first; each points at
            # its exact data row (sourceKey), so no player is ever matched by name.
            player["profiles"] = [
                {"label": f"{season['season']} · {season['club']}", "key": season["sourceKey"]}
                for season in sorted(player["seasons"], key=lambda s: SEASONS.index(s["season"]), reverse=True)
            ]
    directory = squad_directory(review, load_player_photos())
    return render_template(
        "squad.html",
        squad=review,
        my_take=load_my_take(),
        by_key={position["key"]: position for position in review["positions"]},
        coverage=coverage_matrix(review),
        directory=directory,
        depth=depth_chart(directory),
    )


@app.route("/discovery")
def discovery():
    return render_template("discovery.html")


def photos_by_row(review, photos):
    """Photo for each exact data row (sourceKey) of a squad player, for the notes page.

    The squad review records the exact rows behind each player, so a note's photo is found
    by its row key, never by matching names.
    """
    index = {}
    for position in review["positions"]:
        for player in position["players"]:
            photo = photos.get(player["name"])
            if photo:
                for season in player["seasons"]:
                    index[season["sourceKey"]] = photo["file"]
    return index


@app.route("/investigations")
def investigations():
    return render_template("investigations.html", photo_index=photos_by_row(load_squad_review(), load_player_photos()))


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
    review = load_squad_review()
    board = depth_chart(squad_directory(review, load_player_photos()))
    return render_template("identity.html", style=style, squad=review, board=board,
                           composition=squad_composition(review), priorities=data_priorities(review))


@app.route("/about")
def about():
    return render_template("about.html", player_photos=load_player_photos())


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
