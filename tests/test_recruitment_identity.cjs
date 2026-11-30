"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const identity = require("../public/recruitment-identity-core.js");

test("age uses the recorded join date and accounts for birthdays", () => {
    assert.equal(identity.ageAtSigning("2000-08-10", "2024-08-09"), 23);
    assert.equal(identity.ageAtSigning("2000-08-10", "2024-08-10"), 24);
    assert.equal(identity.ageAtSigning("2000-02-29", "2023-02-28"), 22);
    assert.equal(identity.ageAtSigning("2000-02-29", "2023-03-01"), 23);
    assert.throws(() => identity.ageAtSigning("2001-02-29", "2024-01-01"), /Invalid date/);
    assert.throws(() => identity.ageAtSigning("2000-01-01", "1999-12-31"), /precedes/);
});

test("five seasons of first-team signings, each with a move source and a player source", () => {
    const result = identity.summarize(identity.records);
    assert.equal(result.entries.length, 40);
    assert.deepEqual(result.seasons.map((s) => [s.season, s.count]), [
        ["2022/23", 7], ["2023/24", 10], ["2024/25", 6], ["2025/26", 9], ["2026/27", 8],
    ]);
    for (const distribution of [result.ageGroups, result.leagues, result.positions, result.nationalities, result.experience]) {
        assert.equal(distribution.reduce((total, item) => total + item.count, 0), 40);
    }
    for (const record of result.entries) {
        assert.ok(record.sources.some(([label, url]) => label === "Move" && url.startsWith("https://en.wikipedia.org/wiki/20")), record.name);
        assert.ok(record.sources.length >= 2, record.name);
    }
});

test("every counted signing meets the published rule", () => {
    for (const record of identity.summarize(identity.records).entries) {
        const free = record.feeMillions === 0;
        if (free) assert.ok(record.age >= 21, `${record.name} is a free transfer under 21`);
        else assert.ok(record.age >= 18, `${record.name} is under 18`);
    }
    // Nobody is both counted and listed as a youth signing or loan.
    const counted = new Set(identity.records.map((record) => record.name));
    for (const [name] of [...identity.otherMoves.youth, ...identity.otherMoves.loans]) assert.ok(!counted.has(name), name);
});

test("reported spending adds only public fees and keeps undisclosed fees out of the total", () => {
    const seasons = identity.summarize(identity.records).seasons;
    const latest = seasons.find((s) => s.season === "2026/27");
    assert.equal(latest.reportedSpend, 311.5); // van Hecke 52 + Fernandes 85 + Tonali 92.5 + Sávio 75 + Tosin 7
    assert.equal(latest.free, 1); // Dúbravka
    assert.equal(latest.undisclosed, 2); // Robertson and Senesi: no fee listed
    const earlier = seasons.find((s) => s.season === "2023/24");
    assert.equal(earlier.undisclosed, 7);
});

test("missing experience is unknown and empty samples do not yield an average", () => {
    const sample = [{ id: "one", name: "Example", birth: "2000-01-01", joined: "2024-01-01" }];
    assert.deepEqual(identity.summarize(sample).experience.map((group) => group.count), [0, 0, 1]);
    assert.equal(identity.summarize([]).averageAge, null);
});

test("duplicate IDs and duplicate signing records fail explicitly", () => {
    const first = identity.records[0];
    assert.throws(() => identity.summarize([first, first]), /duplicate record ID/i);
    assert.throws(() => identity.summarize([first, { ...first, id: "another" }]), /Duplicate signing/);
});
