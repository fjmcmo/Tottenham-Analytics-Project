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
                        // pool: every value in the comparison group, for distribution charts.
                        return { value, percentile: percentile(pool, value, direction), observed: pool.length, pool };
                    }),
                })),
            })),
        };
    }

    // Plain-English band for a percentile, so a number like 83 reads as "Top 20%".
    function band(percentile) {
        if (percentile >= 80) return "Top 20%";
        if (percentile >= 60) return "Above average";
        if (percentile >= 40) return "Around average";
        if (percentile >= 20) return "Below average";
        return "Bottom 20%";
    }

    // What type of player one subject is: an average percentile per part of the game,
    // plus the single stats where he ranks highest and lowest.
    function typeSummary(model) {
        const sections = model.sections.map((section) => {
            const percentiles = section.stats.map((item) => item.values[0]).filter(Boolean).map((value) => value.percentile);
            const average = percentiles.length ? percentiles.reduce((sum, value) => sum + value, 0) / percentiles.length : null;
            return { label: section.label, average, measured: percentiles.length };
        });
        const stats = model.sections.flatMap((section) => section.stats
            .filter((item) => item.values[0])
            .map((item) => ({ label: item.label, section: section.label, direction: item.direction, ...item.values[0] })));
        return {
            sections,
            strengths: stats.filter((item) => item.percentile >= 75).sort((a, b) => b.percentile - a.percentile).slice(0, 4),
            weaknesses: stats.filter((item) => item.percentile <= 25).sort((a, b) => a.percentile - b.percentile).slice(0, 3),
        };
    }

    // One question per part of the game: what the film can tell you that the numbers can't.
    const FILM_CHECKS = {
        GK: {
            "Shot-stopping": "Watch the goals he concedes and his big saves. Is his positioning good, or is he relying on reflexes?",
            "Claiming and sweeping": "Watch crosses and balls in behind. Does he come for them decisively and read danger early?",
            "Distribution": "Watch him on the ball when pressed. Does he find the free player and break the first line, or play it safe and long?",
        },
        DF: {
            "Defending": "Watch 1v1s and defending his own box. Does he win the ball cleanly, or dive in and get beaten?",
            "Duels": "Watch his aerial and physical battles. Is his timing good, and does he win them against strong forwards?",
            "Build-up": "Watch him on the ball when pressed. Does he pass or carry through the press, or go sideways and back?",
            "Attacking": "Watch his forward runs and deliveries. Does he arrive in good areas, and is the final ball deliberate?",
        },
        MF: {
            "Passing": "Watch him receive under pressure. Does he scan before the ball arrives, open his body and play forward?",
            "Creating": "Watch the passes that lead to chances. Is he creating them, or making the last pass in moves others built?",
            "Carrying": "Watch him in tight spaces. Does he beat the first presser and move the ball forward, or lose it?",
            "Defending": "Watch him when his team loses the ball. Does he counter-press and cover space, or chase?",
            "Goal threat": "Watch his runs into the box and his shot choices. Does he arrive at the right time?",
        },
        FW: {
            "Goal threat": "Watch his movement in the box. Does he find space and create his own chances, and how clean is his finishing?",
            "Creating": "Watch his link play: lay-offs, passes into runners, and whether he brings team-mates into the game.",
            "Carrying": "Watch him running at defenders. Does he beat players and keep the ball under contact?",
            "Aerial duels": "Watch long balls and crosses aimed at him. Does he win them, and do his flick-ons find team-mates?",
            "Pressing": "Watch him without the ball. Does he press with intent and cut passing lanes, and for how long in a game?",
        },
    };

    const api = { profile, percentile, band, typeSummary, FILM_CHECKS, PROFILES, MIN_MINUTES, DEFAULT_MIN_MINUTES };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    else root.ScoutingCharts = api;
})(globalThis);
