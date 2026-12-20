"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const core = require("../public/scouting-data-core.js");
const catalogue = require("../public/scouting-catalogue.js");

const header = "player,team,league,season_label,pos,age,multi_club,playing_time_min,playing_time_mp,playing_time_starts,fb_gls,fb_ast,fb_sh,fb_sot";
const csv = `${header}\r\n"Example, Player","Club ""A""",League,2024/25,"MF,FW",22,True,180,4,2,2,0,6,3\r\nExample Player,Club B,League,2024/25,FW,,True,0,1,0,0,,0,0\r\n`;

test("parses quoted fields and keeps separate club rows and missing observations", () => {
    const rows = core.normalize(csv);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].name, "Example, Player");
    assert.equal(rows[0].team, 'Club "A"');
    assert.equal(rows[1].assists, null);
    assert.equal(rows[0].assists, 0);
    assert.equal(rows[0].multiClub, true);
    assert.equal(core.normalize(csv.replace(",0,,0,0\r\n", ",0, ,0,0\r\n"))[1].assists, null);
});

test("rejects malformed, duplicate, or incompatible input instead of guessing", () => {
    assert.throws(() => core.normalize("foo,bar\n1,2"), /missing columns/);
    assert.throws(() => core.normalize(`${header}\n"unfinished`), /unclosed/);
    assert.throws(() => core.normalize(csv + '"Example, Player","Club ""A""",League,2024/25,"MF,FW",22,True,180,4,2,2,0,6,3\n'), /Duplicate/);
    assert.throws(() => core.normalize(`${header}\na,b,c,d,e,2,False,no,1,1,0,0,0,0\n`), /Invalid minutes/);
});

test("per-90 uses the exact club-row minutes and leaves missing or zero minutes unknown", () => {
    assert.equal(core.per90(2, 180), 1);
    assert.equal(core.per90(0, 180), 0);
    assert.equal(core.per90(null, 180), null);
    assert.equal(core.per90(2, 0), null);
    assert.equal(core.per90(2, null), null);
});

test("Tottenham striker rates use their own field-family minutes and exclude unsafe records", () => {
    const extended = `${header},us_np_xg,us_np_goals,us_minutes,ss_accuratePasses,ss_keyPasses,ss_aerialDuelsWon,ss_dispossessed,ss_minutesPlayed`;
    const rows = core.normalize(`${extended}\n` +
        "Example,Club,League,2024/25,FW,22,False,1800,20,20,10,2,30,10,6,8,900,120,18,30,20,1800\n" +
        "Transfer,Club,League,2024/25,FW,22,True,1800,20,20,10,2,30,10,6,8,900,120,18,30,20,1800\n" +
        "Missing,Club,League,2024/25,FW,22,False,1800,20,20,10,2,30,10,,8,0,,18,30,20,\n");
    const value = (row, metric) => core.thresholdValue(row, { metric });
    assert.equal(value(rows[0], "merged-npxg"), 0.6);
    assert.equal(value(rows[0], "merged-np-goals"), 0.8);
    assert.equal(value(rows[0], "merged-passes"), 6);
    assert.equal(value(rows[0], "merged-key-passes"), 0.9);
    assert.equal(value(rows[0], "merged-aerials-won"), 1.5);
    assert.equal(value(rows[0], "merged-dispossessed"), 1);
    assert.equal(core.metricEligible(rows[0], "merged-npxg", 901), false);
    assert.equal(core.metricEligible(rows[0], "merged-passes", 901), true);
    assert.equal(value(rows[1], "merged-npxg"), null);
    assert.equal(value(rows[2], "merged-npxg"), null);
    assert.equal(value(rows[2], "merged-passes"), null);
});

test("percentile bands use empirical interpolation and explicit direction", () => {
    const values = Array.from({ length: 101 }, (_, index) => index);
    assert.deepEqual(core.percentileLevels.map((_, level) => core.percentileThreshold(values, level, "higher")), [0, 10, 35, 65, 80, 95]);
    assert.deepEqual(core.percentileLevels.map((_, level) => core.percentileThreshold(values, level, "lower")), [100, 90, 65, 35, 20, 5]);
    assert.equal(core.percentileThreshold([0, 10], 5, "higher"), 9.5);
    assert.throws(() => core.percentileThreshold(values, 5, ""), /direction/);
});

test("percentile populations preserve records, missing values and source boundaries", () => {
    const base = core.normalize(`${header}\nSame,Club A,League,2024/25,FW,22,False,900,10,10,5,1,20,10\nSame,Club B,League,2024/25,FW,22,True,900,10,10,,1,20,10\nMissing,Club C,League,2024/25,FW,22,False,900,10,10,,1,20,10\n`);
    base.forEach((row) => { row.reference = JSON.stringify(["fingerprint", row.source, row.sourceKey]); });
    const options = { source: base[0].source, field: "fb_gls", position: "FW", season: "", league: "", minMinutes: 0, sources: null, providers: [] };
    const result = core.percentilePopulation([...base, base[0]], options);
    assert.equal(result.records, 2);
    assert.equal(result.observed, 1);
    assert.equal(result.excludedAmbiguous, 1);
    assert.deepEqual(result.values, [5]);
    assert.equal(result.provisional, true);
    const otherSeason = { ...base[0], season: "2023/24", reference: JSON.stringify(["fingerprint", base[0].source, "other"]) };
    assert.match(core.percentilePopulation([...base, otherSeason], options).error, /one season/);
    assert.equal(core.percentilePopulation([...base, otherSeason], { ...options, season: "2024/25" }).observed, 1);
    assert.match(core.percentilePopulation(base, { ...options, sources: ["FPL snapshot"] }).error, /not among/);
    assert.match(core.percentilePopulation(base, { ...options, field: "absent" }).error, /No numeric/);
    assert.match(core.percentilePopulation(base, { ...options, position: "MF" }).error, /No eligible/);
    const anotherDataset = { ...base[0], reference: JSON.stringify(["other-fingerprint", base[0].source, base[0].sourceKey]) };
    assert.match(core.percentilePopulation([...base, anotherDataset], options).error, /single reference dataset/);
    const derived = core.percentilePopulation(base, { ...options, field: "advanced:goals", derived: "goals" });
    assert.deepEqual(derived.values, [0.5]);
    const queries = core.compileMetricQueries([{ field: "advanced:goals", source: base[0].source, derived: "goals", minMinutes: 0, operator: ">=", threshold: "0.5" }]).queries;
    assert.equal(core.matchesColumn(base[0], queries[0]), true);
    assert.equal(core.matchesColumn(base[1], queries[0]), false);
});

test("percentile summaries count actual matching observations for different sizes and ties", () => {
    for (const size of [300, 400]) {
        const values = Array.from({ length: size }, (_, index) => index);
        const elite = core.percentileSummary(values, 5, "higher");
        assert.equal(elite.matching, size * 0.05);
        assert.equal(elite.percentile, 95);
        assert.equal(elite.topPercent, 5);
        assert.equal(core.percentileSummary(values, 5, "lower").matching, size * 0.05);
    }
    const tied = [1, 2, 3, 10, 10, 10];
    assert.equal(core.percentileSummary(tied, 5, "higher").matching, 3);
    assert.equal(core.percentileSummary([1, 1, 1, 2, 3, 4], 5, "lower").matching, 3);
    assert.equal(core.percentileSummary([0, 10], 3, "higher").threshold, 6.5);
    assert.equal(core.percentileSummary([0, 10], 3, "lower").threshold, 3.5);
});

test("percentile conditions exclude ambiguous merged club rows without changing manual conditions", () => {
    const rows = core.normalize(`${header}\nPlayer,A,League,2024/25,FW,22,False,900,10,10,5,1,20,10\nPlayer,B,League,2024/25,FW,22,True,900,10,10,10,1,20,10\nUnknown,C,League,2024/25,FW,22,,900,10,10,20,1,20,10\n`);
    rows.forEach((row) => { row.reference = JSON.stringify(["fingerprint", row.source, row.sourceKey]); });
    const options = { source: rows[0].source, field: "fb_gls", position: "FW", season: "2024/25", league: "League", minMinutes: 0 };
    const population = core.percentilePopulation([...rows, rows[0]], options);
    assert.deepEqual(population.values, [5]);
    assert.equal(population.excludedAmbiguous, 2);
    const selection = { field: "fb_gls", source: rows[0].source, operator: ">=", threshold: "1", mode: "percentile" };
    const percentile = core.compileMetricQueries([selection]).queries[0];
    const manual = core.compileMetricQueries([{ ...selection, mode: "manual" }]).queries[0];
    assert.deepEqual(rows.filter((row) => core.matchesColumn(row, percentile)).map((row) => row.team), ["A"]);
    assert.deepEqual(rows.filter((row) => core.matchesColumn(row, manual)).map((row) => row.team), ["A", "B", "C"]);
});

test("provider-specific distributions reject mixed source-reported providers", () => {
    const csv = "source_provider,comp,season,team_id,team,player_id,player,minutes_played,primary_starting_position,goals\none,eng,2223,2,A,7,Same,900,FW,1\ntwo,eng,2223,3,B,8,Same,900,FW,8\n";
    const rows = core.normalize(csv);
    rows.forEach((row) => { row.reference = JSON.stringify(["fingerprint", row.source, row.sourceKey]); });
    const options = { source: rows[0].source, field: "goals", position: "FW", season: "", league: "", minMinutes: 0, sources: null, providers: [] };
    assert.match(core.percentilePopulation(rows, options).error, /one source-reported provider/);
    assert.deepEqual(core.percentilePopulation(rows, { ...options, providers: ["one"] }).values, [1]);
});

test("filters combined scope and preserves missing minutes when minimum is zero", () => {
    const rows = core.normalize(csv);
    rows[1].minutes = null;
    const all = { search: "", position: "", league: "", season: "", minMinutes: 0 };
    assert.equal(core.filterRows(rows, all).length, 2);
    assert.deepEqual(core.filterRows(rows, { ...all, search: "club", position: "MF", league: "League", season: "2024/25", minMinutes: 90 }).map((r) => r.team), ['Club "A"']);
    assert.equal(core.filterRows(rows, { ...all, minMinutes: 1 }).length, 1);
});

test("canonical seasons and the five-league population use the same eligible records", () => {
    const leagues = ["eng-Premier League", "ESP-La Liga", "GER-Bundesliga", "ITA-Serie A", "FRA-Ligue 1"];
    const lines = leagues.flatMap((league, index) => [
        `Player ${index},Club ${index},${league},2024/2025,FW,22,False,900,10,10,${index + 1},1,20,10`,
        `Player ${index},Club ${index},${league},2526,FW,23,False,900,10,10,${index + 6},1,20,10`,
    ]);
    lines.push("Other,Other Club,Unknown League,2024/25,FW,22,False,900,10,10,99,1,20,10");
    const rows = core.normalize(`${header}\n${lines.join("\n")}\n`);
    rows.forEach((row) => { row.reference = JSON.stringify(["fingerprint", row.source, row.sourceKey]); });
    const base = { search: "", position: "FW", league: core.topFive, club: "", minMinutes: 900 };
    for (const [season, expected] of [["2024/25", [1, 2, 3, 4, 5]], ["2025/26", [6, 7, 8, 9, 10]]]) {
        const selected = core.filterRows(rows, { ...base, season });
        const population = core.percentilePopulation(rows, { ...base, season, source: rows[0].source, field: "fb_gls" });
        assert.equal(selected.length, 5);
        assert.deepEqual(population.values, expected);
        assert.equal(population.records, selected.length);
    }
    assert.equal(core.filterRows(rows, { ...base, season: "2024/25", league: "La Liga" }).length, 1);
    assert.equal(core.canonicalSeason("2025/2026"), "2025/26");
    assert.equal(core.canonicalSeason("2024/2026"), null);
    assert.equal(core.canonicalLeague("Unknown League"), null);
    const clubPopulation = core.percentilePopulation(rows, { ...base, season: "2024/25", club: "Club 2", source: rows[0].source, field: "fb_gls" });
    assert.deepEqual(clubPopulation.values, [3]);
});

test("confirmed two-season profiles use combined events and corresponding minutes without inventing observations", () => {
    const extended = `${header},us_xg,us_xa,us_minutes`;
    const rows = core.normalize(`${extended}\n` +
        "Example,A,eng-Premier League,2024/25,FW,22,False,900,10,10,9,,30,10,4,2,450\n" +
        "Example,B,ESP-La Liga,2025/2026,FW,23,False,1800,20,20,6,3,60,20,6,3,1350\n");
    rows.forEach((row) => { row.reference = JSON.stringify(["fingerprint", row.source, row.sourceKey]); });
    const profile = core.createConfirmedProfile(rows, ["goals", "assists", "shots", "xg", "xa"]);
    assert.equal(profile.values.goals, 0.5);
    assert.equal(profile.values.shots, 3);
    assert.equal(profile.values.assists, null);
    assert.equal(profile.values.xg, 0.5);
    assert.equal(profile.values.xa, 0.25);
    assert.equal(profile.values["xg+xa"], 0.75);
    assert.equal(core.thresholdValue(profile, { metric: "assists" }), null);
    assert.equal(core.matchesColumn(profile, { field: "fb_gls", operator: ">=", threshold: 1 }), false);
    const filters = { search: "", position: "FW", league: core.topFive, season: core.mergedSeasons, club: "", minMinutes: 900 };
    assert.equal(core.filterRows([...rows, profile], filters).length, 1);
    assert.equal(core.filterRows([profile], { ...filters, league: "Premier League" }).length, 0);
    assert.equal(core.filterRows([profile], { ...filters, club: "A" }).length, 0);
    const population = core.percentilePopulation([profile], { ...filters, source: rows[0].source, derived: "goals" });
    assert.deepEqual(population.values, [0.5]);
    assert.match(core.percentilePopulation([profile], { ...filters, source: rows[0].source, derived: "assists" }).error, /No numeric/);
    assert.equal(core.createConfirmedProfile([{ ...rows[0], minutes: 0 }, rows[1]], ["goals"]).values.goals, null);
    assert.throws(() => core.createConfirmedProfile([rows[0], { ...rows[1], raw: { multi_club: "True" } }], ["goals"]), /multi-club/);
    assert.throws(() => core.createConfirmedProfile([rows[0], { ...rows[1], reference: JSON.stringify(["other", rows[1].source, rows[1].sourceKey]) }], ["goals"]), /same merged dataset/);
    assert.throws(() => core.createConfirmedProfile([rows[0], rows[0]], ["goals"]), /one record from each/);
    assert.throws(() => core.createConfirmedProfile(rows, ["unverified-percentage"]), /supported metric/);
});

test("merged percentile populations use combined profiles before calculating levels", () => {
    const rows = core.normalize(`${header}\n` +
        "First,A,eng-Premier League,2024/25,FW,22,False,900,10,10,9,1,30,10\n" +
        "First,A,eng-Premier League,2025/26,FW,23,False,1800,20,20,6,1,60,20\n" +
        "Second,B,eng-Premier League,2024/25,FW,22,False,900,10,10,1,1,30,10\n" +
        "Second,B,eng-Premier League,2025/26,FW,23,False,900,10,10,1,1,30,10\n");
    rows.forEach((row) => { row.reference = JSON.stringify(["fingerprint", row.source, row.sourceKey]); });
    const profiles = [core.createConfirmedProfile(rows.slice(0, 2), ["goals"]), core.createConfirmedProfile(rows.slice(2), ["goals"])];
    const options = { source: rows[0].source, derived: "goals", position: "FW", season: core.mergedSeasons, league: core.topFive, minMinutes: 0 };
    const population = core.percentilePopulation([...rows, ...profiles, profiles[0]], options);
    assert.deepEqual(population.values, [0.1, 0.5]);
    assert.equal(population.records, 2);
    assert.equal(core.percentileSummary(population.values, 3, "higher").matching, 1);
    assert.equal(core.percentileSummary(population.values, 3, "higher").threshold, 0.36);
});

test("OpenPlay expected and actual calculations use one source, match minutes, and preserve missing values", () => {
    const header = "source_provider,source_release,comp,season,team_id,team,player_id,player,minutes_played,primary_starting_position,goals,non_penalty_goals,xg,npxg,assists,xa,shots";
    const rows = core.normalize(`${header}\n` +
        "openplay (Noah Bair),data-v0.1.0,fra,2425,1,Club,1,Player,900,FW,8,6,5,4,3,2,20\n" +
        "openplay (Noah Bair),data-v0.1.0,fra,2425,1,Club,2,Missing,900,FW,0,,0,,0,,9\n" +
        "other,data-v0.1.0,fra,2425,1,Club,3,Other,900,FW,8,6,5,4,3,2,20\n");
    rows.forEach((row) => { row.reference = JSON.stringify(["ea6dd8a66cb4de408e2cbe08f3c5664bbf75fc7ea22e4995a1f81b3a335e5d92", row.source, row.sourceKey]); });
    const get = (row, metric) => core.thresholdValue(row, { metric });
    assert.equal(get(rows[0], "openplay-goals"), 0.8);
    assert.equal(get(rows[0], "openplay-xg"), 0.5);
    assert.equal(get(rows[0], "openplay-npxg"), 0.4);
    assert.equal(get(rows[0], "openplay-goals-minus-xg"), 0.3);
    assert.equal(get(rows[0], "openplay-np-goals-minus-npxg"), 0.2);
    assert.equal(get(rows[0], "openplay-assists-minus-xa"), 0.1);
    assert.equal(get(rows[1], "openplay-xg"), 0);
    assert.equal(get(rows[1], "openplay-np-goals-minus-npxg"), null);
    assert.equal(get(rows[1], "openplay-assists-minus-xa"), null);
    assert.equal(get(rows[2], "openplay-xg"), null);
    assert.equal(get({ ...rows[0], reference: JSON.stringify(["unaudited", rows[0].source, rows[0].sourceKey]) }, "openplay-xg"), null);
    assert.equal(get({ ...rows[0], raw: { ...rows[0].raw, source_release: "another-release" } }, "openplay-xg"), null);
    assert.equal(get({ ...rows[0], minutes: 0 }, "openplay-xg"), null);
    assert.equal(get({ ...rows[0], minutes: 899 }, "openplay-xg"), null);
    assert.equal(get({ ...rows[0], raw: { ...rows[0].raw, xg: "" } }, "openplay-goals-minus-xg"), null);
    assert.equal(get(rows[0], "xg"), null);
    const query = { source: rows[0].source, derived: "openplay-xg", operator: ">=", threshold: 0.4, minMinutes: 901 };
    assert.equal(core.matchesColumn(rows[0], query), false);
    assert.equal(core.matchesColumn(rows[0], { ...query, minMinutes: 900 }), true);
    const aggregate = { ...rows[0], aggregate: true, source: "Merged player seasons", values: { xg: 1 }, raw: {} };
    assert.equal(get(aggregate, "openplay-xg"), null);
});

test("OpenPlay progressive passes per 90 preserve scope, missing values and the minutes requirement", () => {
    const csv = "source_provider,source_release,comp,season,team_id,team,player_id,player,minutes_played,primary_starting_position,progressive_passes\n" +
        "openplay (Noah Bair),data-v0.1.0,fra,2425,1,Club,1,Player,1800,FW,40\n" +
        "openplay (Noah Bair),data-v0.1.0,fra,2425,1,Club,2,Missing,900,FW,\n";
    const rows = core.normalize(csv);
    rows.forEach((row) => { row.reference = JSON.stringify(["ea6dd8a66cb4de408e2cbe08f3c5664bbf75fc7ea22e4995a1f81b3a335e5d92", row.source, row.sourceKey]); });
    const get = (row) => core.thresholdValue(row, { metric: "openplay-progressive-passes" });
    assert.equal(get(rows[0]), 2);
    assert.equal(get(rows[1]), null);
    assert.equal(get({ ...rows[0], raw: { ...rows[0].raw, progressive_passes: "0" } }), 0);
    assert.equal(get({ ...rows[0], minutes: 899 }), null);
    assert.equal(get({ ...rows[0], reference: JSON.stringify(["unaudited", rows[0].source, rows[0].sourceKey]) }), null);
    assert.equal(get({ ...rows[0], aggregate: true, source: "Merged player seasons", values: {}, raw: {} }), null);
    const query = { source: rows[0].source, derived: "openplay-progressive-passes", operator: ">=", threshold: 1.5, minMinutes: 1800 };
    assert.equal(core.matchesColumn(rows[0], query), true);
    assert.equal(core.matchesColumn(rows[0], { ...query, minMinutes: 1801 }), false);
});

test("expected and actual conditions support all four user-defined screening combinations", () => {
    const header = "source_provider,source_release,comp,season,team_id,team,player_id,player,minutes_played,primary_starting_position,goals,xg";
    const rows = core.normalize(`${header}\n` + [
        "openplay (Noah Bair),data-v0.1.0,fra,2425,1,Club,1,Strong both,900,FW,8,8",
        "openplay (Noah Bair),data-v0.1.0,fra,2425,1,Club,2,Strong underlying,900,FW,2,8",
        "openplay (Noah Bair),data-v0.1.0,fra,2425,1,Club,3,Strong actual,900,FW,8,2",
        "openplay (Noah Bair),data-v0.1.0,fra,2425,1,Club,4,Weak both,900,FW,2,2",
    ].join("\n"));
    rows.forEach((row) => { row.reference = JSON.stringify(["ea6dd8a66cb4de408e2cbe08f3c5664bbf75fc7ea22e4995a1f81b3a335e5d92", row.source, row.sourceKey]); });
    const condition = (derived, operator) => ({ source: rows[0].source, derived, operator, threshold: 0.5, minMinutes: 900 });
    for (const [underlying, actual, name] of [[">=", ">=", "Strong both"], [">=", "<", "Strong underlying"], ["<", ">=", "Strong actual"], ["<", "<", "Weak both"]]) {
        assert.deepEqual(rows.filter((row) => core.matchesColumns(row, [condition("openplay-xg", underlying), condition("openplay-goals", actual)], "and")).map((row) => row.name), [name]);
    }
});

test("keeps different source records separate and retains source observations", () => {
    const sources = [
        "source_provider,comp,season,team_id,team,player_id,player,minutes_played,primary_starting_position,goals,assists\nopenplay,eng,2223,2,Brighton,7,Example Player,90,MC,1,0",
        "fotmob_player_id,player_name,report_filename,season,competition,headline_minutes,primary_position,headline_goals\n7,Example Player,example.pdf,2024/25,Premier League,90,Midfielder,1",
        "source,competition,season,player_id,current_team_name_at_retrieval,first_name,second_name,element_type,minutes,goals_scored\nofficial_fpl_api,Premier League,2026/27,7,Arsenal,Example,Player,3,90,1",
    ];
    const rows = sources.flatMap((source) => core.normalize(source));
    assert.deepEqual(rows.map((r) => r.source), ["OpenPlay player seasons", "FotMob PDF extracts", "FPL snapshot"]);
    assert.equal(rows[1].team, "Not reported");
    assert.equal(rows[2].position, "MF");
    assert.equal(rows[0].raw.source_provider, "openplay");
    assert.equal(core.filterRows(rows, { search: "Example", source: "FPL snapshot", position: "", league: "", season: "", minMinutes: 0 }).length, 1);
});

test("source-qualified conditions use only the original source field with strict AND/OR and missing values", () => {
    const merged = core.normalize(`${header}\nExample,Club,League,2024/25,FW,22,False,900,10,10,5,1,20,10\n`)[0];
    const open = core.normalize("source_provider,comp,season,team_id,team,player_id,player,minutes_played,primary_starting_position,goals,assists\nopenplay,eng,2223,2,Brighton,7,Example,900,FW,1,\n")[0];
    const m = { source: merged.source, field: "fb_gls", operator: ">=", threshold: "2" };
    const o = { source: open.source, field: "goals", operator: "between", threshold: "0", thresholdMax: "2" };
    const queries = core.compileMetricQueries([m, o]).queries;
    assert.equal(core.matchesColumns(merged, queries, "and"), false);
    assert.equal(core.matchesColumns(open, queries, "and"), false);
    assert.equal(core.matchesColumns(merged, queries, "or"), true);
    assert.equal(core.matchesColumns(open, queries, "or"), true);
    assert.equal(core.matchesColumn(open, { source: open.source, field: "assists", operator: "=", threshold: 0 }), false);
    assert.equal(core.matchesColumn(open, { source: merged.source, field: "goals", operator: "=", threshold: 1 }), false);
    const filters = { search: "", position: "", league: "", season: "", club: "", minMinutes: 0 };
    assert.equal(core.filterRows([merged, open], filters).length, 2);
    assert.equal(core.filterRows([merged, open], { ...filters, sources: [] }).length, 0);
    assert.deepEqual(core.filterRows([merged, open], { ...filters, sources: [open.source], season: "2223", club: "Brighton" }), [open]);
    assert.equal(core.filterRows([merged, open], { ...filters, sources: [merged.source, open.source] }).length, 2);
    const metric = catalogue.metric(core.rawFieldId(open.source, "goals"));
    assert.equal(metric.source, open.source);
    assert.equal(metric.verification.definition, "unverified");
    assert.equal(metric.definition, null);
});

test("parses supported thresholds and explicitly rejects ambiguous or unsupported prompts", () => {
    assert.deepEqual(core.parseThreshold("above 0.5 xG + xA per 90"), { metric: "xg+xa", operator: ">", threshold: 0.5 });
    assert.deepEqual(core.parseThreshold("goals / 90 >= .4"), { metric: "goals", operator: ">=", threshold: 0.4 });
    assert.deepEqual(core.parseThreshold("xA per 90 at most 0.2"), { metric: "xa", operator: "<=", threshold: 0.2 });
    assert.equal(core.parseThreshold(""), null);
    assert.throws(() => core.parseThreshold("above 0.5 xGA per 90"), /expected goals against/);
    assert.throws(() => core.parseThreshold("under 1 xG per 90 and age under 23"), /one supported threshold/);
});

test("thresholds use source-matched minutes, exclude uncertain rows, and preserve missing values", () => {
    const query = core.parseThreshold("xG + xA per 90 above 0.5");
    const row = { source: "Merged player seasons", raw: { multi_club: "False" }, expectedGoals: 1, expectedAssists: 0, expectedMinutes: 180, minutes: 90 };
    assert.equal(core.thresholdValue(row, query), 0.5);
    assert.equal(core.meetsThreshold(row, query), false);
    assert.equal(core.meetsThreshold({ ...row, expectedGoals: 1.01 }, query), true);
    assert.equal(core.meetsThreshold({ ...row, expectedAssists: null }, query), false);
    assert.equal(core.meetsThreshold({ ...row, expectedMinutes: 0 }, query), false);
    // A mid-season move counts: another club's numbers are blanked when the file is read
    // (see the next test), so whatever is left belongs to this row's spell.
    assert.equal(core.meetsThreshold({ ...row, raw: { multi_club: "True" }, expectedGoals: 9 }, query), true);
    assert.equal(core.meetsThreshold({ ...row, raw: {}, expectedGoals: 9 }, query), false, "unknown club scope is skipped");
    assert.equal(core.meetsThreshold({ ...row, source: "FPL snapshot", expectedGoals: 9 }, query), false);
});

test("a mid-season move keeps each provider's numbers only on the club spell they belong to", () => {
    const columns = `${header},ss_minutesPlayed,ss_keyPasses,us_minutes,us_np_xg`;
    const csv = [
        columns,
        // Endrick 2025/26: SofaScore holds his 11 Real Madrid minutes, Understat his Lyon spell.
        "Endrick,Real Madrid,ESP-La Liga,2025/26,FW,19,True,12,3,0,0,0,0,0,11,0,1248,5.7",
        "Endrick,Lyon,FRA-Ligue 1,2025/26,FW,19,True,1215,16,13,5,1,50,20,11,0,1248,5.7",
        // Two spells with almost the same minutes: the numbers can't be told apart, so neither keeps them.
        "Twin Spells,Brighton,ENG-Premier League,2025/26,MF,21,True,719,10,8,1,0,9,3,755,12,760,2.1",
        "Twin Spells,RB Leipzig,GER-Bundesliga,2025/26,MF,21,True,753,10,8,3,1,15,6,755,12,760,2.1",
        // A player who didn't move keeps everything.
        "Stayed Put,Lyon,FRA-Ligue 1,2025/26,FW,25,False,900,10,10,4,2,30,12,890,20,905,3.0",
    ].join("\n");
    const rows = core.normalize(csv);
    const byTeam = (name, team) => rows.find((r) => r.name === name && r.team === team).raw;
    assert.equal(byTeam("Endrick", "Real Madrid").ss_keyPasses, "0", "SofaScore's 11 minutes are his Real Madrid spell");
    assert.equal(byTeam("Endrick", "Real Madrid").us_np_xg, "", "Understat isn't his Real Madrid spell");
    assert.equal(byTeam("Endrick", "Lyon").ss_keyPasses, "", "SofaScore isn't his Lyon spell");
    assert.equal(byTeam("Endrick", "Lyon").us_np_xg, "5.7", "Understat is his Lyon spell");
    assert.equal(byTeam("Endrick", "Lyon").fb_gls, "5", "FBref is already split by club, so it's kept");
    assert.equal(byTeam("Twin Spells", "Brighton").ss_keyPasses, "");
    assert.equal(byTeam("Twin Spells", "RB Leipzig").us_np_xg, "");
    assert.equal(byTeam("Stayed Put", "Lyon").ss_keyPasses, "20");
    // And the per-90 that Discovery shows for his Lyon spell uses his Lyon numbers.
    const lyon = rows.find((r) => r.name === "Endrick" && r.team === "Lyon");
    assert.equal(core.thresholdValue(lyon, { metric: "goals" }).toFixed(2), "0.37");
});

test("numeric column filters discover mixed columns, retain raw precision, and exclude missing or nonnumeric observations", () => {
    const rows = [
        { source: "Merged player seasons", raw: { stat: "-1.235", mixed: "bad", missing: "", player: "Example" } },
        { source: "Merged player seasons", raw: { stat: "0", mixed: "2.5e-2", missing: " ", player: "Other" } },
        { source: "FPL snapshot", raw: { foreign: "1" } },
    ];
    assert.deepEqual(core.numericColumns(rows), ["mixed", "stat"]);
    assert.equal(core.rawNumber(" "), null);
    assert.equal(core.rawNumber("bad"), null);
    assert.equal(core.rawNumber("-1.235"), -1.235);
    assert.equal(core.matchesColumn(rows[0], { field: "stat", operator: "<", threshold: -1.23 }), true);
    assert.equal(core.matchesColumn(rows[1], { field: "stat", operator: "=", threshold: 0 }), true);
    assert.equal(core.matchesColumn(rows[0], { field: "mixed", operator: "<", threshold: 1 }), false);
    assert.equal(core.matchesColumn(rows[2], { field: "foreign", operator: "=", threshold: 1 }), false);
});

test("catalogue covers each current merged CSV field once without promoting unsafe fields", () => {
    const text = fs.readFileSync(path.join(__dirname, "..", "public", "data", "player_seasons.csv"), "utf8");
    const headers = Object.keys(core.parseCsv(text)[0]);
    const fields = catalogue.datasets["merged-player-seasons"].fields;
    assert.equal(new Set(fields.map((entry) => entry.id)).size, fields.length);
    assert.deepEqual(fields.map((entry) => entry.field).sort(), headers.sort());
    const byName = new Map(fields.map((entry) => [entry.field, entry]));
    for (const name of ["ss_player_id", "ss_id", "fifa_id", "fifa_finishing", "ss_rating", "ss_topSpeed", "np_xg_p90"]) {
        assert.notEqual(byName.get(name).classification, "performance-candidate");
    }
    assert.equal(byName.get("us_xg").definition, null);
    assert.equal(byName.get("us_xg").sourceProvenance, null);
    assert.equal(byName.get("us_xg").verification.scope, "unverified");
});

test("topic grouping keeps source-specific metrics distinct and leaves unknown fields unclassified", () => {
    const group = (source, field) => catalogue.metricGroup(catalogue.metric(core.rawFieldId(source, field)));
    assert.equal(group("FotMob PDF extracts", "line_breaking_passes"), "Passing & distribution");
    assert.equal(group("FPL snapshot", "expected_goals"), "Shooting & finishing");
    assert.equal(group("FPL snapshot", "bonus"), "Fantasy / game-linked");
    assert.equal(group("OpenPlay player seasons", "unknown_metric"), "Other / unclassified");
    assert.equal(catalogue.metricGroup(catalogue.metric("advanced:xg+xa")), "Combined attacking production");
});

test("role templates reference only existing candidate metrics and retain broad groups", () => {
    const fields = catalogue.datasets["merged-player-seasons"].fields;
    const byId = new Map(fields.map((entry) => [entry.id, entry]));
    assert.equal(catalogue.roles.length, 8);
    assert.equal(new Set(catalogue.roles.map((role) => role.id)).size, 8);
    assert.deepEqual([...new Set(catalogue.roles.map((role) => role.position))].sort(), ["DF", "FW", "GK", "MF"]);
    for (const role of catalogue.roles) {
        assert.ok(role.metrics.length > 0);
        assert.equal(new Set(role.metrics).size, role.metrics.length);
        for (const id of role.metrics) {
            // Either a per-90 rate, or a raw field that is already a rate (a percentage).
            if (id.startsWith("advanced:")) assert.ok(catalogue.metric(id), id);
            else {
                assert.equal(byId.get(id)?.classification, "performance-candidate", id);
                assert.match(id, /Percentage$/, `${id} is a season total; roles should use per-90 rates`);
            }
        }
    }
});

test("multiple curated thresholds all match raw merged observations without joining sources", () => {
    const queries = [
        { field: "fb_gls", operator: ">=", threshold: 2 },
        { field: "us_xa", operator: "<", threshold: 1.5 },
    ];
    const row = { source: "Merged player seasons", raw: { fb_gls: "2", us_xa: "1.25" } };
    assert.equal(core.matchesColumns(row, queries), true);
    assert.equal(core.matchesColumns({ ...row, raw: { fb_gls: "1", us_xa: "1.25" } }, queries), false);
    assert.equal(core.matchesColumns({ ...row, raw: { fb_gls: "2", us_xa: "" } }, queries), false);
    assert.equal(core.matchesColumns({ ...row, source: "FPL snapshot" }, queries), false);
    assert.equal(core.matchesColumns(row, []), true);
});

test("incomplete and invalid metric thresholds are distinguished from blank and zero", () => {
    for (const value of ["-", "+", ".", "1e", "1e-", "abc", "Infinity"]) {
        assert.deepEqual(core.parseMetricThreshold(value), { status: "invalid", value: null });
    }
    assert.deepEqual(core.parseMetricThreshold("  "), { status: "empty", value: null });
    assert.deepEqual(core.parseMetricThreshold("0"), { status: "valid", value: 0 });
    assert.deepEqual(core.parseMetricThreshold("-1.25e-1"), { status: "valid", value: -0.125 });
});

test("invalid metric thresholds do not disable valid filters and recover when corrected or removed", () => {
    const selections = [
        { field: "fb_gls", operator: ">=", threshold: "-" },
        { field: "fb_sh", operator: ">=", threshold: "10" },
    ];
    let result = core.compileMetricQueries(selections);
    assert.deepEqual(result, {
        queries: [{ field: "fb_sh", operator: ">=", threshold: 10 }],
        invalidFields: ["fb_gls"],
    });
    const row = { source: "Merged player seasons", raw: { fb_gls: "0", fb_sh: "12" } };
    assert.equal(core.matchesColumns(row, result.queries), true);
    selections[0].threshold = "1";
    result = core.compileMetricQueries(selections);
    assert.deepEqual(result.invalidFields, []);
    assert.equal(core.matchesColumns(row, result.queries), false);
    selections[0].threshold = "1e-";
    result = core.compileMetricQueries(selections.slice(1));
    assert.deepEqual(result.invalidFields, []);
    assert.equal(core.matchesColumns(row, result.queries), true);
});

test("many metric conditions support AND, OR, inclusive ranges and missing values", () => {
        const rows = core.normalize(`${header}\nPlayer,Club,League,2024/25,FW,22,False,900,20,20,10,5,30,21\n`);
        const row = rows[0];
        const selections = Array.from({ length: 12 }, (_, i) => ({
            field: i % 2 ? "fb_sh" : "fb_gls", operator: ">=", threshold: i % 2 ? "20" : "8",
        }));
        selections.push({ field: "fb_sot", operator: "between", threshold: "20", thresholdMax: "21" });
        const compiled = core.compileMetricQueries(selections);
        assert.equal(compiled.queries.length, 13);
        assert.equal(core.matchesColumns(row, compiled.queries, "and"), true);
        const impossible = core.compileMetricQueries([{ field: "fb_gls", operator: ">", threshold: "99" }]).queries[0];
        assert.equal(core.matchesColumns(row, [...compiled.queries, impossible], "and"), false);
        assert.equal(core.matchesColumns(row, [impossible, ...compiled.queries], "or"), true);
        assert.equal(core.matchesColumns(row, [{ field: "absent", operator: ">=", threshold: 0 }], "or"), false);
        assert.deepEqual(core.compileMetricQueries([{ field: "fb_gls", operator: "between", threshold: "9", thresholdMax: "2" }]).invalidFields, ["fb_gls"]);
        assert.deepEqual(core.compileMetricQueries([{ field: "fb_gls", operator: "between", threshold: "9", thresholdMax: "" }]).invalidFields, ["fb_gls"]);
});

test("additional discovery role suggestions remain distinct and use catalogue fields", () => {
        const poacher = catalogue.discoveryRoles.find((role) => role.id === "poacher");
        const falseNine = catalogue.discoveryRoles.find((role) => role.id === "false-nine");
        assert.equal(poacher.position, "FW");
        assert.notDeepEqual(poacher.metrics, falseNine.metrics);
        const ids = new Set(catalogue.datasets["merged-player-seasons"].fields.map((field) => field.id));
        for (const role of catalogue.discoveryRoles) {
            assert.ok(role.metrics.length > 0);
            for (const id of role.metrics) assert.ok(ids.has(id) || catalogue.metric(id)?.derived, `${role.label}: ${id}`);
        }
        assert.deepEqual(catalogue.discoveryGroups.flatMap((group) => group.ids).sort(), catalogue.discoveryRoles.map((role) => role.id).sort());
});
