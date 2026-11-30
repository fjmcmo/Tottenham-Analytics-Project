"use strict";

// Position profiles for the comparison chart: every aspect of a position, grouped,
// with each player ranked against his own league and season. That lets a 2026/27
// Premier League player be compared with a 2025/26 La Liga player fairly.
(function (root) {
    const data = typeof module !== "undefined" && module.exports ? require("./scouting-data-core.js") : root.ScoutingDataCore;
    const source = "Merged player seasons";
    // The season in progress has fewer minutes available, so its comparison group uses a lower cutoff.
    const MIN_MINUTES = { "2026/27": 450 };
    const DEFAULT_MIN_MINUTES = 900;

    const n = (row, field) => data.rawNumber(row.raw[field]);
    // Per-90 rate; negatives allowed only where they make sense (goals prevented).
    const rate = (field, minutesField = "ss_minutesPlayed", allowNegative = false) => (row) => {
        const value = n(row, field), minutes = n(row, minutesField);
        if (value === null || !(minutes > 0) || (value < 0 && !allowNegative)) return null;
        return value * 90 / minutes;
    };
    const percent = (field) => (row) => {
        const value = n(row, field);
        return value === null || value < 0 || value > 100 ? null : value;
    };
    const savePercent = (row) => {
        const saves = n(row, "ss_saves"), conceded = n(row, "ss_goalsConceded");
        return saves === null || conceded === null || saves + conceded === 0 ? null : 100 * saves / (saves + conceded);
    };
    const stat = (label, get, direction = "higher") => ({ label, get, direction });

    const passing = [
        stat("Accurate passes / 90", rate("ss_accuratePasses")),
        stat("Pass accuracy %", percent("ss_accuratePassesPercentage")),
    ];
    const PROFILES = {
        GK: [
            ["Shot-stopping", [
                stat("Goals prevented / 90", rate("ss_goalsPrevented", "ss_minutesPlayed", true)),
                stat("Save %", savePercent),
                stat("Saves / 90", rate("ss_saves")),
            ]],
            ["Claiming and sweeping", [
                stat("High claims / 90", rate("ss_highClaims")),
                stat("Sweeper actions / 90", rate("ss_runsOut")),
            ]],
            ["Distribution", [
                ...passing,
                stat("Accurate long balls / 90", rate("ss_accurateLongBalls")),
                stat("Long-ball accuracy %", percent("ss_accurateLongBallsPercentage")),
            ]],
        ],
        DF: [
            ["Defending", [
                stat("Tackles won / 90", rate("ss_tacklesWon")),
                stat("Interceptions / 90", rate("ss_interceptions")),
                stat("Clearances / 90", rate("ss_clearances")),
                stat("Blocks / 90", rate("ss_outfielderBlocks")),
                stat("Dribbled past / 90", rate("ss_dribbledPast"), "lower"),
            ]],
            ["Duels", [
                stat("Aerial duels won / 90", rate("ss_aerialDuelsWon")),
                stat("Aerial duels won %", percent("ss_aerialDuelsWonPercentage")),
                stat("Ground duels won %", percent("ss_groundDuelsWonPercentage")),
            ]],
            ["Build-up", [
                ...passing,
                stat("Accurate long balls / 90", rate("ss_accurateLongBalls")),
                stat("Final-third passes / 90", rate("ss_accurateFinalThirdPasses")),
            ]],
            ["Attacking", [
                stat("Accurate crosses / 90", rate("ss_accurateCrosses")),
                stat("Chances created / 90", rate("ss_keyPasses")),
                stat("xA / 90", rate("us_xa", "us_minutes")),
            ]],
        ],
        MF: [
            ["Passing", [
                ...passing,
                stat("Final-third passes / 90", rate("ss_accurateFinalThirdPasses")),
                stat("Accurate long balls / 90", rate("ss_accurateLongBalls")),
            ]],
            ["Creating", [
                stat("Chances created / 90", rate("ss_keyPasses")),
                stat("xA / 90", rate("us_xa", "us_minutes")),
            ]],
            ["Carrying", [
                stat("Successful dribbles / 90", rate("ss_successfulDribbles")),
                stat("Dribble success %", percent("ss_successfulDribblesPercentage")),
                stat("Dispossessed / 90", rate("ss_dispossessed"), "lower"),
            ]],
            ["Defending", [
                stat("Tackles won / 90", rate("ss_tacklesWon")),
                stat("Interceptions / 90", rate("ss_interceptions")),
                stat("Ball recoveries / 90", rate("ss_ballRecovery")),
                stat("Ground duels won %", percent("ss_groundDuelsWonPercentage")),
            ]],
            ["Goal threat", [
                stat("Non-penalty xG / 90", rate("us_np_xg", "us_minutes")),
                stat("Shots / 90", rate("fb_sh", "playing_time_min")),
            ]],
        ],
        FW: [
            ["Goal threat", [
                stat("Non-penalty xG / 90", rate("us_np_xg", "us_minutes")),
                stat("Non-penalty goals / 90", rate("us_np_goals", "us_minutes")),
                stat("Shots / 90", rate("fb_sh", "playing_time_min")),
                stat("Shots on target %", percent("fb_sot_pct")),
            ]],
            ["Creating", [
                stat("xA / 90", rate("us_xa", "us_minutes")),
                stat("Chances created / 90", rate("ss_keyPasses")),
            ]],
            ["Carrying", [
                stat("Successful dribbles / 90", rate("ss_successfulDribbles")),
                stat("Dribble success %", percent("ss_successfulDribblesPercentage")),
                stat("Dispossessed / 90", rate("ss_dispossessed"), "lower"),
            ]],
            ["Aerial duels", [
                stat("Aerial duels won / 90", rate("ss_aerialDuelsWon")),
                stat("Aerial duels won %", percent("ss_aerialDuelsWonPercentage")),
            ]],
            ["Pressing", [
                stat("Ball recoveries / 90", rate("ss_ballRecovery")),
                stat("Possession won in final third / 90", rate("ss_possessionWonAttThird")),
            ]],
        ],
    };

    const broadPositions = (row) => String(row.position || "").split(",").map((part) => part.trim());

    function percentile(values, value, direction) {
        const less = values.filter((item) => item < value).length;
        const equal = values.filter((item) => item === value).length;
        const rank = 100 * (less + equal / 2) / values.length;
        return direction === "lower" ? 100 - rank : rank;
    }

    // The players each subject is ranked against: same broad position, league and season.
    function comparisonGroup(rows, subject, position) {
        const season = data.canonicalSeason(subject.season);
        const league = data.canonicalLeague(subject.league);
        const minMinutes = MIN_MINUTES[season] || DEFAULT_MIN_MINUTES;
        const members = rows.filter((row) => row.source === source && row.raw.multi_club === "False" &&
            data.canonicalSeason(row.season) === season && data.canonicalLeague(row.league) === league &&
            broadPositions(row).includes(position) && row.minutes !== null && row.minutes >= minMinutes);
        return { season, league, minMinutes, members };
    }

    function profile(rows, subjects, position) {
        if (!subjects.length) return { error: "Choose a player to see his profile." };
        if (!PROFILES[position]) return { error: "This player has no broad position (GK, DF, MF or FW), so there's no profile to show." };
        const unsupported = subjects.filter((row) => row.source !== source);
        if (unsupported.length) return { error: `${unsupported.map((row) => row.name).join(", ")} comes from a file without the full stat set, so he can't be charted.` };
        const groups = subjects.map((subject) => comparisonGroup(rows, subject, position));
        return {
            position,
            comparisonGroups: groups.map(({ season, league, minMinutes, members }) => ({ season, league, minMinutes, size: members.length })),
            sections: PROFILES[position].map(([label, stats]) => ({
                label,
                stats: stats.map(({ label: statLabel, get, direction }) => ({
                    label: statLabel, direction,
                    values: subjects.map((subject, i) => {
                        const value = get(subject);
                        const pool = groups[i].members.map(get).filter((v) => v !== null);
                        if (value === null || !pool.length) return null;
                        return { value, percentile: percentile(pool, value, direction), observed: pool.length };
                    }),
                })),
            })),
        };
    }

    const api = { profile, percentile, PROFILES, MIN_MINUTES, DEFAULT_MIN_MINUTES };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    else root.ScoutingCharts = api;
})(globalThis);
