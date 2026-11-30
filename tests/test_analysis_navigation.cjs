"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const publicDir = path.join(__dirname, "..", "public");
const templateDir = path.join(__dirname, "..", "app", "templates");

test("tool pages share the base layout instead of copying their own header", () => {
    for (const file of ["discovery.html", "investigations.html", "cases.html", "identity.html", "demo.html"]) {
        const html = fs.readFileSync(path.join(templateDir, file), "utf8");
        assert.match(html, /^\{% extends "base\.html" %\}/, file);
        assert.doesNotMatch(html, /site-header|analysis-nav/, file);
    }
    for (const file of ["scouting-data.html", "player-investigation.html", "recruitment-intelligence.html", "tottenham-analysis.html"]) {
        assert.equal(fs.existsSync(path.join(publicDir, file)), false, `${file} should be served by Flask now`);
    }
});

test("sample labels stay visible on pages with partial or fictional data", () => {
    const identity = fs.readFileSync(path.join(templateDir, "identity.html"), "utf8");
    assert.match(identity, /Counted: permanent signings for a fee/);
    assert.match(identity, /Not counted: youth signings and loans/);
    const demo = fs.readFileSync(path.join(templateDir, "demo.html"), "utf8");
    assert.match(demo, /all players, clubs and numbers are fictional/);
    const discovery = fs.readFileSync(path.join(templateDir, "discovery.html"), "utf8");
    assert.match(discovery, /url_for\('about'\)/);
});

test("scripts link to the new page addresses", () => {
    for (const file of ["scouting-data.js", "player-investigation.js", "recruitment-intelligence.js"]) {
        const script = fs.readFileSync(path.join(publicDir, file), "utf8");
        assert.doesNotMatch(script, /(scouting-data|player-investigation|recruitment-intelligence)\.html/, file);
    }
});

test("squad filters reveal matching roles and preserve unmapped players", () => {
    function control(value) {
        return { value, addEventListener(name, handler) { this[name] = handler; } };
    }
    const roleFilter = control("all");
    const playerFilter = control("all");
    const row = { dataset: { playerId: "1" }, hidden: false };
    const card = { dataset: { role: "striker" }, hidden: false, open: false, querySelectorAll: () => [row] };
    const unmapped = { dataset: { unmappedPlayer: "2" }, hidden: false };
    const unmappedPanel = { hidden: false, querySelectorAll: () => [unmapped] };
    const noResults = { hidden: true };
    const elements = { "#role-filter": roleFilter, "#player-filter": playerFilter, "#role-no-results": noResults, "#unmapped-player-panel": unmappedPanel };
    const document = { querySelector: (selector) => elements[selector], querySelectorAll: () => [card] };
    const filterScript = fs.readFileSync(path.join(publicDir, "squad_analysis.js"), "utf8");
    vm.runInNewContext(filterScript, { document });
    roleFilter.value = "striker";
    roleFilter.change();
    assert.equal(card.open, true);
    assert.equal(unmappedPanel.hidden, true);
    roleFilter.value = "all";
    playerFilter.value = "2";
    playerFilter.change();
    assert.equal(card.hidden, true);
    assert.equal(unmappedPanel.hidden, false);
    assert.equal(noResults.hidden, true);
    roleFilter.value = "striker";
    roleFilter.change();
    assert.equal(unmappedPanel.hidden, true);
    assert.equal(noResults.hidden, false);
});

test("research tools run on the deployed https site, not only on localhost", () => {
    for (const file of ["scouting-data.js", "player-investigation.js", "recruitment-intelligence.js"]) {
        const script = fs.readFileSync(path.join(publicDir, file), "utf8");
        const line = script.split(/\r?\n/).find((text) => text.startsWith("const local ="));
        const local = vm.runInNewContext(line.replace("const local =", ""), { location: { protocol: "https:", hostname: "tottenham-analytics-project.vercel.app" } });
        assert.equal(local, true, file);
    }
});
