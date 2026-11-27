#!/usr/bin/env python3
"""Extract user-supplied FotMob player reports into a local SQLite database."""

from __future__ import annotations

import argparse
import csv
import json
import re
import sqlite3
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path
from typing import Any

try:
    import pymupdf
    import pytesseract
    from PIL import Image, ImageOps
    from pytesseract import Output
except ImportError as exc:
    raise SystemExit(
        "Install the local PDF/OCR dependencies with: "
        "python -m pip install pymupdf pytesseract Pillow"
    ) from exc


PLAYER_REPORTS = [
    "Austin.pdf",
    "Bentancur.pdf",
    "Bergvall.pdf",
    "Davies.pdf",
    "Dubravka.pdf",
    "Fernandes.pdf",
    "Gallagher.pdf",
    "Gray.pdf",
    "Kudus.pdf",
    "Kinsky.pdf",
    "Kulusevski.pdf",
    "Maddison.pdf",
    "Marmoush.pdf",
    "Mudryk.pdf",
    "Odobert.pdf",
    "Robertson.pdf",
    "Savio.pdf",
    "Senesi.pdf",
    "Porro.pdf",
    "Richarlison.pdf",
    "Solanke.pdf",
    "Simons.pdf",
    "Tel.pdf",
    "Tonali.pdf",
    "Tosin.pdf",
    "Van de Ven.pdf",
    "Van Hecke.pdf",
    "Udogie.pdf",
    "Williams Barnett.pdf",
]

METRICS: dict[str, tuple[str, ...]] = {
    "minutes_played_detail": ("Minutes played",),
    "goals_detail": ("Goals",),
    "expected_goals": ("Expected goals (xG)",),
    "non_penalty_xg": ("Non-penalty xG",),
    "xg_on_target": ("xG on target (xGOT)",),
    "shots": ("Shots",),
    "shots_on_target": ("Shots on target",),
    "headed_shots": ("Headed shots",),
    "assists_detail": ("Assists",),
    "expected_assists": ("Expected assists (xA)",),
    "successful_passes": ("Successful passes",),
    "successful_passes_pct": ("Successful passes %",),
    "accurate_long_balls": ("Accurate long balls",),
    "accurate_long_balls_pct": ("Accurate long balls %",),
    "line_breaking_passes": ("Line-breaking passes",),
    "chances_created": ("Chances created",),
    "big_chances_created": ("Big chances created",),
    "successful_crosses": ("Successful crosses",),
    "successful_crosses_pct": ("Successful crosses %",),
    "successful_dribbles": ("Successful dribbles", "Successtul dribbles"),
    "successful_dribbles_pct": (
        "Successful dribbles %",
        "Successtul dribbles %",
    ),
    "duels_won": ("Duels won",),
    "duels_won_pct": ("Duels won %",),
    "aerial_duels_won": ("Aerial duels won",),
    "aerial_duels_won_pct": ("Aerial duels won %",),
    "touches": ("Touches",),
    "touches_in_opposition_box": ("Touches in opposition box",),
    "dispossessed": ("Dispossessed",),
    "fouls_won": ("Fouls won",),
    "defensive_contributions": ("Defensive contributions",),
    "tackles": ("Tackles",),
    "interceptions": ("Interceptions",),
    "blocked_shots": ("Blocked shots", "Shot blocks"),
    "fouls_committed": ("Fouls committed",),
    "recoveries": ("Recoveries",),
    "possession_won_final_third": ("Possession won final 3rd",),
    "dribbled_past": ("Dribbled past",),
    "clearances": ("Clearances",),
    "clean_sheets_detail": ("Clean sheets",),
    "goals_conceded_on_pitch": ("Goals conceded while on pitch",),
    "xg_against_on_pitch": ("xG against while on pitch",),
    "saves": ("Saves",),
    "save_percentage": ("Save percentage",),
    "goals_conceded_detail": ("Goals conceded",),
    "goals_prevented": ("Goals prevented",),
    "errors_led_to_goal": ("Error led to goal",),
    "acted_as_sweeper": ("Acted as sweeper",),
    "high_claims": ("High claim",),
    "penalty_saves": ("Penalty saves",),
    "yellow_cards_detail": ("Yellow cards",),
    "red_cards_detail": ("Red cards",),
    "top_speed": ("Top speed",),
    "distance_covered": ("Distance covered",),
    "running_distance": ("Running",),
    "sprinting_distance": ("Sprinting",),
    "number_of_sprints": ("Number of sprints",),
}

CSV_COLUMNS = [
    "fotmob_player_id",
    "player_name",
    "report_filename",
    "snapshot_at",
    "age_years",
    "preferred_foot",
    "primary_position",
    "secondary_positions",
    "season",
    "competition",
    "headline_goals",
    "headline_assists",
    "headline_clean_sheets",
    "headline_goals_conceded",
    "starts",
    "appearances",
    "headline_minutes",
    "fotmob_rating",
    "yellow_cards",
    "red_cards",
    "latest_match_date",
    *METRICS.keys(),
    "metric_extraction_notes",
]


def parse_int(value: str | None) -> int | None:
    if value is None:
        return None
    digits = value.replace(",", "").strip()
    if not digits:
        return None
    try:
        return int(digits)
    except ValueError:
        return None


def parse_float(value: str | None) -> float | None:
    if value is None:
        return None
    cleaned = value.replace(",", "").replace("%", "").strip()
    if not cleaned:
        return None
    try:
        return float(cleaned)
    except ValueError:
        return None


def ocr_pdf(path: Path, dpi_scale: float) -> list[str]:
    pages: list[str] = []
    with pymupdf.open(path) as document:
        for page in document:
            pixmap = page.get_pixmap(
                matrix=pymupdf.Matrix(dpi_scale, dpi_scale), alpha=False
            )
            image = Image.frombytes(
                "RGB", [pixmap.width, pixmap.height], pixmap.samples
            )
            pages.append(
                pytesseract.image_to_string(image, config="--psm 6").strip()
            )
    return pages


def extract_id_and_url(text: str) -> tuple[str | None, str | None]:
    match = re.search(
        r"(https?://(?:www\.)?fotmob\.com/players/\d+(?:/[^\s]+)?)", text
    )
    if not match:
        return None, None
    url = match.group(1).rstrip(".,)")
    id_match = re.search(r"/players/(\d+)", url)
    return (id_match.group(1) if id_match else None), url


def extract_profile(pages: list[str], filename: str) -> dict[str, Any]:
    full_text = "\n".join(pages)
    first_page = pages[0] if pages else ""
    first_line = next(
        (line.strip() for line in first_page.splitlines() if " - stats" in line),
        "",
    )
    player_name = first_line.split(" - stats", 1)[0].split(" PM ", 1)[-1].strip()
    player_id, player_url = extract_id_and_url(full_text)
    age_match = re.search(r"\b(\d{1,2}) years\b", first_page)
    foot_match = re.search(
        r"\b(Right|Left|Both[- ]footed)\s*\n[^\n]*Preferred foot",
        first_page,
        re.IGNORECASE,
    )
    snapshot_match = re.search(
        r"(\d{1,2}/\d{1,2}/\d{2}),\s*(\d{1,2}:\d{2}\s*[AP]M)",
        first_page,
        re.IGNORECASE,
    )
    snapshot_at = None
    if snapshot_match:
        snapshot_at = datetime.strptime(
            " ".join(snapshot_match.groups()), "%m/%d/%y %I:%M %p"
        ).isoformat(timespec="minutes")

    lines = [line.strip() for line in first_page.splitlines()]
    primary_position = None
    secondary_positions: list[str] = []
    try:
        primary_index = lines.index("Primary")
        for line in lines[primary_index + 1 :]:
            if line in {"Others", "Player traits", "Stats compared to other"}:
                break
            if line and not line.startswith("https://"):
                primary_position = line
                break
        if "Others" in lines:
            others_index = lines.index("Others")
            for line in lines[others_index + 1 :]:
                if line in {"Player traits", "Stats compared to other"}:
                    break
                if line and not line.startswith("https://"):
                    secondary_positions.append(line)
    except ValueError:
        pass

    return {
        "player_id": player_id,
        "player_name": player_name or Path(filename).stem,
        "player_url": player_url,
        "report_filename": filename,
        "snapshot_at": snapshot_at,
        "age_years": parse_int(age_match.group(1)) if age_match else None,
        "preferred_foot": foot_match.group(1).title() if foot_match else None,
        "primary_position": primary_position,
        "secondary_positions": "; ".join(secondary_positions) or None,
        "page_count": len(pages),
    }


def normalize_competition(value: str) -> str | None:
    normalized = re.sub(r"\s+", " ", value).strip().lower()
    if "premier league 2" in normalized:
        return "Premier League 2"
    if "premier league" in normalized:
        return "Premier League"
    return None


def extract_season(pages: list[str]) -> tuple[str | None, str | None, str]:
    full_text = "\n".join(pages)
    summary_match = re.search(
        r"In the\s+(20\d{2}/20\d{2})\s+(.+?)\s+season",
        full_text,
        re.IGNORECASE,
    )
    if summary_match:
        competition = normalize_competition(summary_match.group(2))
        if competition:
            return summary_match.group(1), competition, "About season statement"

    candidates: list[tuple[int, str, str]] = []
    for line in full_text.splitlines():
        season_match = re.search(r"\b(20\d{2}/20\d{2})\b", line)
        if not season_match:
            continue
        competition = normalize_competition(line)
        if competition:
            candidates.append(
                (
                    int(season_match.group(1)[:4]),
                    season_match.group(1),
                    competition,
                )
            )
    if not candidates:
        return None, None, "No Premier League season label found"
    _, season, competition = max(
        candidates,
        key=lambda item: (
            item[0],
            item[2] == "Premier League",
        ),
    )
    return season, competition, "Latest Premier League heading"


def read_kpi_cells(
    pdf_path: Path, tesseract_cmd: str | None, is_keeper: bool
) -> list[str] | None:
    if tesseract_cmd:
        pytesseract.pytesseract.tesseract_cmd = tesseract_cmd
    with pymupdf.open(pdf_path) as document:
        if len(document) < 2:
            return None
        pixmap = document[1].get_pixmap(
            matrix=pymupdf.Matrix(3, 3), alpha=False
        )
    image = Image.frombytes("RGB", [pixmap.width, pixmap.height], pixmap.samples)
    width, height = image.size
    data = pytesseract.image_to_data(
        image, config="--psm 6", output_type=Output.DICT
    )
    rows: list[list[tuple[str, int, int, int, int]]] = []
    for index, raw_word in enumerate(data["text"]):
        word = raw_word.lower().strip(",:")
        x = data["left"][index]
        y = data["top"][index]
        w = data["width"][index]
        h = data["height"][index]
        if not word or not image.height * 0.40 <= y <= image.height * 0.80:
            continue
        row = next(
            (row for row in rows if abs(row[0][2] - y) <= 12),
            None,
        )
        if row is None:
            rows.append([(word, x, y, w, h)])
        else:
            row.append((word, x, y, w, h))

    label_groups: list[list[tuple[str, int, int, int, int]]] = []
    for row in rows:
        row.sort(key=lambda word: word[1])
        group: list[tuple[str, int, int, int, int]] = []
        right_edge: int | None = None
        for word in row:
            if right_edge is not None and word[1] - right_edge > 80:
                if group:
                    label_groups.append(group)
                group = []
            group.append(word)
            right_edge = word[1] + word[3]
        if group:
            label_groups.append(group)

    def label_center(required_words: set[str]) -> tuple[int, int] | None:
        candidates = [
            group
            for group in label_groups
            if required_words.issubset({word[0] for word in group})
        ]
        if not candidates:
            return None
        row = min(candidates, key=lambda words: min(word[2] for word in words))
        return (
            (min(word[1] for word in row) + max(word[1] + word[3] for word in row))
            // 2,
            min(word[2] for word in row),
        )

    if is_keeper:
        label_sets = [
            {"clean", "sheets"},
            {"goals", "conceded"},
            {"rating"},
            {"matches"},
            {"minutes", "played"},
            {"yellow", "cards"},
        ]
    else:
        label_sets = [
            {"goals"},
            {"assists"},
            {"started"},
            {"matches"},
            {"minutes", "played"},
            {"rating"},
        ]
    values: list[str] = []
    config = "--psm 6 -c tessedit_char_whitelist=0123456789,."
    for required_words in label_sets:
        label = label_center(required_words)
        if label is None:
            values.append("")
            continue
        center_x, label_y = label
        crop = image.crop(
            (
                max(0, center_x - 60),
                max(0, label_y - 90),
                min(width, center_x + 60),
                max(0, label_y - 25),
            )
        )
        crop = ImageOps.grayscale(crop).point(
            lambda value: 0 if value < 220 else 255
        ).resize((480, 260))
        raw_value = pytesseract.image_to_string(crop, config=config)
        match = re.search(r"\d[\d,]*(?:\.\d+)?", raw_value)
        values.append(match.group(0) if match else "")
    return values


def parse_about_summary(pages: list[str], season: str | None) -> dict[str, Any]:
    if not season:
        return {}
    text = " ".join(pages)
    text = re.sub(r"\s+", " ", text)
    pattern = re.compile(
        rf"In the\s+{re.escape(season)}\s+(.+?)\s+season,\s*"
        r".*?\s+has recorded\s+(.+?)\.\s*(?:Expand|$)",
        re.IGNORECASE,
    )
    match = pattern.search(text)
    if not match:
        return {}
    summary_text = match.group(2)
    result: dict[str, Any] = {}
    goals = re.search(r"\b([0-9O]+)\s+goals?\b", summary_text, re.IGNORECASE)
    assists = re.search(r"\b([0-9O]+)\s+assists?\b", summary_text, re.IGNORECASE)
    minutes = re.search(r"\b([\d,]+)\s+minutes\b", summary_text, re.IGNORECASE)
    rating = re.search(
        r"average FotMob rating of\s+([\d.]+)", summary_text, re.IGNORECASE
    )
    yellow = re.search(r"\b([0-9O]+)\s+yellow cards?\b", summary_text, re.IGNORECASE)
    red = re.search(r"\b([0-9O]+)\s+red cards?\b", summary_text, re.IGNORECASE)
    if goals:
        result["goals"] = parse_int(goals.group(1).replace("O", "0"))
    if assists:
        result["assists"] = parse_int(assists.group(1).replace("O", "0"))
    if minutes:
        result["minutes"] = parse_int(minutes.group(1))
    if rating:
        result["rating"] = parse_float(rating.group(1))
    if yellow:
        result["yellow_cards"] = parse_int(yellow.group(1).replace("O", "0"))
    if red:
        result["red_cards"] = parse_int(red.group(1).replace("O", "0"))
    return result


def extract_headline(
    pdf_path: Path,
    pages: list[str],
    profile: dict[str, Any],
    season: str | None,
    competition: str | None,
    tesseract_cmd: str | None,
) -> tuple[dict[str, Any], str]:
    values: dict[str, Any] = {
        "goals": None,
        "assists": None,
        "clean_sheets": None,
        "goals_conceded": None,
        "starts": None,
        "appearances": None,
        "minutes": None,
        "rating": None,
        "yellow_cards": None,
        "red_cards": None,
    }
    method = "Not present or not reliably OCR-readable"
    page_two = pages[1] if len(pages) > 1 else ""
    about_values = parse_about_summary(pages, season)

    page_two_season = re.search(r"\b(20\d{2}/20\d{2})\b", page_two)
    is_keeper = (
        (profile.get("primary_position") or "").strip().lower() == "keeper"
        or "clean sheets" in page_two.lower()
    )
    has_matching_kpi = bool(
        page_two_season
        and season
        and page_two_season.group(1) == season
        and re.search(
            r"\b(?:Goals|Clean sheets)\b", page_two, re.IGNORECASE
        )
        and re.search(r"\b(?:Matches|Minutes played)\b", page_two, re.IGNORECASE)
    )
    if has_matching_kpi:
        cells = read_kpi_cells(pdf_path, tesseract_cmd, is_keeper)
        if cells:
            if is_keeper:
                values["clean_sheets"] = parse_int(cells[0])
                values["goals_conceded"] = parse_int(cells[1])
                values["rating"] = parse_float(cells[2])
                values["appearances"] = parse_int(cells[3])
                values["minutes"] = parse_int(cells[4])
                values["yellow_cards"] = parse_int(cells[5])
            else:
                values["goals"] = parse_int(cells[0])
                values["assists"] = parse_int(cells[1])
                values["starts"] = parse_int(cells[2])
                values["appearances"] = parse_int(cells[3])
                values["minutes"] = parse_int(cells[4])
                values["rating"] = parse_float(cells[5])
            method = "Season summary card OCR (cell crops)"

    if values["goals"] is not None and not 0 <= values["goals"] <= 50:
        values["goals"] = None
    if values["assists"] is not None and not 0 <= values["assists"] <= 50:
        values["assists"] = None
    if values["clean_sheets"] is not None and not 0 <= values["clean_sheets"] <= 38:
        values["clean_sheets"] = None
    if values["goals_conceded"] is not None and not 0 <= values["goals_conceded"] <= 100:
        values["goals_conceded"] = None
    if values["appearances"] is not None and not 0 <= values["appearances"] <= 38:
        values["appearances"] = None
    if values["starts"] is not None and not 0 <= values["starts"] <= 38:
        values["starts"] = None
    if values["minutes"] is not None and not 0 <= values["minutes"] <= 4500:
        values["minutes"] = None
    if values["rating"] is not None and not 4 <= values["rating"] <= 10:
        values["rating"] = None

    for key, value in about_values.items():
        if value is not None:
            values[key] = value
            method = "Season summary card OCR with About text fallback"
    if (
        values["starts"] is not None
        and values["appearances"] is not None
        and values["starts"] > values["appearances"]
    ):
        values["starts"] = None
    return values, method


def parse_metric_line(line: str) -> tuple[str, float, str, str] | None:
    cleaned = re.sub(r"\s+", " ", line).strip()
    for metric_name, aliases in METRICS.items():
        for alias in aliases:
            match = re.match(
                rf"^{re.escape(alias)}\s*:?\s*"
                r"([-+]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?%?)"
                r"(?:\s+(mph|mi|yd))?\s*$",
                cleaned,
                re.IGNORECASE,
            )
            if match:
                raw_value = match.group(1)
                value = parse_float(raw_value)
                if value is None:
                    continue
                suffix = match.group(2)
                unit = "percent" if raw_value.endswith("%") else "count"
                if metric_name in {
                    "expected_goals",
                    "non_penalty_xg",
                    "xg_on_target",
                    "expected_assists",
                    "xg_against_on_pitch",
                }:
                    unit = "xG"
                elif metric_name == "goals_prevented":
                    unit = "goals"
                elif metric_name in {
                    "top_speed",
                    "distance_covered",
                    "running_distance",
                    "sprinting_distance",
                }:
                    unit = suffix or "source-stated distance/speed unit"
                elif metric_name in {
                    "successful_passes_pct",
                    "accurate_long_balls_pct",
                    "successful_crosses_pct",
                    "successful_dribbles_pct",
                    "duels_won_pct",
                    "aerial_duels_won_pct",
                    "save_percentage",
                }:
                    unit = "percent"
                extraction_method = "Exact label/value OCR line"
                if unit == "percent" and 100 < value <= 1000:
                    value /= 10
                    extraction_method = "OCR line; omitted percentage decimal restored"
                elif (
                    metric_name in {"distance_covered", "running_distance"}
                    and value > 100
                ) or (metric_name == "sprinting_distance" and value > 5):
                    value /= 10
                    extraction_method = "OCR line; omitted distance decimal restored"
                return metric_name, value, unit, extraction_method
    return None


def extract_metric_observations(
    pages: list[str], season: str | None, competition: str | None
) -> list[dict[str, Any]]:
    observations: list[dict[str, Any]] = []
    for page_number in (4, 5):
        if page_number > len(pages):
            continue
        for line in pages[page_number - 1].splitlines():
            parsed = parse_metric_line(line)
            if parsed:
                metric_name, value, unit, extraction_method = parsed
                observations.append(
                    {
                        "season": season,
                        "competition": competition,
                        "metric_name": metric_name,
                        "value": value,
                        "unit": unit,
                        "source_page": page_number,
                        "raw_ocr_line": line.strip(),
                        "extraction_method": extraction_method,
                    }
                )
    return observations


def extract_latest_match_date(pages: list[str], season: str | None) -> str | None:
    if season != "2026/2027" or len(pages) < 2:
        return None
    listing = "\n".join(pages[1:3])
    start = listing.lower().find("match stats")
    if start < 0:
        return None
    listing = listing[start:]
    end = listing.lower().find("all matches")
    if end >= 0:
        listing = listing[:end]

    dates: list[datetime] = []
    lines = listing.splitlines()
    date_pattern = re.compile(
        r"\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)"
        r"\s*(\d{1,2})\b",
        re.IGNORECASE,
    )
    for index, line in enumerate(lines):
        match = date_pattern.search(line)
        if not match:
            continue
        context = " ".join(lines[index : index + 4]).lower()
        if "premier league" not in context:
            continue
        try:
            month = datetime.strptime(match.group(1).title(), "%b").month
            day = int(match.group(2))
            year = int(season[:4]) + (1 if month < 7 else 0)
            parsed_date = datetime(year, month, day)
            if parsed_date.date() <= datetime(2026, 11, 9).date():
                dates.append(parsed_date)
        except ValueError:
            continue
    return max(dates).date().isoformat() if dates else None


def create_database(
    db_path: Path,
    profiles: list[dict[str, Any]],
    season_rows: list[dict[str, Any]],
    metrics_by_player: dict[str, list[dict[str, Any]]],
    pages_by_player: dict[str, list[str]],
    permission_note: str,
) -> None:
    with sqlite3.connect(db_path) as connection:
        connection.executescript(
            """
            PRAGMA foreign_keys = ON;
            CREATE TABLE source_metadata (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            CREATE TABLE player_reports (
                fotmob_player_id TEXT PRIMARY KEY,
                player_name TEXT NOT NULL,
                player_url TEXT,
                report_filename TEXT NOT NULL UNIQUE,
                snapshot_at TEXT,
                age_years INTEGER,
                preferred_foot TEXT,
                primary_position TEXT,
                secondary_positions TEXT,
                page_count INTEGER NOT NULL
            );
            CREATE TABLE player_season_stats (
                fotmob_player_id TEXT NOT NULL REFERENCES player_reports,
                season TEXT,
                competition TEXT,
                headline_goals INTEGER,
                headline_assists INTEGER,
                headline_clean_sheets INTEGER,
                headline_goals_conceded INTEGER,
                starts INTEGER,
                appearances INTEGER,
                headline_minutes INTEGER,
                fotmob_rating REAL,
                yellow_cards INTEGER,
                red_cards INTEGER,
                latest_match_date TEXT,
                headline_extraction_method TEXT NOT NULL,
                season_extraction_note TEXT NOT NULL,
                PRIMARY KEY (fotmob_player_id, season, competition)
            );
            CREATE TABLE metric_observations (
                id INTEGER PRIMARY KEY,
                fotmob_player_id TEXT NOT NULL REFERENCES player_reports,
                season TEXT,
                competition TEXT,
                metric_name TEXT NOT NULL,
                value REAL NOT NULL,
                unit TEXT NOT NULL,
                source_page INTEGER NOT NULL,
                raw_ocr_line TEXT NOT NULL,
                extraction_method TEXT NOT NULL
            );
            CREATE TABLE ocr_pages (
                fotmob_player_id TEXT NOT NULL REFERENCES player_reports,
                page_number INTEGER NOT NULL,
                ocr_text TEXT NOT NULL,
                PRIMARY KEY (fotmob_player_id, page_number)
            );
            """
        )
        metadata = {
            "source": "User-supplied FotMob player-report PDFs",
            "permission": permission_note,
            "processing": "Local OCR; no FotMob website/API access",
            "snapshot_date": "2026-11-09",
            "raw_pdf_storage": "PDFs remain in the user's Desktop; not copied into the repository",
        }
        connection.executemany(
            "INSERT INTO source_metadata(key, value) VALUES (?, ?)",
            metadata.items(),
        )
        for profile in profiles:
            connection.execute(
                """
                INSERT INTO player_reports VALUES (
                    :player_id, :player_name, :player_url, :report_filename,
                    :snapshot_at, :age_years, :preferred_foot, :primary_position,
                    :secondary_positions, :page_count
                )
                """,
                profile,
            )
            season_row = next(
                row for row in season_rows if row["player_id"] == profile["player_id"]
            )
            connection.execute(
                """
                INSERT INTO player_season_stats VALUES (
                    :player_id, :season, :competition, :goals, :assists,
                    :clean_sheets, :goals_conceded, :starts, :appearances,
                    :minutes, :rating, :yellow_cards, :red_cards,
                    :latest_match_date, :headline_method, :season_note
                )
                """,
                season_row,
            )
            for observation in metrics_by_player[profile["player_id"]]:
                connection.execute(
                    """
                    INSERT INTO metric_observations (
                        fotmob_player_id, season, competition, metric_name,
                        value, unit, source_page, raw_ocr_line, extraction_method
                    ) VALUES (
                        :player_id, :season, :competition, :metric_name,
                        :value, :unit, :source_page, :raw_ocr_line,
                        :extraction_method
                    )
                    """,
                    {"player_id": profile["player_id"], **observation},
                )
            connection.executemany(
                "INSERT INTO ocr_pages VALUES (?, ?, ?)",
                [
                    (profile["player_id"], page_no, text)
                    for page_no, text in enumerate(
                        pages_by_player[profile["player_id"]], start=1
                    )
                ],
            )


def write_csv(path: Path, profiles: list[dict[str, Any]], rows: list[dict[str, Any]]) -> None:
    profile_by_id = {profile["player_id"]: profile for profile in profiles}
    with path.open("w", newline="", encoding="utf-8-sig") as file:
        writer = csv.DictWriter(file, fieldnames=CSV_COLUMNS)
        writer.writeheader()
        for row in rows:
            profile = profile_by_id[row["player_id"]]
            output = {
                "fotmob_player_id": row["player_id"],
                "player_name": profile["player_name"],
                "report_filename": profile["report_filename"],
                "snapshot_at": profile["snapshot_at"],
                "age_years": profile["age_years"],
                "preferred_foot": profile["preferred_foot"],
                "primary_position": profile["primary_position"],
                "secondary_positions": profile["secondary_positions"],
                "season": row["season"],
                "competition": row["competition"],
                "headline_goals": row["goals"],
                "headline_assists": row["assists"],
                "headline_clean_sheets": row["clean_sheets"],
                "headline_goals_conceded": row["goals_conceded"],
                "starts": row["starts"],
                "appearances": row["appearances"],
                "headline_minutes": row["minutes"],
                "fotmob_rating": row["rating"],
                "yellow_cards": row["yellow_cards"],
                "red_cards": row["red_cards"],
                "latest_match_date": row["latest_match_date"],
                "metric_extraction_notes": (
                    "Blank means unavailable or not confidently OCR-extracted; "
                    "not zero. See SQLite ocr_pages for original OCR text."
                ),
            }
            output.update(row["wide_metrics"])
            writer.writerow(output)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--input-dir",
        type=Path,
        default=Path.home() / "OneDrive" / "Desktop",
        help="Directory containing the 29 named PDFs (default: OneDrive Desktop)",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=Path("data/derived/fotmob_pdf"),
        help="New output directory; existing outputs are never overwritten",
    )
    parser.add_argument(
        "--tesseract-cmd",
        type=str,
        default=None,
        help="Optional path to tesseract.exe",
    )
    parser.add_argument("--dpi-scale", type=float, default=2.4)
    args = parser.parse_args()

    if args.tesseract_cmd:
        pytesseract.pytesseract.tesseract_cmd = args.tesseract_cmd
    missing = [name for name in PLAYER_REPORTS if not (args.input_dir / name).is_file()]
    if missing:
        print("Missing expected PDF report(s): " + ", ".join(missing), file=sys.stderr)
        return 2
    existing_outputs = (
        [
            item.name
            for item in args.output_dir.iterdir()
            if item.name != "README.md"
        ]
        if args.output_dir.exists()
        else []
    )
    if existing_outputs:
        print(
            f"Refusing to overwrite existing output(s) in {args.output_dir}: "
            + ", ".join(existing_outputs),
            file=sys.stderr,
        )
        return 2
    args.output_dir.mkdir(parents=True, exist_ok=True)

    profiles: list[dict[str, Any]] = []
    season_rows: list[dict[str, Any]] = []
    metrics_by_player: dict[str, list[dict[str, Any]]] = {}
    pages_by_player: dict[str, list[str]] = {}
    missing_ids: list[str] = []

    for filename in PLAYER_REPORTS:
        pdf_path = args.input_dir / filename
        pages = ocr_pdf(pdf_path, args.dpi_scale)
        profile = extract_profile(pages, filename)
        if not profile["player_id"]:
            missing_ids.append(filename)
            print(f"Could not identify FotMob player ID in {filename}", file=sys.stderr)
            continue
        season, competition, season_note = extract_season(pages)
        headline, headline_method = extract_headline(
            pdf_path,
            pages,
            profile,
            season,
            competition,
            args.tesseract_cmd,
        )
        profile["player_id"] = str(profile["player_id"])
        profiles.append(profile)
        pages_by_player[profile["player_id"]] = pages

        observations = extract_metric_observations(pages, season, competition)
        metrics_by_player[profile["player_id"]] = observations
        metric_values: dict[str, float] = {}
        for observation in observations:
            metric_values[observation["metric_name"]] = observation["value"]
        if metric_values.get("minutes_played_detail") is not None:
            headline["minutes"] = round(metric_values["minutes_played_detail"])
        for key, metric_name in (
            ("goals", "goals_detail"),
            ("assists", "assists_detail"),
            ("yellow_cards", "yellow_cards_detail"),
            ("red_cards", "red_cards_detail"),
        ):
            if headline.get(key) is None and metric_values.get(metric_name) is not None:
                headline[key] = round(metric_values[metric_name])
        wide_metrics: dict[str, float | None] = {key: None for key in METRICS}
        for observation in observations:
            wide_metrics[observation["metric_name"]] = observation["value"]
        season_rows.append(
            {
                "player_id": profile["player_id"],
                "season": season,
                "competition": competition,
                "goals": headline.get("goals"),
                "assists": headline.get("assists"),
                "clean_sheets": headline.get("clean_sheets"),
                "goals_conceded": headline.get("goals_conceded"),
                "starts": headline.get("starts"),
                "appearances": headline.get("appearances"),
                "minutes": headline.get("minutes"),
                "rating": headline.get("rating"),
                "yellow_cards": headline.get("yellow_cards"),
                "red_cards": headline.get("red_cards"),
                "latest_match_date": extract_latest_match_date(pages, season),
                "headline_method": headline_method,
                "season_note": season_note,
                "wide_metrics": wide_metrics,
            }
        )

    if missing_ids:
        print("Aborting; all PDFs must have a stable player ID.", file=sys.stderr)
        return 2
    if len({profile["player_id"] for profile in profiles}) != len(profiles):
        print("Duplicate FotMob player IDs found; refusing to merge reports.", file=sys.stderr)
        return 2
    if len(profiles) != len(PLAYER_REPORTS):
        print("Not all expected reports were processed.", file=sys.stderr)
        return 2

    db_path = args.output_dir / "tottenham_fotmob_pdf.sqlite"
    create_database(
        db_path,
        profiles,
        season_rows,
        metrics_by_player,
        pages_by_player,
        "User states explicit permission was obtained for this local database use; "
        "the permission document was not included with the PDFs.",
    )
    csv_path = args.output_dir / "player_season_stats.csv"
    write_csv(csv_path, profiles, season_rows)

    season_counts = Counter(
        f"{row['season']} {row['competition']}" for row in season_rows
    )
    snapshots = sorted(
        profile["snapshot_at"]
        for profile in profiles
        if profile["snapshot_at"] is not None
    )
    target_pl_rows = [
        row
        for row in season_rows
        if row["season"] == "2026/2027" and row["competition"] == "Premier League"
    ]
    headline_fields = (
        "goals",
        "assists",
        "starts",
        "appearances",
        "minutes",
        "rating",
        "yellow_cards",
        "red_cards",
    )
    metric_counts = Counter(
        observation["metric_name"]
        for observations in metrics_by_player.values()
        for observation in observations
    )
    summary = {
        "source_snapshot_at_min": snapshots[0] if snapshots else None,
        "source_snapshot_at_max": snapshots[-1] if snapshots else None,
        "source_reports_processed": len(profiles),
        "unique_fotmob_player_ids": len({p["player_id"] for p in profiles}),
        "season_competition_records": len(season_rows),
        "season_competition_counts": dict(sorted(season_counts.items())),
        "tottenham_2026_2027_premier_league_reports": len(target_pl_rows),
        "target_reports_with_minutes": sum(
            row["minutes"] is not None and row["minutes"] > 0
            for row in target_pl_rows
        ),
        "target_headline_fields_present": {
            field: sum(row[field] is not None for row in target_pl_rows)
            for field in headline_fields
        },
        "player_season_records_with_minutes": sum(
            row["minutes"] is not None and row["minutes"] > 0 for row in season_rows
        ),
        "detail_metric_observations": sum(
            len(items) for items in metrics_by_player.values()
        ),
        "detail_metric_observation_counts": dict(sorted(metric_counts.items())),
        "reports_with_duplicate_ids": 0,
        "latest_match_date_in_reports": max(
            (row["latest_match_date"] for row in season_rows if row["latest_match_date"]),
            default=None,
        ),
        "note": (
            "This is the population of supplied reports, not a verified complete "
            "Tottenham squad or season appearance population. PDFs are player-season "
            "reports, not complete player-match logs. Blank values are unavailable "
            "or not confidently OCR-extracted, not zero."
        ),
    }
    (args.output_dir / "coverage_summary.json").write_text(
        json.dumps(summary, indent=2) + "\n", encoding="utf-8"
    )
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
