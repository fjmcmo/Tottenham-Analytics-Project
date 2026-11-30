"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { percentile, GROUPS, POSITION_RULES } = require("../scripts/build_squad_2026_27.cjs");
const review = require("../app/data/squad_2026_27.json");

test("percentiles rank a value within its comparison group, including lower-is-better stats", () => {
    assert.equal(percentile([1, 2, 3, 4], 4, false), 88);
    assert.equal(percentile([1, 2, 3, 4], 1, false), 13);
    assert.equal(percentile([1, 2, 3, 4], 1, true), 88);
    assert.equal(percentile([], 1, false), null);
    assert.equal(percentile([1, 2], null, false), null);
});

test("every position is reviewed and ranked once", () => {
    assert.deepEqual(review.positions.map((p) => p.key).sort(), GROUPS.map((g) => g.key).sort());
    assert.deepEqual(review.positions.map((p) => p.rank), review.positions.map((_, i) => i + 1));
});

test("need levels and flags follow the published rules", () => {
    for (const position of review.positions) {
        assert.equal(position.need, position.flags.length >= 2 ? "High" : position.flags.length === 1 ? "Medium" : "Low", position.label);
        const quality = position.flags.some((f) => f.code === "quality");
        if (position.firstScore !== null) assert.equal(quality, position.firstScore < POSITION_RULES.qualityBelow, position.label);
        const first = position.players.find((p) => p.name === position.firstChoice);
        if (first && first.age !== null) assert.equal(position.flags.some((f) => f.code === "age"), first.age >= POSITION_RULES.ageFrom, position.label);
    }
    for (let i = 1; i < review.positions.length; i++) {
        assert.ok(review.positions[i - 1].flags.length >= review.positions[i].flags.length, "ranked by number of flags");
    }
});

test("every position has a written report whose verdict matches its need level", () => {
    for (const position of review.positions) {
        const { verdict, sections } = position.report;
        const expected = { High: /^The data flags this position/, Medium: /^The data raises one question/, Low: /^The data doesn.t flag this position/ }[position.need];
        assert.match(verdict, expected, position.label);
        assert.ok(sections.some((s) => s.heading === `Most-used this season: ${position.firstChoice}`), position.label);
        assert.ok(sections.some((s) => s.heading === "Depth"), position.label);
        // "43th" or "61th" would mean the ordinal helper broke.
        for (const [, number] of JSON.stringify(position.report).matchAll(/\b(\d+)th\b/g)) {
            const n = Number(number);
            const teen = n % 100 >= 11 && n % 100 <= 13;
            assert.ok(teen || ![1, 2, 3].includes(n % 10), `"${n}th" in ${position.label}`);
        }
    }
});

test("combined scores are the minutes-weighted average of season scores", () => {
    for (const position of review.positions) {
        for (const player of position.players) {
            const scored = player.seasons.filter((s) => s.score !== null);
            const minutes = scored.reduce((t, s) => t + s.minutes, 0);
            const expected = minutes ? Math.round(scored.reduce((t, s) => t + s.score * s.minutes, 0) / minutes) : null;
            assert.equal(player.combined, expected, `${position.label}: ${player.name}`);
        }
    }
});

test("every weak stat handed to Player discovery exists there, and the needs file matches the review", () => {
    const catalogue = require("../public/scouting-catalogue.js");
    const { DISCOVERY_IDS } = require("../scripts/build_squad_2026_27.cjs");
    for (const [key, id] of Object.entries(DISCOVERY_IDS)) {
        if (id !== null) assert.ok(catalogue.metric(id), `${key} -> ${id} is not a Discovery stat`);
    }
    const needs = require("../public/data/squad_needs.json");
    for (const position of review.positions) {
        assert.deepEqual(needs.positions[position.key].stats.map((s) => s.label), position.report.signingStats.map((s) => s.label));
    }
});
