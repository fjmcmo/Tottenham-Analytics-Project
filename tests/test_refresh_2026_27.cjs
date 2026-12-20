"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { parseCsv, buildPlayerSeasons, attemptsFrom } = require("../scripts/refresh_2026_27.cjs");

const header = [...fs.readFileSync(path.join(__dirname, "..", "public", "data", "player_seasons.csv"), "utf8").split(/\r?\n/, 1)[0].split(","), "data_provider"];
const teams = [{ code: "6", name: "Spurs" }, { code: "3", name: "Arsenal" }, { code: "8", name: "Chelsea" }];
const players = [
    { player_id: "10", first_name: "Test", second_name: "Striker", team_code: "6", position: "Forward" },
    { player_id: "20", first_name: "Moved", second_name: "Player", team_code: "6", position: "Defender" },
];
const matches = [
    { match_id: "m1", home_team: "6.0", away_team: "3.0" },
    { match_id: "m2", home_team: "8.0", away_team: "6.0" },
    { match_id: "m3", home_team: "3.0", away_team: "8.0" },
];
const game = (overrides) => ({
    minutes_played: "90", start_min: "0", goals: "0", assists: "0", total_shots: "0", shots_on_target: "0", xg: "0", xa: "0",
    penalties_scored: "0", penalties_missed: "0", accurate_passes: "20", accurate_passes_percent: "80.0",
    aerial_duels_won: "2", aerial_duels_won_percent: "50.0", ground_duels_won: "3", ground_duels_won_percent: "75.0",
    duels_won: "5", duels_lost: "3", ...overrides,
});

function build(stats, shots = []) {
    return parseCsv(buildPlayerSeasons({ players, teams, matches, stats, shots, header }));
}

test("season totals add up each match once, with club names matching past seasons", () => {
    const stats = [
        game({ player_id: "10.0", match_id: "m1", goals: "2", xg: "1.5", total_shots: "4", penalties_scored: "1" }),
        game({ player_id: "10", match_id: "m2", minutes_played: "30", start_min: "60", goals: "0", xg: "0.2", total_shots: "1" }),
        game({ player_id: "10", match_id: "m2", minutes_played: "30", start_min: "60" }), // same match listed twice
        game({ player_id: "10", match_id: "m3", minutes_played: "0" }), // unused substitute
    ];
    const shots = [{ player_id: "10.0", match_id: "m1", situation: "penalty", xg: "0.79" }];
    const [row] = build(stats, shots);
    assert.equal(row.team, "Tottenham");
    assert.equal(row.season_label, "2026/27");
    assert.equal(row.pos, "FW");
    assert.equal(row.playing_time_min, "120");
    assert.equal(row.playing_time_mp, "2");
    assert.equal(row.playing_time_starts, "1");
    assert.equal(row.fb_gls, "2");
    assert.equal(row.us_np_goals, "1");
    assert.equal(Number(row.us_np_xg), 0.91); // 1.7 xG minus the 0.79 penalty
    assert.equal(row.multi_club, "False");
    assert.equal(row.data_provider, "FotMob via FPL-Core-Insights");
});

test("aerial duel attempts are recovered from total duels when FotMob only reports 0%", () => {
    assert.equal(attemptsFrom(0, null), 0); // blank % with none won: no attempts
    assert.equal(attemptsFrom(0, 0), null); // 0% with none won: attempts unknown
    assert.equal(attemptsFrom(3, 50), 6);
    const stats = [
        game({ player_id: "10", match_id: "m1" }), // 2 of 4 aerials
        game({ player_id: "10", match_id: "m2", aerial_duels_won: "0", aerial_duels_won_percent: "0.0", duels_won: "3", duels_lost: "3" }), // 6 duels, 4 ground -> 2 aerials lost
    ];
    const [row] = build(stats);
    assert.equal(row.ss_aerialDuelsWon, "2");
    assert.equal(row.ss_aerialLost, "4");
    assert.equal(Number(row.ss_aerialDuelsWonPercentage), 33.3333);
});

test("goalkeepers' passing comes from FotMob's separate gk_ fields, without inventing an accuracy %", () => {
    const keeperPlayers = [{ player_id: "30", first_name: "Test", second_name: "Keeper", team_code: "6", position: "Goalkeeper" }];
    const keeperGame = (overrides) => game({ accurate_passes: "", accurate_passes_percent: "", accurate_long_balls: "", accurate_long_balls_percent: "", ...overrides });
    const stats = [
        keeperGame({ player_id: "30", match_id: "m1", gk_accurate_passes: "31.0", gk_accurate_long_balls: "4.0" }),
        keeperGame({ player_id: "30", match_id: "m2", gk_accurate_passes: "13.0", gk_accurate_long_balls: "" }),
    ];
    const [row] = parseCsv(buildPlayerSeasons({ players: keeperPlayers, teams, matches, stats, shots: [], header }));
    assert.equal(row.pos, "GK");
    assert.equal(row.ss_accuratePasses, "44");
    assert.equal(row.ss_accurateLongBalls, "4");
    assert.equal(row.ss_accuratePassesPercentage, "", "attempts are unknown, so no accuracy % is made up");
    assert.equal(row.ss_totalPasses, "");
});

test("a player whose matches include a club other than his current one is flagged as multi-club", () => {
    const [row] = build([game({ player_id: "20", match_id: "m1" }), game({ player_id: "20", match_id: "m3" })]);
    assert.equal(row.multi_club, "True");
});

test("the published 2026/27 file uses the same columns as past seasons so Discovery reads it", () => {
    const file = path.join(__dirname, "..", "public", "data", "player_seasons_2026_27.csv");
    const [first] = fs.readFileSync(file, "utf8").split(/\r?\n/, 1);
    assert.deepEqual(first.split(","), header);
});

test("a stat the source never records stays blank (unknown), but a missing match still counts as 0", () => {
    const stats = [
        // successful_dribbles is blank in every match of the season: the source doesn't record it.
        game({ player_id: "10", match_id: "m1", successful_dribbles: "", successful_dribbles_percent: "", dispossessed: "2" }),
        game({ player_id: "10", match_id: "m2", successful_dribbles: "", successful_dribbles_percent: "" }), // dispossessed left out
        game({ player_id: "20", match_id: "m1", successful_dribbles: "", successful_dribbles_percent: "", dispossessed: "" }),
    ];
    const [moved, striker] = build(stats); // rows are sorted by name
    assert.equal(striker.ss_successfulDribbles, "", "never recorded, so unknown rather than 0");
    assert.equal(striker.ss_successfulDribblesPercentage, "");
    assert.equal(striker.ss_dispossessed, "2", "recorded this season, so a missing match counts as 0");
    assert.equal(moved.ss_dispossessed, "0", "a player who was never dispossessed gets a real 0");
});
