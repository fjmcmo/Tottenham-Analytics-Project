"use strict";

const dataCore = globalThis.ScoutingDataCore;
const catalogue = globalThis.ScoutingCatalogue;
const investigationCore = globalThis.InvestigationCore;
const charts = globalThis.ScoutingCharts;
// Club crest next to a team name; the tests run without club-crests.js, so fall back to nothing.
const crest = globalThis.crestImg || (() => "");
const $ = (selector) => document.querySelector(selector);
// Any web address works (local or deployed); notes are saved in this site's browser storage.
const local = ["http:", "https:"].includes(location.protocol);
const editor = $("#investigation-editor");
const libraryError = $("#library-error");
const saveError = $("#save-error");
const sourceError = $("#source-error");
// datasetRows: every player in his data file, needed to rank him against his position.
let store = null, current = null, sourceRow = null, datasetRows = null, expectedRevision = null, sameNameNote = "";
let dirty = false, saving = false, generation = 0, currentHash = "", loadVersion = 0;

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[character]);
}

function message(element, error) {
    element.textContent = error instanceof Error ? error.message : String(error);
    element.hidden = false;
}

function updateHandoffButtons() {
    const disabled = !current || dirty || saving || expectedRevision === null;
    $("#investigation-case").disabled = disabled;
}

function markDirty() {
    dirty = true;
    generation++;
    $("#save-status").textContent = "Unsaved changes.";
    updateHandoffButtons();
}

function renderList() {
    const search = $("#investigation-search").value.trim().toLocaleLowerCase();
    const status = $("#investigation-filter").value;
    const docs = store.list().filter((doc) =>
        (!status || doc.status === status) &&
        [doc.source.name, doc.source.team, doc.source.source, doc.source.league, doc.source.season]
            .join(" ").toLocaleLowerCase().includes(search)
    ).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    $("#investigation-list").innerHTML = docs.length ? docs.map((doc) =>
        `<article class="investigation-record"><div><strong>${escapeHtml(doc.source.name)}</strong>
        <p>${crest(doc.source.team)}${escapeHtml(doc.source.team)} · ${escapeHtml(dataCore.canonicalLeague(doc.source.league) || doc.source.league)} · ${escapeHtml(doc.source.season)} · ${escapeHtml(doc.source.position)}</p>
        <p>${escapeHtml(doc.status)} · Updated ${escapeHtml(doc.updatedAt.slice(0, 10))}</p></div>
        <div class="investigation-actions"><a class="button button-secondary" href="#${escapeHtml(doc.id)}">Open notes</a>
        <button class="button button-secondary" type="button" data-remove="${escapeHtml(doc.id)}">Remove</button></div></article>`
    ).join("") : "<p class=\"empty-note\">Your shortlist is empty. Click “Investigate + shortlist” on a player in Player Discovery to add him.</p>";
    $("#library-status").textContent = `${docs.length} ${docs.length === 1 ? "player" : "players"} on your shortlist${search || status ? " match" : ""}.`;
}

async function removeFromShortlist(id) {
    const doc = store.list().find((entry) => entry.id === id);
    if (!doc || !confirm(`Remove ${doc.source.name} from your shortlist? Your notes on him will be deleted.`)) return;
    try {
        await store.remove(id, doc.revision);
        if (current && current.id === id) { current = null; dirty = false; editor.hidden = true; history.replaceState(null, "", location.pathname); currentHash = ""; }
        renderList();
    } catch (error) {
        message(libraryError, error);
    }
}

// Where this player's numbers come from, in one plain sentence.
function sourceDescription(row) {
    if (row.source !== "Merged player seasons") return `From your own ${row.source} file.`;
    if (dataCore.canonicalSeason(row.season) === "2026/27") return "From the site's 2026/27 Premier League data (FotMob match data via FPL-Core-Insights), updated after every gameweek.";
    return "From the site's player_seasons.csv: Europe's top five leagues, 2024/25 and 2025/26.";
}

// The "type of player" charts live in player-profile.js, shared with the Squad page.
const { ordinal, tone } = globalThis.PlayerProfile;

function playerTypeHtml() {
    if (sourceRow.source !== "Merged player seasons") return "<p class=\"chart-caption\">Charts need the site's own data files, which have the full set of stats.</p>";
    if (!datasetRows) return "<p class=\"chart-caption\">Loading the players he's compared with…</p>";
    return globalThis.PlayerProfile.html(datasetRows, sourceRow);
}

// One film question per part of his game, the most extreme (best or worst) first.
function renderFilmChecks() {
    const box = $("#film-checks");
    if (!sourceRow || sourceRow.source !== "Merged player seasons" || !datasetRows) {
        box.innerHTML = "<p class=\"chart-caption\">These appear once his numbers have loaded.</p>";
        return;
    }
    const position = String(sourceRow.position).split(",")[0].trim();
    const model = charts.profile(datasetRows, [sourceRow], position);
    if (model.error || model.comparisonGroups[0].size < 10) { box.innerHTML = ""; return; }
    const checks = charts.FILM_CHECKS[position] || {};
    const sections = charts.typeSummary(model).sections.filter((section) => section.average !== null && checks[section.label])
        .sort((a, b) => Math.abs(b.average - 50) - Math.abs(a.average - 50));
    box.innerHTML = `<ol class="film-checks">${sections.map((section) => `<li><span class="film-band ${tone(section.average)}">${escapeHtml(section.label)} · ${escapeHtml(charts.band(section.average))}</span><p>${escapeHtml(checks[section.label])}</p></li>`).join("")}</ol>`;
}

function renderSource() {
    if (!current) return;
    $("#editor-title").textContent = current.source.name;
    $("#dossier-photo").innerHTML = photoHtml(current);
    $("#editor-context").innerHTML = crest(current.source.team) + [current.source.team, dataCore.canonicalLeague(current.source.league) || current.source.league, current.source.season, current.source.position].map(escapeHtml).join(" · ");
    if (!sourceRow) {
        $("#source-details").innerHTML = "";
        $("#statistical-profile").innerHTML = "<p class=\"empty-note\">His numbers couldn't be loaded. Your saved notes are still here.</p>";
        renderFilmChecks();
        return;
    }
    const value = (item) => item == null ? "not reported" : String(item);
    // The masthead's key facts (nationality only where his data file has it).
    const facts = [["Age", value(sourceRow.age)], ...(sourceRow.raw?.nation ? [["Nationality", sourceRow.raw.nation]] : []), ["Minutes", value(sourceRow.minutes)], ["Appearances", `${value(sourceRow.appearances)} (${value(sourceRow.starts)} starts)`]];
    $("#source-details").innerHTML = `<dl class="dossier-facts">${facts.map(([label, item]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(item)}</dd></div>`).join("")}</dl>`;
    const merged = sourceRow.source === "Merged player seasons";
    const summary = [
        ["Goals", sourceRow.goals], ["Assists", sourceRow.assists],
        ["Shots", sourceRow.shots], ["Shots on target", sourceRow.shotsOnTarget],
    ];
    if (merged) {
        summary.push(
            ["Non-penalty xG / 90", dataCore.thresholdValue(sourceRow, { metric: "merged-npxg" })],
            ["xA / 90", dataCore.thresholdValue(sourceRow, { metric: "xa" })],
        );
    }
    const display = (item) => item == null ? "–" : Number.isInteger(item) ? String(item) : item.toFixed(2);
    const overview = `<div class="investigation-stat-grid">${summary.map(([label, item]) =>
        `<div class="investigation-stat"><span>${escapeHtml(label)}</span><strong>${escapeHtml(display(item))}</strong></div>`).join("")}</div>
        <p class="chart-caption">Goals, assists and shots are season totals.${sourceRow.multiClub ? " He moved clubs mid-season: goals, assists and shots are for this club only, and other stats appear only where the data matches this spell. The rest are blank, not zero." : ""}</p>`;
    let everything = "";
    if (merged) {
        const fields = catalogue.datasets["merged-player-seasons"].fields.filter((field) => field.classification === "performance-candidate");
        everything = `<details class="type-detail"><summary>Every number in the file for him (${fields.length})</summary><div class="table-wrap"><table class="evidence-table"><tbody>${fields.map((field) => {
            const raw = sourceRow.raw[field.field];
            return `<tr><th scope="row">${escapeHtml(field.label)}</th><td>${raw == null || !raw.trim() ? "–" : escapeHtml(raw)}</td></tr>`;
        }).join("")}</tbody></table></div></details>`;
    }
    $("#statistical-profile").innerHTML = `${overview}${playerTypeHtml()}${everything}`;
    renderFilmChecks();
}

function renderRole() {
    const role = catalogue.discoveryRoles.find((entry) => entry.id === current.role);
    if (!role) {
        $("#role-evidence").textContent = current.role ? "This saved role lens is no longer available; review it before interpreting the evidence." : "No role lens selected.";
        return;
    }
    const labels = role.metrics.map((id) => catalogue.metric(id)?.label || id);
    $("#role-evidence").textContent = `Starting points for ${role.label}: ${labels.join(", ")}. These suggestions use the original built-in profile, not your saved customizations. They are not a fit assessment; source scope and applicability remain unverified.`;
}

function renderEntries() {
    $("#observation-list").innerHTML = current.observations.map((item) => `<article class="investigation-entry" data-observation="${escapeHtml(item.id)}">
        <div class="investigation-grid"><label>Category<select data-field="category">${investigationCore.categories.map((category) => `<option${item.category === category ? " selected" : ""}>${escapeHtml(category)}</option>`).join("")}</select></label>
        <label>Date<input data-field="date" type="date" value="${escapeHtml(item.date)}"></label></div>
        <label class="investigation-field">Observation<textarea data-field="text" rows="3">${escapeHtml(item.text)}</textarea></label>
        <label class="investigation-field">Supporting evidence (optional)<textarea data-field="evidence" rows="2">${escapeHtml(item.evidence)}</textarea></label>
        <button class="button button-secondary" data-remove-observation type="button">Delete observation</button></article>`).join("");
    $("#video-list").innerHTML = current.videos.map((item) => `<article class="investigation-entry" data-video="${escapeHtml(item.id)}">
        <label>Video URL<input data-field="url" type="url" value="${escapeHtml(item.url)}" placeholder="https://..."></label>
        <div class="investigation-grid"><label>Match context<input data-field="match" value="${escapeHtml(item.match)}"></label><label>Timestamp (optional)<input data-field="timestamp" value="${escapeHtml(item.timestamp)}" placeholder="e.g. 32:15"></label></div>
        <label class="investigation-field">Personal video observations<textarea data-field="notes" rows="3">${escapeHtml(item.notes)}</textarea></label>
        <a data-video-link href="${investigationCore.validVideoUrl(item.url) ? escapeHtml(item.url) : "#"}" target="_blank" rel="noopener noreferrer"${investigationCore.validVideoUrl(item.url) ? "" : " hidden"}>Open video ↗</a>
        <button class="button button-secondary" data-remove-video type="button">Delete video</button></article>`).join("");
    const box = (item, field, label, placeholder, rows = 3) =>
        `<label class="investigation-field">${label}<textarea data-field="${field}" rows="${rows}" placeholder="${escapeHtml(placeholder)}">${escapeHtml(item[field])}</textarea></label>`;
    $("#match-list").innerHTML = current.matches.map((item) => `<article class="investigation-entry match-entry" data-match="${escapeHtml(item.id)}">
        <div class="investigation-grid"><label>Match<input data-field="match" value="${escapeHtml(item.match)}" placeholder="e.g. Inter vs Arsenal, Champions League"></label>
        <label>Date watched<input data-field="date" type="date" value="${escapeHtml(item.date)}"></label></div>
        ${box(item, "beforeWatching", "Before watching: what would change your mind?", "e.g. If he stops pressing after 60 minutes, he doesn't fit De Zerbi.", 2)}
        <div class="investigation-grid">
        ${box(item, "withBall", "With the ball", "Back to goal, lay-offs, link play, runs, movement in the box, finishing. e.g. 34:10 dropped deep, first-time lay-off ✓")}
        ${box(item, "withoutBall", "Without the ball", "Does he start the press or follow? Cut passing lanes? Still doing it late on? e.g. 62:15 pressed CB, forced long ball ✓")}
        </div>
        ${box(item, "transitions", "Transitions", "When his team loses the ball: press straight away or switch off? On the counter: does he run?", 2)}
        ${box(item, "summary", "Summary: what did you learn?", "Three sentences. Context too: score, opponent, his team's system.", 3)}
        <button class="button button-secondary" data-remove-match type="button">Delete match</button></article>`).join("");
}

// The "Switch player" dropdown in the notes bar: every shortlisted player, plus the
// one open now even if he isn't saved yet.
function renderSwitcher() {
    const select = $("#editor-switch");
    const docs = store.list().map((doc) => ({ id: doc.id, label: `${doc.source.name} · ${doc.source.team}, ${doc.source.season}` }));
    if (current && !docs.some((doc) => doc.id === current.id)) docs.push({ id: current.id, label: `${current.source.name} (not saved yet)` });
    docs.sort((a, b) => a.label.localeCompare(b.label));
    select.innerHTML = "";
    for (const doc of docs) select.add(new Option(doc.label, doc.id));
    select.value = current ? current.id : "";
}

function renderEditor() {
    editor.hidden = !current;
    updateHandoffButtons();
    if (!current) return;
    renderSwitcher();
    $("#investigation-library").open = false;
    $("#assessment-details").open = !!(current.verifiedInformation || current.observations.length || current.tacticalQuestions || current.tacticalInterpretation);
    $("#video-details").open = current.videos.length > 0;
    $("#match-details").open = current.matches.length > 0;
    $("#next-steps").open = !!(current.outstandingQuestions || current.priority);
    $("#editor-status").value = current.status;
    const roleSelect = $("#editor-role");
    if (current.role && ![...roleSelect.options].some((option) => option.value === current.role)) roleSelect.add(new Option(`${current.role} (not available)`, current.role));
    roleSelect.value = current.role;
    for (const [selector, key] of [
        ["#editor-verified", "verifiedInformation"], ["#editor-notes", "personalNotes"],
        ["#editor-questions", "tacticalQuestions"], ["#editor-interpretation", "tacticalInterpretation"],
        ["#editor-verdict", "verdict"], ["#editor-outstanding", "outstandingQuestions"], ["#editor-priority", "priority"],
    ]) $(selector).value = current[key];
    renderRole();
    renderEntries();
    renderReportFields();
    renderSource();
}

function validHandoff(row) {
    if (!row || !investigationCore.validReference(row.reference) || !row.raw || typeof row.raw !== "object" ||
        Object.values(row.raw).some((value) => typeof value !== "string")) return false;
    const ref = JSON.parse(row.reference);
    return row.source === ref[1] && row.sourceKey === ref[2] &&
        ["name", "team", "league", "season", "position", "source"].every((key) => typeof row[key] === "string");
}

async function findSource(text, version) {
    const dataset = await dataCore.prepareDataset(text);
    if (version !== loadVersion || !current) return;
    // The exact saved record first. Failing that, the same record (league, season, club and name)
    // in this same file: the 2026/27 file is rebuilt after every gameweek, which changes its fingerprint.
    const savedKey = JSON.parse(current.source.reference)[2];
    const found = dataset.rows.find((row) => row.reference === current.source.reference) ||
        dataset.rows.find((row) => row.source === current.source.source && row.sourceKey === savedKey);
    if (!found) {
        // Opened from Discovery with a file the site doesn't have: keep those numbers, just no ranking.
        if (sourceRow) return;
        throw new Error("He isn't in this data file (for example after a mid-season transfer). Your notes are kept.");
    }
    sourceRow = found;
    datasetRows = dataset.rows;
    $("#source-status").textContent = `${sourceDescription(found)}${sameNameNote}`;
    $("#source-reload").hidden = true;
    sourceError.hidden = true;
    renderSource();
}

async function loadAutomatic(version) {
    if (current.source.source !== "Merged player seasons") return;
    try {
        // 2026/27 players live in their own file, which is rebuilt after every gameweek.
        const file = dataCore.canonicalSeason(current.source.season) === "2026/27" ? "/data/player_seasons_2026_27.csv" : "/data/player_seasons.csv";
        const response = await fetch(file);
        if (!response.ok) throw new Error(`Player data returned HTTP ${response.status}.`);
        await findSource(await response.text(), version);
    } catch (error) {
        if (version !== loadVersion) return;
        if (!sourceRow) {
            $("#source-status").textContent = "";
            $("#source-reload").hidden = false;
        }
        message(sourceError, error);
        renderSource();
    }
}

function openInvestigation(id) {
    loadVersion++;
    $("#dossier-view").hidden = true;
    $("#investigation-library").hidden = false;
    document.body?.classList.remove("viewing-report");
    current = null;
    sourceRow = null;
    datasetRows = null;
    expectedRevision = null;
    saveError.hidden = true;
    sourceError.hidden = true;
    if (!id) { editor.hidden = true; $("#investigation-library").open = true; return; }
    const saved = store.list().find((doc) => doc.id === id);
    const handoffText = sessionStorage.getItem(`tottenham-investigation-handoff:${id}`);
    const handoff = handoffText ? JSON.parse(handoffText) : null;
    if (handoff && !validHandoff(handoff)) throw new Error("The temporary source-record handoff is invalid.");
    if (saved) {
        current = saved;
        // Notes saved before match notes existed start with an empty list.
        if (!current.matches) current.matches = [];
        expectedRevision = saved.revision;
        if (handoff && !investigationCore.matchesSource(saved.source, handoff)) throw new Error("The temporary record does not match the saved investigation.");
    } else if (handoff) {
        current = investigationCore.create(handoff, id, new Date().toISOString());
    } else {
        throw new Error("Investigation not found in this browser. Open one from Player Discovery or import a backup.");
    }
    sourceRow = handoff;
    $("#source-reload").hidden = true;
    dirty = !saved;
    generation = 0;
    $("#save-status").textContent = dirty ? "New investigation; not saved yet." : `Saved ${saved.updatedAt}.`;
    sameNameNote = sourceRow && Number.isSafeInteger(sourceRow.possibleDuplicateCount) && sourceRow.possibleDuplicateCount > 0
        ? ` ${sourceRow.possibleDuplicateCount} other player${sourceRow.possibleDuplicateCount === 1 ? " has" : "s have"} the same name in the data, so check this is the right one.` : "";
    $("#source-status").textContent = sourceRow ? `${sourceDescription(sourceRow)}${sameNameNote}` : "Loading his numbers…";
    renderEditor();
    $("#editor-title").focus();
    // Always load his whole data file: the charts rank him against everyone in his position.
    loadAutomatic(loadVersion);
}

function changeHash() {
    const next = location.hash.slice(1);
    if (saving || (dirty && !confirm("Discard unsaved investigation changes?"))) {
        history.replaceState(null, "", currentHash ? `#${currentHash}` : location.pathname);
        if (current) $("#editor-switch").value = current.id; // the reader stayed, so show him again
        return;
    }
    try {
        openInvestigation(next);
        currentHash = next;
    } catch (error) {
        currentHash = next;
        editor.hidden = true;
        $("#investigation-library").open = true;
        message(libraryError, error);
    }
}

async function saveInvestigation() {
    if (!current || saving) return;
    saving = true;
    $("#investigation-save").disabled = true;
    updateHandoffButtons();
    const snapshot = JSON.parse(JSON.stringify(current));
    const startGeneration = generation;
    try {
        const saved = await store.save(snapshot, expectedRevision, new Date().toISOString());
        current.revision = saved.revision;
        current.updatedAt = saved.updatedAt;
        expectedRevision = saved.revision;
        dirty = generation !== startGeneration;
        $("#save-status").textContent = dirty ? "An earlier version was saved; newer edits are unsaved." : `Saved ${saved.updatedAt} in this browser.`;
        saveError.hidden = true;
        try {
            sessionStorage.removeItem(`tottenham-investigation-handoff:${current.id}`);
        } catch (error) {
            message(saveError, `Saved, but the temporary source record could not be cleared: ${error.message}`);
        }
        renderList();
        renderSwitcher();
    } catch (error) {
        message(saveError, error);
        $("#save-status").textContent = "Not saved. Your edits remain on this page.";
    } finally {
        saving = false;
        $("#investigation-save").disabled = false;
        updateHandoffButtons();
    }
}

// ---------------------------------------------------------------------------
// The dossier: photo masthead, the optional formal report and the report view.
// ---------------------------------------------------------------------------

// Photos of Spurs squad players, keyed by the exact data row (never by name); see main.py.
const photoIndex = (() => {
    try { return JSON.parse(document.querySelector("main")?.dataset?.photos || "{}"); } catch { return {}; }
})();
function photoFor(doc) {
    try { return photoIndex[JSON.parse(doc.source.reference)[2]] || ""; } catch { return ""; }
}
const initialsOf = (name) => name.replace(/-/g, " ").split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
function photoHtml(doc) {
    const photo = photoFor(doc);
    return photo ? `<img src="${escapeHtml(photo)}" alt="">` : `<span class="dossier-initials">${escapeHtml(initialsOf(doc.source.name))}</span>${crest(doc.source.team)}`;
}

// A prompt for each report section, so a blank page isn't the starting point.
const reportHints = {
    overview: "Who he is: age, current role, career so far, contract situation if known.",
    playingStyle: "How he plays: where he takes up positions, what he looks for on and off the ball.",
    technical: "First touch, passing range, ball-carrying, finishing, weaker foot.",
    physical: "Pace, acceleration, strength, stamina, aerial ability, injury record.",
    tactical: "How he would fit the way Spurs play, and in which role.",
    strengths: "What he does better than most at his position.",
    weaknesses: "What worries you, and whether it matters for the role.",
    evidence: "Which numbers back this up? The data section below has his percentiles.",
    recommendationNotes: "Your recommendation in a few sentences, and what would change it.",
};
const reportOf = (doc) => doc.report || investigationCore.emptyReport();

function renderReportFields() {
    const box = $("#report-fields");
    const report = reportOf(current);
    box.innerHTML = investigationCore.reportSections.map(([key, label], index) =>
        `<label class="investigation-field report-field"><span class="report-label"><b>${index + 1}</b> ${escapeHtml(label)}</span><textarea rows="3" data-report="${key}" placeholder="${escapeHtml(reportHints[key])}">${escapeHtml(report[key])}</textarea></label>`).join("");
    $("#report-recommendation").value = report.recommendation;
    $("#report-details").open = investigationCore.reportSections.some(([key]) => report[key].trim()) || !!report.recommendation;
}

// The report view: the notes and formal report laid out as one document.
function renderDossier() {
    const doc = current, report = reportOf(doc);
    const facts = [["Club", doc.source.team], ["League", dataCore.canonicalLeague(doc.source.league) || doc.source.league], ["Season", doc.source.season], ["Position", doc.source.position]];
    if (sourceRow) {
        if (sourceRow.age != null) facts.push(["Age", sourceRow.age]);
        if (sourceRow.raw?.nation) facts.push(["Nationality", sourceRow.raw.nation]);
        if (sourceRow.minutes != null) facts.push(["Minutes", sourceRow.minutes]);
    }
    const paragraphs = (value) => value.trim() ? value.trim().split(/\n{2,}/).map((part) => `<p>${escapeHtml(part).replace(/\n/g, "<br>")}</p>`).join("") : "";
    const observed = (category) => doc.observations.filter((item) => item.category === category && item.text.trim())
        .map((item) => `<li>${escapeHtml(item.text)}${item.evidence ? ` <span class="dossier-muted">(${escapeHtml(item.evidence)})</span>` : ""}</li>`).join("");
    const sections = investigationCore.reportSections.map(([key, label], index) => {
        let body = paragraphs(report[key]);
        // Strengths and weaknesses also gather the observations tagged that way in the notebook.
        if (key === "strengths" && observed("Strength")) body += `<ul>${observed("Strength")}</ul>`;
        if (key === "weaknesses" && observed("Weakness")) body += `<ul>${observed("Weakness")}</ul>`;
        if (key === "evidence" && sourceRow && datasetRows && sourceRow.source === "Merged player seasons") body += `<div class="dossier-evidence">${globalThis.PlayerProfile.html(datasetRows, sourceRow)}</div>`;
        if (key === "recommendationNotes" && report.recommendation) body = `<p class="dossier-verdict-tag">${escapeHtml(report.recommendation)}</p>${body}`;
        return `<section class="dossier-section"><h3><span>${index + 1}</span>${escapeHtml(label)}</h3>${body || "<p class=\"dossier-muted\">Not written yet.</p>"}</section>`;
    }).join("");
    const matches = doc.matches.filter((item) => item.match.trim() || item.summary.trim()).map((item) =>
        `<li><strong>${escapeHtml(item.match || "Match")}</strong>${item.date ? ` <span class="dossier-muted">${escapeHtml(item.date)}</span>` : ""}${item.summary ? `<br>${escapeHtml(item.summary)}` : ""}</li>`).join("");
    const questions = [doc.tacticalQuestions, doc.outstandingQuestions].filter((value) => value.trim()).map(paragraphs).join("");
    $("#dossier-document").innerHTML = `
        <header class="dossier-doc-head">
            <div class="dossier-photo">${photoHtml(doc)}</div>
            <div>
                <p class="eyebrow">Tottenham Analytics · Scouting report</p>
                <h1>${escapeHtml(doc.source.name)}</h1>
                <dl class="dossier-facts">${facts.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl>
                <p class="dossier-muted">Status: ${escapeHtml(doc.status)}${doc.priority ? ` · Priority: ${escapeHtml(doc.priority)}` : ""} · Last updated ${escapeHtml(doc.updatedAt.slice(0, 10))}</p>
            </div>
        </header>
        ${doc.verdict.trim() ? `<blockquote class="dossier-summary"><p class="eyebrow">Summary</p>${paragraphs(doc.verdict)}</blockquote>` : ""}
        ${sections}
        ${doc.personalNotes.trim() ? `<section class="dossier-section dossier-appendix"><h3>Notebook</h3>${paragraphs(doc.personalNotes)}</section>` : ""}
        ${matches ? `<section class="dossier-section dossier-appendix"><h3>Games watched</h3><ul>${matches}</ul></section>` : ""}
        ${questions ? `<section class="dossier-section dossier-appendix"><h3>Open questions</h3>${questions}</section>` : ""}
        <p class="dossier-muted dossier-foot">Written by the site's user from their own viewing and the site's data. Statistics: ${escapeHtml(sourceRow ? sourceDescription(sourceRow) : "not loaded")}</p>`;
}

function showDossier(open) {
    $("#dossier-view").hidden = !open;
    editor.hidden = open;
    $("#investigation-library").hidden = open;
    document.body?.classList.toggle("viewing-report", open); // hides the page title above the report
    if (open) { renderDossier(); window.scrollTo?.(0, 0); }
}

if (investigationCore.recommendations) {
    for (const option of investigationCore.recommendations) $("#report-recommendation").add(new Option(option || "Not decided", option));
}
$("#report-fields").addEventListener("input", (event) => {
    const key = event.target?.dataset?.report;
    if (!current || !key) return;
    current.report = { ...reportOf(current), [key]: event.target.value };
    markDirty();
});
$("#report-recommendation").addEventListener("change", (event) => {
    if (!current) return;
    current.report = { ...reportOf(current), recommendation: event.target.value };
    markDirty();
});
$("#dossier-view-open").addEventListener("click", () => { if (current) showDossier(true); });
$("#dossier-view-close").addEventListener("click", () => showDossier(false));
$("#dossier-print").addEventListener("click", () => window.print?.());

if (!local) {
    message(libraryError, "Investigations are available only on a local HTTP origin.");
    $("#investigation-export").disabled = true;
    $("#investigation-import").disabled = true;
} else {
    try {
        store = investigationCore.createStore(localStorage, navigator.locks);
        for (const status of investigationCore.statuses) {
            $("#investigation-filter").add(new Option(status, status));
            $("#editor-status").add(new Option(status, status));
        }
        for (const role of catalogue.discoveryRoles) $("#editor-role").add(new Option(role.label, role.id));
        renderList();
        openInvestigation(location.hash.slice(1));
        currentHash = location.hash.slice(1);
    } catch (error) {
        message(libraryError, error);
    }
}

for (const selector of ["#investigation-search", "#investigation-filter"]) {
    $(selector).addEventListener(selector.endsWith("search") ? "input" : "change", () => {
        try { renderList(); libraryError.hidden = true; } catch (error) { message(libraryError, error); }
    });
}
$("#investigation-list").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-remove]");
    return button ? removeFromShortlist(button.dataset.remove) : undefined;
});
for (const [selector, key] of [
    ["#editor-status", "status"], ["#editor-role", "role"], ["#editor-verified", "verifiedInformation"],
    ["#editor-notes", "personalNotes"], ["#editor-questions", "tacticalQuestions"],
    ["#editor-interpretation", "tacticalInterpretation"], ["#editor-verdict", "verdict"],
    ["#editor-outstanding", "outstandingQuestions"], ["#editor-priority", "priority"],
]) {
    $(selector).addEventListener($(selector).tagName === "SELECT" ? "change" : "input", (event) => {
        if (!current) return;
        current[key] = event.target.value;
        markDirty();
        if (key === "role") renderRole();
    });
}
$("#observation-add").addEventListener("click", () => {
    current.observations.push({ id: crypto.randomUUID(), category: "Unresolved question", date: new Date().toISOString().slice(0, 10), text: "", evidence: "" });
    markDirty();
    renderEntries();
});
$("#video-add").addEventListener("click", () => {
    current.videos.push({ id: crypto.randomUUID(), url: "", match: "", timestamp: "", notes: "" });
    markDirty();
    renderEntries();
});
$("#match-add").addEventListener("click", () => {
    if (!current) return;
    const entry = { id: crypto.randomUUID(), date: new Date().toISOString().slice(0, 10) };
    for (const field of investigationCore.matchFields) entry[field] = "";
    current.matches.push(entry);
    markDirty();
    renderEntries();
});
for (const [selector, attribute, collection] of [["#observation-list", "observation", "observations"], ["#video-list", "video", "videos"], ["#match-list", "match", "matches"]]) {
    $(selector).addEventListener("input", (event) => {
        const entry = event.target.closest(`[data-${attribute}]`);
        if (!entry || !event.target.dataset.field) return;
        const item = current[collection].find((item) => item.id === entry.dataset[attribute]);
        if (!item) return;
        item[event.target.dataset.field] = event.target.value;
        if (attribute === "video" && event.target.dataset.field === "url") {
            const link = entry.querySelector("[data-video-link]");
            link.hidden = !investigationCore.validVideoUrl(item.url);
            link.href = link.hidden ? "#" : item.url;
        }
        markDirty();
    });
    $(selector).addEventListener("change", (event) => {
        if (event.target.tagName === "SELECT") event.target.dispatchEvent(new Event("input", { bubbles: true }));
    });
    $(selector).addEventListener("click", (event) => {
        const button = event.target.closest(`[data-remove-${attribute}]`);
        if (!button) return;
        const id = button.closest(`[data-${attribute}]`).dataset[attribute];
        current[collection] = current[collection].filter((item) => item.id !== id);
        markDirty();
        renderEntries();
    });
}
$("#source-file").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file || !current) return;
    const version = ++loadVersion;
    sourceRow = null;
    renderSource();
    try {
        if (file.size > 20 * 1024 * 1024) throw new Error("The selected file exceeds the 20 MB local preview limit.");
        await findSource(await file.text(), version);
    } catch (error) {
        if (version !== loadVersion) return;
        $("#source-status").textContent = "His numbers couldn't be loaded from that file. Your notes are kept.";
        message(sourceError, error);
        renderSource();
    }
});
$("#investigation-save").addEventListener("click", saveInvestigation);
$("#investigation-save-top").addEventListener("click", saveInvestigation);
// Choosing another player opens his notes; changeHash asks first if there are unsaved edits.
$("#editor-switch").addEventListener("change", (event) => { location.hash = event.target.value; });
$("#investigation-case").addEventListener("click", () => {
    if (!current || dirty || saving || expectedRevision === null) return;
    try {
        const latest = store.list().find((doc) => doc.id === current.id);
        if (!latest || latest.revision !== expectedRevision) throw new Error("This investigation changed or was removed in another tab. Reopen it before continuing.");
        location.href = `/cases?investigation=${encodeURIComponent(current.id)}`;
    } catch (error) { message(saveError, error); }
});
$("#investigation-export").addEventListener("click", () => {
    try {
        const blob = new Blob([store.export()], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "tottenham-investigations-backup.json";
        link.click();
        URL.revokeObjectURL(url);
        $("#library-status").textContent = "Backup download requested. It contains saved investigations, not unsaved edits.";
        libraryError.hidden = true;
    } catch (error) { message(libraryError, error); }
});
$("#investigation-import").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    try {
        if (file.size > 5 * 1024 * 1024) throw new Error("The backup exceeds the 5 MB import limit.");
        const count = await store.import(await file.text());
        renderList();
        $("#library-status").textContent = `Imported ${count} investigations.`;
        libraryError.hidden = true;
    } catch (error) { message(libraryError, error); }
});
window.addEventListener("hashchange", changeHash);
window.addEventListener("beforeunload", (event) => {
    if (dirty || saving) { event.preventDefault(); event.returnValue = ""; }
});
window.addEventListener("storage", (event) => {
    if (event.key === investigationCore.storageKey) {
        try {
            renderList();
            if (current && expectedRevision !== null) {
                const latest = store.list().find((doc) => doc.id === current.id);
                if (!latest || latest.revision !== expectedRevision) message(saveError, "This investigation changed in another tab. Your current edits will not overwrite it; copy them before reopening.");
            }
        } catch (error) { message(libraryError, error); }
    }
});

