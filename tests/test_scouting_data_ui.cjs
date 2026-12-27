"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { webcrypto } = require("node:crypto");
const core = require("../public/scouting-data-core.js");
const catalogue = require("../public/scouting-catalogue.js");
const searchState = require("../public/scouting-search-state.js");
const roleCore = require("../public/scouting-roles.js");
const resultsCore = require("../public/scouting-results-core.js");
const charts = require("../public/scouting-charts.js");
const investigationCore = require("../public/investigation-core.js");
const casesCore = require("../public/recruitment-cases-core.js");
// OpenPlay data is git-ignored (local only), so tests that need it skip on GitHub.
const hasOpenPlay = fs.existsSync(path.join(__dirname, "..", "data", "derived", "openplay", "player_season_stats.csv"));

const script = fs.readFileSync(path.join(__dirname, "..", "public", "scouting-data.js"), "utf8");
const header = "player,team,league,season_label,pos,age,multi_club,playing_time_min,playing_time_mp,playing_time_starts,fb_gls,fb_ast,fb_sh,fb_sot";
const merged = `${header}\nExample,Club,League,2024/25,FW,22,False,900,10,10,5,1,20,10\n`;
const openplay = "source_provider,comp,season,team_id,team,player_id,player,minutes_played,primary_starting_position,goals,assists\nopenplay,eng,2223,2,Brighton,7,Example,900,FW,1,0\n";

class Element {
    constructor(id, select = false) {
        this.id = id;
        this.select = select;
        this.children = [];
        this.handlers = {};
        this._value = "";
        this._html = "";
        this.textContent = "";
        this.hidden = false;
        this.disabled = false;
        this.dataset = {};
        this.files = [];
    }
    get options() {
        return this.children.flatMap((child) => child.group ? child.children : [child]);
    }
    get value() { return this._value; }
    set value(value) {
        this._value = this.select && !this.options.some((option) => option.value === value) ? "" : value;
    }
    get innerHTML() { return this._html; }
    set innerHTML(value) {
        this._html = value;
        if (this.select) { this.children = []; this._value = ""; }
    }
    add(option) { this.children.push(option); }
    append(option) { this.children.push(option); }
    querySelector() { return null; }
    focus() { this.focused = true; }
    addEventListener(type, handler) { this.handlers[type] = handler; }
    async trigger(type, event = {}) { return this.handlers[type](event); }
}

function createPage(store, session = storage(), fetchData = () => new Promise(() => {}), freshDefaults = false, search = "") {
    let hasSaved = false;
    try { hasSaved = store.getItem(searchState.storageKey) !== null; } catch {}
    const selects = new Set(["data-source", "data-position", "data-league", "data-season", "data-club", "data-sort", "data-column", "data-column-operator", "data-role", "data-metric-add", "data-metric-logic", "result-column-choice", "library-position", "library-position-code", "library-role-position", "library-logic", "library-metric", "case-target", "pair-first", "pair-second"]);
    const elements = new Map();
    const element = (id) => {
        if (!elements.has(id)) elements.set(id, new Element(id, selects.has(id)));
        return elements.get(id);
    };
    const addOptions = (id, values) => {
        for (const value of values) element(id).add({ value });
        element(id).value = values[0];
    };
    for (const id of ["data-source", "data-league", "data-season", "data-club", "data-column", "data-role", "data-metric-add"]) addOptions(id, [""]);
    addOptions("data-position", ["", "GK", "DF", "MF", "FW"]);
    addOptions("data-sort", ["fit", "name", "minutes", "goals90", "assists90", "shots90"]);
    addOptions("data-column-operator", [">=", ">", "<=", "<", "="]);
    addOptions("data-metric-logic", ["and", "or"]);
    addOptions("library-position-code", ["GK", "DF", "MF", "FW"]);
    addOptions("library-logic", ["", "and", "or"]);
    element("data-minutes").value = "900";
    element("matching-results").hidden = true;
    const context = vm.createContext({
        ScoutingDataCore: core, ScoutingCatalogue: catalogue, ScoutingSearchState: searchState, ScoutingRoles: roleCore, ScoutingResultsCore: resultsCore, ScoutingCharts: charts, InvestigationCore: investigationCore, RecruitmentCasesCore: casesCore, URLSearchParams,
        location: { protocol: "http:", hostname: "127.0.0.1", search },
        localStorage: store,
        sessionStorage: session,
        navigator: { locks: { request: async (_name, operation) => operation() } },
        confirm: () => true,
        document: {
            querySelector: (selector) => element(selector.slice(1)),
            createElement: () => { const group = new Element(""); group.group = true; return group; },
        },
        Option: function Option(label, value) { this.label = label; this.value = value; },
        fetch: fetchData,
        crypto: webcrypto, TextEncoder, Uint8Array, console,
    });
    vm.runInContext(script, context);
    if (!freshDefaults && !hasSaved && !session.getItem(searchState.sessionKey) && !session.getItem(searchState.handoffKey)) {
        vm.runInContext('populationOptions("", "")', context);
    }
    if (!element("data-league").options.some((option) => option.value === "League")) element("data-league").add({ value: "League" });
    if (!element("data-season").options.some((option) => option.value === "2023/24")) element("data-season").add({ value: "2023/24" });
    return { context, element, run: (code) => vm.runInContext(code, context) };
}

function file(name, text) {
    return { name, size: Buffer.byteLength(text), lastModified: 1, text: async () => text };
}

function storage() {
    const values = new Map();
    return {
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value),
        removeItem: (key) => values.delete(key),
    };
}

function clickData(dataset) {
    return { target: { closest: (selector) => {
        const attribute = selector.match(/\[data-([^\]]+)\]/)?.[1];
        const key = attribute?.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
        return key && Object.hasOwn(dataset, key) ? { dataset } : null;
    } } };
}

test("Compare opens a full position profile and a search to compare with anyone", async () => {
    const page = createPage(storage());
    const csv = `${header},us_minutes,us_np_xg,ss_minutesPlayed,ss_accuratePasses,ss_keyPasses,ss_dispossessed
Alpha Test,A,ENG-Premier League,2024/25,FW,22,False,900,10,10,5,1,20,10,900,5,900,100,10,5
Beta Test,B,ESP-La Liga,2025/26,FW,23,False,900,10,10,10,1,30,15,900,10,900,200,10,5
Gamma Test,C,ENG-Premier League,2024/25,FW,24,False,900,10,10,2,1,10,5,900,,900,,10,5
Keeper Test,K,ENG-Premier League,2024/25,GK,24,False,900,10,10,0,0,0,0,900,0,900,300,10,5
Bundes Test,D,GER-Bundesliga,2026/27,FW,24,False,900,10,10,2,1,10,5,900,1,900,10,10,5
`;
    page.element("dataset-file").files = [file("merged.csv", csv)];
    await page.element("dataset-file").trigger("change");
    page.run('seasonInput.value = "2024/25"; minutesInput.value = "0"; renderResults();');
    assert.doesNotMatch(page.element("data-results").innerHTML, /data-inspect=/, "the Inspect button is gone");
    const alpha = page.run('records.findIndex((row) => row.name === "Alpha Test")');
    await page.element("data-results").trigger("click", clickData({ row: String(alpha) }));
    // One player is enough for a profile, grouped by aspect of the position.
    assert.match(page.element("comparison-chart").innerHTML, /Player profile/);
    assert.match(page.element("comparison-chart").innerHTML, /Goal threat/);
    assert.match(page.element("comparison-chart").innerHTML, /Pressing/);
    assert.equal(page.element("compare-search").focused, true);

    // The search covers 2024/25 + 2025/26 top-five players and 2026/27 Premier League players, at the same position.
    page.element("compare-search").value = "test";
    await page.element("compare-search").trigger("input");
    const found = page.element("compare-search-results").innerHTML;
    assert.match(found, /Beta/, "a 2025/26 La Liga forward can be added");
    assert.doesNotMatch(found, /Keeper/, "other positions are left out");
    assert.doesNotMatch(found, /Bundes/, "2026/27 only covers the Premier League");
    assert.doesNotMatch(found, /Alpha/, "players already compared are left out");
    const beta = page.run('records.findIndex((row) => row.name === "Beta Test")');
    await page.element("compare-search-results").trigger("click", clickData({ compareAdd: String(beta) }));
    assert.equal(page.run("selected.size"), 2);
    const chart = page.element("comparison-chart").innerHTML;
    assert.match(chart, /<svg/);
    assert.match(chart, /Alpha/);
    assert.match(chart, /Beta/);
    assert.match(chart, /La Liga, 2025\/26/, "Beta is ranked within his own league and season");
    assert.match(chart, /n\/a/, "stats a source doesn't record show as gaps");
});

test("fresh population defaults and confirmed profiles persist, refresh filters and retain original-record actions", async () => {
    const store = storage(), session = storage(), page = createPage(store, session, undefined, true);
    assert.equal(page.element("data-league").value, core.topFive);
    assert.equal(page.element("data-season").value, "2026/27");
    const csv = `${header}\nExample,A,eng-Premier League,2024/25,FW,22,False,900,10,10,9,1,30,10\nExample,B,ESP-La Liga,2025/2026,FW,23,False,1800,20,20,6,3,60,20\n`;
    page.element("dataset-file").files = [file("merged.csv", csv)];
    await page.element("dataset-file").trigger("change");
    page.element("data-season").value = core.mergedSeasons;
    await page.element("data-season").trigger("change");
    assert.equal(page.element("data-minutes").value, "900", "leaving the live season restores the full-season minimum");
    assert.match(page.element("data-empty").textContent, /No confirmed two-season profiles/);
    for (const suffix of ["first", "second"]) {
        page.element(`pair-search-${suffix}`).value = "Example";
        await page.element(`pair-search-${suffix}`).trigger("input");
    }
    page.element("pair-first").value = "0";
    page.element("pair-second").value = "1";
    page.element("pair-goals").checked = true;
    await page.element("pair-save").trigger("click");
    assert.match(page.element("pair-error").textContent, /Confirm the identity/);
    page.element("pair-confirm").checked = true;
    await page.element("pair-save").trigger("click");
    assert.equal(page.run("confirmedProfiles.length"), 1);
    assert.equal(page.run("confirmedProfiles[0].values.goals"), 0.5);
    assert.equal(page.element("data-count").textContent, "1 records");
    page.run('positionInput.value = "FW"; metricSelections = [{id:"advanced:goals",operator:">=",threshold:"",mode:"percentile",direction:"higher",level:5}]; renderMetricSelections(); renderResults();');
    assert.equal(page.run("metricSelections[0].threshold"), "0.5");
    assert.match(page.element("data-metrics").innerHTML, /1 numeric observations/);
    assert.match(page.element("data-results").innerHTML, /Compare \/ Investigate \/ Shortlist records/);
    assert.doesNotMatch(page.element("data-results").innerHTML, /Exact record/);
    await page.element("data-results").trigger("click", clickData({ row: "1" }));
    assert.equal(page.run("selected.size"), 1);
    await page.element("data-results").trigger("click", clickData({ investigate: "0" }));
    assert.match(page.run("location.href"), /^\/investigations#/);
    const firstId = page.run('location.href.split("#")[1]');
    assert.ok(session.getItem(`tottenham-investigation-handoff:${firstId}`));
    // Investigate saves the player to the shortlist straight away...
    const shortlist = () => JSON.parse(store.getItem(investigationCore.storageKey)).investigations;
    assert.equal(shortlist().length, 1);
    assert.equal(shortlist()[0].id, firstId);
    assert.equal(shortlist()[0].source.reference, page.run("records[0].reference"));
    // ...and clicking it again reopens the same entry instead of adding a duplicate.
    await page.element("data-results").trigger("click", clickData({ investigate: "0" }));
    assert.equal(page.run('location.href.split("#")[1]'), firstId);
    assert.equal(shortlist().length, 1);
    page.run("renderResults()");
    assert.match(page.element("data-results").innerHTML, /On shortlist ✓/);
    page.element("data-season").value = "2024/25";
    await page.element("data-season").trigger("change");
    assert.equal(page.element("data-count").textContent, "1 records");
    assert.equal(page.run("metricSelections[0].threshold"), "0.9");
    assert.match(page.element("data-results").innerHTML, /A/);
    page.element("data-season").value = "2025/26";
    await page.element("data-season").trigger("change");
    assert.equal(page.element("data-count").textContent, "1 records");
    assert.equal(page.run("metricSelections[0].threshold"), "0.3");
    assert.match(page.element("data-results").innerHTML, /B/);
    page.element("data-season").value = core.mergedSeasons;
    await page.element("data-season").trigger("change");
    assert.equal(page.run("metricSelections[0].threshold"), "0.5");
    page.element("data-league").value = "Premier League";
    await page.element("data-league").trigger("change");
    assert.equal(page.element("data-count").textContent, "0 records");
    page.element("data-league").value = core.topFive;
    await page.element("data-league").trigger("change");
    assert.equal(page.element("data-count").textContent, "1 records");
    const reload = createPage(store);
    reload.element("dataset-file").files = [file("merged.csv", csv)];
    await reload.element("dataset-file").trigger("change");
    assert.equal(reload.run("confirmedProfiles.length"), 1);
    assert.equal(reload.element("data-count").textContent, "1 records");
    await reload.element("pair-list").trigger("click", clickData({ pairRemove: "0" }));
    assert.equal(reload.run("confirmedProfiles.length"), 0);
    assert.equal(reload.element("data-count").textContent, "0 records");
});

test("OpenPlay underlying and actual filters stay source-specific and persist through reload", { skip: !hasOpenPlay && "local-only OpenPlay data not present" }, async () => {
    const store = storage(), page = createPage(store);
    const csv = fs.readFileSync(path.join(__dirname, "..", "data", "derived", "openplay", "player_season_stats.csv"), "utf8");
    page.element("dataset-file").files = [file("openplay.csv", csv)];
    await page.element("dataset-file").trigger("change");
    page.element("library-position").value = "striker";
    await page.element("library-position").trigger("change");
    page.element("data-source").value = "OpenPlay player seasons";
    await page.element("data-source").trigger("change");
    page.element("data-league").value = "Ligue 1";
    await page.element("data-league").trigger("change");
    page.element("data-season").value = "2024/25";
    await page.element("data-season").trigger("change");
    assert.ok(page.element("data-metric-add").options.some((option) => option.value === "advanced:openplay-goals-minus-xg"));
    page.run('metricSelections = [{id:"advanced:openplay-xg",operator:">=",threshold:"0.2"},{id:"advanced:openplay-goals",operator:"<",threshold:"0.5"}]; renderMetricSelections(); renderResults();');
    assert.equal(page.element("data-count").textContent, "1 records");
    assert.match(page.element("data-results").innerHTML, /Maupay/);
    assert.doesNotMatch(page.element("data-results").innerHTML, /Gouiri/);
    assert.match(page.element("data-metrics").innerHTML, /audited local OpenPlay snapshot/);
    page.element("data-season").value = core.mergedSeasons;
    await page.element("data-season").trigger("change");
    assert.equal(page.element("data-count").textContent, "0 records");
    assert.match(page.element("data-metrics").innerHTML, /unavailable for confirmed merged profiles/);
    page.element("data-season").value = "2024/25";
    await page.element("data-season").trigger("change");
    const reload = createPage(store);
    reload.element("dataset-file").files = [file("openplay.csv", csv)];
    await reload.element("dataset-file").trigger("change");
    assert.equal(reload.element("data-count").textContent, "1 records");
    assert.equal(reload.run("metricSelections[0].id"), "advanced:openplay-xg");
});

test("OpenPlay progressive-pass rates are selectable and filter the audited population", { skip: !hasOpenPlay && "local-only OpenPlay data not present" }, async () => {
    const store = storage(), page = createPage(store);
    const csv = fs.readFileSync(path.join(__dirname, "..", "data", "derived", "openplay", "player_season_stats.csv"), "utf8");
    page.element("dataset-file").files = [file("openplay.csv", csv)];
    await page.element("dataset-file").trigger("change");
    page.element("library-position").value = "striker";
    await page.element("library-position").trigger("change");
    page.element("data-source").value = "OpenPlay player seasons";
    await page.element("data-source").trigger("change");
    page.element("data-season").value = "2024/25";
    await page.element("data-season").trigger("change");
    assert.ok(page.element("data-metric-add").options.some((option) => option.value === "advanced:openplay-progressive-passes"));
    page.element("data-metric-add").value = "advanced:openplay-progressive-passes";
    await page.element("data-metric-add").trigger("change");
    await page.element("data-metric-add-button").trigger("click");
    page.run('metricSelections.at(-1).threshold = "1"; renderMetricSelections(); renderResults();');
    assert.equal(page.element("data-count").textContent, "1 records");
    assert.match(page.element("data-results").innerHTML, /Gouiri/);
    assert.doesNotMatch(page.element("data-results").innerHTML, /Maupay/);
    assert.match(page.element("data-metrics-advanced").innerHTML, /non-set-piece passes starting at x/);
    const reload = createPage(store);
    reload.element("dataset-file").files = [file("openplay.csv", csv)];
    await reload.element("dataset-file").trigger("change");
    assert.equal(reload.element("data-count").textContent, "1 records");
    assert.equal(reload.run("metricSelections.at(-1).id"), "advanced:openplay-progressive-passes");
});

test("advanced metric options group topics while retaining source identity and saved selections", async () => {
    const store = storage(), page = createPage(store);
    const csv = `${header},ss_accuratePasses,ss_possessionWonAttThird,ss_saves,fifa_finishing,custom_unknown\nExample,Club,League,2024/25,FW,22,False,900,10,10,5,1,20,10,20,3,5,85,7\n`;
    page.element("dataset-file").files = [file("merged.csv", csv), file("open.csv", openplay)];
    await page.element("dataset-file").trigger("change");
    const select = page.element("data-metric-add");
    const group = (name) => select.children.find((entry) => entry.group && entry.label === name);
    assert.ok(group("Shooting & finishing").children.some((option) => option.value === "merged-player-seasons:fb_gls"));
    const openGoals = core.rawFieldId("OpenPlay player seasons", "goals");
    assert.ok(group("Shooting & finishing").children.some((option) => option.value === openGoals && option.label.includes("OpenPlay player seasons")));
    assert.ok(group("Passing & distribution").children.some((option) => option.value === "merged-player-seasons:ss_accuratePasses"));
    assert.ok(group("High regains (not direct pressing)").children.some((option) => option.value === "merged-player-seasons:ss_possessionWonAttThird"));
    assert.ok(group("Goalkeeping").children.some((option) => option.value === "merged-player-seasons:ss_saves"));
    assert.ok(group("Fantasy / game-linked").children.some((option) => option.value === "merged-player-seasons:fifa_finishing"));
    assert.ok(group("Other / unclassified").children.some((option) => option.value.endsWith(":custom_unknown")));
    const options = select.options.filter((option) => option.value);
    assert.equal(new Set(options.map((option) => option.value)).size, options.length);
    assert.deepEqual(options.map((option) => option.value).sort(), Array.from(page.run("[...availableMetricIds()]")).sort());
    select.value = openGoals;
    await select.trigger("change");
    await page.element("data-metric-add-button").trigger("click");
    assert.equal(page.run("metricSelections[0].id"), openGoals);
    const reload = createPage(store);
    reload.element("dataset-file").files = [file("merged.csv", csv), file("open.csv", openplay)];
    await reload.element("dataset-file").trigger("change");
    assert.equal(reload.run("metricSelections[0].id"), openGoals);
    reload.element("data-source").value = "Merged player seasons";
    await reload.element("data-source").trigger("change");
    const unavailable = reload.element("data-metric-add").options.find((option) => option.value === openGoals);
    assert.match(unavailable.label, /\(unavailable\)/);
    assert.equal(reload.element("data-metric-add-button").disabled, true);
    assert.equal(reload.run("metricSelections[0].id"), openGoals);
});

test("every existing position and role still loads its original metric suggestions", async () => {
    const page = createPage(storage());
    for (const group of catalogue.positionGroups) {
        page.element("library-position").value = group.id;
        await page.element("library-position").trigger("change");
        for (const id of group.ids) {
            const role = catalogue.discoveryRoles.find((item) => item.id === id);
            const option = page.element("data-role").options.find((entry) => entry.value === id);
            assert.ok(option, `${group.id}: ${id}`);
            assert.equal(option.label, `${role.label} (${role.position})`, id);
            page.element("data-role").value = id;
            await page.element("data-role").trigger("change");
            assert.deepEqual(JSON.parse(JSON.stringify(page.run("metricSelections.map(item => item.id)"))), role.metrics, id);
        }
    }
});

test("the removed Tottenham complete striker role is gone, and old saved copies don't break saved roles", async () => {
    assert.ok(!catalogue.discoveryRoles.some((role) => role.id === "tottenham-complete-striker"));
    const store = storage(), roles = roleCore.createStore(store, { request: async (_name, operation) => operation() });
    const initial = roles.read();
    const template = initial.roles.find((entry) => entry.id === "false-nine");
    template.metrics[0].threshold = "7";
    await roles.write(template, false, initial.raw);
    // Simulate a browser that saved the old role before it was removed.
    const saved = JSON.parse(store.getItem(roleCore.storageKey));
    saved.roles.push({ id: "tottenham-complete-striker", label: "Tottenham Complete Striker", position: "FW", metrics: [] });
    store.setItem(roleCore.storageKey, JSON.stringify(saved));
    const page = createPage(store);
    assert.doesNotMatch(page.element("data-role-error").textContent || "", /could not be loaded/);
    assert.equal(page.run('availableRoles.find(role => role.id === "false-nine").metrics[0].threshold'), "7");
    assert.ok(!page.element("data-role").options.some((option) => option.value === "tottenham-complete-striker"));
});

test("position library edits saved roles separately from search and applies them explicitly", async () => {
    const store = storage(), page = createPage(store);
    page.element("dataset-file").files = [file("merged.csv", merged), file("open.csv", openplay)];
    await page.element("dataset-file").trigger("change");
    page.element("library-position").value = "striker";
    await page.element("library-position").trigger("change");
    assert.ok(page.element("data-role").options.some((option) => option.value === "poacher"));
    assert.ok(page.element("data-role").options.some((option) => option.value === "false-nine"));
    assert.ok(!page.element("data-role").options.some((option) => option.value === "mezzala"));
    page.element("data-role").value = "poacher";
    await page.element("data-role").trigger("change");
    await page.element("library-open").trigger("click");
    const poacher = JSON.parse(JSON.stringify(page.run("libraryDraft.metrics")));
    assert.ok(poacher.length);
    page.element("data-role").value = "false-nine";
    await page.element("data-role").trigger("change");
    await page.element("library-open").trigger("click");
    assert.notDeepEqual(JSON.parse(JSON.stringify(page.run("libraryDraft.metrics"))), poacher);
    const originalSearch = JSON.stringify(page.run("metricSelections"));
    page.element("library-metric").value = core.rawFieldId("OpenPlay player seasons", "goals");
    await page.element("library-metric-add").trigger("click");
    page.element("library-logic").value = "or";
    await page.element("library-logic").trigger("change", { target: page.element("library-logic") });
    await page.element("library-save").trigger("click");
    assert.equal(JSON.stringify(page.run("metricSelections")), originalSearch);
    assert.match(page.element("library-roles").textContent, /Original template, customized/);
    await page.element("library-use").trigger("click");
    assert.equal(page.element("data-position").value, "FW");
    assert.equal(page.element("data-metric-logic").value, "or");
    assert.equal(page.run("metricSelections.at(-1).id"), core.rawFieldId("OpenPlay player seasons", "goals"));
    const reload = createPage(store);
    assert.equal(reload.run('availableRoles.find(role => role.id === "false-nine").logic'), "or");
    await page.element("library-reset").trigger("click");
    assert.equal(page.run('availableRoles.find(role => role.id === "false-nine").logic'), undefined);
    assert.equal(page.run("metricSelections.at(-1).id"), core.rawFieldId("OpenPlay player seasons", "goals"));
});

test("custom positions and roles can be created, renamed, edited and deleted", async () => {
    const store = storage(), page = createPage(store);
    page.element("dataset-file").files = [file("merged.csv", merged)];
    await page.element("dataset-file").trigger("change");
    page.element("library-position-name").value = "Inside channel";
    page.element("library-position-code").value = "FW";
    await page.element("library-position-create").trigger("click");
    assert.equal(page.run("libraryPositions[0].position"), "FW");
    await page.element("library-new").trigger("click");
    page.element("library-name").value = "My forward";
    await page.element("library-name").trigger("input", { target: page.element("library-name") });
    page.element("library-metric").value = "merged-player-seasons:fb_gls";
    for (let i = 0; i < 12; i++) await page.element("library-metric-add").trigger("click");
    const row = { dataset: { libraryIndex: "0" }, querySelector: () => ({ hidden: false }) };
    const control = { dataset: { libraryControl: "operator" }, value: "between", closest: () => row };
    await page.element("library-metrics").trigger("change", { type: "change", target: control });
    control.dataset.libraryControl = "threshold"; control.value = "2";
    await page.element("library-metrics").trigger("input", { type: "input", target: control });
    control.dataset.libraryControl = "thresholdMax"; control.value = "8";
    await page.element("library-metrics").trigger("input", { type: "input", target: control });
    await page.element("library-metrics").trigger("click", { target: { closest: () => ({ closest: () => ({ dataset: { libraryIndex: "1" } }) }) } });
    await page.element("library-save").trigger("click");
    assert.equal(page.run("libraryDraft.metrics.length"), 11);
    const reload = createPage(store);
    assert.equal(reload.run('availableRoles.find(role => role.label === "My forward").metrics.length'), 11);
    assert.equal(reload.run('availableRoles.find(role => role.label === "My forward").metrics[0].thresholdMax'), "8");
    page.element("library-name").value = "Renamed forward";
    await page.element("library-name").trigger("input", { target: page.element("library-name") });
    await page.element("library-save").trigger("click");
    assert.ok(page.run('availableRoles.some(role => role.label === "Renamed forward")'));
    await page.element("library-position-delete").trigger("click");
    assert.match(page.element("library-error").textContent, /Move or delete roles/);
    await page.element("library-delete").trigger("click");
    page.element("library-position-name").value = "New name";
    await page.element("library-position-rename").trigger("click");
    assert.equal(page.run("libraryPositions[0].label"), "New name");
    await page.element("library-position-delete").trigger("click");
    assert.equal(page.run("libraryPositions.length"), 0);
});

test("role library import validates and rejects conflicts without overwriting", async () => {
    const locks = { request: async (_name, operation) => operation() };
    const source = roleCore.createStore(storage(), locks), destination = roleCore.createStore(storage(), locks);
    const position = { id: `position:${webcrypto.randomUUID()}`, label: "Custom", position: "MF" };
    let saved = await source.writePosition(position, false, null);
    const role = { id: `custom:${webcrypto.randomUUID()}`, label: "Role", position: "MF", groupId: position.id, logic: "or", metrics: [{ id: "merged-player-seasons:fb_gls", operator: "between", threshold: "1", thresholdMax: "4" }] };
    saved = await source.write(role, false, saved.raw);
    const backup = source.export();
    const imported = await destination.import(backup, null);
    assert.equal(imported.positions[0].id, position.id);
    assert.equal(imported.roles.find((entry) => entry.id === role.id).metrics[0].thresholdMax, "4");
    await assert.rejects(destination.import(backup, imported.raw), /conflict/);
    assert.equal(destination.read().raw, imported.raw);
    assert.throws(() => destination.import('{"format":"tottenham-role-library","version":1,"roles":[]}', imported.raw), /Invalid/);
    await assert.rejects(destination.writePosition({ ...position, position: "DF" }, false, imported.raw), /invalid/);
    assert.equal(destination.read().raw, imported.raw);
    await assert.rejects(destination.write(role, false, null), /changed in another tab/);
});

test("percentile search recalculates on population changes, blocks unavailable populations and persists", async () => {
    const store = storage(), page = createPage(store);
    const csv = `${header}\nFirst,Club,League,2024/25,FW,22,False,900,10,10,1,1,20,10\nSecond,Club,League,2024/25,FW,22,False,900,10,10,9,1,20,10\nThird,Club,League,2023/24,FW,22,False,900,10,10,2,1,20,10\n`;
    page.element("dataset-file").files = [file("merged.csv", csv)];
    await page.element("dataset-file").trigger("change");
    page.element("library-position").value = "striker";
    await page.element("library-position").trigger("change");
    page.element("data-season").value = "2024/25";
    await page.element("data-season").trigger("change");
    page.run('metricSelections = [{id:"advanced:goals",operator:">=",threshold:"",mode:"percentile",direction:"higher",level:5}]; renderMetricSelections(); renderResults();');
    assert.equal(page.run("metricSelections[0].threshold"), "0.86");
    assert.match(page.element("data-metrics").innerHTML, /Provisional: fewer than 30/);
    assert.equal(page.element("data-count").textContent, "1 records");
    assert.match(page.element("data-head").innerHTML, /Goals \/ 90/);
    page.element("data-season").value = "2023/24";
    await page.element("data-season").trigger("change");
    assert.equal(page.run("metricSelections[0].threshold"), "0.2");
    page.element("data-season").value = "";
    await page.element("data-season").trigger("change");
    assert.match(page.element("data-metric-error").textContent, /Search blocked.*one season/);
    assert.equal(page.element("data-count").textContent, "0 records");
    page.element("data-season").value = "2024/25";
    await page.element("data-season").trigger("change");
    const reload = createPage(store);
    reload.element("dataset-file").files = [file("merged.csv", csv)];
    await reload.element("dataset-file").trigger("change");
    assert.equal(reload.run("metricSelections[0].mode"), "percentile");
    assert.equal(reload.run("metricSelections[0].threshold"), "0.86");
    const captured = searchState.capture(JSON.parse(JSON.stringify(reload.run("currentSearchState()"))));
    assert.equal(captured.metricSelections[0].mode, "percentile");
    assert.match(searchState.describe(captured).join(" "), /dynamic Elite percentile/);
    reload.run('metricSelections[0].mode = "manual"; metricSelections[0].operator = "between"; metricSelections[0].threshold = "0.1"; metricSelections[0].thresholdMax = "0.5"; renderMetricSelections(); renderResults();');
    assert.equal(reload.element("data-count").textContent, "1 records");
    assert.equal(reload.run("metricSelections[0].threshold"), "0.1");
});

test("percentile summary and matching records refresh together while manual conditions stay fixed", async () => {
    const page = createPage(storage());
    const csv = `${header}\nFirst,Club,League,2024/25,FW,22,False,900,10,10,1,1,15,10\nSecond,Club,League,2024/25,FW,22,False,1200,15,15,12,1,20,10\nTransfer,Club,League,2024/25,FW,22,True,1200,15,15,30,1,50,10\nMissing,Club,League,2024/25,FW,22,False,1200,15,15,,1,30,10\n`;
    page.element("dataset-file").files = [file("merged.csv", csv)];
    await page.element("dataset-file").trigger("change");
    page.element("library-position").value = "striker";
    await page.element("library-position").trigger("change");
    page.element("data-season").value = "2024/25";
    await page.element("data-season").trigger("change");
    page.run('metricSelections = [{id:"advanced:goals",operator:">=",threshold:"",mode:"percentile",direction:"higher",level:3},{id:"merged-player-seasons:fb_sh",operator:">=",threshold:"10"}]; renderMetricSelections(); renderResults();');
    assert.equal(page.run("metricSelections[0].threshold"), "0.62");
    assert.match(page.element("data-metrics").innerHTML, /Good or better · top 35%/, "the level in plain words");
    assert.match(page.element("data-metrics").innerHTML, /≥ 0\.62 · 1 of 2 players pass/, "the actual cut-off and how many pass");
    assert.match(page.element("data-metrics").innerHTML, /data-level-tick="3" class="is-current">Good</, "the current stop is highlighted under the slider");
    assert.match(page.element("data-metrics").innerHTML, /1 merged rows with multi-club/);
    assert.match(page.element("data-metrics").innerHTML, /insufficient for reliable percentile interpretation/);
    assert.equal(page.element("data-count").textContent, "1 records");
    page.element("data-minutes").value = "1200";
    await page.element("data-minutes").trigger("input");
    assert.equal(page.run("metricSelections[0].threshold"), "0.9");
    assert.equal(page.run("metricSelections[1].threshold"), "10");
    assert.match(page.element("data-metrics").innerHTML, /1 of 1 players pass/);
    page.element("data-season").value = "2025/26";
    await page.element("data-season").trigger("change");
    assert.equal(page.run("metricSelections[0].threshold"), "");
    assert.equal(page.run("metricSelections[1].threshold"), "10");
    assert.equal(page.element("data-count").textContent, "0 records");
    assert.match(page.element("data-metric-error").textContent, /Search blocked/);
});

test("profile slider and exact input update search without overwriting the role; results require a click", async () => {
    const store = storage(), page = createPage(store);
    const csv = `${header}\nFirst,Club,League,2024/25,FW,22,False,900,10,10,1,1,20,10\nSecond,Club,League,2024/25,FW,22,False,900,10,10,9,1,20,10\n`;
    page.element("dataset-file").files = [file("merged.csv", csv)];
    await page.element("dataset-file").trigger("change");
    page.element("library-position").value = "striker";
    await page.element("library-position").trigger("change");
    page.element("data-role").value = "poacher";
    await page.element("data-role").trigger("change");
    assert.match(page.element("role-overview").textContent, /Poacher/);
    const savedRole = JSON.stringify(page.run('availableRoles.find(role => role.id === "poacher").metrics'));
    page.element("data-league").value = "League";
    await page.element("data-league").trigger("change");
    page.element("data-season").value = "2024/25";
    await page.element("data-season").trigger("change");
    page.run('metricSelections = [{id:"advanced:goals",operator:">=",threshold:"",direction:"higher"}]; renderMetricSelections(); renderResults();');
    const elements = {
        "[data-percentile-level]": {}, "[data-percentile-threshold]": {}, "[data-population-description]": {},
        '[data-metric-control="threshold"]': { value: "" }, '[data-metric-control="level"]': { setAttribute() {} }, "[data-metric-validation]": {},
    };
    const row = { dataset: { metricIndex: "0" }, querySelector: (selector) => elements[selector], querySelectorAll: () => [] };
    const target = { dataset: { metricControl: "level" }, value: "5", closest: () => row, setAttribute() {} };
    await page.element("data-metrics").trigger("input", { type: "input", target });
    assert.equal(page.run("metricSelections[0].mode"), "percentile");
    assert.equal(page.run("metricSelections[0].threshold"), "0.86");
    assert.equal(elements["[data-percentile-level]"].textContent, "Elite or better · top 5%");
    assert.equal(page.element("data-count").textContent, "1 records");
    assert.equal(page.element("matching-results").hidden, true);
    target.dataset.metricControl = "threshold"; target.value = "0.1";
    await page.element("data-metrics").trigger("input", { type: "input", target });
    assert.equal(page.run("metricSelections[0].mode"), "manual");
    assert.equal(page.run("metricSelections[0].threshold"), "0.1");
    assert.equal(page.element("data-count").textContent, "2 records");
    assert.equal(JSON.stringify(page.run('availableRoles.find(role => role.id === "poacher").metrics')), savedRole);
    await page.element("find-matching").trigger("click");
    assert.equal(page.element("matching-results").hidden, false);
    assert.equal(page.element("results-heading").focused, true);
    const reload = createPage(store);
    assert.equal(reload.run("metricSelections[0].threshold"), "0.1");
    assert.equal(reload.element("matching-results").hidden, true);
});

test("a stat's direction is filled in automatically: more goals is better, fewer dispossessions is better", async () => {
    const page = createPage(storage());
    page.element("dataset-file").files = [file("merged.csv", merged)];
    await page.element("dataset-file").trigger("change");
    page.element("data-position").value = "FW";
    await page.element("data-position").trigger("change");
    page.element("data-league").value = "League";
    await page.element("data-league").trigger("change");
    page.element("data-season").value = "2024/25";
    await page.element("data-season").trigger("change");
    page.run('metricSelections = [{id:"advanced:goals",operator:">=",threshold:""}]; renderMetricSelections();');
    const elements = { "[data-percentile-level]": {}, "[data-percentile-threshold]": {}, "[data-population-description]": {}, '[data-metric-control="threshold"]': {} };
    const row = { dataset: { metricIndex: "0" }, querySelector: (selector) => elements[selector] };
    await page.element("data-metrics").trigger("click", { target: { dataset: { metricControl: "level" }, value: "2", closest: () => row, setAttribute() {} } });
    assert.equal(page.run("metricSelections[0].level"), 2);
    assert.equal(page.run("metricSelections[0].direction"), "higher", "more goals is better, so the slider works straight away");
    assert.doesNotMatch(page.element("data-metric-error").textContent, /Choose whether higher or lower/);
    assert.match(page.element("data-metrics").innerHTML, /Higher values \(better\)/);
    // A stat where fewer is better gets "lower" and "at most", and the reader can still override it.
    page.run('metricSelections = [{id:"advanced:merged-dispossessed",operator:">=",threshold:""}]; renderMetricSelections();');
    assert.equal(page.run("metricSelections[0].direction"), "lower");
    assert.equal(page.run("metricSelections[0].operator"), "<=");
    assert.match(page.element("data-metrics").innerHTML, /Lower values \(better\)/);
    page.run('metricSelections[0].direction = "higher"; renderMetricSelections();');
    assert.equal(page.run("metricSelections[0].direction"), "higher", "a direction the reader chose is kept");
    // The exact-number controls are folded away, but never hide a number the reader typed.
    assert.match(page.element("data-metrics").innerHTML, /<details class="metric-more[^"]*">/, "folded when nothing is set");
    page.run('metricSelections[0].mode = "manual"; metricSelections[0].threshold = "1.5"; renderMetricSelections();');
    assert.match(page.element("data-metrics").innerHTML, /<details class="metric-more[^"]*" open>/, "open when a manual threshold is set");
});

test("returning to a manual range restores its upper-bound control after a blocked slider", async () => {
    const page = createPage(storage());
    page.run('metricSelections = [{id:"advanced:goals",operator:"between",threshold:"1",thresholdMax:"5"}]; renderMetricSelections();');
    const upperLabel = { hidden: false }, operator = { disabled: false };
    const elements = { "[data-percentile-level]": {}, "[data-percentile-threshold]": {}, "[data-population-description]": {}, '[data-metric-control="threshold"]': {}, '[data-metric-control="level"]': { setAttribute() {} }, '[data-metric-control="mode"]': { value: "" }, '[data-metric-control="operator"]': operator, '[data-metric-control="thresholdMax"]': { closest: () => upperLabel }, "[data-metric-validation]": {} };
    const row = { dataset: { metricIndex: "0" }, querySelector: (selector) => elements[selector], querySelectorAll: () => [] };
    const target = { dataset: { metricControl: "level" }, value: "3", closest: () => row, setAttribute() {} };
    await page.element("data-metrics").trigger("input", { type: "input", target });
    assert.equal(upperLabel.hidden, true);
    target.dataset.metricControl = "threshold"; target.value = "2";
    await page.element("data-metrics").trigger("input", { type: "input", target });
    assert.equal(upperLabel.hidden, false);
    assert.equal(operator.disabled, false);
    assert.equal(page.run("metricSelections[0].thresholdMax"), "5");
});

test("multiple added metrics and individual modes can be saved as a reusable role", async () => {
    const store = storage(), page = createPage(store);
    page.element("dataset-file").files = [file("merged.csv", merged)];
    await page.element("dataset-file").trigger("change");
    page.element("library-position").value = "striker";
    await page.element("library-position").trigger("change");
    page.element("data-role").value = "poacher";
    await page.element("data-role").trigger("change");
    const initial = page.run("metricSelections.length");
    for (const id of ["fb_gls", "fb_ast", "fb_sh", "fb_sot", "playing_time_mp", "playing_time_starts"]) {
        page.element("data-metric-add").value = `merged-player-seasons:${id}`;
        await page.element("data-metric-add").trigger("change");
        await page.element("data-metric-add-button").trigger("click");
    }
    assert.equal(page.run("metricSelections.length"), initial + 6);
    assert.match(page.element("data-metrics").innerHTML, /Mode for Goals/);
    assert.match(page.element("data-metrics").innerHTML, /Population percentile/);
    const row = { dataset: { metricIndex: String(initial) } };
    await page.element("data-metrics").trigger("change", { type: "change", target: {
        dataset: { metricControl: "mode" }, value: "percentile", closest: () => row,
    } });
    assert.equal(page.run(`metricSelections[${initial}].mode`), "percentile");
    assert.equal(page.run(`metricSelections[${initial + 1}].mode`), "percentile", "added stats start at Below avg");
    assert.equal(page.run(`metricSelections[${initial + 1}].level`), 1);
    page.element("data-role-name").value = "My six additions";
    await page.element("data-role-create").trigger("click");
    const reload = createPage(store);
    const saved = reload.run('availableRoles.find(role => role.label === "My six additions")');
    assert.equal(saved.groupId, "striker");
    assert.equal(saved.metrics.length, initial + 6);
    assert.equal(saved.metrics[initial].mode, "percentile");
    reload.element("library-position").value = "striker";
    await reload.element("library-position").trigger("change");
    assert.ok(reload.element("data-role").options.some((option) => option.value === saved.id));
    reload.element("data-role").value = saved.id;
    await reload.element("data-role").trigger("change");
    assert.equal(reload.run("metricSelections.length"), initial + 6);
    assert.equal(reload.run(`metricSelections[${initial}].mode`), "percentile");
});

const live = merged.replace("Example,Club,League,2024/25", "Live,Club,League,2026/27");

test("bundled player data (past seasons + live 2026/27) loads automatically, plus local-service extras, again after reload", async () => {
    const store = storage();
    const fetchData = async (url) => {
        if (url === "/data/player_seasons.csv") return { ok: true, text: async () => merged };
        if (url === "/data/player_seasons_2026_27.csv") return { ok: true, text: async () => live };
        if (url.endsWith("/datasets")) return { ok: true, json: async () => ({ datasets: [
            { id: "merged", label: "Merged player seasons", available: true, modified: "2026-01-01" },
            { id: "openplay", label: "OpenPlay player seasons", available: true, modified: "2026-01-02" },
            { id: "fpl", label: "FPL snapshot", available: false, error: "File not found." },
        ] }) };
        if (url.endsWith("/openplay")) return { ok: true, text: async () => openplay };
        throw new Error(`Unexpected fetch ${url}`);
    };
    for (let i = 0; i < 2; i++) {
        const page = createPage(store, storage(), fetchData);
        for (let attempt = 0; attempt < 50 && !page.element("file-status").textContent.includes("records loaded"); attempt++) {
            await new Promise((resolve) => setTimeout(resolve, 10));
        }
        assert.match(page.element("file-status").textContent, /3 player-season records loaded/);
        assert.match(page.element("population-status").textContent, /1 extra local dataset/);
        assert.match(page.element("data-sources-status").textContent, /Merged player seasons: 2 records/);
        assert.match(page.element("data-sources-status").textContent, /OpenPlay player seasons: 1 records/);
    }
});

test("bundled player data still loads when the optional local service is offline", async () => {
    const fetchData = async (url) => {
        if (url === "/data/player_seasons.csv") return { ok: true, text: async () => merged };
        if (url === "/data/player_seasons_2026_27.csv") return { ok: true, text: async () => live };
        throw new TypeError("Failed to fetch");
    };
    const page = createPage(storage(), storage(), fetchData);
    for (let attempt = 0; attempt < 50 && !page.element("file-status").textContent.includes("records loaded"); attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
    assert.match(page.element("file-status").textContent, /2 player-season records loaded/);
    assert.equal(page.element("file-error").hidden, true);
});

test("multiple sources, club and source-specific criteria persist and remain strict", async () => {
    const store = storage(), page = createPage(store);
    page.element("dataset-file").files = [file("merged.csv", merged), file("open.csv", openplay)];
    await page.element("dataset-file").trigger("change");
    assert.match(page.element("data-sources-status").textContent, /Merged player seasons: 1 records/);
    assert.match(page.element("data-sources-status").textContent, /OpenPlay player seasons: 1 records/);
    const openId = core.rawFieldId("OpenPlay player seasons", "goals");
    assert.ok(page.element("data-metric-add").options.some((option) => option.value === openId));
    page.run(`sourceInput.value = "__multiple__"; selectedSources.add("Merged player seasons"); selectedSources.add("OpenPlay player seasons"); renderSources(); refreshMetricOptions(); renderResults();`);
    assert.equal(page.element("data-count").textContent, "2 records");
    page.run(`metricSelections = [{id:${JSON.stringify(openId)},operator:">=",threshold:"1"},{id:"merged-player-seasons:fb_gls",operator:">=",threshold:"2"}]; renderMetricSelections(); renderResults();`);
    assert.match(page.element("data-metrics").innerHTML, /not applicable to Merged player seasons/);
    assert.equal(page.element("data-count").textContent, "0 records");
    page.element("data-metric-logic").value = "or";
    await page.element("data-metric-logic").trigger("change");
    assert.equal(page.element("data-count").textContent, "2 records");
    assert.match(page.element("data-head").innerHTML, /goals.*OpenPlay player seasons.*filter/);
    page.element("data-club").value = "Brighton";
    await page.element("data-club").trigger("change");
    assert.equal(page.element("data-count").textContent, "1 records");
    const reload = createPage(store);
    reload.element("dataset-file").files = [file("merged.csv", merged), file("open.csv", openplay)];
    await reload.element("dataset-file").trigger("change");
    assert.equal(reload.element("data-source").value, "__multiple__");
    assert.equal(reload.element("data-club").value, "Brighton");
    assert.equal(reload.element("data-count").textContent, "1 records");
    assert.deepEqual(JSON.parse(JSON.stringify(reload.run("[...selectedSources]"))), ["Merged player seasons", "OpenPlay player seasons"]);
    assert.equal(reload.run("metricSelections[0].id"), openId);
    reload.element("data-source").value = "Merged player seasons";
    await reload.element("data-source").trigger("change");
    assert.match(reload.element("data-metrics").innerHTML, /Unavailable in the selected loaded population/);
});

test("exact source-reported provider labels filter independently and persist even when unavailable", async () => {
    const store = storage(), page = createPage(store);
    const mixed = `${openplay}other,eng,2223,3,Other,8,Different,900,FW,2,0\n`;
    page.element("dataset-file").files = [file("merged.csv", merged), file("open.csv", mixed)];
    await page.element("dataset-file").trigger("change");
    assert.match(page.element("data-provider-options").innerHTML, /openplay \(1 loaded\)/);
    assert.match(page.element("data-provider-options").innerHTML, /other \(1 loaded\)/);
    await page.element("data-provider-options").trigger("change", { target: { dataset: { providerChoice: "openplay" }, checked: true } });
    assert.equal(page.element("data-count").textContent, "1 records");
    await page.element("data-provider-options").trigger("change", { target: { dataset: { providerChoice: "other" }, checked: true } });
    assert.equal(page.element("data-count").textContent, "2 records");
    const reload = createPage(store);
    reload.element("dataset-file").files = [file("merged.csv", merged), file("open.csv", openplay)];
    await reload.element("dataset-file").trigger("change");
    assert.equal(reload.element("data-count").textContent, "1 records");
    assert.match(reload.element("data-provider-options").innerHTML, /other \(0 loaded\)/);
    assert.deepEqual(JSON.parse(JSON.stringify(reload.run("[...selectedProviders]"))), ["openplay", "other"]);
});

test("same-name records warn without merging and comparison separates unverified measures", async () => {
    const session = storage(), page = createPage(storage(), session);
    page.element("dataset-file").files = [file("merged.csv", merged), file("open.csv", openplay)];
    await page.element("dataset-file").trigger("change");
    // No warning in the results: a shared name is almost always the same player in another season or source.
    assert.doesNotMatch(page.element("data-results").innerHTML, /duplicate|⚠/);
    page.run(`selected.set(records[0].reference, {reference:records[0].reference,label:"one"}); selected.set(records[1].reference, {reference:records[1].reference,label:"two"}); renderComparison();`);
    assert.match(page.element("data-comparison-status").textContent, /2 of 3 players in the comparison. Players with the same name are kept separate/);
    assert.match(page.element("data-comparison-table").innerHTML, /OpenPlay player seasons/);
    assert.doesNotMatch(page.element("data-comparison-table").innerHTML, /<th scope="row">Goals<\/th>/);
    assert.match(page.element("data-observations").innerHTML, /Comparability not established/);
    await page.element("data-results").trigger("click", clickData({ investigate: "0" }));
    const id = page.run("location.href.split('#')[1]");
    const handoff = JSON.parse(session.getItem(`tottenham-investigation-handoff:${id}`));
    assert.equal(handoff.possibleDuplicateCount, 1);
    assert.equal(handoff.reference, page.run("records[0].reference"));
});

test("source-specific criteria survive custom role storage and a protected case handoff", async () => {
    const store = storage(), session = storage(), page = createPage(store, session);
    page.element("dataset-file").files = [file("merged.csv", merged), file("open.csv", openplay)];
    await page.element("dataset-file").trigger("change");
    const id = core.rawFieldId("OpenPlay player seasons", "goals");
    page.run(`positionInput.value="FW"; sourceInput.value="__multiple__"; selectedSources.add("OpenPlay player seasons"); selectedSources.add("Merged player seasons"); metricSelections=[{id:${JSON.stringify(id)},operator:"between",threshold:"1",thresholdMax:"2"}]; renderResults();`);
    page.element("data-role-name").value = "OpenPlay research";
    await page.element("data-role-create").trigger("click");
    const savedRoles = roleCore.parse(store.getItem(roleCore.storageKey));
    assert.equal(savedRoles.roles[0].metrics[0].id, id);
    const criteria = searchState.capture(JSON.parse(store.getItem(searchState.storageKey)));
    session.setItem(searchState.handoffKey, JSON.stringify({ version: 1, title: "Test", criteria, unsupported: "" }));
    const handoff = createPage(store, session);
    handoff.element("dataset-file").files = [file("merged.csv", merged), file("open.csv", openplay)];
    await handoff.element("dataset-file").trigger("change");
    assert.match(handoff.element("case-search-details").innerHTML, /OpenPlay player seasons/);
    await handoff.element("case-search-apply").trigger("click");
    assert.equal(handoff.run("metricSelections[0].id"), id);
    assert.equal(handoff.element("data-count").textContent, "1 records");
    await handoff.element("case-search-restore").trigger("click");
    assert.equal(handoff.run("metricSelections[0].id"), id);
});

test("result columns can be added, moved, removed and restored independently of search state", async () => {
    const store = storage(), page = createPage(store);
    page.element("dataset-file").files = [file("merged.csv", merged)];
    await page.element("dataset-file").trigger("change");
    const id = resultsCore.rawId("Merged player seasons", "fb_sh");
    page.element("result-column-choice").value = id;
    await page.element("result-column-add").trigger("click");
    await page.element("result-column-list").trigger("click", clickData({ resultAction: "up", resultId: id }));
    await page.element("result-column-list").trigger("click", clickData({ resultAction: "remove", resultId: "common:goals" }));
    const saved = JSON.parse(store.getItem(resultsCore.storageKey));
    assert.ok(saved.columns.includes(id));
    assert.ok(!saved.columns.includes("common:goals"));
    assert.equal(saved.columns.indexOf(id), saved.columns.length - 2);
    const reload = createPage(store);
    reload.element("dataset-file").files = [file("merged.csv", merged)];
    await reload.element("dataset-file").trigger("change");
    assert.deepEqual(JSON.parse(JSON.stringify(reload.run("resultPreferences.columns"))), saved.columns);
    assert.match(reload.element("data-head").innerHTML, /fb_sh/);
});

test("active metrics appear and can be hidden without changing search conditions", async () => {
    const page = createPage(storage());
    page.element("dataset-file").files = [file("merged.csv", merged)];
    await page.element("dataset-file").trigger("change");
    page.run(`metricSelections = [{ id: "merged-player-seasons:fb_sh", operator: ">=", threshold: "10" }]; renderResults();`);
    const id = resultsCore.rawId("Merged player seasons", "fb_sh");
    assert.match(page.element("data-head").innerHTML, /fb_sh.*filter/);
    await page.element("result-column-list").trigger("click", clickData({ resultAction: "remove", resultId: id }));
    assert.doesNotMatch(page.element("data-head").innerHTML, /fb_sh/);
    assert.equal(page.run("metricSelections[0].threshold"), "10");
    assert.equal(page.element("data-count").textContent, "1 records");
    page.element("result-column-choice").value = id;
    await page.element("result-column-add").trigger("click");
    assert.match(page.element("data-head").innerHTML, /fb_sh.*filter/);
});

test("numeric sorting keeps missing values last, survives pagination and preserves filters", async () => {
    const lines = Array.from({ length: 28 }, (_, i) =>
        `Player${String(i).padStart(2, "0")},Club,League,2024/25,FW,22,False,900,10,10,${i === 27 ? "" : i},1,${30 - i},10`);
    const page = createPage(storage());
    page.element("dataset-file").files = [file("many.csv", `${header}\n${lines.join("\n")}\n`)];
    await page.element("dataset-file").trigger("change");
    await page.element("data-head").trigger("click", clickData({ resultSort: "common:goals" }));
    assert.equal(page.run("filtered[0].goals"), 0);
    assert.equal(page.run("filtered[27].goals"), null);
    await page.element("data-next").trigger("click");
    assert.match(page.element("data-page").textContent, /Page 2 of 2/);
    assert.equal(page.run("filtered[25].goals"), 25);
    await page.element("data-head").trigger("click", clickData({ resultSort: "common:goals" }));
    assert.equal(page.run("filtered[0].goals"), 26);
    assert.equal(page.run("filtered[27].goals"), null);
    assert.equal(page.element("data-minutes").value, "900");
    const shots = resultsCore.rawId("Merged player seasons", "fb_sh");
    await page.element("data-head").trigger("click", clickData({ resultSort: shots }));
    assert.equal(page.run("filtered[0].raw.fb_sh"), "3");
});

test("Investigate and Shortlist keep exact source references and same-name players apart", async () => {
    const session = storage(), store = storage(), page = createPage(store, session);
    const csv = `${header}\nSame,Club A,League,2024/25,FW,22,False,900,10,10,0,,20,10\nSame,Club B,League,2024/25,FW,22,False,900,10,10,5,1,20,10\n`;
    page.element("dataset-file").files = [file("same.csv", csv)];
    await page.element("dataset-file").trigger("change");
    const reference = page.run("records[0].reference");
    assert.notEqual(reference, page.run("records[1].reference"));
    assert.match(page.element("data-results").innerHTML, /Shortlist.*Shortlist \+ notes.*Compare/);
    assert.equal(page.run(`resultsCore.display(records[0], "common:goals")`), "0");
    assert.equal(page.run(`resultsCore.display(records[0], "common:assists")`), "Not reported");

    // Shortlist saves the player and keeps you on the page.
    await page.element("data-results").trigger("click", clickData({ shortlist: "1" }));
    const saved = JSON.parse(store.getItem(investigationCore.storageKey)).investigations;
    assert.equal(saved.length, 1);
    assert.equal(saved[0].source.reference, page.run("records[1].reference"));
    assert.equal(page.run("location.href"), undefined, "Shortlist doesn't navigate away");
    assert.match(page.element("shortlist-status").textContent, /Same \(Club B, 2024\/25\) added to your shortlist/);
    assert.match(page.element("data-results").innerHTML, /On shortlist ✓/);

    // Investigate saves the other same-name player separately and opens his notes.
    await page.element("data-results").trigger("click", clickData({ investigate: "0" }));
    const id = page.run("location.href.split('#')[1]");
    assert.equal(JSON.parse(session.getItem(`tottenham-investigation-handoff:${id}`)).reference, reference);
    assert.equal(JSON.parse(store.getItem(investigationCore.storageKey)).investigations.length, 2);
});

test("invalid and stale result preferences are reported without overwriting", async () => {
    const store = storage();
    store.setItem(resultsCore.storageKey, "invalid");
    const page = createPage(store);
    assert.match(page.element("result-column-error").textContent, /could not be saved or restored/);
    await page.element("result-sort-clear").trigger("click");
    assert.equal(store.getItem(resultsCore.storageKey), "invalid");
    await page.element("result-columns-reset").trigger("click");
    const other = createPage(store);
    await page.element("result-sort-clear").trigger("click");
    store.setItem(resultsCore.storageKey, JSON.stringify({ ...resultsCore.initial(), columns: [] }));
    await other.element("result-sort-clear").trigger("click");
    assert.match(other.element("result-column-error").textContent, /changed in another tab/);
    assert.deepEqual(JSON.parse(store.getItem(resultsCore.storageKey)).columns, []);
});

test("adding a dataset preserves active filters and the selected source record", async () => {
    const page = createPage(storage());
    page.element("dataset-file").files = [file("merged.csv", merged)];
    await page.element("dataset-file").trigger("change");
    page.run(`
        sourceInput.value = "Merged player seasons";
        leagueInput.value = "League";
        seasonInput.value = "2024/25";
        searchInput.value = "Example";
        selected.set(records[0].reference, { reference: records[0].reference, label: "Example source record" });
        renderResults();
        renderComparison();
    `);
    const reference = page.run("records[0].reference");
    page.element("dataset-file").files = [file("openplay.csv", openplay)];
    await page.element("dataset-file").trigger("change");
    assert.equal(page.element("data-source").value, "Merged player seasons");
    assert.equal(page.element("data-league").value, "League");
    assert.equal(page.element("data-season").value, "2024/25");
    assert.equal(page.element("data-search").value, "Example");
    assert.equal(page.run("selected.has(records[0].reference)"), true);
    assert.equal(page.run("records[0].reference"), reference);
    assert.match(page.element("data-comparison-table").innerHTML, /Example/);
    assert.match(page.element("population-status").textContent, /loaded records 1 → 2; matching records 1 → 1/);
});

test("reload restores filters, thresholds and comparisons only for the original dataset", async () => {
    const store = storage();
    const first = createPage(store);
    first.element("dataset-file").files = [file("merged.csv", merged)];
    await first.element("dataset-file").trigger("change");
    first.run(`
        sourceInput.value = "Merged player seasons";
        leagueInput.value = "League";
        seasonInput.value = "2024/25";
        metricSelections = [{ id: "merged-player-seasons:fb_gls", operator: ">=", threshold: "1" }];
        thresholdQuery = core.parseThreshold("goals per 90 above 0.1");
        columnQuery = { field: "fb_sh", operator: ">=", threshold: 10 };
        selected.set(records[0].reference, { reference: records[0].reference, label: "Example source record" });
        renderResults();
    `);
    const second = createPage(store);
    assert.equal(second.element("data-source").value, "Merged player seasons");
    assert.equal(second.element("data-league").value, "League");
    assert.equal(second.element("data-season").value, "2024/25");
    assert.equal(second.run("metricSelections[0].threshold"), "1");
    assert.equal(second.run("thresholdQuery.metric"), "goals");
    assert.equal(second.run("columnQuery.field"), "fb_sh");
    assert.match(second.element("data-unavailable").innerHTML, /original dataset not loaded or changed/);

    second.element("dataset-file").files = [file("changed.csv", merged.replace(",5,1,20,10", ",6,1,20,10"))];
    await second.element("dataset-file").trigger("change");
    assert.match(second.element("data-unavailable").innerHTML, /original dataset not loaded or changed/);
    assert.equal(second.element("data-comparison-table").innerHTML, "");
    second.element("dataset-file").files = [file("original.csv", merged)];
    await second.element("dataset-file").trigger("change");
    assert.equal(second.element("data-unavailable").innerHTML, "");
    assert.match(second.element("data-comparison-table").innerHTML, /Example/);
});

test("storage errors are visible without blocking search", () => {
    const page = createPage({
        getItem() { throw new Error("storage denied"); },
        setItem() { throw new Error("storage denied"); },
    });
    assert.match(page.element("storage-error").textContent, /could not be restored.*storage denied/);
    assert.doesNotThrow(() => page.run("renderResults()"));
});

test("reset clears persisted criteria and comparisons without unloading datasets", async () => {
    const store = storage();
    const page = createPage(store);
    page.element("dataset-file").files = [file("merged.csv", merged)];
    await page.element("dataset-file").trigger("change");
    page.run(`
        searchInput.value = "Example";
        minutesInput.value = "0";
        selected.set(records[0].reference, { reference: records[0].reference, label: "Example source record" });
        renderResults();
    `);
    await page.element("data-reset").trigger("click");
    assert.equal(page.run("records.length"), 1);
    assert.equal(page.element("data-minutes").value, "450");
    const reloaded = createPage(store);
    assert.equal(reloaded.element("data-search").value, "");
    assert.equal(reloaded.run("selected.size"), 0);
});

test("same dataset content cannot create ambiguous comparison references", async () => {
    const page = createPage(storage());
    page.element("dataset-file").files = [file("first.csv", merged)];
    await page.element("dataset-file").trigger("change");
    page.element("dataset-file").files = [file("renamed.csv", merged)];
    await page.element("dataset-file").trigger("change");
    assert.match(page.element("file-error").textContent, /same dataset content/);
    assert.equal(page.run("records.length"), 1);
});

test("case handoff previews and requires confirmation, preserves comparison and restores previous search", async () => {
    const store = storage(), session = storage();
    const first = createPage(store);
    first.element("dataset-file").files = [file("merged.csv", merged)];
    await first.element("dataset-file").trigger("change");
    first.run(`
        searchInput.value = "Example";
        selected.set(records[0].reference, { reference: records[0].reference, label: "Example source record" });
        renderResults();
    `);
    const previous = JSON.parse(store.getItem(searchState.storageKey));
    const criteria = searchState.capture(previous);
    criteria.controls.search = "Different";
    criteria.metricSelections = [{ id: "merged-player-seasons:fb_gls", operator: ">=", threshold: "2" }];
    session.setItem(searchState.handoffKey, JSON.stringify({ version: 1, title: "Test case", criteria, unsupported: "Age under 25" }));
    const page = createPage(store, session);
    assert.match(page.element("case-search-details").innerHTML, /Age under 25/);
    assert.match(page.element("case-search-details").innerHTML, /not applied/);
    assert.equal(page.element("data-search").value, "Example");
    assert.equal(JSON.parse(store.getItem(searchState.storageKey)).controls.search, "Example");
    page.element("dataset-file").files = [file("merged.csv", merged)];
    await page.element("dataset-file").trigger("change");
    await page.element("case-search-apply").trigger("click");
    assert.equal(page.element("data-search").value, "Different");
    assert.equal(page.run("selected.size"), 1);
    assert.equal(JSON.parse(store.getItem(searchState.storageKey)).controls.search, "Example");
    const reload = createPage(store, session);
    assert.equal(reload.element("data-search").value, "Different");
    await reload.element("case-search-restore").trigger("click");
    assert.equal(reload.element("data-search").value, "Example");
    assert.equal(reload.run("selected.size"), 1);
    assert.equal(session.getItem(searchState.sessionKey), null);
});

test("changed or missing datasets require acknowledgement and another tab is not overwritten on restore", async () => {
    const store = storage(), session = storage();
    const first = createPage(store);
    first.element("dataset-file").files = [file("merged.csv", merged)];
    await first.element("dataset-file").trigger("change");
    first.run('searchInput.value = "Original"; renderResults()');
    const criteria = searchState.capture(JSON.parse(store.getItem(searchState.storageKey)));
    criteria.controls.search = "Case";
    session.setItem(searchState.handoffKey, JSON.stringify({ version: 1, title: "Case", criteria, unsupported: "" }));
    const page = createPage(store, session);
    page.element("dataset-file").files = [file("changed.csv", merged.replace(",5,1,20,10", ",6,1,20,10"))];
    await page.element("dataset-file").trigger("change");
    assert.match(page.element("case-search-population").textContent, /Missing or changed/);
    await page.element("case-search-apply").trigger("click");
    assert.equal(page.element("data-search").value, "Original");
    page.element("case-search-ack").checked = true;
    await page.element("case-search-apply").trigger("click");
    assert.equal(page.element("data-search").value, "Case");
    const external = JSON.parse(store.getItem(searchState.storageKey));
    external.controls.search = "Other tab";
    store.setItem(searchState.storageKey, JSON.stringify(external));
    await page.element("case-search-restore").trigger("click");
    assert.equal(page.element("data-search").value, "Original");
    assert.equal(JSON.parse(store.getItem(searchState.storageKey)).controls.search, "Other tab");
    assert.match(page.element("case-search-message").textContent, /changed elsewhere/);
    assert.notEqual(session.getItem(searchState.sessionKey), null);
});

test("cancelling an unknown-population handoff leaves the existing search intact", async () => {
    const store = storage(), session = storage();
    const first = createPage(store);
    first.run('searchInput.value = "Keep"; renderResults()');
    const criteria = searchState.capture(JSON.parse(store.getItem(searchState.storageKey)));
    delete criteria.datasets;
    criteria.controls.search = "Case";
    session.setItem(searchState.handoffKey, JSON.stringify({ version: 1, title: "Case", criteria, unsupported: "" }));
    const page = createPage(store, session);
    assert.match(page.element("case-search-population").textContent, /unknown/);
    await page.element("case-search-cancel").trigger("click");
    assert.equal(page.element("data-search").value, "Keep");
    assert.equal(session.getItem(searchState.handoffKey), null);
    assert.equal(JSON.parse(store.getItem(searchState.storageKey)).controls.search, "Keep");
});

test("an invalid protected session cannot overwrite saved Discovery state even after reset", async () => {
    const store = storage(), session = storage();
    const first = createPage(store);
    first.run('searchInput.value = "Keep"; renderResults()');
    const original = store.getItem(searchState.storageKey);
    session.setItem(searchState.sessionKey, "{invalid");
    const page = createPage(store, session);
    assert.equal(page.element("case-search-panel").hidden, false);
    assert.match(page.element("case-search-error").textContent, /could not restore/i);
    await page.element("data-reset").trigger("click");
    assert.equal(store.getItem(searchState.storageKey), original);
});

test("population comparison distinguishes additional and unknown datasets", () => {
    const original = { source: "Merged player seasons", fingerprint: "a".repeat(64) };
    const added = { source: "OpenPlay player seasons", fingerprint: "b".repeat(64) };
    const diff = searchState.datasetDifference([original], [original, added]);
    assert.equal(diff.unknown, false);
    assert.deepEqual(diff.missing, []);
    assert.deepEqual(diff.additional, [added]);
    assert.equal(searchState.datasetDifference(undefined, [original]).unknown, true);
});

test("another tab changing the saved search during preview is not overwritten", async () => {
    const store = storage(), session = storage();
    const first = createPage(store);
    first.run('searchInput.value = "Original"; renderResults()');
    const criteria = searchState.capture(JSON.parse(store.getItem(searchState.storageKey)));
    criteria.controls.search = "Case";
    session.setItem(searchState.handoffKey, JSON.stringify({ version: 1, title: "Case", criteria, unsupported: "" }));
    const page = createPage(store, session);
    const external = JSON.parse(store.getItem(searchState.storageKey));
    external.controls.search = "Other tab";
    store.setItem(searchState.storageKey, JSON.stringify(external));
    page.element("dataset-file").files = [file("merged.csv", merged)];
    await page.element("dataset-file").trigger("change");
    assert.equal(JSON.parse(store.getItem(searchState.storageKey)).controls.search, "Other tab");
    assert.match(page.element("storage-error").textContent, /changed in another tab/);
    page.element("case-search-ack").checked = true;
    await page.element("case-search-apply").trigger("click");
    await page.element("case-search-restore").trigger("click");
    assert.equal(page.element("data-search").value, "Original");
    assert.equal(JSON.parse(store.getItem(searchState.storageKey)).controls.search, "Other tab");
});

test("position filters role choices, loads distinct templates and persists custom roles", async () => {
    const store = storage(), page = createPage(store);
    page.element("dataset-file").files = [file("merged.csv", merged)];
    await page.element("dataset-file").trigger("change");
    page.element("data-position").value = "FW";
    await page.element("data-position").trigger("change");
    assert.ok(page.element("data-role").options.some((entry) => entry.value === "poacher"));
    assert.ok(!page.element("data-role").options.some((entry) => entry.value === "stopper"));
    page.element("data-role").value = "poacher";
    await page.element("data-role").trigger("change");
    assert.ok(page.run('metricSelections.some(x => x.id === "advanced:goals")'), "poacher uses goals per 90, not total goals");
    page.element("data-role").value = "false-nine";
    await page.element("data-role").trigger("change");
    assert.ok(page.run('metricSelections.some(x => x.id === "advanced:assists")'), "false nine uses assists per 90");
    page.run('metricSelections[0].mode = "manual"; metricSelections[0].threshold = "7"; renderResults()');
    page.element("data-role-name").value = "My forward";
    await page.element("data-role-create").trigger("click");
    const roles = JSON.parse(store.getItem(roleCore.storageKey)).roles;
    assert.equal(roles[0].metrics[0].threshold, "7");
    const reopened = createPage(store);
    const custom = roles[0].id;
    assert.ok(reopened.element("data-role").options.some((entry) => entry.value === custom));
    reopened.element("data-role").value = custom;
    await reopened.element("data-role").trigger("change");
    assert.equal(reopened.run("metricSelections[0].threshold"), "7");
    reopened.run('metricSelections[0].threshold = "8"');
    await reopened.element("data-role-save").trigger("click");
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(JSON.parse(store.getItem(roleCore.storageKey)).roles[0].metrics[0].threshold, "8");
    await reopened.element("data-role-delete").trigger("click");
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(JSON.parse(store.getItem(roleCore.storageKey)).roles.length, 0);
});

test("repeated metrics, ranges, and OR survive reload and case capture", async () => {
    const store = storage(), page = createPage(store);
    page.element("dataset-file").files = [file("merged.csv", merged)];
    await page.element("dataset-file").trigger("change");
    page.run(`addMetrics(["merged-player-seasons:fb_gls"], true); addMetrics(["merged-player-seasons:fb_gls"], true);
        metricSelections[0].mode = "manual"; metricSelections[1].mode = "manual";
        metricSelections[0].operator = "between"; metricSelections[0].threshold = "4"; metricSelections[0].thresholdMax = "6";
        metricSelections[1].operator = ">"; metricSelections[1].threshold = "20"; metricLogic.value = "or"; renderResults();`);
    assert.equal(page.run("filtered.length"), 1);
    const captured = searchState.capture(JSON.parse(store.getItem(searchState.storageKey)));
    assert.equal(captured.metricLogic, "or");
    assert.match(searchState.describe(captured).join(" "), /between 4 and 6/);
    const reopened = createPage(store);
    assert.equal(reopened.element("data-metric-logic").value, "or");
    assert.equal(reopened.run("metricSelections.length"), 2);
    assert.equal(reopened.run("metricSelections[0].thresholdMax"), "6");
    reopened.element("dataset-file").files = [file("merged.csv", merged)];
    await reopened.element("dataset-file").trigger("change");
    assert.equal(reopened.run("filtered.length"), 1);
    assert.ok(!reopened.element("data-metric-add").options.some((entry) => entry.value.endsWith(":ss_keyPasses")));
});

test("customizing and resetting a built-in role preserves defaults and detects stale writes", async () => {
    const data = storage(), locks = { request: async (_name, operation) => operation() };
    const a = roleCore.createStore(data, locks), b = roleCore.createStore(data, locks);
    const first = a.read(), stale = b.read();
    const original = first.roles.find((entry) => entry.id === "poacher");
    const customized = { ...original, metrics: [{ id: "merged-player-seasons:fb_gls", operator: ">", threshold: "10" }] };
    const saved = await a.write(customized, false, first.raw);
    assert.equal(saved.roles.find((entry) => entry.id === "poacher").metrics[0].threshold, "10");
    await assert.rejects(b.write(customized, false, stale.raw), /changed in another tab/);
    const reset = await a.write(customized, true, saved.raw);
    assert.deepEqual(reset.roles.find((entry) => entry.id === "poacher").metrics, original.metrics);
});

test("case handoff preserves range and OR criteria with a deleted custom role", async () => {
    const store = storage(), session = storage(), first = createPage(store);
    first.element("dataset-file").files = [file("merged.csv", merged)];
    await first.element("dataset-file").trigger("change");
    const criteria = searchState.capture(JSON.parse(store.getItem(searchState.storageKey)));
    criteria.controls.role = "custom:12345678-1234-1234-1234-123456789abc";
    criteria.controls.roleName = "Deleted custom role";
    criteria.metricLogic = "or";
    criteria.metricSelections = [
        { id: "merged-player-seasons:fb_gls", operator: "between", threshold: "4", thresholdMax: "6" },
        { id: "merged-player-seasons:fb_sh", operator: ">", threshold: "100" },
    ];
    session.setItem(searchState.handoffKey, JSON.stringify({ version: 1, title: "Case", criteria, unsupported: "" }));
    const page = createPage(store, session);
    assert.match(page.element("case-search-details").innerHTML, /Deleted custom role/);
    assert.match(page.element("case-search-details").innerHTML, /OR logic/);
    page.element("dataset-file").files = [file("merged.csv", merged)];
    await page.element("dataset-file").trigger("change");
    await page.element("case-search-apply").trigger("click");
    assert.equal(page.element("data-metric-logic").value, "or");
    assert.equal(page.run("metricSelections[0].thresholdMax"), "6");
    assert.equal(page.run("filtered.length"), 1);
});

test("a squad-need link shows Spurs' weak stats, stars them and turns them into percentile conditions on request", async () => {
    const needs = { dataThrough: "2026-11-29", positions: { LB: {
        label: "Left-back", need: "High", position: "DF", verdict: "Upgrade recommended: example.",
        stats: [
            { label: "Interceptions / 90", squadPercentile: 27, id: "advanced:merged-interceptions", direction: "higher" },
            { label: "Dribbled past / 90", squadPercentile: 43, id: "advanced:merged-dribbled-past", direction: "lower" },
            { label: "Save %", squadPercentile: 36, id: null, direction: "higher" },
        ],
    } } };
    const fetchData = async (url) => url === "/data/squad_needs.json"
        ? { ok: true, json: async () => needs }
        : new Promise(() => {});
    const page = createPage(storage(), storage(), fetchData, false, "?need=LB");
    for (let attempt = 0; attempt < 50 && !page.element("squad-need-heading").textContent; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 5));
    }
    assert.equal(page.element("squad-need-panel").hidden, false);
    assert.equal(page.element("squad-need-heading").textContent, "What the data flags at left-back (signal: high)");
    assert.match(page.element("squad-need-stats").innerHTML, /Interceptions \/ 90<\/strong>: 27th percentile/);
    assert.match(page.element("squad-need-note").textContent, /Save % isn't available/);
    assert.equal(page.run("squadNeedColumns.has('advanced:merged-interceptions')"), true);

    await page.element("squad-need-apply").trigger("click");
    assert.equal(page.element("data-position").value, "DF");
    const selections = page.run("JSON.stringify(metricSelections)");
    assert.deepEqual(JSON.parse(selections).map(({ id, direction, level, mode }) => ({ id, direction, level, mode })), [
        { id: "advanced:merged-interceptions", direction: "higher", level: 3, mode: "percentile" },
        { id: "advanced:merged-dribbled-past", direction: "lower", level: 3, mode: "percentile" },
    ]);

    await page.element("squad-need-dismiss").trigger("click");
    assert.equal(page.element("squad-need-panel").hidden, true);
    assert.equal(page.run("squadNeedColumns.size"), 0);
});

test("without a need link the squad-need panel stays hidden", async () => {
    const page = createPage(storage(), storage());
    await new Promise((resolve) => setTimeout(resolve, 10));
    // The test page's elements start visible, so check that nothing was filled in or starred.
    assert.equal(page.element("squad-need-heading").textContent || "", "");
    assert.equal(page.run("squadNeedColumns.size"), 0);
});

test("a De Zerbi profile ranks players by fit score instead of filtering them out", async () => {
    const page = createPage(storage());
    const csv = `${header},us_minutes,us_np_xg,ss_minutesPlayed,ss_dispossessed
Clinical,A,ENG-Premier League,2024/25,FW,22,False,900,10,10,9,1,30,15,900,9,900,5
Average,B,ENG-Premier League,2024/25,FW,23,False,900,10,10,5,1,20,10,900,5,900,10
Wasteful,C,ENG-Premier League,2024/25,FW,24,False,900,10,10,1,1,10,5,900,1,900,30
`;
    page.element("dataset-file").files = [file("merged.csv", csv)];
    await page.element("dataset-file").trigger("change");
    page.run('seasonInput.value = "2024/25"; minutesInput.value = "0"; positionInput.value = "FW"; refreshRoles();');
    page.element("data-role").value = "dz-striker";
    await page.element("data-role").trigger("change");
    assert.equal(page.element("data-sort").value, "fit", "loading a role ranks by fit");
    // Every slider starts at Below avg, so the player weakest in everything drops out...
    assert.equal(page.element("data-count").textContent, "2 records");
    assert.equal(page.run("metricSelections.every((s) => s.mode === 'percentile' && s.level === 1)"), true);
    // ...and sliding to Poor stops a stat filtering, so all three are ranked by fit.
    page.run("metricSelections.forEach((s) => { s.level = 0; }); renderResults();");
    assert.equal(page.element("data-count").textContent, "3 records", "Poor sliders don't filter anyone out");
    assert.equal(page.run("JSON.stringify(filtered.map((row) => row.name))"), JSON.stringify(["Clinical", "Average", "Wasteful"]));
    const html = page.element("data-results").innerHTML;
    assert.match(html, /<span class="fit-score">83<\/span>/, "best in all three stats, with dispossessions flipped");
    // Heat columns: one per stat in the role, showing his actual number, coloured by his percentile.
    assert.equal((html.match(/class="heat-cell /g) || []).length, 9, "three stats for each of the three players");
    assert.match(html, /title="Non-penalty xG \/ 90: 0\.90, 83rd percentile">0\.90</, "the real stat, with the percentile on hover");
    assert.match(html, /heat-good[^>]*>0\.90</, "Clinical's best-in-group xG is green");
    assert.match(html, /heat-poor[^>]*>0\.10</, "Wasteful's xG is red");
    assert.match(html, /Dispossessions \/ 90 \(lower is better\): 0\.50, 83rd percentile">0\.50</, "fewest dispossessions is the best");
    const head = page.element("data-head").innerHTML;
    assert.match(head, /class="heat-head"/);
    assert.match(head, /data-result-sort="advanced:merged-npxg"/, "a heat column sorts like any other column");
    assert.match(head, /Minutes/, "minutes stay for context");
    assert.doesNotMatch(head, /Appearances/, "the everyday columns step aside in the heat view");
    assert.doesNotMatch(head, /Season \/ league|Position/, "season and position move under the name, so the stats fit on screen");
    assert.match(html, /A · 2024\/25 · /, "club, season and league on one line");
    assert.match(page.element("fit-note").textContent, /average percentile across the 8 selected stats/);
});

test("with a case chosen, Shortlist also adds the player to that case", async () => {
    const store = storage();
    // An open case saved on the Research cases page.
    const cases = casesCore.createStore(store, { request: async (_name, operation) => operation() }, () => webcrypto.randomUUID());
    const doc = { ...casesCore.create(webcrypto.randomUUID(), "2026-12-26T00:00:00Z"), title: "Left back" };
    await cases.save(doc, null, "2026-12-26T00:00:00Z");
    const page = createPage(store);
    assert.equal(page.element("case-target-label").hidden, false, "the picker shows once a case exists");
    page.element("case-target").value = doc.id;
    await page.element("case-target").trigger("change", { target: page.element("case-target") });
    const csv = `${header}\nFullback,Club A,League,2024/25,DF,22,False,900,10,10,0,1,2,1\n`;
    page.element("dataset-file").files = [file("fb.csv", csv)];
    await page.element("dataset-file").trigger("change");
    assert.match(page.element("data-results").innerHTML, /Shortlist \+ add to case/);
    await page.element("data-results").trigger("click", clickData({ shortlist: "0" }));
    const investigation = JSON.parse(store.getItem(investigationCore.storageKey)).investigations[0];
    const saved = cases.list()[0];
    assert.deepEqual(saved.candidates, [{ investigationId: investigation.id, status: "Identified", notes: "" }]);
    assert.match(page.element("shortlist-status").textContent, /in the case “Left back”/);
    assert.match(page.element("data-results").innerHTML, /In case ✓/);
    // Switching back to "shortlist only" leaves cases alone.
    page.element("case-target").value = "";
    await page.element("case-target").trigger("change", { target: page.element("case-target") });
    assert.equal(store.getItem("tottenham-active-case"), null);
});

test("the search bar shows the result count, and switching role only asks when the criteria were edited", async () => {
    const page = createPage(storage());
    page.run("globalThis.asked = 0; confirm = () => { globalThis.asked += 1; return true; };");
    page.element("library-position").value = "striker";
    await page.element("library-position").trigger("change");
    page.element("data-role").value = "dz-striker";
    await page.element("data-role").trigger("change");
    // The search bar's link to the results shows how many there are.
    assert.match(page.element("quick-count").textContent, /records ↓$/);
    // Browsing roles without touching the criteria never asks.
    page.element("data-role").value = "false-nine";
    await page.element("data-role").trigger("change");
    assert.equal(page.run("globalThis.asked"), 0, "no prompt when nothing was edited");
    // After an edit, switching role asks first, so edits are never lost by accident.
    page.run('addMetrics(["advanced:merged-npxg"], true);');
    page.element("data-role").value = "dz-striker";
    await page.element("data-role").trigger("change");
    assert.equal(page.run("globalThis.asked"), 1, "asks once the criteria were edited");
});
