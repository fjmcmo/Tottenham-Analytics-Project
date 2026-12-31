"use strict";

// Builds the Tottenham squad analysis (app/data/squad_2026_27.json) from:
//   - 2026/27 Premier League match data (run scripts/refresh_2026_27.cjs first)
//   - 2024/25 and 2025/26 player seasons (public/data/player_seasons.csv)
//   - positions and ages listed in the FotMob player reports (scripts/squad_report_positions.json)
//
//   node scripts/build_squad_2026_27.cjs
//
// The rules that flag a position are fixed in POSITION_RULES below and shown on the
// page, so the result comes from the data, not from anyone's opinion.

const fs = require("node:fs");
const path = require("node:path");
const { parseCsv } = require("./refresh_2026_27.cjs");
const { blankUnmatchedSpells } = require("../public/scouting-data-core.js");

const ROOT = path.join(__dirname, "..");
const RAW = path.join(ROOT, "data", "raw", "fpl_core_insights", "2026-27");
// Lives next to the Flask app because Vercel does not bundle public/ into the server.
const OUTPUT = path.join(ROOT, "app", "data", "squad_2026_27.json");
// The same weak stats, in Player discovery's IDs, so the squad review can hand them over.
const NEEDS_OUTPUT = path.join(ROOT, "public", "data", "squad_needs.json");
const read = (file) => parseCsv(fs.readFileSync(file, "utf8"));
const num = (value) => value === undefined || value === "" ? null : Number(value);

// Who is who across sources. Each prior-season row was checked by club history and
// birth year against the age in the FotMob report; look-alike names were rejected
// (e.g. Pedro of Lazio, Alphonso Davies, Carlos Romero, Christian Günter).
const SQUAD = [
    { fpl: 496, name: "Antonín Kinský", report: "Antonin Kinsky", prior: [["2024/25", "Antonín Kinský", "Tottenham"], ["2025/26", "Antonín Kinský", "Tottenham"]] },
    { fpl: 497, name: "Martin Dúbravka", report: "Martin Dubravka", prior: [["2024/25", "Martin Dúbravka", "Newcastle"], ["2025/26", "Martin Dúbravka", "Burnley"]] },
    { fpl: 495, name: "Brandon Austin", report: "Brandon Austin", prior: [["2024/25", "Brandon Austin", "Tottenham"]] },
    { fpl: 671, name: "Luca Gunter", report: null, position: "Keeper", prior: [] },
    { fpl: 112, name: "Jan Paul van Hecke", report: "Jan Paul van Hecke", prior: [["2024/25", "Jan Paul van Hecke", "Brighton"], ["2025/26", "Jan Paul van Hecke", "Brighton"]] },
    { fpl: 503, name: "Micky van de Ven", report: "Micky van de Ven", prior: [["2024/25", "Micky van de Ven", "Tottenham"], ["2025/26", "Micky van de Ven", "Tottenham"]] },
    { fpl: 498, name: "Marcos Senesi", report: "Marcos Senesi", prior: [["2024/25", "Marcos Senesi", "Bournemouth"], ["2025/26", "Marcos Senesi", "Bournemouth"]] },
    { fpl: 147, name: "Tosin Adarabioyo", report: "Tosin Adarabioyo", prior: [["2024/25", "Tosin Adarabioyo", "Chelsea"], ["2025/26", "Tosin Adarabioyo", "Chelsea"]] },
    { fpl: 508, name: "Ben Davies", report: "Ben Davies", prior: [["2024/25", "Ben Davies", "Tottenham"], ["2025/26", "Ben Davies", "Tottenham"]] },
    { fpl: 509, name: "Jun'ai Byfield", report: null, position: "Defender", prior: [["2025/26", "Jun'ai Byfield", "Tottenham"]] },
    { fpl: 510, name: "James Rowswell", report: null, position: "Defender", prior: [["2025/26", "James Rowswell", "Tottenham"]] },
    { fpl: 499, name: "Pedro Porro", report: "Pedro Porro", prior: [["2024/25", "Pedro Porro", "Tottenham"], ["2025/26", "Pedro Porro", "Tottenham"]] },
    { fpl: 502, name: "Andrew Robertson", report: "Andrew Robertson", prior: [["2024/25", "Andy Robertson", "Liverpool"], ["2025/26", "Andy Robertson", "Liverpool"]] },
    { fpl: 506, name: "Destiny Udogie", report: "Destiny Udogie", prior: [["2024/25", "Destiny Udogie", "Tottenham"], ["2025/26", "Destiny Udogie", "Tottenham"]] },
    { fpl: 455, name: "Sandro Tonali", report: "Sandro Tonali", prior: [["2024/25", "Sandro Tonali", "Newcastle"], ["2025/26", "Sandro Tonali", "Newcastle"]] },
    { fpl: 516, name: "Rodrigo Bentancur", report: "Rodrigo Bentancur", prior: [["2024/25", "Rodrigo Bentancur", "Tottenham"], ["2025/26", "Rodrigo Bentancur", "Tottenham"]] },
    { fpl: 522, name: "Archie Gray", report: "Archie Gray", prior: [["2024/25", "Archie Gray", "Tottenham"], ["2025/26", "Archie Gray", "Tottenham"]] },
    { fpl: 525, name: "Mateus Fernandes", report: "Mateus Fernandes", prior: [["2024/25", "Mateus Fernandes", "Southampton"], ["2025/26", "Mateus Fernandes", "West Ham"]] },
    { fpl: 520, name: "Lucas Bergvall", report: "Lucas Bergvall", prior: [["2024/25", "Lucas Bergvall", "Tottenham"], ["2025/26", "Lucas Bergvall", "Tottenham"]] },
    { fpl: 519, name: "Conor Gallagher", report: "Conor Gallagher", prior: [["2024/25", "Conor Gallagher", "Atlético Madrid"], ["2025/26", "Conor Gallagher", "Atlético Madrid"], ["2025/26", "Conor Gallagher", "Tottenham"]] },
    { fpl: 524, name: "Callum Olusesi", report: null, position: "Midfielder", prior: [["2025/26", "Callum Olusesi", "Tottenham"]] },
    { fpl: 515, name: "James Maddison", report: "James Maddison", prior: [["2024/25", "James Maddison", "Tottenham"], ["2025/26", "James Maddison", "Tottenham"]] },
    { fpl: 601, name: "Luca Williams-Barnett", report: "Luca Williams-Barnett", prior: [] },
    { fpl: 513, name: "Xavi Simons", report: "Xavi Simons", prior: [["2024/25", "Xavi Simons", "RB Leipzig"], ["2025/26", "Xavi Simons", "RB Leipzig"], ["2025/26", "Xavi Simons", "Tottenham"]] },
    { fpl: 512, name: "Mohammed Kudus", report: "Mohammed Kudus", prior: [["2024/25", "Mohammed Kudus", "West Ham"], ["2025/26", "Mohammed Kudus", "Tottenham"]] },
    { fpl: 403, name: "Savinho", report: "Savio", prior: [["2024/25", "Sávio", "Manchester City"], ["2025/26", "Sávio", "Manchester City"]] },
    { fpl: 514, name: "Mathys Tel", report: "Mathys Tel", prior: [["2024/25", "Mathys Tel", "Bayern Munich"], ["2024/25", "Mathys Tel", "Tottenham"], ["2025/26", "Mathys Tel", "Tottenham"]] },
    { fpl: 517, name: "Wilson Odobert", report: "Wilson Odobert", prior: [["2024/25", "Wilson Odobert", "Tottenham"], ["2025/26", "Wilson Odobert", "Tottenham"]] },
    { fpl: 521, name: "Dejan Kulusevski", report: "Dejan Kulusevski", prior: [["2024/25", "Dejan Kulusevski", "Tottenham"]] },
    { fpl: 578, name: "Mykhailo Mudryk", report: "Mykhaylo Mudryk", prior: [["2024/25", "Mykhailo Mudryk", "Chelsea"]] },
    { fpl: 401, name: "Omar Marmoush", report: "Omar Marmoush", prior: [["2024/25", "Omar Marmoush", "Frankfurt"], ["2024/25", "Omar Marmoush", "Manchester City"], ["2025/26", "Omar Marmoush", "Manchester City"]] },
    { fpl: 526, name: "Dominic Solanke", report: "Dominic Solanke", prior: [["2024/25", "Dominic Solanke", "Tottenham"], ["2025/26", "Dominic Solanke", "Tottenham"]] },
];

// FotMob report position -> analysis group.
const GROUP_OF = {
    "Keeper": "GK", "Center-Back": "CB", "CB": "CB", "Right-Back": "RB", "Right Wing Back": "RB",
    "Left-Back": "LB", "Left Wing Back": "LB", "Defensive Midfielder": "CM", "Central Midfielder": "CM",
    "Attacking Midfielder": "AM", "Right Winger": "W", "Left Winger": "W", "Right Midfielder": "W", "Left Midfielder": "W",
    "Striker": "ST",
};

const per90 = (field, minutes) => (r) => { const v = num(r[field]), m = num(r[minutes]); return v === null || !m ? null : v * 90 / m; };
const raw = (field) => (r) => num(r[field]);
const M = {
    goalsPrevented: { label: "Goals prevented / 90", get: per90("ss_goalsPrevented", "ss_minutesPlayed") },
    savePct: { label: "Save %", get: (r) => { const s = num(r.ss_saves), c = num(r.ss_goalsConceded); return s === null || c === null || s + c === 0 ? null : 100 * s / (s + c); } },
    passPct: { label: "Pass accuracy %", get: raw("ss_accuratePassesPercentage") },
    longBallPct: { label: "Long-ball accuracy %", get: raw("ss_accurateLongBallsPercentage") },
    highClaims: { label: "High claims / 90", get: per90("ss_highClaims", "ss_minutesPlayed") },
    aerialPct: { label: "Aerial duels won %", get: raw("ss_aerialDuelsWonPercentage") },
    aerialsWon: { label: "Aerial duels won / 90", get: per90("ss_aerialDuelsWon", "ss_minutesPlayed") },
    tacklesWon: { label: "Tackles won / 90", get: per90("ss_tacklesWon", "ss_minutesPlayed") },
    interceptions: { label: "Interceptions / 90", get: per90("ss_interceptions", "ss_minutesPlayed") },
    clearances: { label: "Clearances / 90", get: per90("ss_clearances", "ss_minutesPlayed") },
    longBalls: { label: "Accurate long balls / 90", get: per90("ss_accurateLongBalls", "ss_minutesPlayed") },
    dribbledPast: { label: "Dribbled past / 90", get: per90("ss_dribbledPast", "ss_minutesPlayed"), lowerIsBetter: true },
    groundPct: { label: "Ground duels won %", get: raw("ss_groundDuelsWonPercentage") },
    crosses: { label: "Accurate crosses / 90", get: per90("ss_accurateCrosses", "ss_minutesPlayed") },
    keyPasses: { label: "Chances created / 90", get: per90("ss_keyPasses", "ss_minutesPlayed") },
    finalThird: { label: "Final-third passes / 90", get: per90("ss_accurateFinalThirdPasses", "ss_minutesPlayed") },
    passes: { label: "Accurate passes / 90", get: per90("ss_accuratePasses", "ss_minutesPlayed") },
    recoveries: { label: "Ball recoveries / 90", get: per90("ss_ballRecovery", "ss_minutesPlayed") },
    dispossessed: { label: "Dispossessed / 90", get: per90("ss_dispossessed", "ss_minutesPlayed"), lowerIsBetter: true },
    xa: { label: "xA / 90", get: per90("us_xa", "us_minutes") },
    npxg: { label: "Non-penalty xG / 90", get: per90("us_np_xg", "us_minutes") },
    npGoals: { label: "Non-penalty goals / 90", get: per90("us_np_goals", "us_minutes") },
    shots: { label: "Shots / 90", get: per90("fb_sh", "playing_time_min") },
    dribbles: { label: "Successful dribbles / 90", get: per90("ss_successfulDribbles", "ss_minutesPlayed") },
    dribblePct: { label: "Dribble success %", get: raw("ss_successfulDribblesPercentage") },
};

const GROUPS = [
    { key: "GK", label: "Goalkeeper", caveat: "For 2026/27, FotMob only reports keepers' completed passes, not attempts, so this season's passing is measured by volume (accurate passes and long balls per 90), not accuracy. Volume also reflects how much a team builds from the back.", broad: ["GK"], metrics: ["goalsPrevented", "savePct", "passPct", "longBallPct", "passes", "longBalls", "highClaims"] },
    { key: "CB", label: "Centre-back", caveat: "Centre-backs are compared with all defenders, including fullbacks, so their aerial and clearance percentiles run high and their crossing-type numbers would run low (crossing is not scored here).", broad: ["DF"], metrics: ["aerialPct", "aerialsWon", "tacklesWon", "interceptions", "clearances", "passPct", "longBalls", "dribbledPast"] },
    { key: "RB", label: "Right-back", caveat: "Fullbacks are compared with all defenders, including centre-backs (the league data does not separate them), so their crossing and chance-creation percentiles run high and their interception and duel percentiles run low.", broad: ["DF"], metrics: ["tacklesWon", "interceptions", "groundPct", "dribbledPast", "crosses", "keyPasses", "finalThird", "xa"] },
    { key: "LB", label: "Left-back", caveat: "Fullbacks are compared with all defenders, including centre-backs (the league data does not separate them), so their crossing and chance-creation percentiles run high and their interception and duel percentiles run low.", broad: ["DF"], metrics: ["tacklesWon", "interceptions", "groundPct", "dribbledPast", "crosses", "keyPasses", "finalThird", "xa"] },
    { key: "CM", label: "Central midfield", caveat: "Central midfielders are compared with all midfielders, including wingers listed as midfielders.", broad: ["MF"], metrics: ["passes", "passPct", "finalThird", "keyPasses", "tacklesWon", "interceptions", "recoveries", "dispossessed"] },
    { key: "AM", label: "Attacking midfield", caveat: "Attacking midfielders are compared with all midfielders and forwards, because the league data has no separate No. 10 position.", broad: ["MF", "FW"], metrics: ["npxg", "xa", "keyPasses", "dribbles", "finalThird", "shots"] },
    { key: "W", label: "Wingers", caveat: "Wingers are compared with all midfielders and forwards, because the league data has no separate winger position.", broad: ["MF", "FW"], metrics: ["npxg", "xa", "keyPasses", "dribbles", "dribblePct", "crosses"] },
    { key: "ST", label: "Striker", broad: ["FW"], metrics: ["npxg", "npGoals", "shots", "xa", "aerialsWon", "aerialPct", "keyPasses"] },
];

const POSITION_RULES = {
    qualityBelow: 50, // most-used player's combined percentile
    backupBelow: 40, // best backup's combined percentile
    backupEvidenceMinutes: 900, // minutes of evidence a backup needs to count
    ageFrom: 31, // most-used player's age
    availabilityBelow: 0.5, // share of league minutes played in 2025/26 (all clubs)
};
const MIN_POPULATION_MINUTES = { "2026/27": 450, "2025/26": 900, "2024/25": 900 };
const LEAGUE_MATCHES = { "GER-Bundesliga": 34 };

function percentile(values, value, lowerIsBetter) {
    if (value === null || !values.length) return null;
    const below = values.filter((v) => lowerIsBetter ? v > value : v < value).length;
    const equal = values.filter((v) => v === value).length;
    return Math.round(100 * (below + equal / 2) / values.length);
}

function ordinal(n) {
    const tens = n % 100, ones = n % 10;
    const suffix = tens >= 11 && tens <= 13 ? "th" : ones === 1 ? "st" : ones === 2 ? "nd" : ones === 3 ? "rd" : "th";
    return `${n}${suffix}`;
}

const STRENGTH_FROM = 65;
const WEAKNESS_BELOW = 35;
const TREND_POINTS = 10; // change in season score that counts as a trend
// "Most-used" is the player with the most league minutes this season. The data can't see
// injuries or the manager's choices, so reports also show the best-rated option.
const REASONS = {
    quality: "the most-used player's output is below a typical player in his position",
    depth: "the drop-off to the next option is large",
    age: "the most-used player is at the age where decline and succession become a concern",
    minutes: "the most-used player hasn't carried a full season's workload recently",
};
const shareIn2526 = (player) => player.seasons.filter((s) => s.season === "2025/26").reduce((t, s) => t + s.share, 0);
const availabilityOf = (p) => `${p.name} played ${shareIn2526(p)}% of league minutes in 2025/26 and ${p.share2627}% this season${p.news ? ` and is currently out (${p.news})` : ""}`;
const listOf = (items) => items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
// Lower-case only the first letter so labels like "xA / 90" keep their capitals.
const lowerFirst = (text) => text.charAt(0).toLowerCase() + text.slice(1);
const statList = (metrics) => listOf(metrics.map((m) => `${lowerFirst(m.label)} (${ordinal(m.percentile)})`));

// Every sentence below is built from the numbers, so the report can't drift from the data.
function describePlayer(first, spursMinutesAvailable) {
        const ranked = first.metricSummary.filter((m) => m.percentile !== null).sort((a, b) => b.percentile - a.percentile);
        const strengths = ranked.filter((m) => m.percentile >= STRENGTH_FROM).slice(0, 3);
        const weaknesses = ranked.filter((m) => m.percentile < WEAKNESS_BELOW).reverse().slice(0, 3);
        const order = ["2024/25", "2025/26", "2026/27"];
        const bySeason = order.map((season) => {
            const rows = first.seasons.filter((s) => s.season === season && s.score !== null);
            const minutes = rows.reduce((t, s) => t + s.minutes, 0);
            return minutes ? { season, minutes, score: Math.round(rows.reduce((t, s) => t + s.score * s.minutes, 0) / minutes), clubs: rows.map((s) => s.club).join(" / ") } : null;
        }).filter(Boolean);
        const solid = bySeason.filter((s) => s.minutes >= (s.season === "2026/27" ? 450 : 900));
        let trend = "There isn't enough playing time across seasons to judge a trend.";
        if (solid.length >= 2) {
            const change = solid[solid.length - 1].score - solid[0].score;
            trend = Math.abs(change) < TREND_POINTS ? `His level has been steady (${solid[0].score} in ${solid[0].season}, ${solid[solid.length - 1].score} in ${solid[solid.length - 1].season}).`
                : change > 0 ? `He is improving: ${solid[0].score} in ${solid[0].season} to ${solid[solid.length - 1].score} in ${solid[solid.length - 1].season}.`
                    : `His output has dropped: ${solid[0].score} in ${solid[0].season} to ${solid[solid.length - 1].score} in ${solid[solid.length - 1].season}.`;
        }
        const paragraphs = [
            `${first.name}${first.age !== null ? ` (${first.age})` : ""} has played ${first.minutes2627.toLocaleString("en-GB")} of ${spursMinutesAvailable.toLocaleString("en-GB")} Premier League minutes this season (${first.share2627}%). Across ${first.evidenceMinutes.toLocaleString("en-GB")} minutes since 2024/25 he combines to the ${ordinal(first.combined ?? 0)} percentile for the position.`,
            `Season by season: ${bySeason.map((s) => `${s.season} ${s.score} (${s.clubs}, ${s.minutes.toLocaleString("en-GB")} min)`).join("; ")}. ${trend}`,
            strengths.length ? `Strongest areas: ${statList(strengths)}.` : `No stat stands out at the ${ordinal(STRENGTH_FROM)} percentile or above.`,
            weaknesses.length ? `Weakest areas: ${statList(weaknesses)}.` : `No stat falls below the ${ordinal(WEAKNESS_BELOW)} percentile.`,
        ];
        if (first.news) paragraphs.push(`Current status: ${first.news}.`);
        return paragraphs;
}

function writeReport(position, spursMinutesAvailable) {
    const { first, bestRated, bestBackup, flags, need, players } = position;
    const reasons = flags.map((f) => REASONS[f.code]);
    // Worded as what the data shows, not as a recommendation: stats can't see everything.
    let verdict = need === "High" ? `The data flags this position on ${flags.length} rules: ${listOf(reasons)}.`
        : need === "Medium" ? `The data raises one question: ${listOf(reasons)}. On its own that's something to look into, not a case for a signing.`
            : "The data doesn't flag this position. The most-used player performs at or above a typical level for the position, there's a usable backup, and none of the rules triggered.";
    // If the players who have been playing are below par but better-rated ones exist,
    // say so: that points to availability, not a lack of quality in the squad.
    const betterOptions = players.filter((p) => p.role === "primary" && p !== first && p.evidenceMinutes >= POSITION_RULES.backupEvidenceMinutes &&
        p.combined !== null && p.combined >= POSITION_RULES.qualityBelow).sort((a, b) => b.combined - a.combined);
    if (flags.some((f) => f.code === "quality") && betterOptions.length) {
        verdict += ` Better-rated options are in the squad (${listOf(betterOptions.map((p) => `${p.name}, ${p.combined}`))}), but ${listOf(betterOptions.map(availabilityOf))}. To the data, the gap looks like availability more than quality.`;
    }

    const sections = [];
    if (first) sections.push({ heading: `Most-used this season: ${first.name}`, paragraphs: describePlayer(first, spursMinutesAvailable) });
    if (bestRated && bestRated !== first) {
        sections.push({ heading: `Best-rated option: ${bestRated.name}`, paragraphs: [`${availabilityOf(bestRated)}.`, ...describePlayer(bestRated, spursMinutesAvailable)] });
    }

    const others = players.filter((p) => p !== first);
    const depth = others.map((p) => {
        const top = p.metricSummary.filter((m) => m.percentile !== null).sort((a, b) => b.percentile - a.percentile)[0];
        const role = p.role === "cover" ? `cover, listed as ${p.primary}` : p.primary;
        if (!p.evidenceMinutes) return `${p.name} (${role}): no top-five-league minutes in the data.`;
        if (p.evidenceMinutes < POSITION_RULES.backupEvidenceMinutes) return `${p.name} (${role}): only ${p.evidenceMinutes} minutes of evidence, too few to judge.`;
        return `${p.name} (${role}${p.age !== null ? `, ${p.age}` : ""}): ${ordinal(p.combined)} percentile over ${p.evidenceMinutes.toLocaleString("en-GB")} minutes${top ? `, highest stat ${lowerFirst(top.label)} (${ordinal(top.percentile)})` : ""}.${p.news ? ` ${p.news}.` : ""}`;
    });
    const gap = first && bestBackup && first.combined !== null ? first.combined - bestBackup.combined : null;
    const depthSummary = !bestBackup ? "There is no backup with enough evidence to rely on."
        : gap >= 0 ? `The best backup, ${bestBackup.name}, is ${gap} points below the most-used player.`
            : `The best backup, ${bestBackup.name}, actually scores ${-gap} points higher than the most-used player${bestBackup.role === "cover" ? ", though he is listed at another position" : ""}.`;
    sections.push({ heading: "Depth", paragraphs: [depthSummary], bullets: depth });

    // Which stats the players listed at this position are weakest in, weighted by evidence.
    const core = players.filter((p) => p.role === "primary" && p.evidenceMinutes > 0);
    const groupStats = position.metrics.map((label, i) => {
        const usable = core.filter((p) => p.metricSummary[i].percentile !== null);
        const weight = usable.reduce((t, p) => t + p.evidenceMinutes, 0);
        return { key: position.metricKeys[i], label, percentile: weight ? Math.round(usable.reduce((t, p) => t + p.metricSummary[i].percentile * p.evidenceMinutes, 0) / weight) : null };
    }).filter((m) => m.percentile !== null).sort((a, b) => a.percentile - b.percentile);
    const gaps = groupStats.slice(0, 3);
    if (gaps.length) {
        sections.push({ heading: need === "Low" ? "If Spurs did recruit here" : "Where the data says this group is weakest", paragraphs: [
            `Weighted across ${listOf(core.map((p) => p.name))}, the position group is weakest in ${statList(gaps)}. By the data, a player strong in those areas would add the most here.`,
        ] });
    }
    return { verdict, sections, signingStats: gaps.map(({ key, label, percentile }) => ({ key, label, percentile })), caveat: GROUPS.find((g) => g.key === position.key).caveat || null };
}

// Squad-review stat -> Player discovery stat ID. Save % has no Discovery equivalent.
const DISCOVERY_IDS = {
    goalsPrevented: "advanced:merged-goals-prevented", savePct: null,
    passPct: "merged-player-seasons:ss_accuratePassesPercentage", longBallPct: "merged-player-seasons:ss_accurateLongBallsPercentage",
    highClaims: "advanced:merged-high-claims", aerialPct: "merged-player-seasons:ss_aerialDuelsWonPercentage",
    aerialsWon: "advanced:merged-aerials-won", tacklesWon: "advanced:merged-tackles-won", interceptions: "advanced:merged-interceptions",
    clearances: "advanced:merged-clearances", longBalls: "advanced:merged-long-balls", dribbledPast: "advanced:merged-dribbled-past",
    groundPct: "merged-player-seasons:ss_groundDuelsWonPercentage", crosses: "advanced:merged-crosses", keyPasses: "advanced:merged-key-passes",
    finalThird: "advanced:merged-final-third", passes: "advanced:merged-passes", recoveries: "advanced:merged-recoveries",
    dispossessed: "advanced:merged-dispossessed", xa: "advanced:xa", npxg: "advanced:merged-npxg", npGoals: "advanced:merged-np-goals",
    shots: "advanced:shots", dribbles: "advanced:merged-dribbles", dribblePct: "merged-player-seasons:ss_successfulDribblesPercentage",
};
// Discovery filters by one broad position; attacking midfield uses MF and wingers FW.
const DISCOVERY_POSITION = { GK: "GK", CB: "DF", RB: "DF", LB: "DF", CM: "MF", AM: "MF", W: "FW", ST: "FW" };

function discoveryNeeds(result) {
    const positions = {};
    for (const p of result.positions) {
        positions[p.key] = {
            label: p.label, need: p.need, position: DISCOVERY_POSITION[p.key], verdict: p.report.verdict,
            stats: p.report.signingStats.map((s) => ({
                label: s.label, squadPercentile: s.percentile, id: DISCOVERY_IDS[s.key],
                direction: M[s.key].lowerIsBetter ? "lower" : "higher",
            })),
        };
    }
    return { dataThrough: result.dataThrough, positions };
}

function build() {
    const current = read(path.join(ROOT, "public", "data", "player_seasons_2026_27.csv"));
    // A player who moved mid-season has one row per club, but the file's SofaScore and Understat
    // numbers belong to only one of those spells. Blank them on the other rows (the same rule the
    // site uses), so no season is scored with another club's stats.
    const past = blankUnmatchedSpells(read(path.join(ROOT, "public", "data", "player_seasons.csv")));
    // Positions and ages from the FotMob reports, saved in a small committed file so this
    // build also runs on GitHub, where the local-only report files are not available.
    const reportProfiles = JSON.parse(fs.readFileSync(path.join(__dirname, "squad_report_positions.json"), "utf8")).players;
    const fplPlayers = read(path.join(RAW, "players.csv"));
    const fplStats = read(path.join(RAW, "playerstats.csv"));
    const matchFolders = fs.readdirSync(path.join(RAW, "By Tournament", "Premier League"));
    const spursMatches = new Set();
    let lastKickoff = "";
    for (const folder of matchFolders) {
        const file = path.join(RAW, "By Tournament", "Premier League", folder, "matches.csv");
        if (!fs.existsSync(file)) continue;
        // Only matches whose player stats have been published count as "data through".
        const statsFile = path.join(RAW, "By Tournament", "Premier League", folder, "playermatchstats.csv");
        const withStats = new Set(fs.existsSync(statsFile) ? read(statsFile).map((r) => r.match_id) : []);
        for (const m of read(file)) {
            if (m.finished !== "True" || !withStats.has(m.match_id)) continue;
            if (m.kickoff_time > lastKickoff) lastKickoff = m.kickoff_time;
            if ([m.home_team, m.away_team].some((code) => String(Math.trunc(Number(code))) === "6")) spursMatches.add(m.match_id);
        }
    }
    const spursMinutesAvailable = spursMatches.size * 90;

    const latestNews = new Map();
    for (const r of fplStats) if (!latestNews.has(r.id) || Number(r.gw) >= Number(latestNews.get(r.id).gw)) latestNews.set(r.id, r);
    const fplById = new Map(fplPlayers.map((p) => [String(p.player_id), p]));

    const seasonRows = (label) => label === "2026/27" ? current : past.filter((r) => r.season_label === label);
    const broadOf = (row) => (row.pos || "").split(",")[0];
    const populationCache = new Map();
    function population(season, league, broad) {
        const key = `${season}|${league}|${broad.join()}`;
        if (!populationCache.has(key)) {
            populationCache.set(key, seasonRows(season).filter((r) => r.league === league && broad.includes(broadOf(r)) &&
                Number(r.playing_time_min) >= MIN_POPULATION_MINUTES[season] && r.multi_club === "False"));
        }
        return populationCache.get(key);
    }

    function scoreSeason(row, group, season) {
        const pool = population(season, row.league, group.broad);
        const metrics = group.metrics.map((id) => {
            const metric = M[id], value = metric.get(row);
            const values = pool.map((r) => metric.get(r)).filter((v) => v !== null);
            return { label: metric.label, value: value === null ? null : Math.round(value * 100) / 100, percentile: percentile(values, value, metric.lowerIsBetter), lowerIsBetter: !!metric.lowerIsBetter };
        });
        const scored = metrics.filter((m) => m.percentile !== null);
        // Needs at least half the position's stats, like Discovery's fit score, so a season with
        // only one or two numbers (e.g. goals alone for a mid-season move) isn't scored on those.
        const enough = scored.length > 0 && scored.length >= metrics.length / 2;
        return { metrics, score: enough ? Math.round(scored.reduce((t, m) => t + m.percentile, 0) / scored.length) : null, poolSize: pool.length };
    }

    const players = SQUAD.map((entry) => {
        const fpl = fplById.get(String(entry.fpl));
        const news = latestNews.get(String(entry.fpl)) || {};
        const report = entry.report ? reportProfiles[entry.report] || null : null;
        const primary = report ? report.primary : entry.position;
        const secondary = report ? report.secondary.split(/[,;]/).map((s) => s.trim()).filter((s) => GROUP_OF[s]) : [];
        const rows = [];
        const live = current.find((r) => r.team === "Tottenham" && fpl && r.player === `${fpl.first_name} ${fpl.second_name}`.trim());
        if (live) rows.push(["2026/27", live]);
        for (const [season, name, team] of entry.prior) {
            const row = past.find((r) => r.season_label === season && r.player === name && r.team === team);
            if (!row) throw new Error(`Prior season not found: ${season} ${name} (${team})`);
            rows.push([season, row]);
        }
        const born = rows.map(([, r]) => num(r.born)).find((b) => b);
        const age = report && report.age !== null ? report.age : born ? 2026 - born : null;
        return { entry, fpl, news, primary, secondary, rows, age };
    });

    function evaluate(player, group) {
        const seasons = player.rows.map(([season, row]) => {
            const { metrics, score, poolSize } = scoreSeason(row, group, season);
            const minutes = Number(row.playing_time_min);
            const available = season === "2026/27" ? spursMinutesAvailable : (LEAGUE_MATCHES[row.league] || 38) * 90;
            // sourceKey: the exact data row, in the same form Player discovery uses, so the Squad
            // page can open this season's full profile without ever matching players by name.
            const sourceKey = JSON.stringify([row.league, row.season_label, row.team, row.player]);
            // nation: from this exact row (2026/27 rows have none), so the server needn't read the CSV.
            return { season, club: row.team, league: row.league.replace(/^[A-Z]{3}-/, ""), minutes, share: Math.round(100 * minutes / available), score, poolSize, metrics, sourceKey, nation: (row.nation || "").trim() };
        });
        const weighted = seasons.filter((s) => s.score !== null);
        const evidence = weighted.reduce((t, s) => t + s.minutes, 0);
        const combined = evidence ? Math.round(weighted.reduce((t, s) => t + s.score * s.minutes, 0) / evidence) : null;
        // Each stat combined across seasons the same way, so reports can name strengths and weaknesses.
        const metricSummary = group.metrics.map((id, i) => {
            const usable = seasons.filter((s) => s.metrics[i].percentile !== null);
            const minutes = usable.reduce((t, s) => t + s.minutes, 0);
            return { label: M[id].label, percentile: minutes ? Math.round(usable.reduce((t, s) => t + s.metrics[i].percentile * s.minutes, 0) / minutes) : null };
        });
        return { seasons, combined, evidenceMinutes: evidence, metricSummary };
    }

    const positions = GROUPS.map((group) => {
        const members = players.filter((p) => GROUP_OF[p.primary] === group.key || p.secondary.some((s) => GROUP_OF[s] === group.key));
        const evaluated = members.map((p) => {
            const result = evaluate(p, group);
            const live = result.seasons.find((s) => s.season === "2026/27");
            return {
                name: p.entry.name, primary: p.primary, role: GROUP_OF[p.primary] === group.key ? "primary" : "cover",
                age: p.age, status: p.news.status || "", news: p.news.news || "",
                minutes2627: live ? live.minutes : 0, share2627: live ? live.share : 0, ...result,
            };
        }).sort((a, b) => b.minutes2627 - a.minutes2627 || (b.combined ?? -1) - (a.combined ?? -1));
        const primaries = evaluated.filter((p) => p.role === "primary");
        const first = primaries[0] || evaluated[0] || null;
        // Highest-rated player listed at this position, whoever has been playing.
        const bestRated = primaries.filter((p) => p.evidenceMinutes >= POSITION_RULES.backupEvidenceMinutes && p.combined !== null)
            .sort((a, b) => b.combined - a.combined)[0] || null;
        const backups = evaluated.filter((p) => p !== first && p.evidenceMinutes >= POSITION_RULES.backupEvidenceMinutes && p.combined !== null);
        const bestBackup = backups.sort((a, b) => b.combined - a.combined)[0] || null;
        const flags = [];
        if (!first || first.combined === null) flags.push({ code: "quality", text: "No regularly used player with enough data to assess." });
        else if (first.combined < POSITION_RULES.qualityBelow) flags.push({ code: "quality", text: `Most-used player ${first.name} combines to the ${ordinal(first.combined)} percentile for the position (below ${POSITION_RULES.qualityBelow}).` });
        if (!bestBackup) flags.push({ code: "depth", text: `No backup with at least ${POSITION_RULES.backupEvidenceMinutes} minutes of evidence.` });
        else if (bestBackup.combined < POSITION_RULES.backupBelow) flags.push({ code: "depth", text: `Best backup ${bestBackup.name} combines to the ${ordinal(bestBackup.combined)} percentile (below ${POSITION_RULES.backupBelow}).` });
        if (first && first.age !== null && first.age >= POSITION_RULES.ageFrom) flags.push({ code: "age", text: `Most-used player ${first.name} is ${first.age}.` });
        // Add up every club spell in 2025/26 (e.g. a January move) before judging minutes.
        const lastFull = first ? first.seasons.filter((s) => s.season === "2025/26") : [];
        const lastShare = lastFull.reduce((t, s) => t + s.share, 0);
        if (first && (!lastFull.length || lastShare < 100 * POSITION_RULES.availabilityBelow)) {
            flags.push({ code: "minutes", text: lastFull.length
                ? `Most-used player ${first.name} played ${lastShare}% of league minutes in 2025/26 (injury and selection both count).`
                : `Most-used player ${first.name} has no 2025/26 top-five-league minutes in the data.` });
        }
        return { key: group.key, label: group.label, metrics: group.metrics.map((id) => M[id].label), metricKeys: group.metrics, firstChoice: first ? first.name : null, firstScore: first ? first.combined : null, backup: bestBackup ? bestBackup.name : null, backupScore: bestBackup ? bestBackup.combined : null,
            bestRated: bestRated ? bestRated.name : null, bestRatedScore: bestRated ? bestRated.combined : null, flags, players: evaluated, first, bestBackup, bestRatedPlayer: bestRated };
    });
    const ranked = [...positions].sort((a, b) => b.flags.length - a.flags.length || (a.firstScore ?? -1) - (b.firstScore ?? -1));
    ranked.forEach((p, i) => {
        p.rank = i + 1;
        p.need = p.flags.length >= 2 ? "High" : p.flags.length === 1 ? "Medium" : "Low";
        p.report = writeReport({ ...p, bestRated: p.bestRatedPlayer }, spursMinutesAvailable);
        delete p.first; delete p.bestBackup; delete p.bestRatedPlayer;
    });

    return {
        dataThrough: lastKickoff.slice(0, 10),
        spursMatches: spursMatches.size,
        rules: POSITION_RULES,
        minPopulationMinutes: MIN_POPULATION_MINUTES,
        unassigned: players.filter((p) => !GROUP_OF[p.primary]).map((p) => ({ name: p.entry.name, listed: p.primary || "Not listed" })),
        positions: ranked,
    };
}

if (require.main === module) {
    const result = build();
    fs.writeFileSync(OUTPUT, JSON.stringify(result, null, 1) + "\n");
    fs.writeFileSync(NEEDS_OUTPUT, JSON.stringify(discoveryNeeds(result), null, 1) + "\n");
    console.log(`Squad analysis through ${result.dataThrough} (${result.spursMatches} Spurs matches) -> ${path.relative(ROOT, OUTPUT)}`);
    for (const p of result.positions) console.log(`${p.rank}. ${p.label.padEnd(18)} ${p.need.padEnd(6)} first: ${p.firstChoice} (${p.firstScore})  backup: ${p.backup} (${p.backupScore})  ${p.flags.map((f) => f.code).join(", ")}`);
}

module.exports = { build, percentile, discoveryNeeds, GROUPS, POSITION_RULES, DISCOVERY_IDS };
