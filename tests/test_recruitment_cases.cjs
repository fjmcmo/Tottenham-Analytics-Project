"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const core = require("../public/recruitment-cases-core.js");
const searchState = require("../public/scouting-search-state.js");
const discovery = require("../public/scouting-data-core.js");
const now = "2026-01-01T00:00:00.000Z";
const locks = { request: async (_name, operation) => operation() };
function memory() {
    const data = new Map();
    return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
}
function caseDoc(title) {
    const doc = core.create(randomUUID(), now);
    doc.title = title;
    return doc;
}
function store(storage = memory()) { return core.createStore(storage, locks, randomUUID); }
function discoveryState(search) {
    return {
        version: 1,
        controls: { search, source: "", position: "FW", league: "", season: "", minutes: "900", sort: "name", role: "winger", metric: "", query: "", column: "", columnOperator: ">=", columnValue: "" },
        metricSelections: [{ id: "merged-player-seasons:fb_gls", operator: ">=", threshold: "2" }],
        thresholdQuery: null, columnQuery: null,
        selected: [{ reference: "existing", label: "Existing comparison" }],
        datasets: [{ source: "Merged player seasons", fingerprint: "a".repeat(64) }],
    };
}

test("case backups and preview preserve multi-source search criteria and club", async () => {
    const state = discoveryState("");
    state.controls.source = "__multiple__";
    state.controls.club = "Brighton";
    state.sources = ["Merged player seasons", "OpenPlay player seasons"];
    state.providers = ["openplay", "other"];
    state.metricLogic = "or";
    state.metricSelections.push({ id: discovery.rawFieldId("OpenPlay player seasons", "goals"), operator: "between", threshold: "1", thresholdMax: "3" });
    const doc = caseDoc("Cross-source research"), first = store();
    doc.searchCriteria = searchState.capture(state);
    await first.save(doc, null, now);
    const restored = store();
    await restored.import(first.export());
    const criteria = restored.list()[0].searchCriteria;
    assert.deepEqual(criteria.sources, state.sources);
    assert.deepEqual(criteria.providers, state.providers);
    assert.equal(criteria.controls.club, "Brighton");
    assert.equal(criteria.metricSelections[1].id, state.metricSelections[1].id);
    assert.match(searchState.describe(criteria).join(" "), /OpenPlay player seasons.*between 1 and 3.*this source only/);
});

test("creates, reloads, edits and deletes cases with revision checks", async () => {
    const storage = memory();
    const first = store(storage);
    let doc = await first.save(caseDoc("Goalkeeper research"), null, now);
    await first.save(caseDoc("Other need"), null, now);
    const reloaded = store(storage);
    assert.equal(reloaded.list().length, 2);
    doc.position = "Any user-defined position";
    doc = await reloaded.save(doc, doc.token, now);
    assert.equal(reloaded.list().find((item) => item.id === doc.id).position, doc.position);
    await reloaded.remove(doc.id, doc.token);
    assert.equal(first.list().length, 1);
    await assert.rejects(() => first.save(doc, doc.token, now), /Conflict/);
});

test("shortlists preserve order and case-specific links, statuses and missing records", async () => {
    const s = store();
    const one = randomUUID(), two = randomUUID(), missing = randomUUID();
    const a = caseDoc("A"), b = caseDoc("B");
    a.candidates = [{ investigationId: one, status: "Recommended", notes: "A" },
        { investigationId: two, status: "Video review pending", notes: "" },
        { investigationId: missing, status: "Identified", notes: "" }];
    b.candidates = [{ investigationId: one, status: "Ruled out", notes: "B" }];
    const savedA = await s.save(a, null, now);
    await s.save(b, null, now);
    savedA.candidates.reverse();
    await s.save(savedA, savedA.token, now);
    assert.deepEqual(s.list()[0].candidates.map((entry) => entry.investigationId), [missing, two, one]);
    assert.equal(s.list()[1].candidates[0].status, "Ruled out");
    const rows = core.shortlist(s.list()[0].candidates, [
        { id: one, source: { reference: "same" } }, { id: two, source: { reference: "same" } },
    ]);
    assert.equal(rows[0].investigation, null);
    assert.equal(rows[1].duplicateSource, true);
    assert.equal(rows[2].duplicateSource, true);
});

test("backup restores cases and rejects collisions without overwriting", async () => {
    const source = store();
    const original = caseDoc("One");
    original.candidates.push({ investigationId: randomUUID(), status: "Further assessment needed", notes: "Follow up" });
    await source.save(original, null, now);
    const backup = source.export();
    const destination = store();
    assert.equal(await destination.import(backup), 1);
    assert.deepEqual(destination.list()[0].candidates, original.candidates);
    const before = destination.export();
    await assert.rejects(() => destination.import(backup), /Import conflict/);
    assert.equal(destination.export(), before);
    await assert.rejects(() => destination.import('{"format":"unexpected"}'), /backup/);
    const unsaved = { format: "tottenham-recruitment-cases", version: 1, cases: [caseDoc("Unsaved")] };
    await assert.rejects(() => destination.import(JSON.stringify(unsaved)), /Unsaved cases/);
    assert.equal(destination.export(), before);
});

test("all case-specific shortlist statuses are accepted and invalid ones rejected", () => {
    const doc = caseDoc("Status test");
    doc.candidates = core.candidateStatuses.map((status) => ({ investigationId: randomUUID(), status, notes: "" }));
    assert.doesNotThrow(() => core.validate(doc));
    doc.candidates[0].status = "Unknown";
    assert.throws(() => core.validate(doc), /Invalid or duplicate/);
});

test("case criteria persist independently and legacy case backups remain readable", async () => {
    const storage = memory(), first = store(storage);
    const a = caseDoc("A"), b = caseDoc("B");
    a.searchCriteria = searchState.capture(discoveryState("first"));
    a.unsupportedCriteria = "Age under 25";
    b.searchCriteria = searchState.capture(discoveryState("second"));
    b.searchCriteria.metricSelections[0].threshold = "5";
    await first.save(a, null, now);
    await first.save(b, null, now);
    const docs = store(storage).list();
    assert.equal(docs[0].searchCriteria.controls.search, "first");
    assert.equal(docs[1].searchCriteria.metricSelections[0].threshold, "5");
    assert.deepEqual(docs[0].searchCriteria.selected, []);
    assert.equal(docs[0].unsupportedCriteria, "Age under 25");
    const backup = JSON.parse(first.export());
    delete backup.cases[0].searchCriteria;
    delete backup.cases[0].unsupportedCriteria;
    const restored = store();
    assert.equal(await restored.import(JSON.stringify(backup)), 2);
    assert.equal(restored.list()[1].searchCriteria.controls.search, "second");
});

test("case criteria reject invalid minutes and comparison references without assessment evidence", () => {
    const doc = caseDoc("Invalid");
    doc.searchCriteria = searchState.capture(discoveryState("test"));
    doc.searchCriteria.controls.minutes = "";
    assert.throws(() => core.validate(doc), /minimum minutes/);
    doc.searchCriteria.controls.minutes = "900";
    doc.searchCriteria.selected = [{ reference: "record", label: "Comparison" }];
    assert.throws(() => core.validate(doc), /comparison selections/);
    doc.searchCriteria.selected = [];
    doc.unsupportedCriteria = 42;
    assert.throws(() => core.validate(doc), /descriptive search notes/);
});

test("conflicting case search edits cannot overwrite saved criteria", async () => {
    const shared = store();
    const doc = caseDoc("Case");
    doc.searchCriteria = searchState.capture(discoveryState("original"));
    const saved = await shared.save(doc, null, now);
    const left = structuredClone(saved), right = structuredClone(saved);
    left.searchCriteria.controls.search = "first edit";
    right.searchCriteria.controls.search = "stale edit";
    await shared.save(left, saved.token, now);
    await assert.rejects(shared.save(right, saved.token, now), /Conflict/);
    assert.equal(shared.list()[0].searchCriteria.controls.search, "first edit");
});

test("concurrent saves, deletes and delete-restore stale edits cannot overwrite", async () => {
    const s = store();
    const doc = await s.save(caseDoc("Original"), null, now);
    const backup = s.export();
    const other = JSON.parse(JSON.stringify(doc));
    const updated = await s.save({ ...doc, title: "New" }, doc.token, now);
    await assert.rejects(() => s.save(other, other.token, now), /Conflict/);
    await assert.rejects(() => s.remove(other.id, other.token), /Conflict/);
    await s.remove(updated.id, updated.token);
    await s.import(backup);
    await assert.rejects(() => s.save(other, other.token, now), /Conflict/);
});

test("invalid evidence, duplicate references and storage failures are explicit", async () => {
    const doc = caseDoc("Review");
    doc.assessment = { key: "goalkeeper", title: "Goalkeeper", sourceWindow: "", limitations: "Unknown", capturedAt: now, excerpts: [] };
    assert.throws(() => core.validate(doc), /Assessment evidence/);
    doc.assessment = null;
    const id = randomUUID();
    doc.candidates = [{ investigationId: id, status: "Identified", notes: "" }, { investigationId: id, status: "Identified", notes: "" }];
    assert.throws(() => core.validate(doc), /duplicate/);
    const noLocks = core.createStore(memory(), null, randomUUID);
    assert.throws(() => noLocks.save(caseDoc("x"), null, now), /cannot safely coordinate/);
    const failing = core.createStore({ getItem: () => null, setItem: () => { throw new Error("Quota exceeded"); } }, locks, randomUUID);
    await assert.rejects(() => failing.save(caseDoc("x"), null, now), /Quota exceeded/);
});

test("a case's report is optional, needs a summary once filed, and recommends a case player or no one", () => {
    const doc = { ...core.create(randomUUID(), now), title: "Left-back" };
    assert.doesNotThrow(() => core.validate({ ...doc, report: undefined }), "cases saved before reports existed still load");
    assert.doesNotThrow(() => core.validate(doc), "a new case starts with an empty report");
    const filed = { ...core.emptyReport(), summary: "One clear fit.", completedAt: now };
    assert.doesNotThrow(() => core.validate({ ...doc, report: { ...filed, recommendation: "none" } }));
    assert.doesNotThrow(() => core.validate({ ...doc, report: { ...filed, recommendation: randomUUID() } }));
    assert.throws(() => core.validate({ ...doc, report: { ...filed, summary: "  " } }), /needs a summary/);
    assert.throws(() => core.validate({ ...doc, report: { ...filed, recommendation: "Sign Davies" } }), /Invalid case report/);
});
