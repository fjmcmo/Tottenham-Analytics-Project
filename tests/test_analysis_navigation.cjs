"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const publicDir = path.join(__dirname, "..", "public");
const script = fs.readFileSync(path.join(publicDir, "tottenham-analysis-nav.js"), "utf8");
const destinations = [
    "/tottenham-analysis.html", "/squad-analysis", "/scouting-data.html",
    "/player-investigation.html", "/recruitment-intelligence.html", "/recruitment-identity.html",
];

test("workspace navigation links every tool and identifies the current page", () => {
    for (const pathname of destinations) {
        const home = { href: destinations[0], attributes: {}, setAttribute(key, value) { this.attributes[key] = value; } };
        const nav = { children: [home], append(link) { this.children.push(link); }, querySelector() { return home; } };
        const document = {
            querySelector: () => nav,
            createElement: () => ({ attributes: {}, setAttribute(key, value) { this.attributes[key] = value; } }),
        };
        vm.runInNewContext(script, { document, location: { pathname } });
        assert.deepEqual(nav.children.map((link) => link.href), destinations);
        assert.deepEqual(nav.children.filter((link) => link.attributes["aria-current"] === "page").map((link) => link.href), [pathname]);
    }
});

test("hub and static tools retain a direct fallback link and shared navigation", () => {
    for (const file of ["tottenham-analysis.html", "scouting-data.html", "player-investigation.html", "recruitment-intelligence.html", "recruitment.html", "recruitment-identity.html"]) {
        const html = fs.readFileSync(path.join(publicDir, file), "utf8");
        assert.match(html, /src="\/tottenham-analysis-nav\.js"/, file);
        assert.match(html, /data-analysis-navigation><a href="\/tottenham-analysis\.html">/, file);
    }
    const hub = fs.readFileSync(path.join(publicDir, "tottenham-analysis.html"), "utf8");
    for (const href of destinations.slice(1)) assert.ok(hub.includes(`href="${href}"`), href);
    assert.doesNotMatch(hub, /\/squad-assessment/);
});

test("top-level data context is available without masking material sample labels", () => {
    for (const [file, summary] of [
        ["scouting-data.html", "Sources and data notes"],
        ["player-investigation.html", "Sources and data notes"],
        ["recruitment-intelligence.html", "About case evidence"],
        ["recruitment-identity.html", "About this sample"],
    ]) {
        const html = fs.readFileSync(path.join(publicDir, file), "utf8");
        assert.ok(html.includes(`<summary>${summary}</summary>`), file);
        assert.ok(!html.includes("<section class=\"source-banner demo-banner\""), file);
    }
    const identity = fs.readFileSync(path.join(publicDir, "recruitment-identity.html"), "utf8");
    assert.match(identity, /Five selected signings.*not a full transfer history/);
    const demo = fs.readFileSync(path.join(publicDir, "recruitment.html"), "utf8");
    assert.match(demo, /all players, clubs and numbers are fictional/);
});

test("workspace follows internal handoffs and leaves external links alone", () => {
    const handlers = {};
    const pageHandlers = {};
    const links = ["/scouting-data.html", "/player-investigation.html", "/squad-analysis"].map((pathname) => ({
        dataset: { workspacePath: pathname },
        attributes: {},
        setAttribute(name, value) { this.attributes[name] = value; },
        removeAttribute(name) { delete this.attributes[name]; },
    }));
    const page = {
        documentElement: { classList: { add(name) { assert.equal(name, "in-workspace"); } } },
        addEventListener(name, handler) { pageHandlers[name] = handler; },
    };
    const frame = {
        contentDocument: page,
        contentWindow: { location: { pathname: "/scouting/players/123", href: "" } },
        addEventListener(name, handler) { handlers[name] = handler; },
    };
    const document = { querySelector: () => frame, querySelectorAll: () => links };
    const workspaceScript = fs.readFileSync(path.join(publicDir, "workspace.js"), "utf8");
    vm.runInNewContext(workspaceScript, { document, location: { origin: "http://localhost" }, URL });
    handlers.load();
    assert.equal(links[2].attributes["aria-current"], "page");
    assert.equal(links[0].attributes["aria-current"], undefined);

    function click(href) {
        const link = { href, target: "_blank" };
        const event = { target: { closest: () => link }, button: 0, preventDefault() { this.prevented = true; } };
        pageHandlers.click(event);
        return event;
    }
    const handoff = click("http://localhost/player-investigation.html#abc");
    assert.equal(handoff.prevented, true);
    assert.equal(frame.contentWindow.location.href, "http://localhost/player-investigation.html#abc");
    assert.equal(click("https://example.com/").prevented, undefined);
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
