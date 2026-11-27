"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const core = require("../public/scouting-data-core.js");
const charts = require("../public/scouting-charts.js");

const header = "player,team,league,season_label,pos,multi_club,playing_time_min,playing_time_mp,playing_time_starts,fb_gls,fb_ast,fb_sh,fb_sot,us_minutes,us_np_xg,ss_minutesPlayed,ss_accuratePasses,ss_dispossessed,ss_aerialDuelsWon,ss_aerialLost,ss_aerialDuelsWonPercentage";
const csv = `${header}
A,A,eng-Premier League,2024/25,FW,False,1800,20,20,10,1,20,10,900,5,900,100,10,10,10,50
B,B,ESP-La Liga,2024/25,FW,False,900,10,10,5,1,10,5,1800,20,1800,400,40,5,5,50
C,C,ger-Bundesliga,2024/25,FW,False,900,10,10,10,1,20,10,900,5,900,100,5,0,0,0
D,D,eng-Premier League,2025/26,FW,False,900,10,10,99,1,20,10,900,5,900,100,5,2,2,50
E,E,eng-Premier League,2024/25,MF,False,900,10,10,99,1,20,10,900,5,900,100,5,2,2,50
F,F,eng-Premier League,2024/25,FW,True,900,10,10,99,1,20,10,900,5,900,100,5,2,2,50
G,G,Other,2024/25,FW,False,900,10,10,99,1,20,10,900,5,900,100,5,2,2,50
H,H,eng-Premier League,2024/25,FW,False,900,10,10,1,1,20,10,450,5,450,100,5,2,2,50
`;
const rows = core.normalize(csv);
for (const row of rows) row.reference = core.recordReference("one", row);
const selections = [
    "advanced:goals", "advanced:merged-npxg", "advanced:merged-passes",
    "advanced:merged-dispossessed", "merged-player-seasons:ss_aerialDuelsWonPercentage",
].map((id) => ({ id }));

test("percentiles use tie midpoints and source-specific minutes in one five-league cohort", () => {
    const model = charts.build(rows, [rows[0], rows[1], rows[2]], selections, "FW", 900);
    assert.equal(model.error, undefined);
    assert.equal(model.metrics[0].observed, 4);
    assert.equal(model.metrics[0].values[0].percentile, 50);
    assert.equal(model.metrics[0].values[1].percentile, 50);
    assert.equal(model.metrics[1].observed, 3);
    assert.equal(model.metrics[1].values[0].value, 0.5);
    assert.equal(model.metrics[1].values[1].value, 1);
    assert.equal(model.metrics[2].values[0].value, 10);
    assert.equal(model.metrics[2].values[1].value, 20);
    assert.ok(model.metrics[3].values[2].percentile > model.metrics[3].values[0].percentile);
    assert.equal(model.metrics[4].values[0].attempts, 20);
    assert.equal(model.metrics[4].values[2], null);
});

test("charts refuse incompatible records and omit unsupported or absent fields", () => {
    assert.match(charts.build(rows, [rows[0], rows[3]], selections, "FW", 900).error, /same dataset and season/);
    assert.match(charts.build(rows, [rows[0], rows[4]], selections, "FW", 900).error, /broad position/);
    assert.match(charts.build(rows, [rows[0], rows[5]], selections, "FW", 900).error, /single-club/);
    const other = { ...rows[1], reference: core.recordReference("other", rows[1]) };
    assert.match(charts.build([...rows, other], [rows[0], other], selections, "FW", 900).error, /same dataset/);
    const model = charts.build(rows, [rows[0]], [{ id: "merged-player-seasons:fifa_overall_rating" }, { id: "advanced:xa" }], "FW", 900);
    assert.equal(model.metrics.length, 0);
    assert.equal(model.omitted.length, 2);
    assert.equal(charts.build([...rows, other], [rows[0]], selections, "FW", 900).metrics[0].observed, 4);
});
