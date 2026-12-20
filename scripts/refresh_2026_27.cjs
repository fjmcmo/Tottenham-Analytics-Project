"use strict";

// Builds 2026/27 Premier League player-season totals from FPL-Core-Insights
// (FotMob match stats republished at https://github.com/olbauday/FPL-Core-Insights).
//
//   node scripts/refresh_2026_27.cjs
//
// Writes public/data/player_seasons_2026_27.csv in the same column layout as
// public/data/player_seasons.csv, so Player discovery's roles and sliders work on it.
// Raw downloads are kept in data/raw/fpl_core_insights/2026-27/ (git-ignored).

const fs = require("node:fs");
const path = require("node:path");

const SOURCE = "https://raw.githubusercontent.com/olbauday/FPL-Core-Insights/main/data/2026-2027";
const PROVIDER = "FotMob via FPL-Core-Insights";
const ROOT = path.join(__dirname, "..");
const RAW_DIR = path.join(ROOT, "data", "raw", "fpl_core_insights", "2026-27");
const OUTPUT = path.join(ROOT, "public", "data", "player_seasons_2026_27.csv");
const TEMPLATE = path.join(ROOT, "public", "data", "player_seasons.csv");

// FPL short club names -> the club names already used in player_seasons.csv.
const TEAM_NAMES = {
    "Spurs": "Tottenham", "Man Utd": "Manchester Utd", "Man City": "Manchester City",
    "Nott'm Forest": "Nottingham", "Leeds": "Leeds United",
};
const POSITIONS = { Goalkeeper: "GK", Defender: "DF", Midfielder: "MF", Forward: "FW" };

function parseCsv(text) {
    const rows = [];
    let row = [], cell = "", quoted = false;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (quoted) {
            if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
            else if (ch === '"') quoted = false;
            else cell += ch;
        } else if (ch === '"') quoted = true;
        else if (ch === ",") { row.push(cell); cell = ""; }
        else if (ch === "\n" || ch === "\r") {
            if (ch === "\r" && text[i + 1] === "\n") i++;
            row.push(cell); rows.push(row); row = []; cell = "";
        } else cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    const [header, ...body] = rows.filter((r) => r.length > 1 || r[0]);
    return body.map((cells) => Object.fromEntries(header.map((name, i) => [name, cells[i] ?? ""])));
}

const num = (value) => {
    if (value === undefined || value === null || String(value).trim() === "") return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
};
const id = (value) => String(Math.trunc(Number(value)));

// A season rate is only trustworthy if every match's attempts are known.
// FotMob gives "won" and "won %"; when won is 0 the attempts can't be recovered.
function attemptsFrom(won, percent) {
    if (won === null) return null;
    if (won === 0) return percent === null ? 0 : null;
    return percent > 0 ? Math.round(won / (percent / 100)) : null;
}

function buildPlayerSeasons({ players, teams, matches, stats, shots, header }) {
    const teamByCode = new Map(teams.map((t) => [id(t.code), TEAM_NAMES[t.name] || t.name]));
    const playerById = new Map(players.map((p) => [id(p.player_id), p]));
    const matchById = new Map(matches.map((m) => [m.match_id, m]));

    const penaltyXg = new Map();
    for (const shot of shots) {
        if (shot.situation !== "penalty" || num(shot.player_id) === null) continue;
        const key = `${id(shot.player_id)}|${shot.match_id}`;
        penaltyXg.set(key, (penaltyXg.get(key) || 0) + (num(shot.xg) || 0));
    }

    // One entry per player per match (a postponed match can appear in two gameweek folders).
    const seen = new Set();
    const byPlayer = new Map();
    for (const row of stats) {
        const minutes = num(row.minutes_played);
        if (!minutes || minutes <= 0) continue;
        const pid = id(row.player_id);
        const key = `${pid}|${row.match_id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        if (!byPlayer.has(pid)) byPlayer.set(pid, []);
        // FotMob records goalkeepers' passing in separate gk_ fields (completed passes only,
        // no attempts), so copy them across or keepers would show no passing at all.
        const keeperPassing = {};
        if (row.accurate_passes === "" && row.gk_accurate_passes) keeperPassing.accurate_passes = row.gk_accurate_passes;
        if (row.accurate_long_balls === "" && row.gk_accurate_long_balls) keeperPassing.accurate_long_balls = row.gk_accurate_long_balls;
        byPlayer.get(pid).push({ ...row, ...keeperPassing, penalty_xg: penaltyXg.get(key) || 0 });
    }

    // A stat the source leaves blank in every match of the season (e.g. successful dribbles
    // in 2026/27) isn't recorded at all, so it must stay blank (unknown), not add up to 0.
    // A blank in only some matches still counts as 0, because the source leaves out zeros.
    const allGames = [...byPlayer.values()].flat();
    const recordedCache = new Map();
    const recorded = (field) => {
        if (!recordedCache.has(field)) recordedCache.set(field, allGames.some((g) => num(g[field]) !== null));
        return recordedCache.get(field);
    };

    const out = [];
    for (const [pid, games] of byPlayer) {
        const player = playerById.get(pid);
        if (!player) continue;
        const sum = (field) => recorded(field) ? games.reduce((total, g) => total + (num(g[field]) || 0), 0) : null;
        // Total "won" always counts every match. Attempts (and so the %) only use matches
        // where attempts can be worked out; `fallback` can recover them another way.
        const rated = (wonField, pctField, fallback = () => null) => {
            let knownWon = 0, knownAttempts = 0, complete = true;
            for (const g of games) {
                const w = num(g[wonField]);
                const a = attemptsFrom(w, num(g[pctField])) ?? fallback(g);
                if (a === null) { complete = false; continue; }
                knownWon += w || 0; knownAttempts += a;
            }
            return { won: sum(wonField), attempts: complete ? knownAttempts : null, knownWon, knownAttempts };
        };
        const pct = ({ knownWon, knownAttempts }) => knownAttempts ? (100 * knownWon / knownAttempts) : null;
        // Every duel is either aerial or on the ground, so one can be recovered from the other.
        const duelAttempts = (g) => (num(g.duels_won) || 0) + (num(g.duels_lost) || 0);
        const otherDuels = (wonField, pctField) => (g) => {
            const other = attemptsFrom(num(g[wonField]), num(g[pctField]));
            return other === null ? null : Math.max(0, duelAttempts(g) - other);
        };

        const minutes = sum("minutes_played");
        const per90 = (value) => value === null ? null : value * 90 / minutes;
        const goals = sum("goals"), assists = sum("assists"), shotsTotal = sum("total_shots");
        const xg = sum("xg"), npxg = xg - sum("penalty_xg"), xa = sum("xa");
        const npGoals = goals - sum("penalties_scored");
        const starts = games.filter((g) => num(g.start_min) === 0).length;
        const teamCode = id(player.team_code);
        const singleClub = games.every((g) => {
            const m = matchById.get(g.match_id);
            return m && [id(m.home_team), id(m.away_team)].includes(teamCode);
        });
        const passes = rated("accurate_passes", "accurate_passes_percent");
        const crosses = rated("accurate_crosses", "accurate_crosses_percent");
        const longBalls = rated("accurate_long_balls", "accurate_long_balls_percent");
        const dribbles = rated("successful_dribbles", "successful_dribbles_percent");
        const aerials = rated("aerial_duels_won", "aerial_duels_won_percent", otherDuels("ground_duels_won", "ground_duels_won_percent"));
        const ground = rated("ground_duels_won", "ground_duels_won_percent", otherDuels("aerial_duels_won", "aerial_duels_won_percent"));
        const tackles = rated("tackles_won", "tackles_won_percent");
        const duelsWon = sum("duels_won"), duelsLost = sum("duels_lost");
        const isKeeper = player.position === "Goalkeeper";
        const topSpeeds = games.map((g) => num(g.top_speed)).filter((v) => v !== null);

        const values = {
            league: "ENG-Premier League", season: "2627", season_label: "2026/27",
            team: teamByCode.get(teamCode) || "Unknown", player: `${player.first_name} ${player.second_name}`.trim(),
            pos: POSITIONS[player.position] || "", nineties: (minutes / 90).toFixed(1), season_nineties: (minutes / 90).toFixed(1),
            multi_club: singleClub ? "False" : "True",
            playing_time_mp: games.length, playing_time_starts: starts, playing_time_min: minutes,
            fb_gls: goals, fb_ast: assists, fb_g_a: goals + assists, fb_sh: shotsTotal, fb_sot: sum("shots_on_target"),
            fb_sot_pct: shotsTotal ? 100 * sum("shots_on_target") / shotsTotal : null, fb_g_sh: shotsTotal ? goals / shotsTotal : null,
            us_xg: xg, us_np_xg: npxg, us_xa: xa, us_shots: shotsTotal, us_key_passes: sum("chances_created"),
            us_np_goals: npGoals, us_minutes: minutes,
            np_xg_p90: per90(npxg), xa_p90: per90(xa), shots_p90: per90(shotsTotal), key_passes_p90: per90(sum("chances_created")),
            interceptions_p90: per90(sum("interceptions")), fouls_p90: per90(sum("fouls_committed")),
            tackles_won_p90: per90(sum("tackles_won")), np_g_minus_xg: npGoals - npxg,
            ss_goals: goals, ss_assists: assists, ss_goalsAssistsSum: goals + assists, ss_expectedGoals: xg, ss_expectedAssists: xa,
            ss_bigChancesMissed: sum("big_chances_missed"),
            ss_accuratePasses: passes.won, ss_totalPasses: passes.attempts,
            ss_inaccuratePasses: passes.attempts === null ? null : passes.attempts - passes.won, ss_accuratePassesPercentage: pct(passes),
            ss_accurateFinalThirdPasses: sum("final_third_passes"), ss_keyPasses: sum("chances_created"),
            ss_accurateCrosses: crosses.won, ss_totalCross: crosses.attempts, ss_accurateCrossesPercentage: pct(crosses),
            ss_accurateLongBalls: longBalls.won, ss_totalLongBalls: longBalls.attempts, ss_accurateLongBallsPercentage: pct(longBalls),
            ss_successfulDribbles: dribbles.won, ss_totalContest: dribbles.attempts, ss_successfulDribblesPercentage: pct(dribbles),
            ss_tackles: sum("tackles"), ss_tacklesWon: tackles.won, ss_tacklesWonPercentage: pct(tackles),
            ss_interceptions: sum("interceptions"), ss_ballRecovery: sum("recoveries"), ss_clearances: sum("clearances"),
            ss_outfielderBlocks: sum("blocks"), ss_dribbledPast: sum("dribbled_past"),
            ss_groundDuelsWon: ground.won, ss_groundDuelsWonPercentage: pct(ground),
            ss_aerialDuelsWon: aerials.won, ss_aerialDuelsWonPercentage: pct(aerials),
            ss_aerialLost: aerials.attempts === null ? null : aerials.attempts - aerials.won,
            ss_totalDuelsWon: duelsWon, ss_duelLost: duelsLost,
            ss_totalDuelsWonPercentage: duelsWon + duelsLost ? 100 * duelsWon / (duelsWon + duelsLost) : null,
            ss_wasFouled: sum("was_fouled"), ss_fouls: sum("fouls_committed"), ss_dispossessed: sum("dispossessed"),
            ss_touches: sum("touches"), ss_offsides: sum("offsides"), ss_totalShots: shotsTotal, ss_shotsOnTarget: sum("shots_on_target"),
            ss_penaltyGoals: sum("penalties_scored"), ss_penaltiesTaken: sum("penalties_scored") + sum("penalties_missed"),
            ss_minutesPlayed: minutes, ss_appearances: games.length, ss_matchesStarted: starts,
            ss_numberOfSprints: sum("number_of_sprints"), ss_topSpeed: topSpeeds.length ? Math.max(...topSpeeds) : null,
            ss_saves: isKeeper ? sum("saves") : null, ss_goalsConceded: isKeeper ? sum("goals_conceded") : null,
            ss_goalsPrevented: isKeeper ? sum("goals_prevented") : null, ss_highClaims: isKeeper ? sum("high_claim") : null,
            ss_runsOut: isKeeper ? sum("sweeper_actions") : null,
            // Clean sheet: a keeper who played the whole match while his team conceded nothing.
            ss_cleanSheet: isKeeper ? games.filter((g) => num(g.minutes_played) >= 89 && num(g.team_goals_conceded) === 0).length : null,
            data_provider: PROVIDER,
        };
        out.push(values);
    }
    out.sort((a, b) => a.team.localeCompare(b.team) || a.player.localeCompare(b.player));
    return toCsv(header, out);
}

function toCsv(header, rows) {
    const cell = (value) => {
        if (value === null || value === undefined || (typeof value === "number" && !Number.isFinite(value))) return "";
        const text = typeof value === "number" && !Number.isInteger(value) ? String(Math.round(value * 10000) / 10000) : String(value);
        return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    return [header.join(","), ...rows.map((row) => header.map((name) => cell(row[name])).join(","))].join("\n") + "\n";
}

async function download(relative) {
    const url = `${SOURCE}/${relative.split("/").map(encodeURIComponent).join("/")}`;
    const response = await fetch(url, { headers: { "User-Agent": "tottenham-analytics-refresh" } });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`);
    const text = await response.text();
    const file = path.join(RAW_DIR, relative);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
    return text;
}

async function main() {
    const players = parseCsv(await download("players.csv"));
    const teams = parseCsv(await download("teams.csv"));
    await download("playerstats.csv"); // injury/availability news, used by the squad analysis
    const matches = [], stats = [], shots = [];
    let played = 0;
    for (let gw = 1; gw <= 38; gw++) {
        const folder = `By Tournament/Premier League/GW${gw}`;
        const gwStats = await download(`${folder}/playermatchstats.csv`);
        if (!gwStats) continue;
        const rows = parseCsv(gwStats);
        if (!rows.length) continue; // fixtures not played yet
        played = gw;
        stats.push(...rows);
        matches.push(...parseCsv((await download(`${folder}/matches.csv`)) || ""));
        shots.push(...parseCsv((await download(`${folder}/shots.csv`)) || ""));
    }
    const templateHeader = fs.readFileSync(TEMPLATE, "utf8").split(/\r?\n/, 1)[0].split(",");
    const csv = buildPlayerSeasons({ players, teams, matches, stats, shots, header: [...templateHeader, "data_provider"] });
    fs.writeFileSync(OUTPUT, csv);
    const rowCount = csv.trim().split("\n").length - 1;
    console.log(`Gameweeks with data: up to GW${played}. Matches: ${new Set(matches.map((m) => m.match_id)).size}. Player-seasons written: ${rowCount} -> ${path.relative(ROOT, OUTPUT)}`);
}

if (require.main === module) main().catch((error) => { console.error(error.message); process.exit(1); });

module.exports = { parseCsv, buildPlayerSeasons, attemptsFrom };
