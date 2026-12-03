"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const core = require("../public/scouting-data-core.js");
const charts = require("../public/scouting-charts.js");

const header = "player,team,league,season_label,pos,multi_club,playing_time_min,playing_time_mp,playing_time_starts,fb_gls,fb_ast,fb_sh,fb_sot,us_minutes,us_np_xg,ss_minutesPlayed,ss_accuratePasses,ss_dispossessed,ss_aerialDuelsWon,ss_aerialDuelsWonPercentage,ss_saves,ss_goalsConceded,ss_goalsPrevented";
// Premier League 2024/25 forwards A, B, C; La Liga 2025/26 forwards L1, L2; a 2026/27 forward with 500 minutes.
const csv = `${header}
A,A,ENG-Premier League,2024/25,FW,False,900,10,10,1,0,20,10,900,9,900,100,10,10,50,,,
B,B,ENG-Premier League,2024/25,FW,False,900,10,10,1,0,20,10,900,3,900,200,20,20,60,,,
C,C,ENG-Premier League,2024/25,"FW,MF",False,900,10,10,1,0,20,10,900,6,900,300,30,30,70,,,
Short,S,ENG-Premier League,2024/25,FW,False,300,5,3,1,0,5,2,300,1,300,10,1,1,50,,,
Moved,M,ENG-Premier League,2024/25,FW,True,900,10,10,1,0,20,10,900,1,900,10,1,1,50,,,
L1,L,ESP-La Liga,2025/26,FW,False,900,10,10,1,0,20,10,900,1,900,10,1,1,50,,,
L2,L,ESP-La Liga,2025/26,FW,False,900,10,10,1,0,20,10,900,2,900,20,2,2,40,,,
Live,T,ENG-Premier League,2026/27,FW,False,500,6,6,1,0,10,5,500,2,500,50,5,5,,,,
K1,K,ENG-Premier League,2024/25,GK,False,900,10,10,0,0,0,0,900,0,900,300,0,1,50,30,10,-1
K2,K,ENG-Premier League,2024/25,GK,False,900,10,10,0,0,0,0,900,0,900,300,0,1,50,10,10,2
`;
const rows = core.normalize(csv);
const byName = (name) => rows.find((row) => row.name === name);
const stat = (model, label) => model.sections.flatMap((s) => s.stats).find((s) => s.label === label);

test("each player is ranked against his own league and season, so different seasons can be compared", () => {
    const model = charts.profile(rows, [byName("A"), byName("L2")], "FW");
    assert.equal(model.error, undefined);
    assert.deepEqual(model.comparisonGroups.map((g) => [g.league, g.season, g.size]), [
        ["Premier League", "2024/25", 3], // A, B, C; the 300-minute and multi-club players are left out
        ["La Liga", "2025/26", 2],
    ]);
    const npxg = stat(model, "Non-penalty xG / 90");
    assert.equal(npxg.values[0].value, 0.9); // 9 npxG in 900 minutes = 0.9 per 90
    assert.equal(Math.round(npxg.values[0].percentile), 83); // highest of three
    assert.equal(npxg.values[1].percentile, 75); // higher of two
});

test("lower-is-better stats are reversed and missing stats show as gaps, not zeros", () => {
    const model = charts.profile(rows, [byName("A"), byName("Live")], "FW");
    const dispossessed = stat(model, "Dispossessed / 90");
    assert.equal(dispossessed.direction, "lower");
    assert.equal(Math.round(dispossessed.values[0].percentile), 83); // fewest dispossessions of A, B, C
    assert.equal(model.comparisonGroups[1].minMinutes, 450, "the live season uses a lower minimum");
    assert.equal(stat(model, "Aerial duels won %").values[1], null);
});

test("goalkeepers get every aspect of the position, not just distribution", () => {
    const model = charts.profile(rows, [byName("K1")], "GK");
    assert.deepEqual(model.sections.map((s) => s.label), ["Shot-stopping", "Claiming and sweeping", "Distribution"]);
    assert.equal(stat(model, "Save %").values[0].value, 75);
    assert.equal(stat(model, "Goals prevented / 90").values[0].value, -0.1, "negative goals prevented is kept (-1 over 900 minutes)");
});

test("every position has a grouped profile and bad requests explain themselves", () => {
    for (const position of ["GK", "DF", "MF", "FW"]) assert.ok(charts.PROFILES[position].length >= 3, position);
    assert.match(charts.profile(rows, [], "FW").error, /Choose a player/);
    assert.match(charts.profile(rows, [byName("A")], "").error, /no broad position/);
});

test("the player-type summary averages each part of the game and lists his best and worst stats", () => {
    const model = charts.profile(rows, [byName("C")], "FW");
    const summary = charts.typeSummary(model);
    assert.deepEqual(summary.sections.map((section) => section.label), ["Goal threat", "Creating", "Carrying", "Aerial duels", "Pressing"]);
    const aerial = summary.sections.find((section) => section.label === "Aerial duels");
    assert.equal(aerial.measured, 2);
    assert.ok(Math.abs(aerial.average - (stat(model, "Aerial duels won / 90").values[0].percentile + stat(model, "Aerial duels won %").values[0].percentile) / 2) < 1e-9);
    assert.ok(summary.strengths.every((item) => item.percentile >= 75));
    assert.ok(summary.weaknesses.every((item) => item.percentile <= 25));
    assert.ok(summary.strengths.some((item) => item.label === "Aerial duels won %"), "C wins the most aerials");
    assert.ok(summary.weaknesses.some((item) => item.label === "Dispossessed / 90"), "C is dispossessed most, and lower is better");
});

test("percentile bands read in plain English", () => {
    assert.deepEqual([95, 80, 65, 50, 30, 5].map(charts.band),
        ["Top 20%", "Top 20%", "Above average", "Around average", "Below average", "Bottom 20%"]);
});

test("every part of every position profile has a film question", () => {
    for (const [position, sections] of Object.entries(charts.PROFILES)) {
        for (const [label] of sections) assert.ok(charts.FILM_CHECKS[position]?.[label], `${position}: ${label}`);
    }
});

test("every club crest the site refers to exists, and an unknown club simply gets no crest", () => {
    const fs = require("node:fs"), path = require("node:path");
    require("../public/club-crests.js");
    for (const [team, src] of Object.entries(globalThis.ClubCrests)) {
        assert.ok(fs.existsSync(path.join(__dirname, "..", "public", src)), `${team}: ${src}`);
    }
    assert.match(globalThis.crestImg("Tottenham"), /src="\/images\/crests\/tottenham\.png" alt=""/);
    assert.equal(globalThis.crestImg("A club promoted next season"), "");
});
