"use strict";

(function (root) {
    const required = ["player", "team", "league", "season_label", "pos", "playing_time_min", "playing_time_mp", "playing_time_starts", "fb_gls", "fb_ast", "fb_sh", "fb_sot"];
    const sources = ["Merged player seasons", "OpenPlay player seasons", "FotMob PDF extracts", "FPL snapshot"];
    const topFive = "__top_five__";
    const mergedSeasons = "__merged_average__";
    const leagueAliases = new Map([
        ["eng-premier league", "Premier League"], ["premier league", "Premier League"], ["eng", "Premier League"],
        ["esp-la liga", "La Liga"], ["la liga", "La Liga"],
        ["ger-bundesliga", "Bundesliga"], ["bundesliga", "Bundesliga"],
        ["ita-serie a", "Serie A"], ["serie a", "Serie A"],
        ["fra-ligue 1", "Ligue 1"], ["ligue 1", "Ligue 1"], ["fra", "Ligue 1"],
    ]);
    const aggregateMetrics = ["goals", "assists", "shots", "xg", "xa"];
    const auditedOpenPlayFingerprint = "ea6dd8a66cb4de408e2cbe08f3c5664bbf75fc7ea22e4995a1f81b3a335e5d92";
    const rawFieldId = (source, field) => `raw:${encodeURIComponent(source)}:${encodeURIComponent(field)}`;

    function canonicalSeason(value) {
        const text = String(value || "").trim();
        const full = text.match(/^(\d{4})[/-](\d{2}|\d{4})$/);
        const compact = text.match(/^(\d{2})(\d{2})$/);
        const start = full ? Number(full[1]) : compact ? 2000 + Number(compact[1]) : NaN;
        const end = full ? Number(full[2]) : compact ? Number(compact[2]) : NaN;
        return Number.isFinite(start) && (end === start + 1 || end === (start + 1) % 100)
            ? `${start}/${String((start + 1) % 100).padStart(2, "0")}` : null;
    }

    function canonicalLeague(value) {
        return leagueAliases.get(String(value || "").trim().toLowerCase()) || null;
    }

    function createConfirmedProfile(rows, metrics) {
        if (!Array.isArray(rows) || rows.length !== 2 || !Array.isArray(metrics) || !metrics.length ||
            new Set(metrics).size !== metrics.length || metrics.some((metric) => !aggregateMetrics.includes(metric))) {
            throw new Error("Select two records and at least one supported metric.");
        }
        const ordered = [...rows].sort((a, b) => (canonicalSeason(a.season) || "").localeCompare(canonicalSeason(b.season) || ""));
        const [first, second] = ordered;
        if (canonicalSeason(first.season) !== "2024/25" || canonicalSeason(second.season) !== "2025/26") {
            throw new Error("Select one record from each requested season.");
        }
        if (first.source !== "Merged player seasons" || second.source !== first.source ||
            JSON.parse(first.reference)[0] !== JSON.parse(second.reference)[0]) {
            throw new Error("Both records must come from the same merged dataset.");
        }
        if (first.raw.multi_club !== "False" || second.raw.multi_club !== "False") {
            throw new Error("Transfer or unverified multi-club records cannot safely be combined.");
        }
        const position = first.position.split(",").map((part) => part.trim())
            .filter((part) => second.position.split(",").map((value) => value.trim()).includes(part)).join(",");
        const minutes = first.minutes != null && second.minutes != null ? first.minutes + second.minutes : null;
        const expectedMinutes = first.expectedMinutes != null && second.expectedMinutes != null ? first.expectedMinutes + second.expectedMinutes : null;
        const values = {};
        for (const metric of metrics) {
            const field = { goals: "goals", assists: "assists", shots: "shots", xg: "expectedGoals", xa: "expectedAssists" }[metric];
            const expected = metric === "xg" || metric === "xa";
            const denominator = expected ? expectedMinutes : minutes;
            const minuteField = expected ? "expectedMinutes" : "minutes";
            values[metric] = first[field] != null && second[field] != null && first[minuteField] > 0 && second[minuteField] > 0
                ? per90(first[field] + second[field], denominator) : null;
        }
        if (metrics.includes("xg") && metrics.includes("xa") && values.xg != null && values.xa != null) values["xg+xa"] = values.xg + values.xa;
        return {
            aggregate: true, source: first.source, name: second.name, team: first.team === second.team ? first.team : `${first.team} / ${second.team}`,
            league: first.league === second.league ? first.league : `${first.league} / ${second.league}`,
            leagues: [first.league, second.league], teams: [first.team, second.team], season: mergedSeasons,
            position, minutes, expectedMinutes, age: null, appearances: null, starts: null, goals: null, assists: null,
            shots: null, shotsOnTarget: null, raw: {}, values, members: ordered,
            reference: JSON.stringify([JSON.parse(first.reference)[0], first.source, JSON.stringify(ordered.map((row) => row.reference))]),
        };
    }

    function parseRawFieldId(id) {
        const parts = typeof id === "string" ? id.split(":") : [];
        if (parts.length !== 3 || parts[0] !== "raw") return null;
        try {
            const source = decodeURIComponent(parts[1]), field = decodeURIComponent(parts[2]);
            return sources.includes(source) && field ? { source, field } : null;
        } catch { return null; }
    }

    function parseCsv(text) {
        const rows = [];
        let row = [], field = "", quoted = false, afterQuote = false;
        const input = text.replace(/^\uFEFF/, "");
        for (let i = 0; i < input.length; i++) {
            const char = input[i];
            if (quoted) {
                if (char === '"' && input[i + 1] === '"') { field += '"'; i++; }
                else if (char === '"') { quoted = false; afterQuote = true; }
                else field += char;
            } else if (char === "," || char === "\n" || char === "\r") {
                row.push(field); field = ""; afterQuote = false;
                if (char !== ",") {
                    if (char === "\r" && input[i + 1] === "\n") i++;
                    if (row.some((cell) => cell !== "")) rows.push(row);
                    row = [];
                }
            } else if (char === '"' && field === "" && !afterQuote) {
                quoted = true;
            } else {
                if (afterQuote || char === '"') throw new Error("Malformed quoted CSV field.");
                field += char;
            }
        }
        if (quoted) throw new Error("The CSV contains an unclosed quoted field.");
        if (field !== "" || row.length) { row.push(field); rows.push(row); }
        if (!rows.length) throw new Error("The CSV file is empty.");
        const headers = rows.shift();
        if (new Set(headers).size !== headers.length) throw new Error("The CSV has duplicate column names.");
        return rows.map((cells, index) => {
            if (cells.length !== headers.length) throw new Error(`CSV row ${index + 2} has ${cells.length} fields; expected ${headers.length}.`);
            return Object.fromEntries(headers.map((header, i) => [header, cells[i]]));
        });
    }

    function number(value, field, row) {
        if (value.trim() === "") return null;
        const result = Number(value);
        if (!Number.isFinite(result) || result < 0) throw new Error(`Invalid ${field} at CSV row ${row}.`);
        return result;
    }

    // Mid-season moves. The merged file gives a player who moved one row per club, but its
    // SofaScore (ss_) and Understat (us_) columns hold only ONE of his spells, copied onto every
    // row. Each block is kept only on the row whose own minutes it matches (within 10%, or 30
    // minutes); on his other rows, or when two spells match equally well, it is blanked, so it
    // reads as unknown instead of another club's numbers. FBref's columns (goals, shots,
    // minutes) are already split by club and are kept.
    // Rows are grouped by player name and season, but only within this one file, where the
    // source itself has split that player-season into these rows.
    const SPLIT_BLOCKS = [["ss_", "ss_minutesPlayed"], ["us_", "us_minutes"]];
    function blankUnmatchedSpells(rows) {
        const spells = new Map();
        for (const row of rows) {
            if (row.multi_club !== "True") continue;
            const key = `${row.season_label}|${row.player}`;
            if (!spells.has(key)) spells.set(key, []);
            spells.get(key).push(row);
        }
        for (const group of spells.values()) {
            for (const [prefix, minutesField] of SPLIT_BLOCKS) {
                const matching = group.filter((row) => {
                    const blockMinutes = Number(row[minutesField]), clubMinutes = Number(row.playing_time_min);
                    return (row[minutesField] ?? "").trim() !== "" && clubMinutes > 0 &&
                        Math.abs(blockMinutes - clubMinutes) <= Math.max(30, 0.1 * clubMinutes);
                });
                const owner = matching.length === 1 ? matching[0] : null;
                for (const row of group) {
                    if (row === owner) continue;
                    for (const field of Object.keys(row)) if (field.startsWith(prefix)) row[field] = "";
                }
            }
        }
        return rows;
    }

    function normalize(text) {
        const parsed = parseCsv(text);
        if (!parsed.length) throw new Error("The CSV contains no player records.");
        const headers = Object.keys(parsed[0]);
        const has = (fields) => fields.every((field) => headers.includes(field));
        let kind;
        if (has(required)) kind = "Merged player seasons";
        else if (has(["source_provider", "comp", "season", "team", "player_id", "player", "minutes_played", "primary_starting_position"])) kind = "OpenPlay player seasons";
        else if (has(["fotmob_player_id", "player_name", "report_filename", "season", "competition", "headline_minutes", "primary_position"])) kind = "FotMob PDF extracts";
        else if (has(["source", "competition", "season", "player_id", "current_team_name_at_retrieval", "first_name", "second_name", "element_type", "minutes"])) kind = "FPL snapshot";
        else throw new Error("Unsupported player-season CSV or missing columns. Select a supported merged, OpenPlay, FotMob PDF or FPL player-season file.");
        if (kind === "Merged player seasons") blankUnmatchedSpells(parsed);
        const keys = new Set();
        return parsed.map((row, i) => {
            const line = i + 2;
            let name, team, league, season, position, age, minutes, appearances, starts, goals, assists, shots, shotsOnTarget, key;
            if (kind === "Merged player seasons") {
                for (const field of ["player", "team", "league", "season_label", "pos"]) {
                    if (!row[field].trim()) throw new Error(`Missing ${field} at CSV row ${line}.`);
                }
                name = row.player; team = row.team; league = row.league; season = row.season_label; position = row.pos;
                age = row.age; minutes = row.playing_time_min; appearances = row.playing_time_mp; starts = row.playing_time_starts;
                goals = row.fb_gls; assists = row.fb_ast; shots = row.fb_sh; shotsOnTarget = row.fb_sot;
                key = [league, season, team, name];
            } else if (kind === "OpenPlay player seasons") {
                name = row.player; team = row.team; league = row.comp; season = row.season; position = row.primary_starting_position;
                minutes = row.minutes_played; appearances = row.appearances; starts = row.starts;
                goals = row.goals; assists = row.assists; shots = row.shots; shotsOnTarget = row.shots_on_target;
                key = [row.comp, row.season, row.team_id, row.player_id];
            } else if (kind === "FotMob PDF extracts") {
                name = row.player_name; team = "Not reported"; league = row.competition; season = row.season; position = row.primary_position;
                age = row.age_years; minutes = row.headline_minutes; appearances = row.appearances; starts = row.starts;
                goals = row.headline_goals; assists = row.headline_assists; shots = row.shots; shotsOnTarget = row.shots_on_target;
                key = [row.fotmob_player_id, row.report_filename, season, league];
            } else {
                name = `${row.first_name} ${row.second_name}`.trim(); team = row.current_team_name_at_retrieval; league = row.competition; season = row.season;
                position = ({ "1": "GK", "2": "DF", "3": "MF", "4": "FW" })[row.element_type] || row.element_type;
                minutes = row.minutes; starts = row.starts; goals = row.goals_scored; assists = row.assists;
                key = [row.player_id, season, league];
            }
            if (!name || !team || !league || !season) throw new Error(`Missing player or context at CSV row ${line}.`);
            const keyText = JSON.stringify(key);
            if (keys.has(keyText)) throw new Error(`Duplicate source record key at CSV row ${line}; review the source.`);
            keys.add(keyText);
            return {
                id: line, sourceKey: keyText, source: kind, name, team, league, season, position: position || "Not reported",
                age: number(age || "", "age", line),
                minutes: number(minutes || "", "minutes", line),
                appearances: number(appearances || "", "appearances", line),
                starts: number(starts || "", "starts", line),
                goals: number(goals || "", "goals", line),
                assists: number(assists || "", "assists", line),
                shots: number(shots || "", "shots", line),
                shotsOnTarget: number(shotsOnTarget || "", "shots on target", line),
                multiClub: row.multi_club === "True",
                expectedGoals: kind === "Merged player seasons" ? number(row.us_xg || "", "us_xg", line) : null,
                expectedAssists: kind === "Merged player seasons" ? number(row.us_xa || "", "us_xa", line) : null,
                expectedMinutes: kind === "Merged player seasons" ? number(row.us_minutes || "", "us_minutes", line) : null,
                raw: row,
            };
        });
    }

    function per90(value, minutes) {
        return value == null || minutes == null || minutes <= 0 ? null : value * 90 / minutes;
    }

    function recordReference(fingerprint, row) {
        return JSON.stringify([fingerprint, row.source, row.sourceKey]);
    }

    async function prepareDataset(text) {
        const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
        const fingerprint = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
        const rows = normalize(text);
        for (const row of rows) row.reference = recordReference(fingerprint, row);
        return { fingerprint, rows };
    }

    function rawNumber(value) {
        if (typeof value !== "string" || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim())) return null;
        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : null;
    }

    function parseMetricThreshold(text) {
        if (text.trim() === "") return { status: "empty", value: null };
        const value = rawNumber(text);
        return value == null ? { status: "invalid", value: null } : { status: "valid", value };
    }

    function compileMetricQueries(selections) {
        const queries = [], invalidFields = [];
        for (const selection of selections) {
            const parsed = parseMetricThreshold(selection.threshold);
            const upper = selection.operator === "between" ? parseMetricThreshold(selection.thresholdMax || "") : null;
            if (parsed.status === "invalid" || (upper && (
                upper.status === "invalid" || (parsed.status === "empty") !== (upper.status === "empty") ||
                (parsed.status === "valid" && upper.status === "valid" && parsed.value > upper.value)
            ))) invalidFields.push(selection.field);
            else if (parsed.status === "valid") queries.push({
                field: selection.field, operator: selection.operator, threshold: parsed.value,
                ...(selection.source ? { source: selection.source } : {}),
                ...(selection.derived ? { derived: selection.derived, minMinutes: selection.minMinutes } : {}),
                ...(selection.mode === "percentile" ? { percentile: true } : {}),
                ...(upper ? { thresholdMax: upper.value } : {}),
            });
        }
        return { queries, invalidFields };
    }

    function numericColumns(rows) {
        const fields = new Set();
        for (const row of rows) {
            if (row.source !== "Merged player seasons") continue;
            for (const [field, value] of Object.entries(row.raw)) {
                if (rawNumber(value) != null) fields.add(field);
            }
        }
        return [...fields].sort();
    }

    function matchesColumn(row, query) {
        if (row.source !== (query.source || "Merged player seasons")) return false;
        if (query.percentile && !percentileRecordEligible(row)) return false;
        const value = query.derived ? thresholdValue(row, { metric: query.derived }) : rawNumber(row.raw[query.field]);
        if (query.derived && !metricEligible(row, query.derived, query.minMinutes)) return false;
        if (value == null) return false;
        if (query.operator === ">") return value > query.threshold;
        if (query.operator === ">=") return value >= query.threshold;
        if (query.operator === "<") return value < query.threshold;
        if (query.operator === "<=") return value <= query.threshold;
        if (query.operator === "=") return value === query.threshold;
        if (query.operator === "between") return value >= query.threshold && value <= query.thresholdMax;
        throw new Error("Unsupported column comparison operator.");
    }

    function matchesColumns(row, queries, logic = "and") {
        if (logic === "and") return queries.every((query) => matchesColumn(row, query));
        if (logic === "or") return queries.some((query) => matchesColumn(row, query));
        throw new Error("Unsupported metric search logic.");
    }

    function openPlayValue(row, field) {
        const value = rawNumber(row.raw[field]);
        return value !== null && value >= 0 ? value : null;
    }

    function openPlayRate(row, field) {
        return per90(openPlayValue(row, field), row.minutes);
    }

    function openPlayDifference(row, actual, expected) {
        const a = openPlayValue(row, actual), e = openPlayValue(row, expected);
        return a === null || e === null ? null : per90(a - e, row.minutes);
    }

    const openPlayMetric = (label, definition, get) => ({
        label, definition, get, unit: "per 90 minutes", source: "OpenPlay player seasons", minimumMinutes: (row) => row.minutes,
    });

    const mergedRate = (label, field, minutesField) => ({
        label,
        definition: `${field} divided by ${minutesField}, multiplied by 90; single-club merged records only. Provider and scope are unverified.`,
        get: (row) => {
            const value = rawNumber(row.raw[field]), minutes = rawNumber(row.raw[minutesField]);
            return value === null || value < 0 ? null : per90(value, minutes);
        },
        minimumMinutes: (row) => rawNumber(row.raw[minutesField]),
    });

    const metrics = {
        "goals": { label: "Goals / 90", get: (r) => per90(r.goals, r.minutes) },
        "assists": { label: "Assists / 90", get: (r) => per90(r.assists, r.minutes) },
        "shots": { label: "Shots / 90", get: (r) => per90(r.shots, r.minutes) },
        "xg": { label: "xG / 90", get: (r) => per90(r.expectedGoals, r.expectedMinutes), expected: true },
        "xa": { label: "xA / 90", get: (r) => per90(r.expectedAssists, r.expectedMinutes), expected: true },
        "xg+xa": { label: "(xG + xA) / 90", get: (r) => r.expectedGoals == null || r.expectedAssists == null ? null : per90(r.expectedGoals + r.expectedAssists, r.expectedMinutes), expected: true },
        "merged-npxg": mergedRate("Non-penalty xG / 90", "us_np_xg", "us_minutes"),
        "merged-np-goals": mergedRate("Non-penalty goals / 90", "us_np_goals", "us_minutes"),
        "merged-passes": mergedRate("Accurate passes / 90", "ss_accuratePasses", "ss_minutesPlayed"),
        "merged-key-passes": mergedRate("Key passes / 90", "ss_keyPasses", "ss_minutesPlayed"),
        "merged-aerials-won": mergedRate("Aerial duels won / 90", "ss_aerialDuelsWon", "ss_minutesPlayed"),
        "merged-dispossessed": mergedRate("Dispossessions / 90", "ss_dispossessed", "ss_minutesPlayed"),
        // Per-90 versions of the squad review's stats, so a player who has played more isn't favoured.
        "merged-tackles-won": mergedRate("Tackles won / 90", "ss_tacklesWon", "ss_minutesPlayed"),
        "merged-interceptions": mergedRate("Interceptions / 90", "ss_interceptions", "ss_minutesPlayed"),
        "merged-clearances": mergedRate("Clearances / 90", "ss_clearances", "ss_minutesPlayed"),
        "merged-long-balls": mergedRate("Accurate long balls / 90", "ss_accurateLongBalls", "ss_minutesPlayed"),
        "merged-dribbled-past": mergedRate("Dribbled past / 90", "ss_dribbledPast", "ss_minutesPlayed"),
        "merged-crosses": mergedRate("Accurate crosses / 90", "ss_accurateCrosses", "ss_minutesPlayed"),
        "merged-final-third": mergedRate("Final-third passes / 90", "ss_accurateFinalThirdPasses", "ss_minutesPlayed"),
        "merged-recoveries": mergedRate("Ball recoveries / 90", "ss_ballRecovery", "ss_minutesPlayed"),
        "merged-dribbles": mergedRate("Successful dribbles / 90", "ss_successfulDribbles", "ss_minutesPlayed"),
        "merged-high-claims": mergedRate("High claims / 90", "ss_highClaims", "ss_minutesPlayed"),
        "merged-tackles": mergedRate("Tackles / 90", "ss_tackles", "ss_minutesPlayed"),
        "merged-saves": mergedRate("Saves / 90", "ss_saves", "ss_minutesPlayed"),
        "merged-sweeper-actions": mergedRate("Sweeper actions / 90", "ss_runsOut", "ss_minutesPlayed"),
        "merged-successful-sweeps": mergedRate("Successful sweeper actions / 90", "ss_successfulRunsOut", "ss_minutesPlayed"),
        "merged-clean-sheets": mergedRate("Clean sheets / 90", "ss_cleanSheet", "ss_minutesPlayed"),
        "merged-total-passes": mergedRate("Passes attempted / 90", "ss_totalPasses", "ss_minutesPlayed"),
        "merged-ground-duels-won": mergedRate("Ground duels won / 90", "ss_groundDuelsWon", "ss_minutesPlayed"),
        "merged-duels-won": mergedRate("Duels won / 90", "ss_totalDuelsWon", "ss_minutesPlayed"),
        "merged-big-chances-created": mergedRate("Big chances created / 90", "ss_bigChancesCreated", "ss_minutesPlayed"),
        "merged-possession-won-final-third": mergedRate("Possession won in final third / 90", "ss_possessionWonAttThird", "ss_minutesPlayed"),
        "merged-shots-on-target": mergedRate("Shots on target / 90", "fb_sot", "playing_time_min"),
        // Saves as a share of shots on target faced (saves + goals conceded).
        "merged-save-pct": {
            label: "Save %",
            definition: "Saves divided by saves plus goals conceded; single-club merged records only.",
            get: (row) => {
                const saves = rawNumber(row.raw.ss_saves), conceded = rawNumber(row.raw.ss_goalsConceded);
                return saves === null || conceded === null || saves + conceded === 0 ? null : 100 * saves / (saves + conceded);
            },
            minimumMinutes: (row) => rawNumber(row.raw.ss_minutesPlayed),
        },
        // Goals prevented can be negative (a keeper conceding more than expected), so it isn't rejected like counts are.
        "merged-goals-prevented": {
            ...mergedRate("Goals prevented / 90", "ss_goalsPrevented", "ss_minutesPlayed"),
            get: (row) => per90(rawNumber(row.raw.ss_goalsPrevented), rawNumber(row.raw.ss_minutesPlayed)),
        },
        "openplay-goals": openPlayMetric("OpenPlay goals / 90", "OpenPlay goals divided by expanded minutes, multiplied by 90.", (r) => openPlayRate(r, "goals")),
        "openplay-xg": openPlayMetric("OpenPlay xG / 90", "OpenPlay xG divided by expanded minutes, multiplied by 90.", (r) => openPlayRate(r, "xg")),
        "openplay-np-goals": openPlayMetric("OpenPlay non-penalty goals / 90", "OpenPlay non-penalty goals divided by expanded minutes, multiplied by 90.", (r) => openPlayRate(r, "non_penalty_goals")),
        "openplay-npxg": openPlayMetric("OpenPlay non-penalty xG / 90", "OpenPlay non-penalty xG divided by expanded minutes, multiplied by 90.", (r) => openPlayRate(r, "npxg")),
        "openplay-assists": openPlayMetric("OpenPlay assists / 90", "OpenPlay assists divided by expanded minutes, multiplied by 90.", (r) => openPlayRate(r, "assists")),
        "openplay-xa": openPlayMetric("OpenPlay xA / 90", "OpenPlay xA divided by expanded minutes, multiplied by 90.", (r) => openPlayRate(r, "xa")),
        "openplay-progressive-passes": openPlayMetric("OpenPlay progressive passes / 90", "Completed non-set-piece passes starting at x >= 40 and ending at least 25% closer to goal centre, divided by expanded minutes and multiplied by 90.", (r) => openPlayRate(r, "progressive_passes")),
        "openplay-goals-minus-xg": openPlayMetric("OpenPlay goals minus xG / 90", "OpenPlay goals minus OpenPlay xG, divided by expanded minutes and multiplied by 90.", (r) => openPlayDifference(r, "goals", "xg")),
        "openplay-np-goals-minus-npxg": openPlayMetric("OpenPlay non-penalty goals minus npxG / 90", "OpenPlay non-penalty goals minus OpenPlay npxG, divided by expanded minutes and multiplied by 90.", (r) => openPlayDifference(r, "non_penalty_goals", "npxg")),
        "openplay-assists-minus-xa": openPlayMetric("OpenPlay assists minus xA / 90", "OpenPlay assists minus OpenPlay xA, divided by expanded minutes and multiplied by 90.", (r) => openPlayDifference(r, "assists", "xa")),
    };

    function metricEligible(row, metric, minMinutes) {
        const definition = metrics[metric];
        if (!definition) return false;
        if (!Number.isFinite(minMinutes)) return true;
        if (definition.minimumMinutes) return definition.minimumMinutes(row) >= minMinutes;
        return !definition.expected || row.expectedMinutes >= minMinutes;
    }

    function parseThreshold(text) {
        const input = text.trim().toLowerCase().replace(/\s*\+\s*/g, "+");
        if (!input) return null;
        if (/\bxga\b/.test(input)) throw new Error("xGA can mean expected goals against. For attacking xG plus xA, write xG + xA per 90.");
        const metric = "(xg\\+xa|xg|xa|goals|assists|shots)\\s*(?:per\\s*90|/\\s*90)";
        const operator = "(at least|at most|above|over|more than|below|under|less than|>=|<=|>|<)";
        const amount = "(\\d+(?:\\.\\d+)?|\\.\\d+)";
        let match = input.match(new RegExp(`^${metric}\\s*${operator}\\s*${amount}$`));
        if (match) match = [match[0], match[1], match[2], match[3]];
        else {
            const reverse = input.match(new RegExp(`^${operator}\\s*${amount}\\s*${metric}$`));
            if (reverse) match = [reverse[0], reverse[3], reverse[1], reverse[2]];
        }
        if (!match || !Number.isFinite(Number(match[3]))) throw new Error("Use one supported threshold, e.g. xG + xA per 90 above 0.5 or goals per 90 >= 0.4.");
        const operators = { "above": ">", "over": ">", "more than": ">", "below": "<", "under": "<", "less than": "<", "at least": ">=", "at most": "<=", ">": ">", "<": "<", ">=": ">=", "<=": "<=" };
        return { metric: match[1], operator: operators[match[2]], threshold: Number(match[3]) };
    }

    function thresholdValue(row, query) {
        const metric = metrics[query.metric];
        if (!metric || row.source !== (metric.source || "Merged player seasons")) return null;
        if (row.aggregate) return Object.hasOwn(row.values, query.metric) ? row.values[query.metric] : null;
        // A row for a mid-season move is fine here: numbers from another club's spell were
        // already blanked when the file was read (blankUnmatchedSpells), so they come out unknown.
        // A row that doesn't say whether the player moved has an uncertain scope, so it's skipped.
        if (row.source === "Merged player seasons" && !["True", "False"].includes(row.raw.multi_club)) return null;
        if (metric.source === "OpenPlay player seasons" &&
            (!row.reference || JSON.parse(row.reference)[0] !== auditedOpenPlayFingerprint || row.raw.source_provider !== "openplay (Noah Bair)" ||
                row.raw.source_release !== "data-v0.1.0" || !(row.minutes >= 900))) return null;
        return metric.get(row);
    }

    function meetsThreshold(row, query) {
        const value = thresholdValue(row, query);
        if (value == null) return false;
        if (query.operator === ">") return value > query.threshold;
        if (query.operator === ">=") return value >= query.threshold;
        if (query.operator === "<") return value < query.threshold;
        return value <= query.threshold;
    }

    function reportedProvider(row) {
        if (row.source === "OpenPlay player seasons") return (row.raw.source_provider || "").trim();
        if (row.source === "FPL snapshot") return (row.raw.source || "").trim();
        return "";
    }

    const percentileLevels = [
        { label: "Poor", quantile: 0 },
        { label: "Below Average", quantile: 0.1 },
        { label: "Average", quantile: 0.35 },
        { label: "Good", quantile: 0.65 },
        { label: "Excellent", quantile: 0.8 },
        { label: "Elite", quantile: 0.95 },
    ];

    function percentileRecordEligible(row) {
        return row.aggregate || row.source !== "Merged player seasons" || row.raw.multi_club === "False";
    }

    function percentilePopulation(rows, options) {
        const { source, field, derived, position, season, league, club, minMinutes, sources, providers, valueForRow, eligibleForRow } = options;
        if (!position) return { error: "Select a broad position for the reference population." };
        if (sources && !sources.includes(source)) return { error: `${source} is not among the selected sources.` };
        if (!Number.isFinite(minMinutes) || minMinutes < 0) return { error: "Enter a valid minimum minutes value." };
        let population = filterRows(rows, {
            search: "", sources: [source], providers, position, season, league, club: club || "", minMinutes,
        });
        if (!population.length) return { error: "No eligible source records in this position and filter population." };
        const unique = (values) => [...new Set(values)];
        const seasons = unique(population.map((row) => row.aggregate ? mergedSeasons : canonicalSeason(row.season) || row.season));
        if (seasons.length !== 1) return { error: "Select one season to avoid mixing seasons." };
        const leagues = unique(population.flatMap((row) => row.leagues || [row.league]).map((league) => canonicalLeague(league) || league));
        if (leagues.length !== 1 && league !== topFive) return { error: "Select one league to avoid mixing competitions." };
        const labels = unique(population.map(reportedProvider));
        if (labels.length !== 1) return { error: "Select one source-reported provider label to avoid mixing providers." };
        const datasets = unique(population.map((row) => JSON.parse(row.reference)[0]));
        if (datasets.length !== 1) return { error: "More than one dataset is present for this source; a single reference dataset is required." };
        const byReference = new Map(population.map((row) => [row.reference, row]));
        population = [...byReference.values()];
        const beforeExclusions = population.length;
        population = population.filter(percentileRecordEligible);
        const excludedAmbiguous = beforeExclusions - population.length;
        if (!population.length) return { error: "No eligible records remain after excluding merged rows with multi-club or unverified club scope." };
        const values = population.map((row) => {
            if (eligibleForRow && !eligibleForRow(row, minMinutes)) return null;
            if (valueForRow) return valueForRow(row);
            if (derived && !metricEligible(row, derived, minMinutes)) return null;
            return derived ? thresholdValue(row, { metric: derived }) : rawNumber(row.raw[field]);
        }).filter((value) => value !== null).sort((a, b) => a - b);
        if (!values.length) return { error: "No numeric observations for this field in the reference population." };
        return {
            values, records: population.length, observed: values.length, excludedAmbiguous,
            season: seasons[0] === mergedSeasons ? "2024/25 + 2025/26 (confirmed pairs)" : seasons[0],
            league: leagues.length > 1 ? `Five-league selection (${leagues.join(", ")}); comparability unverified` : leagues[0], provider: labels[0] || "not reported",
            fingerprint: datasets[0], position, source, provisional: values.length < 30,
        };
    }

    function percentileThreshold(values, level, direction) {
        if (!values.length || !Number.isInteger(level) || !percentileLevels[level] || !["higher", "lower"].includes(direction)) {
            throw new Error("A population, qualitative level and explicit metric direction are required.");
        }
        const percent = Math.round(percentileLevels[level].quantile * 100);
        const q = (direction === "higher" ? percent : 100 - percent) / 100;
        const index = (values.length - 1) * q, lower = Math.floor(index), fraction = index - lower;
        return values[lower] + (values[Math.ceil(index)] - values[lower]) * fraction;
    }

    function percentileSummary(values, level, direction) {
        const threshold = percentileThreshold(values, level, direction);
        const percentile = Math.round(percentileLevels[level].quantile * 100);
        return {
            threshold, percentile, topPercent: 100 - percentile,
            matching: values.filter((value) => direction === "higher" ? value >= threshold : value <= threshold).length,
        };
    }

    function filterRows(rows, filters) {
        const search = filters.search.trim().toLocaleLowerCase();
        const matchesLeague = (row) => {
            const leagues = row.leagues || [row.league];
            if (!filters.league) return true;
            if (filters.league === topFive) return leagues.every((league) => canonicalLeague(league));
            const requested = ["Premier League", "La Liga", "Bundesliga", "Serie A", "Ligue 1"].includes(filters.league)
                ? canonicalLeague(filters.league) : null;
            return leagues.every((league) => requested ? canonicalLeague(league) === requested : league === filters.league);
        };
        const matchesSeason = (row) => {
            if (!filters.season) return true;
            if (filters.season === mergedSeasons) return !!row.aggregate;
            return !row.aggregate && (canonicalSeason(filters.season) && canonicalSeason(row.season)
                ? canonicalSeason(row.season) === canonicalSeason(filters.season) : row.season === filters.season);
        };
        return rows.filter((row) =>
            `${row.name} ${row.team}`.toLocaleLowerCase().includes(search) &&
            (!filters.position || row.position.split(",").map((part) => part.trim()).includes(filters.position)) &&
            (!filters.source || row.source === filters.source) &&
            (!filters.sources || filters.sources.includes(row.source)) &&
            (!filters.providers || !filters.providers.length || filters.providers.includes(reportedProvider(row))) &&
            matchesLeague(row) && matchesSeason(row) &&
            (!filters.club || (row.teams || [row.team]).every((team) => team === filters.club)) &&
            (filters.minMinutes === 0 || (row.minutes != null && row.minutes >= filters.minMinutes))
        );
    }

    const api = { sources, topFive, mergedSeasons, aggregateMetrics, canonicalSeason, canonicalLeague, createConfirmedProfile, rawFieldId, parseRawFieldId, parseCsv, normalize, blankUnmatchedSpells, recordReference, prepareDataset, per90, filterRows, reportedProvider, percentileLevels, percentilePopulation, percentileThreshold, percentileSummary, metrics, metricEligible, parseThreshold, thresholdValue, meetsThreshold, rawNumber, parseMetricThreshold, compileMetricQueries, numericColumns, matchesColumn, matchesColumns };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    else root.ScoutingDataCore = api;
})(globalThis);
