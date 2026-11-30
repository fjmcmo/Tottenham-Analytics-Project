"use strict";

const dataCore = globalThis.ScoutingDataCore;
const catalogue = globalThis.ScoutingCatalogue;
const investigationCore = globalThis.InvestigationCore;
const $ = (selector) => document.querySelector(selector);
// Any web address works (local or deployed); notes are saved in this site's browser storage.
const local = ["http:", "https:"].includes(location.protocol);
const editor = $("#investigation-editor");
const libraryError = $("#library-error");
const saveError = $("#save-error");
const sourceError = $("#source-error");
let store = null, current = null, sourceRow = null, expectedRevision = null;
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
        <p>${escapeHtml(doc.source.team)} · ${escapeHtml(doc.source.league)} · ${escapeHtml(doc.source.season)}</p>
        <p>${escapeHtml(doc.source.source)} · ${escapeHtml(doc.status)} · Updated ${escapeHtml(doc.updatedAt)}</p></div>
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

function renderSource() {
    if (!current) return;
    $("#editor-title").textContent = current.source.name;
    $("#editor-context").textContent = `${current.source.team} · ${current.source.league} · ${current.source.season} · ${current.source.position} · ${current.source.source}`;
    if (!sourceRow) {
        $("#source-details").innerHTML = "";
        $("#statistical-profile").innerHTML = "<p class=\"empty-note\">Statistics are unavailable until the original data file is loaded. Your saved notes are still available.</p>";
        return;
    }
    const value = (item) => item == null ? "Not reported" : String(item);
    const fields = [
        ["Reported age", value(sourceRow.age)], ["Minutes", value(sourceRow.minutes)],
        ["Appearances", value(sourceRow.appearances)], ["Starts", value(sourceRow.starts)],
    ];
    $("#source-details").innerHTML = `<p class="chart-caption">${fields.map(([name, item]) => `${escapeHtml(name)}: ${escapeHtml(item)}`).join(" · ")}${sourceRow.multiClub ? " · Multi-club flag: review transfer scope" : ""}</p>`;
    const reference = JSON.parse(current.source.reference);
    const provenance = `<details><summary>Technical source details</summary><p class="chart-caption">Dataset fingerprint: <code>${escapeHtml(reference[0])}</code> · Source record key: <code>${escapeHtml(reference[2])}</code>. Identity, provider provenance and scope are not established.</p></details>`;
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
    const display = (item) => item == null ? "Not reported" : Number.isInteger(item) ? String(item) : item.toFixed(2);
    const overview = `<div class="investigation-stat-grid">${summary.map(([label, item]) =>
        `<div class="investigation-stat"><span>${escapeHtml(label)}</span><strong>${escapeHtml(display(item))}</strong></div>`).join("")}</div>
        <p class="chart-caption">${merged ? "Goals, assists and shots are season totals from the fb_ field family. Per-90 figures use the us_ field family and its minutes; they exclude multi-club or unverified club-scope records. Provider and scope are unverified." : "These are source-reported totals for this record; definitions may differ from other datasets."}</p>`;
    if (sourceRow.source === "Merged player seasons") {
        const fields = catalogue.datasets["merged-player-seasons"].fields.filter((field) => field.classification === "performance-candidate");
        const rows = fields.map((field) => {
            const raw = sourceRow.raw[field.field];
            const unit = field.unit ? `${field.unit} (${field.unitStatus})` : "Unverified";
            return `<tr><th scope="row">${escapeHtml(field.label)} <small>(${escapeHtml(field.field)})</small></th><td>${raw == null || !raw.trim() ? "Not reported" : escapeHtml(raw)}</td><td>${escapeHtml(field.category)} · ${escapeHtml(field.sourceFamily)}</td><td>${escapeHtml(unit)}</td><td>Definition: ${escapeHtml(field.definition || "Unverified")} · Provenance: ${escapeHtml(field.sourceProvenance || "Unverified")} · Scope: ${escapeHtml(field.verification.scope)}</td></tr>`;
        }).join("");
        $("#statistical-profile").innerHTML = `${overview}<details><summary>All source-reported performance fields (${fields.length})</summary><div class="table-wrap"><table class="evidence-table"><thead><tr><th>Metric</th><th>Raw value</th><th>Group / family</th><th>Unit</th><th>Verification</th></tr></thead><tbody>${rows}</tbody></table></div></details>${provenance}`;
    } else {
        $("#statistical-profile").innerHTML = `${overview}<p class="chart-caption">No curated catalogue mapping is available for this dataset. Source-reported values are not harmonized.</p>${provenance}`;
    }
    $("#statistical-profile").insertAdjacentHTML("beforeend", `<details><summary>Original source fields</summary><p class="chart-caption">Raw values may include IDs or game-linked fields and are not necessarily performance evidence.</p><div class="table-wrap"><table class="evidence-table"><tbody>${Object.entries(sourceRow.raw).map(([field, value]) => `<tr><th scope="row">${escapeHtml(field)}</th><td>${value.trim() ? escapeHtml(value) : "Not reported"}</td></tr>`).join("")}</tbody></table></div></details>`);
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
}

function renderEditor() {
    editor.hidden = !current;
    updateHandoffButtons();
    if (!current) return;
    $("#investigation-library").open = false;
    $("#assessment-details").open = !!(current.verifiedInformation || current.observations.length || current.tacticalQuestions || current.tacticalInterpretation);
    $("#video-details").open = current.videos.length > 0;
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
    const found = dataset.rows.find((row) => row.reference === current.source.reference);
    if (!found) throw new Error(current.source.season === "2026/27"
        ? "This 2026/27 record has been updated since you saved it (the season data refreshes after every gameweek). Your notes are kept; open the player again from Player discovery to see current numbers."
        : "This dataset does not contain the exact saved source record. No replacement was matched.");
    if (!investigationCore.matchesSource(current.source, found)) throw new Error("The saved source context does not match the exact record. No statistics were displayed; review the backup or saved investigation.");
    sourceRow = found;
    $("#source-status").textContent = "Exact original dataset and source record loaded. Source identity, scope and definitions remain unverified.";
    sourceError.hidden = true;
    renderSource();
}

async function loadAutomatic(version) {
    if (current.source.source !== "Merged player seasons") return;
    try {
        // 2026/27 players live in their own file, which is rebuilt after every gameweek.
        const file = current.source.season === "2026/27" ? "/data/player_seasons_2026_27.csv" : "/data/player_seasons.csv";
        const response = await fetch(file);
        if (!response.ok) throw new Error(`Player data returned HTTP ${response.status}.`);
        await findSource(await response.text(), version);
    } catch (error) {
        if (version !== loadVersion) return;
        sourceRow = null;
        $("#source-status").textContent = "Source record unavailable. Reselect the exact original CSV; personal notes remain available.";
        message(sourceError, error);
        renderSource();
    }
}

function openInvestigation(id) {
    loadVersion++;
    current = null;
    sourceRow = null;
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
        expectedRevision = saved.revision;
        if (handoff && !investigationCore.matchesSource(saved.source, handoff)) throw new Error("The temporary record does not match the saved investigation.");
    } else if (handoff) {
        current = investigationCore.create(handoff, id, new Date().toISOString());
    } else {
        throw new Error("Investigation not found in this browser. Open one from Player Discovery or import a backup.");
    }
    sourceRow = handoff;
    $("#source-reload").open = !sourceRow;
    dirty = !saved;
    generation = 0;
    $("#save-status").textContent = dirty ? "New investigation; not saved yet." : `Saved ${saved.updatedAt}.`;
    $("#source-status").textContent = sourceRow
        ? `Source record passed from the current Discovery session. Identity, scope and definitions remain unverified.${Number.isSafeInteger(sourceRow.possibleDuplicateCount) && sourceRow.possibleDuplicateCount > 0 ? ` ${sourceRow.possibleDuplicateCount} other loaded records had the same name; this does not establish identity.` : ""}`
        : "Source record unavailable. Reselect the exact original CSV; personal notes remain available.";
    renderEditor();
    $("#editor-title").focus();
    if (!sourceRow) loadAutomatic(loadVersion);
}

function changeHash() {
    const next = location.hash.slice(1);
    if (saving || (dirty && !confirm("Discard unsaved investigation changes?"))) {
        history.replaceState(null, "", currentHash ? `#${currentHash}` : location.pathname);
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
for (const [selector, attribute, collection] of [["#observation-list", "observation", "observations"], ["#video-list", "video", "videos"]]) {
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
        $("#source-status").textContent = "Source record unavailable. Personal notes remain available.";
        message(sourceError, error);
        renderSource();
    }
});
$("#investigation-save").addEventListener("click", saveInvestigation);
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
