"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const discovery = require("../public/scouting-data-core.js");
const core = require("../public/investigation-core.js");

const csv = "player,team,league,season_label,pos,age,multi_club,playing_time_min,playing_time_mp,playing_time_starts,fb_gls,fb_ast,fb_sh,fb_sot\nExample,Club,League,2024/25,FW,22,False,900,10,10,5,1,20,10\n";
const now = "2026-01-01T00:00:00.000Z";
const locks = { request: async (_name, operation) => operation() };
function memory() {
    const map = new Map();
    return { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) };
}
async function fixture(text = csv) {
    return (await discovery.prepareDataset(text)).rows[0];
}

test("creates separate investigations for source records, not names", async () => {
    const row = await fixture();
    const other = await fixture(csv.replace("Example,Club,", "Example,Other,"));
    const first = core.create(row, randomUUID(), now);
    const second = core.create(other, randomUUID(), now);
    assert.notEqual(first.source.reference, second.source.reference);
    assert.equal(first.status, "Unreviewed");
    assert.deepEqual(first.observations, []);
    assert.equal(first.verdict, "");
    assert.throws(() => core.create({ ...row, source: "Different source" }, randomUUID(), now), /does not match/);
});

test("investigations preserve references across all supported source families", async () => {
    const sources = [
        csv,
        "source_provider,comp,season,team_id,team,player_id,player,minutes_played,primary_starting_position,goals,assists\nopenplay,eng,2223,2,Brighton,7,Example Player,90,MC,1,0",
        "fotmob_player_id,player_name,report_filename,season,competition,headline_minutes,primary_position,headline_goals\n7,Example Player,example.pdf,2024/25,Premier League,90,Midfielder,1",
        "source,competition,season,player_id,current_team_name_at_retrieval,first_name,second_name,element_type,minutes,goals_scored\nofficial_fpl_api,Premier League,2026/27,7,Arsenal,Example,Player,3,90,1",
    ];
    const store = core.createStore(memory(), locks);
    for (const text of sources) {
        const row = await fixture(text);
        const doc = core.create(row, randomUUID(), now);
        await store.save(doc, null, now);
        assert.equal(core.matchesSource(doc.source, (await fixture(text))), true);
    }
    assert.equal(new Set(store.list().map((doc) => doc.source.reference)).size, 4);
});

test("saves, reloads and edits or deletes individual observations", async () => {
    const store = core.createStore(memory(), locks);
    let doc = core.create(await fixture(), randomUUID(), now);
    doc.observations.push({ id: randomUUID(), category: "Strength", date: "2026-01-01", text: "My observation", evidence: "Match note" });
    doc = await store.save(doc, null, now);
    assert.equal(store.list()[0].observations[0].text, "My observation");
    doc.observations[0].text = "Revised observation";
    doc = await store.save(doc, doc.revision, now);
    assert.equal(store.list()[0].observations[0].text, "Revised observation");
    doc.observations.splice(0, 1);
    await store.save(doc, doc.revision, now);
    assert.deepEqual(store.list()[0].observations, []);
});

test("rejects unsafe video URLs and conflicting edits without overwriting", async () => {
    const store = core.createStore(memory(), locks);
    let doc = core.create(await fixture(), randomUUID(), now);
    doc.videos.push({ id: randomUUID(), url: "javascript:alert(1)", match: "", timestamp: "", notes: "" });
    await assert.rejects(() => store.save(doc, null, now), /valid http or https/);
    doc.videos[0].url = "https://example.com/video";
    doc = await store.save(doc, null, now);
    const stale = JSON.parse(JSON.stringify(doc));
    doc.verdict = "First edit";
    await store.save(doc, doc.revision, now);
    stale.verdict = "Stale edit";
    await assert.rejects(() => store.save(stale, stale.revision, now), /Conflict/);
    assert.equal(store.list()[0].verdict, "First edit");
    assert.equal(core.validVideoUrl("https://user:pass@example.com/"), false);
});

test("backup import restores investigations and refuses duplicate IDs atomically", async () => {
    const source = core.createStore(memory(), locks);
    const doc = core.create(await fixture(), randomUUID(), now);
    await source.save(doc, null, now);
    const backup = source.export();
    const destination = core.createStore(memory(), locks);
    assert.equal(await destination.import(backup), 1);
    await assert.rejects(() => destination.import(backup), /Import conflict/);
    assert.equal(destination.list().length, 1);
    await assert.rejects(() => destination.import('{"format":"unexpected"}'), /backup/);
});

test("missing and changed datasets cannot resolve a saved record", async () => {
    const original = await fixture();
    const changed = await fixture(csv.replace(",5,1,20,10", ",6,1,20,10"));
    const doc = core.create(original, randomUUID(), now);
    const matches = (rows) => rows.find((row) => row.reference === doc.source.reference);
    assert.equal(matches([]), undefined);
    assert.equal(matches([changed]), undefined);
    assert.equal(matches([await fixture()]).name, "Example");
    assert.equal(core.matchesSource(doc.source, original), true);
    assert.equal(core.matchesSource(doc.source, { ...original, name: "Different player" }), false);
    assert.equal(core.matchesSource(doc.source, changed), false);
});

test("storage failures and missing locks never replace saved data", async () => {
    const storage = memory();
    const doc = core.create(await fixture(), randomUUID(), now);
    const store = core.createStore(storage, locks);
    await store.save(doc, null, now);
    const before = storage.getItem(core.storageKey);
    const failure = core.createStore({ getItem: storage.getItem, setItem: () => { throw new Error("Storage unavailable"); } }, locks);
    const edited = failure.list()[0];
    edited.verdict = "Unsaved";
    await assert.rejects(() => failure.save(edited, edited.revision, now), /Storage unavailable/);
    assert.equal(storage.getItem(core.storageKey), before);
    const noLocks = core.createStore(storage, null);
    assert.throws(() => noLocks.save(edited, edited.revision, now), /cannot safely coordinate/);
    assert.throws(() => noLocks.import(store.export()), /cannot safely coordinate/);
    assert.equal(storage.getItem(core.storageKey), before);
});

test("match notes save and reload, and notes saved before match notes existed still load", async () => {
    const store = core.createStore(memory(), locks);
    const doc = core.create(await fixture(), randomUUID(), now);
    assert.deepEqual(doc.matches, []);
    const entry = { id: randomUUID(), date: "2026-12-01" };
    for (const field of core.matchFields) entry[field] = "";
    entry.match = "Inter vs Arsenal";
    entry.withoutBall = "62:15 pressed CB ✓";
    doc.matches.push(entry);
    await store.save(doc, null, now);
    assert.equal(store.list()[0].matches[0].withoutBall, "62:15 pressed CB ✓");
    // An older saved note has no "matches" key at all.
    const old = core.create(await fixture(), randomUUID(), now);
    delete old.matches;
    assert.doesNotThrow(() => core.validate(old));
    assert.throws(() => core.validate({ ...doc, matches: [{ ...entry, date: "1 December" }] }), /Invalid match notes/);
    assert.throws(() => core.validate({ ...doc, matches: [{ ...entry, summary: undefined }] }), /Invalid match notes/);
});
