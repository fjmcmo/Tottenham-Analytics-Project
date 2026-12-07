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

const ordinal = (number) => {
    const rounded = Math.round(number), lastTwo = rounded % 100;
    const suffix = lastTwo >= 11 && lastTwo <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" })[rounded % 10] || "th";
    return `${rounded}${suffix}`;
};
// Colour class for a percentile: the same thresholds as Discovery's profile table.
const tone = (percentile) => percentile >= 60 ? "high" : percentile < 40 ? "low" : "mid";

// Drawn as SVG because the page's security policy blocks inline style="width:…" attributes.
function percentileBar(label, percentile, detail) {
    const width = Math.max(2, Math.round(percentile));
    return `<div class="pct-row"><span class="pct-label">${label}</span>
        <svg class="pct-track" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect class="pct-bg" width="100" height="10" rx="5"></rect><rect class="pct-fill ${tone(percentile)}" width="${width}" height="10" rx="5"></rect><line class="pct-mid" x1="50" x2="50" y1="0" y2="10"></line></svg>
        <span class="pct-value">${detail}</span></div>`;
}

// One stat as a distribution: every player in the comparison group is a faint tick on a
// line from the group's lowest to highest value, and this player is the dot. Lower-is-better
// stats are flipped, so "better" is always to the right. Drawn as SVG with percentage
// positions because the page's security policy blocks inline styles.
function distributionStrip(label, item, value) {
    const lower = item.direction === "lower";
    const min = Math.min(...value.pool, value.value), max = Math.max(...value.pool, value.value);
    const position = (v) => {
        const share = max === min ? 0.5 : (v - min) / (max - min);
        return (100 * (lower ? 1 - share : share)).toFixed(2);
    };
    const ticks = value.pool.map((v) => `<line class="dist-tick" x1="${position(v)}%" x2="${position(v)}%" y1="5" y2="17"></line>`).join("");
    return `<div class="pct-row"><span class="pct-label">${label}</span>
        <svg class="dist-strip" width="100%" height="22" role="img" aria-label="${escapeHtml(item.label)}: ${escapeHtml(value.value.toFixed(2))}, ${ordinal(value.percentile)} percentile of ${value.observed} players">${ticks}<circle class="dist-dot ${tone(value.percentile)}" cx="${position(value.value)}%" cy="11" r="6"></circle></svg>
        <span class="pct-value">${escapeHtml(value.value.toFixed(2))} · <strong>${ordinal(value.percentile)}</strong></span></div>`;
}

// The "type of player" charts. Returns HTML, or a short message when there's nothing to compare against.
function playerTypeHtml() {
    if (sourceRow.source !== "Merged player seasons") return "<p class=\"chart-caption\">Charts need the site's own data files, which have the full set of stats.</p>";
    if (!datasetRows) return "<p class=\"chart-caption\">Loading the players he's compared with…</p>";
    const position = String(sourceRow.position).split(",")[0].trim();
    const model = charts.profile(datasetRows, [sourceRow], position);
    if (model.error) return `<p class="chart-caption">${escapeHtml(model.error)}</p>`;
    const group = model.comparisonGroups[0];
    if (group.size < 10) return `<p class="chart-caption">Only ${group.size} ${escapeHtml(position)} players in ${escapeHtml(group.league)} ${escapeHtml(group.season)} have ${group.minMinutes}+ minutes, too few to rank him fairly.</p>`;
    const summary = charts.typeSummary(model);
    const who = `${escapeHtml(position)} players in ${escapeHtml(group.league)}, ${escapeHtml(group.season)}`;
    const thin = sourceRow.minutes !== null && sourceRow.minutes < group.minMinutes
        ? `<p class="notice notice-warm">He has played ${sourceRow.minutes} minutes, fewer than the ${group.minMinutes} the comparison group needs, so treat these percentiles as rough.</p>` : "";
    const fingerprint = summary.sections.filter((section) => section.average !== null).map((section) =>
        percentileBar(escapeHtml(section.label), section.average, `<strong>${escapeHtml(charts.band(section.average))}</strong>`)).join("");
    const listItem = (item) => `<li><strong>${escapeHtml(item.label)}</strong>: ${escapeHtml(item.value.toFixed(2))}, ${ordinal(item.percentile)} percentile${item.direction === "lower" ? " (lower is better)" : ""}</li>`;
    const standouts = `<div class="type-lists">
        <div><h4>Stands out for</h4>${summary.strengths.length ? `<ul>${summary.strengths.map(listItem).join("")}</ul>` : "<p class=\"chart-caption\">Nothing in the top 25% of his group.</p>"}</div>
        <div><h4>Below average for</h4>${summary.weaknesses.length ? `<ul>${summary.weaknesses.map(listItem).join("")}</ul>` : "<p class=\"chart-caption\">Nothing in the bottom 25% of his group.</p>"}</div></div>`;
    const detail = model.sections.map((section) => `<h4>${escapeHtml(section.label)}</h4>${section.stats.map((item) => {
        const value = item.values[0];
        const label = `${escapeHtml(item.label)}${item.direction === "lower" ? " <small>(lower is better)</small>" : ""}`;
        return value ? distributionStrip(label, item, value)
            : `<div class="pct-row"><span class="pct-label">${label}</span><span class="pct-track empty" aria-hidden="true"></span><span class="pct-value">not recorded</span></div>`;
    }).join("")}`).join("");
    return `${thin}<p class="chart-caption">Ranked against ${group.size} ${who} with ${group.minMinutes}+ minutes. 50 is a typical player; bars past the middle line are better than most.</p>
        <h3>His game at a glance</h3><div class="pct-chart">${fingerprint}</div>
        ${standouts}
        <details class="type-detail" open><summary>Every stat for his position: where he sits in the group</summary><p class="chart-caption">Each faint tick is one player in the comparison group; the dot is him. Further right is better (stats where less is better are flipped).</p><div class="pct-chart">${detail}</div></details>`;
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
    $("#editor-context").innerHTML = crest(current.source.team) + [current.source.team, dataCore.canonicalLeague(current.source.league) || current.source.league, current.source.season, current.source.position].map(escapeHtml).join(" · ");
    if (!sourceRow) {
        $("#source-details").innerHTML = "";
        $("#statistical-profile").innerHTML = "<p class=\"empty-note\">His numbers couldn't be loaded. Your saved notes are still here.</p>";
        renderFilmChecks();
        return;
    }
    const value = (item) => item == null ? "not reported" : String(item);
    $("#source-details").innerHTML = `<p class="chart-caption">Age ${escapeHtml(value(sourceRow.age))} · ${escapeHtml(value(sourceRow.minutes))} minutes · ${escapeHtml(value(sourceRow.appearances))} appearances (${escapeHtml(value(sourceRow.starts))} starts)</p>`;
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
        <p class="chart-caption">Goals, assists and shots are season totals.${sourceRow.multiClub ? " He played for more than one club this season, so per-90 figures aren't shown." : ""}</p>`;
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
