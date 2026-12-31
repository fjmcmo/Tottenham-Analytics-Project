"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { randomUUID } = require("node:crypto");
const dataCore = require("../public/scouting-data-core.js");
const catalogue = require("../public/scouting-catalogue.js");
const investigationCore = require("../public/investigation-core.js");
const casesCore = require("../public/recruitment-cases-core.js");
const searchState = require("../public/scouting-search-state.js");
const charts = require("../public/scouting-charts.js");
const playerProfile = require("../public/player-profile.js");

const locks = { request: async (_name, operation) => operation() };
const now = "2026-01-01T00:00:00.000Z";
const csv = "source_provider,comp,season,team_id,team,player_id,player,minutes_played,primary_starting_position,goals,assists\nopenplay,eng,2223,2,Brighton,7,Example Player,90,MC,1,0\n";

function storage() {
    const values = new Map();
    return {
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value),
        removeItem: (key) => values.delete(key),
    };
}

class Element {
    constructor(id) {
        this.id = id;
        this.tagName = /(?:status|role|filter|choice|priority|sort)$/.test(id) ? "SELECT" : "INPUT";
        this.options = [];
        this.handlers = {};
        this.textContent = "";
        this.value = "";
        this.hidden = false;
        this.disabled = false;
    }
    set innerHTML(value) { this.html = value; this.options = []; }
    get innerHTML() { return this.html || ""; }
    insertAdjacentHTML(_position, value) { this.html = `${this.html || ""}${value}`; }
    focus() { this.focused = true; }
    add(option) { this.options.push(option); }
    addEventListener(type, handler) { this.handlers[type] = handler; }
    async trigger(type, event = {}) { return this.handlers[type](event); }
}

function page(scriptName, sharedStorage, location, session = storage(), fetch = () => new Promise(() => {})) {
    const elements = new Map();
    const element = (id) => {
        if (!elements.has(id)) elements.set(id, new Element(id));
        return elements.get(id);
    };
    const context = vm.createContext({
        ScoutingDataCore: dataCore, ScoutingCatalogue: catalogue, InvestigationCore: investigationCore,
        RecruitmentCasesCore: casesCore, ScoutingSearchState: searchState, ScoutingCharts: charts, PlayerProfile: playerProfile,
        location, localStorage: sharedStorage, sessionStorage: session, navigator: { locks },
        document: { querySelector: (selector) => element(selector.slice(1)) },
        window: { addEventListener() {} }, history: { replaceState() {} },
        Option: function Option(label, value) { this.label = label; this.value = value; },
        URL, URLSearchParams, crypto: { randomUUID }, confirm: () => true,
        fetch, console,
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "public", scriptName), "utf8"), context);
    return { element, run: (code) => vm.runInContext(code, context) };
}

async function savedInvestigation(sharedStorage) {
    const row = (await dataCore.prepareDataset(csv)).rows[0];
    const doc = investigationCore.create(row, randomUUID(), now);
    return investigationCore.createStore(sharedStorage, locks).save(doc, null, now);
}

test("a new investigation opens the player and shows usable source statistics", async () => {
    const shared = storage(), session = storage(), id = randomUUID();
    const merged = "player,team,league,season_label,pos,age,multi_club,playing_time_min,playing_time_mp,playing_time_starts,fb_gls,fb_ast,fb_sh,fb_sot,us_np_xg,us_xa,us_minutes\nExample,Club,League,2024/25,FW,22,False,900,10,10,5,1,20,10,4,2,900\n";
    const row = (await dataCore.prepareDataset(merged)).rows[0];
    session.setItem(`tottenham-investigation-handoff:${id}`, JSON.stringify(row));
    const location = { protocol: "http:", hostname: "127.0.0.1", hash: `#${id}`, pathname: "/player-investigation.html", href: "" };
    const ui = page("player-investigation.js", shared, location, session);
    assert.equal(ui.element("investigation-editor").hidden, false);
    assert.equal(ui.element("editor-title").textContent, "Example");
    assert.equal(ui.element("editor-title").focused, true);
    assert.equal(ui.element("investigation-library").open, false);
    assert.match(ui.element("statistical-profile").innerHTML, /Non-penalty xG \/ 90<\/span><strong>0\.40/);
    assert.match(ui.element("statistical-profile").innerHTML, /Goals<\/span><strong>5/);
    assert.equal(ui.element("save-status").textContent, "New investigation; not saved yet.");
    assert.equal(ui.element("library-error").textContent, "");
});

test("investigation handoff requires saved edits and refuses a stale revision", async () => {
    const shared = storage();
    const doc = await savedInvestigation(shared);
    const location = { protocol: "http:", hostname: "127.0.0.1", hash: `#${doc.id}`, pathname: "/player-investigation.html", href: "" };
    const ui = page("player-investigation.js", shared, location);
    assert.equal(ui.element("investigation-case").disabled, false);
    await ui.element("editor-notes").trigger("input", { target: { value: "New note" } });
    assert.equal(ui.element("investigation-case").disabled, true);
    await ui.element("investigation-case").trigger("click");
    assert.equal(location.href, "");
    await ui.element("investigation-save").trigger("click");
    assert.equal(investigationCore.createStore(shared, locks).list()[0].personalNotes, "New note");
    assert.equal(ui.element("investigation-case").disabled, false);
    const latest = investigationCore.createStore(shared, locks).list()[0];
    await investigationCore.createStore(shared, locks).save({ ...latest, verdict: "Another edit" }, latest.revision, now);
    await ui.element("investigation-case").trigger("click");
    assert.match(ui.element("save-error").textContent, /changed or was removed/);
    assert.equal(location.href, "");
});

test("a case receives the exact saved investigation only after adding and saving", async () => {
    const shared = storage();
    const doc = await savedInvestigation(shared);
    const location = { protocol: "http:", hostname: "127.0.0.1", search: `?investigation=${doc.id}`, href: "http://127.0.0.1/recruitment-intelligence.html" };
    const ui = page("recruitment-intelligence.js", shared, location);
    assert.match(ui.element("incoming-context").textContent, /Example Player/);
    assert.equal(ui.element("incoming-add").disabled, true);
    await ui.element("case-new").trigger("click");
    await ui.element("case-title").trigger("input", { target: { value: "Research" } });
    await ui.element("incoming-add").trigger("click");
    await ui.element("incoming-add").trigger("click");
    assert.equal(ui.run("current.candidates.length"), 1);
    assert.equal(shared.getItem(casesCore.storageKey), null);
    await ui.element("case-save").trigger("click");
    const saved = casesCore.createStore(shared, locks, randomUUID).list()[0];
    assert.equal(saved.candidates[0].investigationId, doc.id);
    assert.equal(saved.candidates[0].status, "Identified");
});

test("a missing handoff is reported without modifying saved work", async () => {
    const shared = storage();
    const doc = await savedInvestigation(shared);
    const before = shared.getItem(investigationCore.storageKey);
    const location = { protocol: "http:", hostname: "127.0.0.1", search: `?investigation=${randomUUID()}`, href: "http://127.0.0.1/recruitment-intelligence.html" };
    const ui = page("recruitment-intelligence.js", shared, location);
    assert.match(ui.element("incoming-error").textContent, /not found/);
    assert.equal(ui.element("incoming-add").disabled, true);
    assert.equal(shared.getItem(investigationCore.storageKey), before);
    assert.equal(investigationCore.createStore(shared, locks).list()[0].id, doc.id);
});

test("previously saved assessment evidence survives case editing without a broken page link", async () => {
    const shared = storage();
    const store = casesCore.createStore(shared, locks, randomUUID);
    const doc = casesCore.create(randomUUID(), now);
    doc.title = "Existing research";
    doc.assessment = {
        key: "striker", title: "Striker", sourceWindow: "Previous report",
        limitations: "Not verified", capturedAt: now,
        excerpts: [{ heading: "Notes", text: "Previously saved evidence" }],
    };
    const original = await store.save(doc, null, now);
    const ui = page("recruitment-intelligence.js", shared, {
        protocol: "http:", hostname: "127.0.0.1", search: "", href: "http://127.0.0.1/recruitment-intelligence.html",
    });
    ui.run("openCase(store.list()[0])");
    assert.equal(ui.element("legacy-assessment").hidden, false);
    assert.match(ui.element("assessment-saved").innerHTML, /Previously saved evidence/);
    assert.doesNotMatch(ui.element("assessment-saved").innerHTML, /href="\/squad-assessment/);
    await ui.element("case-description").trigger("input", { target: { value: "Updated" } });
    await ui.element("case-save").trigger("click");
    assert.deepEqual(store.list()[0].assessment, original.assessment);
    await ui.element("assessment-saved").trigger("click", { target: { closest: () => true } });
    assert.equal(ui.element("legacy-assessment").hidden, true);
});

test("a squad-review link opens a new, unsaved research case filled in from what the data flags", async () => {
    const shared = storage();
    const needs = { positions: { LB: {
        label: "Left-back", need: "High", verdict: "The data flags this position on 2 rules.",
        stats: [{ label: "Interceptions / 90", squadPercentile: 27 }, { label: "Ground duels won %", squadPercentile: 41 }],
    } } };
    const fetch = async (url) => url === "/data/squad_needs.json" ? { ok: true, json: async () => needs } : new Promise(() => {});
    const location = { protocol: "http:", hostname: "127.0.0.1", search: "?need=LB", href: "http://127.0.0.1/cases?need=LB" };
    const ui = page("recruitment-intelligence.js", shared, location, storage(), fetch);
    for (let attempt = 0; attempt < 50 && ui.element("case-title").value !== "Left-back: recruitment brief"; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 5));
    }
    assert.equal(ui.element("case-title").value, "Left-back: recruitment brief");
    assert.equal(ui.element("case-position").value, "Left-back");
    assert.equal(ui.element("case-priority").value, "High");
    assert.match(ui.element("case-description").value, /From the squad review: The data flags this position/);
    assert.match(ui.element("case-conditions").value, /interceptions \/ 90 \(27th percentile\), ground duels won % \(41st/);
    assert.match(ui.element("save-status").textContent, /Nothing is saved yet/);
    assert.equal(shared.getItem(casesCore.storageKey), null, "nothing is saved until the user clicks Save");
});

test("a first visit to Research cases explains itself: no tools for an empty list, plain-English statuses", async () => {
    const shared = storage();
    const location = { protocol: "http:", hostname: "127.0.0.1", search: "", href: "http://127.0.0.1/cases" };
    const ui = page("recruitment-intelligence.js", shared, location);
    assert.equal(ui.element("case-tools").hidden, true, "search, filter and backup are hidden until there are cases");
    assert.match(ui.element("case-list").innerHTML, /You don't have any cases yet/);
    await ui.element("case-new").trigger("click");
    const statuses = ui.element("case-status").options.map((option) => [option.label, option.value]);
    assert.deepEqual(statuses[0], ["Still researching", "Research"], "labels are friendly; stored values unchanged");
    assert.ok(statuses.some(([label, value]) => label === "Decision made" && value === "Closed"));
});

test("a saved player's notes find him again after a data refresh and show what type of player he is", async () => {
    // Twelve 2026/27 forwards; the refreshed file adds a gameweek to Striker 1, which changes the file's fingerprint.
    const header = "player,team,league,season_label,pos,multi_club,playing_time_min,playing_time_mp,playing_time_starts,fb_gls,fb_ast,fb_sh,fb_sot,us_minutes,us_np_xg,us_np_goals,ss_minutesPlayed,ss_aerialDuelsWon,ss_ballRecovery";
    const file = (minutes) => `${header}\n${Array.from({ length: 12 }, (_, i) =>
        `Striker ${i + 1},Club ${i + 1},ENG-Premier League,2026/27,FW,False,${i === 0 ? minutes : 900},10,10,${i},0,20,10,${i === 0 ? minutes : 900},${i},${i},${i === 0 ? minutes : 900},${12 - i},${i}`).join("\n")}\n`;
    const shared = storage();
    const original = (await dataCore.prepareDataset(file(900))).rows[0];
    const doc = await investigationCore.createStore(shared, locks).save(investigationCore.create(original, randomUUID(), now), null, now);
    const refreshed = file(990);
    const fetch = async (url) => ({ ok: true, text: async () => { assert.equal(url, "/data/player_seasons_2026_27.csv"); return refreshed; } });
    const location = { protocol: "http:", hostname: "127.0.0.1", hash: `#${doc.id}`, pathname: "/investigations", href: "" };
    const ui = page("player-investigation.js", shared, location, storage(), fetch);
    for (let attempt = 0; attempt < 100 && !ui.element("film-checks").innerHTML.includes("film-band"); attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 5));
    }
    assert.doesNotMatch(ui.element("source-error").textContent, /\S/, "no error");
    assert.match(ui.element("source-status").textContent, /2026\/27 Premier League data/);
    assert.match(ui.element("source-details").innerHTML, /<dt>Minutes<\/dt><dd>990<\/dd>/, "the refreshed numbers, not the saved ones");
    const profile = ui.element("statistical-profile").innerHTML;
    assert.match(profile, /Ranked against 12 FW players in Premier League, 2026\/27/);
    assert.match(profile, /His game at a glance/);
    assert.match(profile, /Aerial duels<\/span>[\s\S]*?Top 20%/, "Striker 1 wins the most aerials");
    assert.match(profile, /Below average for[\s\S]*Non-penalty xG \/ 90/, "and has the lowest xG");
    assert.doesNotMatch(profile, /style=/, "no inline styles: the page's security policy blocks them");
    assert.match(ui.element("film-checks").innerHTML, /Watch long balls and crosses aimed at him/);
    // The percentile pizza: one background slice per stat in the forward profile, a coloured
    // slice for each stat he has, and his percentile printed on it.
    const forwardStats = charts.PROFILES.FW.flatMap(([, stats]) => stats).length;
    assert.equal((profile.match(/class="pizza-bg"/g) || []).length, forwardStats);
    assert.match(profile, /<path class="pizza-slice high"[^>]*><title>Aerial duels won \/ 90: 1\.09, 88th percentile<\/title>/, "Striker 1 is second for aerials, a long green slice");
    assert.match(profile, /<path class="pizza-slice low"[^>]*><title>Non-penalty xG \/ 90: 0\.00, 4th percentile<\/title>/, "and the lowest xG, a short red one");
    assert.match(profile, /\(n\/a\)/, "stats missing from the file are labelled n/a, not drawn as zero");
});

test("a match-notes entry can be added, typed into and saved on an older note without match notes", async () => {
    const shared = storage();
    const doc = await savedInvestigation(shared);
    // Simulate a note saved before match notes existed.
    const raw = JSON.parse(shared.getItem(investigationCore.storageKey));
    delete raw.investigations[0].matches;
    shared.setItem(investigationCore.storageKey, JSON.stringify(raw));
    const location = { protocol: "http:", hostname: "127.0.0.1", hash: `#${doc.id}`, pathname: "/investigations", href: "" };
    const ui = page("player-investigation.js", shared, location);
    assert.equal(ui.element("library-error").textContent, "");
    await ui.element("match-add").trigger("click");
    assert.match(ui.element("match-list").innerHTML, /Before watching: what would change your mind\?/);
    const id = ui.run("current.matches[0].id");
    const target = (field, value) => ({ dataset: { field }, value, tagName: "TEXTAREA", closest: () => ({ dataset: { match: id } }) });
    await ui.element("match-list").trigger("input", { target: target("match", "Inter vs Arsenal") });
    await ui.element("match-list").trigger("input", { target: target("withBall", "34:10 lay-off ✓") });
    await ui.element("investigation-save").trigger("click");
    const saved = investigationCore.createStore(shared, locks).list()[0].matches[0];
    assert.equal(saved.match, "Inter vs Arsenal");
    assert.equal(saved.withBall, "34:10 lay-off ✓");
});

test("the notes bar lists every shortlisted player, switches between them and saves from the top", async () => {
    const shared = storage();
    const first = await savedInvestigation(shared);
    const otherRow = (await dataCore.prepareDataset(csv.replace("Example Player", "Second Player"))).rows[0];
    const second = await investigationCore.createStore(shared, locks).save(investigationCore.create(otherRow, randomUUID(), now), null, now);
    const location = { protocol: "http:", hostname: "127.0.0.1", hash: `#${first.id}`, pathname: "/investigations", href: "" };
    const ui = page("player-investigation.js", shared, location);
    const options = ui.element("editor-switch").options.map((option) => option.label);
    assert.equal(options.length, 2);
    assert.ok(options.some((label) => label.startsWith("Example Player")) && options.some((label) => label.startsWith("Second Player")));
    assert.equal(ui.element("editor-switch").value, first.id);
    await ui.element("editor-switch").trigger("change", { target: { value: second.id } });
    assert.equal(location.hash, second.id, "choosing a player opens his notes");
    await ui.element("editor-notes").trigger("input", { target: { value: "Saved from the top bar" } });
    await ui.element("investigation-save-top").trigger("click");
    assert.equal(investigationCore.createStore(shared, locks).list().find((doc) => doc.id === first.id).personalNotes, "Saved from the top bar");
});

test("a finished case is filed as a report, folds its first steps, and appears on the Reports page", async () => {
    const shared = storage();
    const player = await savedInvestigation(shared);
    const ui = page("recruitment-intelligence.js", shared, { protocol: "http:", hostname: "127.0.0.1", search: "", href: "http://127.0.0.1/cases" });
    await ui.element("case-new").trigger("click");
    assert.equal(ui.element("step-details").open, true, "a new case opens on step 1");
    await ui.element("case-title").trigger("input", { target: { value: "Left-back after Robertson" } });
    ui.element("candidate-choice").value = player.id;
    await ui.element("candidate-add").trigger("click");
    // Filing without a summary is refused.
    await ui.element("report-complete").trigger("click");
    assert.match(ui.element("save-error").textContent, /summary of findings/);
    await ui.element("report-summary").trigger("input", { target: { value: "One clear fit." } });
    await ui.element("report-recommendation").trigger("input", { target: { value: player.id } });
    await ui.element("report-complete").trigger("click");
    const saved = casesCore.createStore(shared, locks, randomUUID).list()[0];
    assert.equal(saved.status, "Closed", "filing marks the case Decision made");
    assert.ok(saved.report.completedAt);
    assert.equal(saved.report.recommendation, player.id);
    // The case list shows its progress: a block per player, and a link to the report.
    assert.match(ui.element("case-list").innerHTML, /class="status-block status-open"/);
    assert.match(ui.element("case-list").innerHTML, /Report filed/);
    // Opening the saved case folds steps 1 and 2, with summaries on the folded headings.
    ui.run("openCase(store.list()[0])");
    assert.equal(ui.element("step-details").open, false);
    assert.equal(ui.element("step-search").open, false);
    assert.match(ui.element("step-details-summary").textContent, /Decision made/);
    assert.match(ui.element("step-search-summary").textContent, /No search attached yet/);
    // The Reports page lists it as a write-up, recommending the case's player by name.
    const reports = page("reports.js", shared, { protocol: "http:", hostname: "127.0.0.1", search: "", href: "http://127.0.0.1/reports" });
    const html = reports.element("report-list").innerHTML;
    assert.match(html, /Left-back after Robertson/);
    assert.match(html, /Sign Example Player/);
    assert.match(html, /<p>One clear fit\.<\/p>/);
    assert.ok(html.includes(`/cases?open=${saved.id}`), "links back to its case");
});

test("the optional formal report is saved with the notes and laid out in the report view", async () => {
    const shared = storage();
    const doc = await savedInvestigation(shared);
    // Notes saved before reports existed have none, and stay valid.
    assert.equal(doc.report, undefined);
    assert.throws(() => investigationCore.validate({ ...doc, report: { ...investigationCore.emptyReport(), recommendation: "Buy now" } }), /Invalid scouting report/);
    const location = { protocol: "http:", hostname: "127.0.0.1", hash: `#${doc.id}`, pathname: "/investigations", href: "" };
    const ui = page("player-investigation.js", shared, location);
    assert.equal((ui.element("report-fields").innerHTML.match(/data-report="/g) || []).length, 9, "nine report sections");
    await ui.element("report-fields").trigger("input", { target: { dataset: { report: "strengths" }, value: "Final-third passing" } });
    await ui.element("report-recommendation").trigger("change", { target: { value: "Monitor" } });
    await ui.element("investigation-save").trigger("click");
    const saved = investigationCore.createStore(shared, locks).list()[0];
    assert.equal(saved.report.strengths, "Final-third passing");
    assert.equal(saved.report.recommendation, "Monitor");
    await ui.element("dossier-view-open").trigger("click");
    const report = ui.element("dossier-document").innerHTML;
    assert.equal(ui.element("dossier-view").hidden, false);
    assert.match(report, /Final-third passing/);
    assert.match(report, /dossier-verdict-tag">Monitor/);
    assert.equal((report.match(/class="dossier-section"/g) || []).length, 9);
    await ui.element("dossier-view-close").trigger("click");
    assert.equal(ui.element("dossier-view").hidden, true);
});
