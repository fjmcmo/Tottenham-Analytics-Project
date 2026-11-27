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

test("verified sample distributions use the same five signings", () => {
    const result = identity.summarize(identity.records);
    assert.deepEqual(result.entries.map((record) => record.age), [26, 26, 22, 18, 26]);
    assert.equal(result.averageAge, 23.6);
    assert.deepEqual(result.ageGroups.map((group) => group.count), [1, 1, 3, 0]);
    assert.deepEqual(result.experience.map((group) => group.count), [2, 1, 2]);
    for (const distribution of [result.ageGroups, result.leagues, result.positions, result.nationalities, result.experience]) {
        assert.equal(distribution.reduce((total, item) => total + item.count, 0), 5);
    }
    assert.equal(result.entries.find((record) => record.name === "James Maddison").previousLeague, "Premier League");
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
