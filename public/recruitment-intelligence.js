"use strict";

const $ = (selector) => document.querySelector(selector);
const casesCore = globalThis.RecruitmentCasesCore;
const investigationCore = globalThis.InvestigationCore;
const catalogue = globalThis.ScoutingCatalogue;
const searchState = globalThis.ScoutingSearchState;
// Any web address works (local or deployed); notes are saved in this site's browser storage.
const local = ["http:", "https:"].includes(location.protocol);
let store = null, investigationStore = null, current = null, expectedToken = null;
let dirty = false, saving = false, generation = 0;
let incomingId = new URLSearchParams(location.search).get("investigation");

// Plain-English labels for the stored status values. The values themselves stay the same
// so existing cases and backups keep working.
const CASE_STATUS_LABELS = {
    "Research": "Still researching", "Open": "Actively searching", "On hold": "On hold",
    "Closed": "Decision made", "Archived": "Archived",
};
const PLAYER_STATUS_LABELS = {
    "Identified": "Just added", "Under investigation": "Looking into him", "Video review pending": "Needs watching on video",
    "Further assessment needed": "Needs more research", "Recommended": "Recommended", "Ruled out": "Ruled out",
};
const playerLabel = (source) => `${source.name} · ${source.team} · ${source.season}`;

// A case's progress at a glance: one block per player, in status order, grey while he's
// still being looked at, green once recommended, red once ruled out.
function statusStrip(candidates) {
    if (!candidates.length) return "";
    const order = casesCore.candidateStatuses;
    const sorted = [...candidates].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status));
    const counts = order.map((status) => [status, candidates.filter((entry) => entry.status === status).length]).filter(([, n]) => n);
    const tone = (status) => status === "Recommended" ? "good" : status === "Ruled out" ? "poor" : "open";
    return `<span class="status-strip" role="img" aria-label="${escapeHtml(counts.map(([status, n]) => `${n} ${PLAYER_STATUS_LABELS[status] || status}`).join(", "))}">${sorted.map((entry) =>
        `<span class="status-block status-${tone(entry.status)}" title="${escapeHtml(PLAYER_STATUS_LABELS[entry.status] || entry.status)}"></span>`).join("")}</span>`;
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[character]);
}

function message(element, error) {
    element.textContent = error instanceof Error ? error.message : String(error);
    element.hidden = false;
}

function markDirty() {
    dirty = true;
    generation++;
    $("#save-status").textContent = "Unsaved changes.";
}

function canLeave() {
    return !saving && (!dirty || confirm("Discard unsaved case changes?"));
}

function investigations() {
    try {
        const result = investigationStore.list();
        $("#candidate-error").hidden = true;
        return result;
    } catch (error) {
        message($("#candidate-error"), `Your shortlist could not be read: ${error.message}`);
        return null;
    }
}

function renderList() {
    const search = $("#case-search").value.trim().toLocaleLowerCase();
    const status = $("#case-filter").value;
    const priority = $("#case-priority-filter").value;
    const priorityOrder = { High: 3, Medium: 2, Low: 1, "": 0 };
    const entries = store.list().filter((doc) =>
        (!status || doc.status === status) && (!priority || doc.priority === priority) &&
        [doc.title, doc.position, doc.description, doc.questions].join(" ").toLocaleLowerCase().includes(search)
    );
    entries.sort((a, b) => $("#case-sort").value === "title" ? a.title.localeCompare(b.title) :
        $("#case-sort").value === "priority" ? priorityOrder[b.priority] - priorityOrder[a.priority] || a.title.localeCompare(b.title) :
            b.updatedAt.localeCompare(a.updatedAt));
    const totalCases = store.list().length;
    // The search, filter and backup tools only make sense once there are cases.
    $("#case-tools").hidden = totalCases === 0;
    $("#case-list").innerHTML = entries.length ? entries.map((doc) => `<article class="investigation-record">
        <div><strong>${escapeHtml(doc.title)}</strong><p>${escapeHtml(doc.position || "Position not set")} · ${escapeHtml(CASE_STATUS_LABELS[doc.status] || doc.status)} · Urgency: ${escapeHtml(doc.priority || "not set")}</p>
        <p>${doc.candidates.length} ${doc.candidates.length === 1 ? "player" : "players"} · ${doc.searchCriteria ? "search attached" : "no search yet"} · Last edited ${escapeHtml(doc.updatedAt.slice(0, 10))}${doc.report && doc.report.completedAt ? ` · <a href="/reports#${escapeHtml(doc.id)}">Report filed</a>` : ""}</p>
        ${statusStrip(doc.candidates)}</div>
        <button class="button button-secondary" type="button" data-open-case="${escapeHtml(doc.id)}">Open case</button></article>`).join("") :
        totalCases ? "<p class=\"empty-note\">No cases match these filters.</p>"
            : "<p class=\"empty-note\">You don't have any cases yet. Click “Start a new case” above, or start one from a gap in the squad review.</p>";
    $("#library-status").textContent = totalCases ? `${entries.length} of ${totalCases} ${totalCases === 1 ? "case" : "cases"} shown.` : "";
}

function renderAssessment() {
    const evidence = current.assessment;
    $("#legacy-assessment").hidden = !evidence;
    $("#assessment-saved").innerHTML = evidence ? `<article class="investigation-entry">
        <strong>${escapeHtml(evidence.title)}</strong>
        <p class="chart-caption">Source: squad assessment · ${escapeHtml(evidence.sourceWindow)} · Captured ${escapeHtml(evidence.capturedAt)}</p>
        <p><strong>Limitations and conditions:</strong> ${escapeHtml(evidence.limitations)}</p>
        ${evidence.excerpts.map((item) => `<p><strong>${escapeHtml(item.heading)}:</strong> ${escapeHtml(item.text)}</p>`).join("")}
        <button class="button button-secondary" id="assessment-remove" type="button">Remove saved evidence</button></article>` : "";
}

function renderCaseSearch() {
    const criteria = current.searchCriteria;
    $("#case-unsupported").value = current.unsupportedCriteria || "";
    $("#case-search-open").disabled = !criteria;
    $("#case-search-preview").innerHTML = criteria
        ? `<p class="chart-caption">Search attached to this case:</p><ul>${searchState.describe(criteria).map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul><p class="chart-caption">“Re-open this case's search” loads these settings back into Player discovery.</p>`
        : "<p class=\"empty-note\">No search attached yet. Follow the three steps above.</p>";
}

function renderCandidates() {
    const docs = investigations();
    const select = $("#candidate-choice");
    select.innerHTML = "";
    const linked = new Set(current.candidates.map((entry) => entry.investigationId));
    const available = docs ? docs.filter((item) => !linked.has(item.id)).sort((a, b) => a.source.name.localeCompare(b.source.name)) : [];
    select.add(new Option(docs === null ? "Shortlist unavailable" : !docs.length ? "Your shortlist is empty" :
        !available.length ? "Every shortlisted player is already in this case" : "Choose a shortlisted player", ""));
    for (const doc of available) select.add(new Option(playerLabel(doc.source), doc.id));
    $("#candidate-add").disabled = !docs || select.options.length === 1;
    const rows = casesCore.shortlist(current.candidates, docs || []);
    $("#candidate-list").innerHTML = rows.length ? rows.map(({ candidate, investigation, duplicateSource }, index) => {
        const source = investigation?.source;
        const summary = source ? `${playerLabel(source)} · ${source.league}` :
            docs === null ? "Shortlist unavailable; this player is still linked." : "This player is no longer on your shortlist. Restore your shortlist backup to see him again.";
        return `<article class="investigation-entry" data-candidate="${escapeHtml(candidate.investigationId)}">
            <strong>${escapeHtml(summary)}</strong>
            ${duplicateSource ? '<p class="notice notice-warm">This exact player-season is in the case twice.</p>' : ""}
            <div class="investigation-grid"><label>Status in this case<select data-field="status">${casesCore.candidateStatuses.map((status) => `<option value="${escapeHtml(status)}"${status === candidate.status ? " selected" : ""}>${escapeHtml(PLAYER_STATUS_LABELS[status] || status)}</option>`).join("")}</select></label>
            <label>Notes for this case<textarea data-field="notes" rows="2" placeholder="Why he fits, what worries you">${escapeHtml(candidate.notes)}</textarea></label></div>
            <div class="investigation-actions"><button class="button button-secondary" type="button" data-move="up"${index === 0 ? " disabled" : ""}>Move up</button>
            <button class="button button-secondary" type="button" data-move="down"${index === rows.length - 1 ? " disabled" : ""}>Move down</button>
            <button class="button button-secondary" type="button" data-remove-candidate>Remove from case</button>
            ${investigation ? `<a class="button button-secondary" href="/investigations#${escapeHtml(candidate.investigationId)}" target="_blank" rel="noopener noreferrer">Open his notes ↗</a>` : ""}</div></article>`;
    }).join("") : "<p class=\"empty-note\">No players added yet. Choose one from your shortlist above.</p>";
    renderReport(); // the recommendation list follows the case's players
}

function renderIncoming() {
    const panel = $("#incoming-investigation");
    panel.hidden = incomingId === null;
    if (incomingId === null) return;
    const add = $("#incoming-add");
    add.disabled = true;
    $("#incoming-error").hidden = true;
    $("#incoming-context").textContent = "";
    $("#incoming-status").textContent = "";
    try {
        if (!investigationStore) throw new Error("Your shortlist is unavailable in this browser.");
        const doc = investigationStore.list().find((item) => item.id === incomingId);
        if (!doc) throw new Error("This player was not found on your shortlist in this browser. Shortlist him again in Player discovery, or restore your shortlist backup.");
        $("#incoming-context").textContent = `${doc.source.name} · ${doc.source.team} · ${doc.source.league} · ${doc.source.season} · ${doc.source.source}`;
        const linked = current && current.candidates.some((entry) => entry.investigationId === doc.id);
        $("#incoming-status").textContent = !current ? "Start a new case or open one below to add him." : linked ? "He is already in the open case." : "Ready: click “Add to open case”.";
        add.disabled = !current || linked || saving;
    } catch (error) { message($("#incoming-error"), error); }
}

// The one-line summaries shown on the folded step 1 and step 2, so you can see what's in
// them without opening them.
function renderStepSummaries() {
    $("#step-details-summary").textContent = [current.position || "Position not set",
        `Urgency: ${current.priority || "not set"}`, CASE_STATUS_LABELS[current.status] || current.status].join(" · ");
    $("#step-search-summary").textContent = current.searchCriteria
        ? `Search attached${current.unsupportedCriteria.trim() ? " · extra notes" : ""}` : "No search attached yet";
}

// Step 4: the written-up findings. The recommendation is one of this case's players, or none.
const REPORT_INPUTS = [["#report-summary", "summary"], ["#report-recommendation", "recommendation"],
    ["#report-why", "why"], ["#report-risks", "risks"], ["#report-next", "nextSteps"]];

function renderReport() {
    const report = current.report || casesCore.emptyReport();
    const select = $("#report-recommendation");
    select.innerHTML = "";
    select.add(new Option("Not decided yet", ""));
    select.add(new Option("No signing for now", "none"));
    for (const { candidate, investigation } of casesCore.shortlist(current.candidates, investigations() || [])) {
        select.add(new Option(investigation ? `Sign ${playerLabel(investigation.source)}` : "Sign a player no longer on your shortlist", candidate.investigationId));
    }
    if (report.recommendation && ![...select.options].some((option) => option.value === report.recommendation)) {
        select.add(new Option("A player no longer in this case", report.recommendation));
    }
    for (const [selector, key] of REPORT_INPUTS) $(selector).value = report[key];
    const filed = !!report.completedAt;
    $("#report-complete").textContent = filed ? "Update filed report" : "Complete case and file report";
    $("#report-reopen").hidden = !filed;
    $("#report-status").innerHTML = filed
        ? `Filed ${escapeHtml(report.completedAt.slice(0, 10))}. <a href="/reports#${escapeHtml(current.id)}">See it in Reports</a>` : "";
}

function renderEditor() {
    $("#case-editor").hidden = !current;
    renderIncoming();
    if (!current) return;
    for (const [selector, key] of [
        ["#case-title", "title"], ["#case-position", "position"], ["#case-role", "role"],
        ["#case-description", "description"], ["#case-priority", "priority"], ["#case-status", "status"],
        ["#case-conditions", "conditions"], ["#case-uncertainties", "uncertainties"], ["#case-questions", "questions"],
    ]) $(selector).value = current[key];
    if (current.role && ![...$("#case-role").options].some((option) => option.value === current.role)) {
        $("#case-role").add(new Option(`${current.role} (not available)`, current.role));
        $("#case-role").value = current.role;
    }
    $("#editor-heading").textContent = current.title || "New case";
    $("#case-delete").textContent = expectedToken === null ? "Discard new case" : "Delete case";
    $("#case-search-error").hidden = true;
    renderAssessment();
    renderCaseSearch();
    renderCandidates();
    renderStepSummaries();
}

function openCase(doc) {
    current = doc;
    expectedToken = doc ? (doc.revision ? doc.token : null) : null;
    dirty = !!doc && expectedToken === null;
    generation = 0;
    $("#save-error").hidden = true;
    $("#save-status").textContent = dirty ? "New case; not saved yet." : doc ? `Saved ${doc.updatedAt}.` : "";
    // A new case opens on steps 1 and 2; a saved one opens with them folded, on its players.
    $("#step-details").open = dirty;
    $("#step-search").open = dirty;
    renderEditor();
}

async function saveCase() {
    if (!current || saving) return;
    saving = true;
    $("#case-save").disabled = true;
    renderIncoming();
    const snapshot = JSON.parse(JSON.stringify(current));
    const startGeneration = generation;
    try {
        const saved = await store.save(snapshot, expectedToken, new Date().toISOString());
        current.revision = saved.revision;
        current.token = saved.token;
        current.updatedAt = saved.updatedAt;
        expectedToken = saved.token;
        dirty = generation !== startGeneration;
        $("#save-status").textContent = dirty ? "An earlier version was saved; newer edits are unsaved." : `Saved ${saved.updatedAt} in this browser.`;
        $("#case-delete").textContent = "Delete case";
        $("#save-error").hidden = true;
        renderList();
    } catch (error) {
        message($("#save-error"), error);
        $("#save-status").textContent = "Not saved. Your edits remain on this page.";
    } finally {
        saving = false;
        $("#case-save").disabled = false;
        renderIncoming();
    }
}

if (local) {
    try {
        store = casesCore.createStore(localStorage, navigator.locks, () => crypto.randomUUID());
        investigationStore = investigationCore.createStore(localStorage, navigator.locks);
        for (const status of casesCore.caseStatuses) {
            $("#case-status").add(new Option(CASE_STATUS_LABELS[status] || status, status));
            $("#case-filter").add(new Option(CASE_STATUS_LABELS[status] || status, status));
        }
        for (const role of catalogue.roles) $("#case-role").add(new Option(role.label, role.id));
        renderList();
        renderIncoming();
        // A link from the Reports page (/cases?open=<case id>) opens that case straight away.
        const openId = new URLSearchParams(location.search).get("open");
        const linked = openId && store.list().find((doc) => doc.id === openId);
        if (linked) {
            openCase(linked);
            if ($("#case-editor").scrollIntoView) $("#case-editor").scrollIntoView({ block: "start" });
        }
    } catch (error) {
        message($("#library-error"), error);
        $("#case-new").disabled = true;
        $("#case-export").disabled = true;
        $("#case-import").disabled = true;
        renderIncoming();
    }
} else {
    message($("#library-error"), "Recruitment cases are available only on a local HTTP origin.");
    $("#case-new").disabled = true;
    $("#case-export").disabled = true;
    $("#case-import").disabled = true;
    renderIncoming();
}

$("#incoming-add").addEventListener("click", () => {
    if (!current || saving || incomingId === null) return;
    const docs = investigations();
    if (!docs || !docs.some((doc) => doc.id === incomingId)) {
        message($("#incoming-error"), "This player is no longer on your shortlist. Shortlist him again before adding him.");
        return;
    }
    if (current.candidates.some((entry) => entry.investigationId === incomingId)) {
        renderIncoming();
        return;
    }
    current.candidates.push({ investigationId: incomingId, status: "Identified", notes: "" });
    markDirty();
    renderCandidates();
    renderIncoming();
    $("#incoming-status").textContent = "Added to the open case. Save the case to keep this link.";
});
$("#incoming-dismiss").addEventListener("click", () => {
    const url = new URL(location.href);
    url.searchParams.delete("investigation");
    history.replaceState(null, "", url);
    incomingId = null;
    renderIncoming();
});
for (const selector of ["#case-search", "#case-filter", "#case-priority-filter", "#case-sort"]) {
    $(selector).addEventListener(selector === "#case-search" ? "input" : "change", () => {
        try { renderList(); $("#library-error").hidden = true; } catch (error) { message($("#library-error"), error); }
    });
}
$("#case-new").addEventListener("click", () => {
    if (canLeave()) openCase(casesCore.create(crypto.randomUUID(), new Date().toISOString()));
});
$("#case-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-open-case]");
    if (!button || !canLeave()) return;
    try {
        const doc = store.list().find((entry) => entry.id === button.dataset.openCase);
        if (!doc) throw new Error("This case is no longer available.");
        openCase(doc);
        // Jump to the case itself, past the introduction and the list of cases.
        if ($("#case-editor").scrollIntoView) $("#case-editor").scrollIntoView({ block: "start" });
    } catch (error) { message($("#library-error"), error); }
});
for (const [selector, key] of [
    ["#case-title", "title"], ["#case-position", "position"], ["#case-role", "role"],
    ["#case-description", "description"], ["#case-priority", "priority"], ["#case-status", "status"],
    ["#case-conditions", "conditions"], ["#case-uncertainties", "uncertainties"], ["#case-questions", "questions"],
]) {
    $(selector).addEventListener($(selector).tagName === "SELECT" ? "change" : "input", (event) => {
        if (!current) return;
        current[key] = event.target.value;
        if (key === "title") $("#editor-heading").textContent = current.title || "New case";
        markDirty();
        renderStepSummaries();
    });
}
for (const [selector, key] of REPORT_INPUTS) {
    $(selector).addEventListener($(selector).tagName === "SELECT" ? "change" : "input", (event) => {
        if (!current) return;
        current.report = current.report || casesCore.emptyReport();
        current.report[key] = event.target.value;
        markDirty();
    });
}
$("#report-complete").addEventListener("click", async () => {
    if (!current || saving) return;
    const report = current.report = current.report || casesCore.emptyReport();
    if (!report.summary.trim()) {
        message($("#save-error"), "Write a summary of findings before filing the report.");
        return;
    }
    // Keep the date it was first filed; updating a filed report doesn't change it.
    report.completedAt = report.completedAt || new Date().toISOString();
    current.status = "Closed";
    $("#case-status").value = "Closed";
    markDirty();
    await saveCase();
    renderReport();
    renderStepSummaries();
});
$("#report-reopen").addEventListener("click", () => {
    if (!current || !current.report) return;
    current.report.completedAt = "";
    current.status = "Research";
    $("#case-status").value = "Research";
    markDirty();
    renderReport();
    renderStepSummaries();
});
$("#case-close").addEventListener("click", () => { if (canLeave()) openCase(null); });
$("#case-save").addEventListener("click", saveCase);
$("#case-unsupported").addEventListener("input", (event) => {
    if (!current) return;
    current.unsupportedCriteria = event.target.value;
    markDirty();
    renderStepSummaries();
});
$("#case-search-capture").addEventListener("click", () => {
    if (!current) return;
    try {
        const raw = localStorage.getItem(searchState.storageKey);
        if (!raw) throw new Error("No saved Discovery search exists on this origin. Set up a search in Player Discovery first.");
        const criteria = searchState.capture(JSON.parse(raw));
        if (current.searchCriteria && !confirm("Replace this case's captured Discovery criteria?")) return;
        current.searchCriteria = criteria;
        markDirty();
        renderCaseSearch();
        renderStepSummaries();
        $("#case-search-error").hidden = true;
    } catch (error) { message($("#case-search-error"), error); }
});
$("#case-search-open").addEventListener("click", () => {
    if (!current || !current.searchCriteria || saving) return;
    try {
        if (dirty || expectedToken === null) throw new Error("Save the case before opening its Discovery search.");
        searchState.validate(current.searchCriteria);
        if (sessionStorage.getItem(searchState.sessionKey) || sessionStorage.getItem(searchState.handoffKey)) {
            throw new Error("This tab already has a protected or pending case search. Return to Discovery and restore or cancel it first.");
        }
        sessionStorage.setItem(searchState.handoffKey, JSON.stringify({
            version: 1, caseId: current.id, title: current.title,
            criteria: current.searchCriteria, unsupported: current.unsupportedCriteria || "",
        }));
        location.href = "/discovery";
    } catch (error) { message($("#case-search-error"), error); }
});
$("#case-delete").addEventListener("click", async () => {
    if (!current || saving || !confirm(expectedToken === null ? "Discard this unsaved case?" : "Delete this case and its shortlist? Investigations will not be deleted.")) return;
    if (expectedToken === null) { openCase(null); return; }
    saving = true;
    try {
        await store.remove(current.id, expectedToken);
        openCase(null);
        renderList();
        $("#library-status").textContent = "Case deleted. Investigations were not changed.";
    } catch (error) { message($("#save-error"), error); }
    finally { saving = false; }
});
$("#assessment-saved").addEventListener("click", (event) => {
    if (event.target.closest("#assessment-remove") && confirm("Remove the attached assessment evidence from this case?")) {
        current.assessment = null;
        markDirty();
        renderAssessment();
    }
});
$("#candidate-add").addEventListener("click", () => {
    const id = $("#candidate-choice").value;
    const docs = investigations();
    if (!docs || !docs.some((doc) => doc.id === id)) { message($("#candidate-error"), "Choose a player from your shortlist first."); return; }
    if (current.candidates.some((entry) => entry.investigationId === id)) { message($("#candidate-error"), "This investigation is already linked."); return; }
    current.candidates.push({ investigationId: id, status: "Identified", notes: "" });
    markDirty();
    renderCandidates();
    renderIncoming();
});
$("#candidate-list").addEventListener("input", (event) => {
    const entry = event.target.closest("[data-candidate]");
    if (!entry || !event.target.dataset.field) return;
    const candidate = current.candidates.find((item) => item.investigationId === entry.dataset.candidate);
    if (!candidate) return;
    candidate[event.target.dataset.field] = event.target.value;
    markDirty();
});
$("#candidate-list").addEventListener("click", (event) => {
    const entry = event.target.closest("[data-candidate]");
    if (!entry) return;
    const index = current.candidates.findIndex((item) => item.investigationId === entry.dataset.candidate);
    if (index < 0) return;
    const move = event.target.closest("[data-move]");
    if (move) {
        const other = index + (move.dataset.move === "up" ? -1 : 1);
        if (other < 0 || other >= current.candidates.length) return;
        [current.candidates[index], current.candidates[other]] = [current.candidates[other], current.candidates[index]];
    } else if (event.target.closest("[data-remove-candidate]")) current.candidates.splice(index, 1);
    else return;
    markDirty();
    renderCandidates();
    renderIncoming();
});
$("#case-export").addEventListener("click", () => {
    try {
        const url = URL.createObjectURL(new Blob([store.export()], { type: "application/json" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = "tottenham-recruitment-cases-backup.json";
        link.click();
        URL.revokeObjectURL(url);
        $("#library-status").textContent = "Backup downloaded. It doesn't include unsaved edits or your shortlist (back that up from the Shortlist page).";
        $("#library-error").hidden = true;
    } catch (error) { message($("#library-error"), error); }
});
$("#case-import").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    try {
        if (file.size > 5 * 1024 * 1024) throw new Error("The backup exceeds the 5 MB import limit.");
        const count = await store.import(await file.text());
        renderList();
        $("#library-status").textContent = `Restored ${count} cases. If players show as missing, restore your shortlist backup too.`;
        $("#library-error").hidden = true;
    } catch (error) { message($("#library-error"), error); }
});
window.addEventListener("beforeunload", (event) => {
    if (dirty || saving) { event.preventDefault(); event.returnValue = ""; }
});
window.addEventListener("storage", (event) => {
    if (event.key === casesCore.storageKey) {
        try {
            renderList();
            if (current && expectedToken !== null) {
                const latest = store.list().find((doc) => doc.id === current.id);
                if (!latest || latest.token !== expectedToken) message($("#save-error"), "This case changed in another tab. Your edits will not overwrite it; copy them before reopening.");
            }
        } catch (error) { message($("#library-error"), error); }
    }
    if (event.key === investigationCore.storageKey && current) renderCandidates();
    if (event.key === investigationCore.storageKey) renderIncoming();
});

// Squad-review handoff: /cases?need=LB opens a new, unsaved case filled in from what the
// data flags at that position. Nothing is saved until you click Save.
async function startCaseFromSquadNeed() {
    try {
        const key = new URLSearchParams(location.search).get("need");
        if (!key || !/^[A-Z]{1,3}$/.test(key) || !store) return;
        const response = await fetch("/data/squad_needs.json");
        if (!response.ok) return;
        const need = (await response.json()).positions[key];
        if (!need) return;
        const ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"}`;
        const weak = need.stats.map((stat) => `${stat.label.charAt(0).toLowerCase()}${stat.label.slice(1)} (${ordinal(stat.squadPercentile)} percentile)`);
        const doc = casesCore.create(crypto.randomUUID(), new Date().toISOString());
        doc.title = `${need.label}: recruitment brief`;
        doc.position = need.label;
        doc.priority = ["High", "Medium", "Low"].includes(need.need) ? need.need : "";
        doc.description = `From the squad review: ${need.verdict}`;
        doc.conditions = weak.length
            ? `The data says Spurs' players here are weakest in ${weak.join(", ")}. Look for players at the 65th percentile or better in these; Player discovery's squad-need panel for this position applies them for you.`
            : "";
        doc.questions = `How do the candidates look on video? Do they fit what De Zerbi asks of this position (see Tottenham identity)?`;
        openCase(doc);
        $("#save-status").textContent = "New case started from the squad review. Nothing is saved yet: edit anything, then click Save case.";
        $("#case-title").focus();
    } catch {
        // The page works without the handoff.
    }
}
startCaseFromSquadNeed();
