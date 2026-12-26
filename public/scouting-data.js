"use strict";

const core = globalThis.ScoutingDataCore;
const catalogue = globalThis.ScoutingCatalogue;
const searchState = globalThis.ScoutingSearchState;
const roleCore = globalThis.ScoutingRoles;
const resultsCore = globalThis.ScoutingResultsCore;
const charts = globalThis.ScoutingCharts;
// Club crest next to a team name; the tests run without club-crests.js, so fall back to nothing.
const crest = globalThis.crestImg || (() => "");
const fileInput = document.querySelector("#dataset-file");
const fileStatus = document.querySelector("#file-status");
const fileError = document.querySelector("#file-error");
const populationStatus = document.querySelector("#population-status");
const storageError = document.querySelector("#storage-error");
const searchInput = document.querySelector("#data-search");
const sourceInput = document.querySelector("#data-source");
const positionInput = document.querySelector("#data-position");
const leagueInput = document.querySelector("#data-league");
const seasonInput = document.querySelector("#data-season");
const clubInput = document.querySelector("#data-club");
const sourceOptions = document.querySelector("#data-source-options");
const providerOptions = document.querySelector("#data-provider-options");
const minutesInput = document.querySelector("#data-minutes");
const sortInput = document.querySelector("#data-sort");
const tbody = document.querySelector("#data-results");
const empty = document.querySelector("#data-empty");
const count = document.querySelector("#data-count");
const pageText = document.querySelector("#data-page");
const previous = document.querySelector("#data-previous");
const next = document.querySelector("#data-next");
const comparisonStatus = document.querySelector("#data-comparison-status");
const comparisonTable = document.querySelector("#data-comparison-table");
const observations = document.querySelector("#data-observations");
const unavailable = document.querySelector("#data-unavailable");
const sortNote = document.querySelector("#sort-note");
const queryInput = document.querySelector("#data-query");
const queryStatus = document.querySelector("#data-query-status");
const queryError = document.querySelector("#data-query-error");
const columnInput = document.querySelector("#data-column");
const columnOperator = document.querySelector("#data-column-operator");
const columnValue = document.querySelector("#data-column-value");
const columnStatus = document.querySelector("#data-column-status");
const columnError = document.querySelector("#data-column-error");
const roleInput = document.querySelector("#data-role");
const roleAdd = document.querySelector("#data-role-add");
const metricInput = document.querySelector("#data-metric-add");
const metricAdd = document.querySelector("#data-metric-add-button");
const metricContainer = document.querySelector("#data-metrics");
const metricAdvanced = document.querySelector("#data-metrics-advanced");
const metricStatus = document.querySelector("#data-metric-status");
const metricError = document.querySelector("#data-metric-error");
const metricLogic = document.querySelector("#data-metric-logic");
const resultsHead = document.querySelector("#data-head");
const resultsChoice = document.querySelector("#result-column-choice");
const resultsList = document.querySelector("#result-column-list");
const resultError = document.querySelector("#result-column-error");
const pageSize = 25;
const selected = new Map();
const storageKey = "tottenham-player-discovery-v1";
// Any web address works (local or deployed); notes are saved in this site's browser storage.
const local = ["http:", "https:"].includes(location.protocol);
// The shortlist is the saved investigations list, so Investigate adds the player to it.
const shortlistStore = globalThis.InvestigationCore && local ? globalThis.InvestigationCore.createStore(localStorage, navigator.locks) : null;
const catalogueDataset = catalogue.datasets["merged-player-seasons"];
const candidateMetrics = catalogueDataset.fields;
const mergedMetricsByField = new Map(candidateMetrics.map((entry) => [entry.field, entry.id]));
let records = [], filtered = [], loadedFiles = [], currentPage = 0, loadVersion = 0;
let selectedSources = new Set(), selectedProviders = new Set(), nameCounts = new Map();
let thresholdQuery = null;
let columnQuery = null, automaticDatasets = [];
let metricSelections = [];
let storageReady = false;
let protectedSession = null, pendingHandoff = null;
let caseSearchProblem = false;
let lastSavedRaw = null;
let roleStore = null, roleRaw = null, availableRoles = roleCore.list({ version: 1, roles: [] }), libraryPositions = [], customizedRoleIds = new Set();
let librarySelectedPosition = "";
let selectedRoleName = "";
let resultPreferences = resultsCore.initial(), resultRaw = null, resultStorageReady = false;
let resultAvailable = [], metricAvailable = [];
let populationCache = new Map(), dynamicIssues = [];
let confirmedPairs = [], confirmedProfiles = [], pairRaw = null, pairStorageReady = false;
// Has the reader changed the current criteria since the role loaded? Only then does
// switching role ask before replacing them.
let criteriaChanged = false;

// The quick bar copies the options and current choice of the main Position, Role and
// Season dropdowns. Changing it changes the main dropdown, so there is only one search.
const quickPairs = [["#quick-position", "#library-position"], ["#quick-role", "#data-role"], ["#quick-season", "#data-season"]];
function syncQuickBar() {
    for (const [quickId, mainId] of quickPairs) {
        const quick = document.querySelector(quickId), main = document.querySelector(mainId);
        if (quick.innerHTML !== main.innerHTML) quick.innerHTML = main.innerHTML;
        quick.value = main.value;
    }
    document.querySelector("#quick-count").textContent = `${count.textContent} ↓`;
}
const pairStorageKey = "tottenham-discovery-confirmed-pairs-v1";

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[character]);
}

function show(value, decimals = 0) {
    return value == null ? "Not reported" : value.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}
function displayPercentileThreshold(selection, population) {
    const summary = core.percentileSummary(population.values, selection.level, selection.direction);
    const rawPercentile = selection.direction === "higher" ? summary.percentile : 100 - summary.percentile;
    return `${core.percentileLevels[selection.level].label} · top ${summary.topPercent}% target · ${summary.matching} of ${population.observed} observed source records meet this condition · ${summary.percentile}th performance percentile (${rawPercentile}th raw percentile) · ${selection.direction === "higher" ? "≥" : "≤"} ${summary.threshold.toLocaleString(undefined, { maximumSignificantDigits: 6 })} (full precision in exact threshold)`;
}

function describePopulation(population) {
    if (population.error) return population.error;
    return `Population: ${population.source}; ${population.provider}; ${population.league}; ${population.season}; broad ${population.position} proxy; ${population.records} eligible source records, ${population.observed} numeric observations. Distinct people not established.${population.excludedAmbiguous ? ` ${population.excludedAmbiguous} merged rows with multi-club or unverified club scope excluded.` : ""}${population.provisional ? " Provisional: fewer than 30 observations; insufficient for reliable percentile interpretation." : ""}`;
}

function refill(select, values, placeholder, selectedValue = select.value) {
    select.innerHTML = "";
    select.add(new Option(placeholder, ""));
    for (const value of [...new Set(values)].sort()) select.add(new Option(value, value));
    if (selectedValue && ![...select.options].some((option) => option.value === selectedValue)) {
        select.add(new Option(`${selectedValue} (not in loaded data)`, selectedValue));
    }
    select.value = selectedValue;
}

// 2026/27 is in progress, so a full-season 900-minute cutoff would hide almost everyone.
const liveSeason = "2026/27";
const defaultMinutes = (season) => season === liveSeason ? "450" : "900";
const bundledFiles = ["/data/player_seasons.csv", "/data/player_seasons_2026_27.csv"];

// Squad-need stats (from the squad review) are starred and tinted in the results table.
let squadNeedColumns = new Set();
function columnClass(id, active) {
    const classes = [active.includes(id) && "result-active", squadNeedColumns.has(id) && "squad-need-column"].filter(Boolean);
    return classes.length ? ` class="${classes.join(" ")}"` : "";
}

function populationOptions(league = core.topFive, season = liveSeason) {
    const leagues = [[core.topFive, "Five major leagues"], ...["Premier League", "La Liga", "Bundesliga", "Serie A", "Ligue 1"].map((name) => [name, name])];
    const seasons = [[liveSeason, "2026/27 (Premier League, in progress)"], ["2024/25", "2024/25"], ["2025/26", "2025/26"], [core.mergedSeasons, "Merged Average (2024/25 + 2025/26)"]];
    season = core.canonicalSeason(season) || season;
    for (const [select, choices, value, kind] of [[leagueInput, leagues, league, "league"], [seasonInput, seasons, season, "season"]]) {
        select.innerHTML = "";
        for (const [id, label] of choices) select.add(new Option(label, id));
        if (!choices.some(([id]) => id === value)) select.add(new Option(`Saved ${kind}: ${value || "all"} (legacy)`, value));
        select.value = value;
    }
}
populationOptions();
let previousSeason = seasonInput.value;

function refillSources(selectedValue = sourceInput.value) {
    sourceInput.innerHTML = "";
    sourceInput.add(new Option("All sources", ""));
    sourceInput.add(new Option("Choose multiple sources", "__multiple__"));
    for (const source of [...new Set(records.map((row) => row.source))].sort()) sourceInput.add(new Option(source, source));
    if (selectedValue && ![...sourceInput.options].some((option) => option.value === selectedValue)) sourceInput.add(new Option(`${selectedValue} (not in loaded data)`, selectedValue));
    sourceInput.value = selectedValue;
}

function renderSources() {
    const counts = new Map(), reported = new Map();
    for (const row of records) {
        counts.set(row.source, (counts.get(row.source) || 0) + 1);
        const label = reportedProvider(row);
        if (label) reported.set(label, (reported.get(label) || 0) + 1);
    }
    document.querySelector("#data-sources-status").textContent = counts.size
        ? `Loaded source families: ${[...counts].map(([source, count]) => `${source}: ${count.toLocaleString()} records`).join("; ")}.${reported.size ? ` Source-reported labels: ${[...reported].map(([label, count]) => `${label}: ${count.toLocaleString()}`).join("; ")}.` : ""} Underlying providers may be unverified; separate rows, not combined statistics.`
        : "No sources loaded.";
    document.querySelector("#data-source-multiple").hidden = sourceInput.value !== "__multiple__";
    const options = [...new Set([...counts.keys(), ...selectedSources])].sort();
    sourceOptions.innerHTML = options.map((source) => `<label><input type="checkbox" data-source-choice="${escapeHtml(source)}"${selectedSources.has(source) ? " checked" : ""}> ${escapeHtml(source)} (${counts.get(source) || 0} loaded)</label>`).join("");
    const labels = [...new Set([...reported.keys(), ...selectedProviders])].sort();
    providerOptions.innerHTML = labels.length
        ? labels.map((label) => `<label><input type="checkbox" data-provider-choice="${escapeHtml(label)}"${selectedProviders.has(label) ? " checked" : ""}> ${escapeHtml(label)} (${reported.get(label) || 0} loaded)</label>`).join("")
        : "<span>No source-reported provider labels loaded.</span>";
}

const reportedProvider = core.reportedProvider;

function parseConfirmedPairs(raw) {
    if (raw === null) return [];
    const saved = JSON.parse(raw);
    if (!saved || saved.version !== 1 || !Array.isArray(saved.pairs)) throw new Error("Confirmed-pair storage has an invalid format.");
    const used = new Set();
    for (const pair of saved.pairs) {
        if (!pair || !Array.isArray(pair.references) || pair.references.length !== 2 ||
            !Array.isArray(pair.metrics) || !pair.metrics.length || new Set(pair.metrics).size !== pair.metrics.length ||
            pair.metrics.some((metric) => !core.aggregateMetrics.includes(metric))) throw new Error("A confirmed pair is invalid.");
        for (const reference of pair.references) {
            if (typeof reference !== "string" || used.has(reference)) throw new Error("A source record is repeated in confirmed pairs.");
            const parts = JSON.parse(reference);
            if (!Array.isArray(parts) || parts.length !== 3 || !/^[0-9a-f]{64}$/.test(parts[0]) ||
                parts[1] !== "Merged player seasons" || typeof parts[2] !== "string" || !parts[2]) throw new Error("A confirmed source reference is invalid.");
            used.add(reference);
        }
    }
    return saved.pairs;
}

function showPairError(error) {
    const element = document.querySelector("#pair-error");
    element.textContent = `Confirmed profiles: ${error instanceof Error ? error.message : String(error)}`;
    element.hidden = false;
}

try {
    if (local) {
        pairRaw = localStorage.getItem(pairStorageKey);
        confirmedPairs = parseConfirmedPairs(pairRaw);
        pairStorageReady = true;
    }
} catch (error) { showPairError(error); }

function rebuildConfirmedProfiles() {
    const byReference = new Map(records.map((row) => [row.reference, row]));
    confirmedProfiles = [];
    let unavailablePairs = 0;
    for (const pair of confirmedPairs) {
        const members = pair.references.map((reference) => byReference.get(reference));
        if (members.some((row) => !row)) { unavailablePairs++; continue; }
        try { confirmedProfiles.push(core.createConfirmedProfile(members, pair.metrics)); }
        catch (error) { unavailablePairs++; showPairError(error); }
    }
    populationCache = new Map();
    document.querySelector("#pair-status").textContent = `Merged Average uses ${confirmedProfiles.length} user-confirmed two-season profiles${unavailablePairs ? `; ${unavailablePairs} saved pairs need their original records or review` : ""}. Unconfirmed records and unsupported metrics are not included. Confirmation is not independently verified.`;
    document.querySelector("#pair-list").innerHTML = confirmedPairs.map((pair, index) => {
        const members = pair.references.map((reference) => byReference.get(reference));
        const label = members.every(Boolean) ? members.map((row) => `${row.name} · ${row.team} · ${row.season}`).join(" / ") : "Original records unavailable";
        return `<div class="result-column-item"><span>${escapeHtml(label)} — ${escapeHtml(pair.metrics.join(", "))}</span><button class="button button-secondary" type="button" data-pair-remove="${index}">Remove confirmation</button></div>`;
    }).join("");
}

function renderPairChoices() {
    for (const [suffix, season] of [["first", "2024/25"], ["second", "2025/26"]]) {
        const input = document.querySelector(`#pair-search-${suffix}`), select = document.querySelector(`#pair-${suffix}`);
        const selected = select.value, term = input.value.trim().toLocaleLowerCase();
        select.innerHTML = "";
        select.add(new Option(term ? "Choose an original record" : "Search to choose a record", ""));
        if (term) {
            const matches = records.filter((row) => row.source === "Merged player seasons" && row.raw.multi_club === "False" &&
                core.canonicalSeason(row.season) === season && `${row.name} ${row.team}`.toLocaleLowerCase().includes(term));
            for (const row of matches.slice(0, 100)) select.add(new Option(`${row.name} · ${row.team} · ${row.league} · ${row.season}`, String(row.id)));
            if (matches.length > 100) select.add(new Option("More than 100 matches; refine the search", ""));
        }
        select.value = selected;
    }
}

async function writeConfirmedPairs(next) {
    if (!pairStorageReady) throw new Error("Pair storage is unavailable or invalid; existing data was not overwritten.");
    if (!navigator.locks || typeof navigator.locks.request !== "function") throw new Error("Web Locks are required to save confirmed pairs safely.");
    await navigator.locks.request(pairStorageKey, () => {
        if (localStorage.getItem(pairStorageKey) !== pairRaw) throw new Error("Confirmed pairs changed in another tab. Reload before saving.");
        const raw = JSON.stringify({ version: 1, pairs: next });
        const parsed = parseConfirmedPairs(raw);
        localStorage.setItem(pairStorageKey, raw);
        pairRaw = raw;
        confirmedPairs = parsed;
    });
    document.querySelector("#pair-error").hidden = true;
    rebuildConfirmedProfiles();
    renderMetricSelections();
    currentPage = 0;
    renderResults();
}

for (const suffix of ["first", "second"]) document.querySelector(`#pair-search-${suffix}`).addEventListener("input", renderPairChoices);
document.querySelector("#pair-save").addEventListener("click", async () => {
    try {
        if (!document.querySelector("#pair-confirm").checked) throw new Error("Confirm the identity and measurement scope before saving.");
        const selectedIds = ["first", "second"].map((suffix) => document.querySelector(`#pair-${suffix}`).value);
        if (selectedIds.some((id) => !id)) throw new Error("Choose one original record for each season.");
        const members = selectedIds.map((id) => records[Number(id)]);
        if (members.some((row) => !row)) throw new Error("A selected original record is unavailable.");
        const metrics = core.aggregateMetrics.filter((metric) => document.querySelector(`#pair-${metric}`).checked);
        core.createConfirmedProfile(members, metrics);
        const references = members.map((row) => row.reference);
        if (confirmedPairs.some((pair) => pair.references.some((reference) => references.includes(reference)))) throw new Error("One of these records already belongs to a confirmed pair.");
        await writeConfirmedPairs([...confirmedPairs, { references, metrics }]);
        document.querySelector("#pair-confirm").checked = false;
    } catch (error) { showPairError(error); }
});
document.querySelector("#pair-list").addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-pair-remove]");
    if (!button) return;
    try {
        const index = Number(button.dataset.pairRemove);
        if (!Number.isInteger(index) || !confirmedPairs[index]) throw new Error("Confirmed pair not found.");
        if (!confirm("Remove this confirmed pair? The original records are not changed.")) return;
        await writeConfirmedPairs(confirmedPairs.filter((_, item) => item !== index));
    } catch (error) { showPairError(error); }
});

function selectedSourceFilter() {
    return sourceInput.value === "__multiple__" ? [...selectedSources] : sourceInput.value ? [sourceInput.value] : null;
}

function possibleDuplicates(row) {
    return Math.max(0, (nameCounts.get(row.name.trim().toLocaleLowerCase()) || 0) - 1);
}

function showStorageError(message) {
    storageError.textContent = message;
    storageError.hidden = false;
}

function showResultError(error) {
    resultError.textContent = `Result preferences could not be saved or restored: ${error.message}`;
    resultError.hidden = false;
}

try {
    if (local) {
        resultRaw = localStorage.getItem(resultsCore.storageKey);
        resultPreferences = resultsCore.parse(resultRaw);
        resultStorageReady = true;
    }
} catch (error) { showResultError(error); }

function saveResultPreferences() {
    if (!resultStorageReady) {
        showResultError(new Error("Storage is unavailable or invalid; reset preferences explicitly to replace them."));
        return;
    }
    try {
        if (localStorage.getItem(resultsCore.storageKey) !== resultRaw) throw new Error("Preferences changed in another tab. Reload before saving.");
        const raw = JSON.stringify(resultPreferences);
        resultsCore.parse(raw);
        localStorage.setItem(resultsCore.storageKey, raw);
        resultRaw = raw;
        resultError.hidden = true;
    } catch (error) { showResultError(error); }
}

function refreshResultChoices() {
    resultAvailable = resultsCore.available(records);
    refreshMetricAvailability();
    resultsChoice.innerHTML = "";
    resultsChoice.add(new Option("Choose a column", ""));
    const choices = resultAvailable.map((id) => resultsCore.describe(id)).sort((a, b) => a.label.localeCompare(b.label));
    for (const choice of choices) resultsChoice.add(new Option(choice.label, choice.id));
    renderLibrary();
}

function refreshMetricAvailability() {
    metricAvailable = selectedProviders.size
        ? resultsCore.available(records.filter((row) => selectedProviders.has(reportedProvider(row))))
        : resultAvailable;
}

function renderResultControls(active, columns) {
    const available = new Set(resultAvailable);
    resultsList.innerHTML = columns.map((id, index) => {
        const info = resultsCore.describe(id), applied = active.includes(id);
        const availableText = available.has(id) || id.startsWith("advanced:") ? "" : " · unavailable in loaded datasets";
        return `<div class="result-column-item"><span>${escapeHtml(info.label)}${applied ? " · active search condition" : ""}${escapeHtml(availableText)}</span>
            <button type="button" class="button button-secondary" data-result-action="up" data-result-id="${escapeHtml(id)}"${index === 0 ? " disabled" : ""} aria-label="Move ${escapeHtml(info.label)} left">←</button>
            <button type="button" class="button button-secondary" data-result-action="down" data-result-id="${escapeHtml(id)}"${index === columns.length - 1 ? " disabled" : ""} aria-label="Move ${escapeHtml(info.label)} right">→</button>
            <button type="button" class="button button-secondary" data-result-action="remove" data-result-id="${escapeHtml(id)}" aria-label="Remove ${escapeHtml(info.label)}">Remove</button></div>`;
    }).join("");
    document.querySelector("#result-column-status").textContent = `${columns.length} statistical columns displayed. Active search columns are marked in the table.`;
}

// Everyone in a comparison is measured on the first player's broad position.
function chartPosition(subjects) {
    return subjects.length ? subjects[0].position.split(",")[0].trim() : "";
}

// "the Premier League" but "La Liga", "Serie A", "Ligue 1", "the Bundesliga".
const withArticle = (league) => ["Premier League", "Bundesliga"].includes(league) ? `the ${league}` : league;

function comparisonChart(subjects, missingCount) {
    if (missingCount) return "<h3>Player profile</h3><p class=\"chart-caption\">Some compared players come from a file that isn't loaded. Remove them or reload the file.</p>";
    if (!subjects.length) return "<h3>Player profile</h3><p class=\"chart-caption\">Click Compare on a player to see his full profile, then search below to add up to two more.</p>";
    const model = charts.profile(records, subjects, chartPosition(subjects));
    if (model.error) return `<h3>Player profile</h3><p class="chart-caption">${escapeHtml(model.error)}</p>`;
    const stats = model.sections.flatMap((section) => section.stats.map((item) => ({ ...item, section: section.label })));
    // The radar can only draw stats every player has; the table below shows all of them.
    const visible = stats.filter((item) => item.values.every(Boolean));
    const colors = ["#005ea8", "#c23b22", "#7045a4"];
    const legend = subjects.map((row, i) => {
        const group = model.comparisonGroups[i];
        return `<li><span class="radar-key radar-key-${i}"></span><strong>${escapeHtml(row.name)}</strong> · ${crest(row.team)}${escapeHtml(row.team)} · ${escapeHtml(row.season)}<br><small>Ranked against ${group.size} ${escapeHtml(model.position)} players in ${escapeHtml(withArticle(group.league || row.league))}, ${escapeHtml(group.season || row.season)}, with ${group.minMinutes}+ minutes.</small></li>`;
    }).join("");
    const cell = (value) => value
        ? `${escapeHtml(show(value.value, 2))} <span class="profile-pct${value.percentile >= 60 ? " high" : value.percentile < 40 ? " low" : ""}">${Math.round(value.percentile)}</span>`
        : "<span class=\"chart-caption\">n/a</span>";
    const table = `<div class="table-wrap"><table class="evidence-table profile-table"><thead><tr><th scope="col">Stat</th>${subjects.map((row) => `<th scope="col">${escapeHtml(row.name)}<br><small>${crest(row.team)}${escapeHtml(row.team)}, ${escapeHtml(row.season)}</small></th>`).join("")}</tr></thead><tbody>${model.sections.map((section) =>
        `<tr class="profile-section"><th scope="rowgroup" colspan="${subjects.length + 1}">${escapeHtml(section.label)}</th></tr>${section.stats.map((item) =>
            `<tr><th scope="row">${escapeHtml(item.label)}${item.direction === "lower" ? " <small>(lower is better)</small>" : ""}</th>${item.values.map((value) => `<td>${cell(value)}</td>`).join("")}</tr>`).join("")}`).join("")}</tbody></table></div>`;
    const caption = `<p class="chart-caption">Every aspect of the ${escapeHtml(model.position)} role, grouped. Numbers are per-90 values and percentiles (50 = typical). Each player is ranked within his own league and season, so players from different seasons or leagues can be compared without mixing data providers. n/a means the source doesn't record that stat for him.</p>`;
    if (visible.length < 3) return `<h3>Player profile</h3>${caption}<ul class="radar-legend">${legend}</ul>${table}`;
    const point = (index, radius) => {
        const angle = -Math.PI / 2 + 2 * Math.PI * index / visible.length;
        return [200 + radius * Math.cos(angle), 200 + radius * Math.sin(angle)];
    };
    const coord = (xy) => xy.map((number) => number.toFixed(1)).join(",");
    const rings = [40, 80, 120, 160].map((radius) => `<polygon points="${visible.map((_, i) => coord(point(i, radius))).join(" ")}" class="radar-grid"></polygon>`).join("");
    const axes = visible.map((_, i) => {
        const [x, y] = point(i, 160), [lx, ly] = point(i, 180);
        return `<line x1="200" y1="200" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" class="radar-grid"></line><text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" dominant-baseline="middle">${i + 1}</text>`;
    }).join("");
    const polygons = subjects.map((_, subject) => `<polygon points="${visible.map((item, i) => coord(point(i, 160 * item.values[subject].percentile / 100))).join(" ")}" fill="${colors[subject]}" fill-opacity="0.14" stroke="${colors[subject]}" stroke-width="2.5" ${subject === 1 ? 'stroke-dasharray="6 3"' : subject === 2 ? 'stroke-dasharray="2 3"' : ""}></polygon>`).join("");
    return `<h3>Player profile</h3>${caption}<div class="radar-layout"><svg class="radar-chart" viewBox="0 0 400 400" role="img" aria-label="Percentile radar for the compared players; every value is also in the table below">${rings}${axes}${polygons}</svg><div><ul class="radar-legend">${legend}</ul><ol>${visible.map((item) => `<li>${escapeHtml(item.label)}${item.direction === "lower" ? " (lower is better)" : ""} <small>· ${escapeHtml(item.section)}</small></li>`).join("")}</ol></div></div>${table}`;
}

function renderCharts() {
    const comparison = document.querySelector("#comparison-chart");
    if (comparison) {
        const byReference = new Map(records.map((item) => [item.reference, item]));
        const subjects = [...selected.values()].map((item) => byReference.get(item.reference)).filter(Boolean);
        comparison.innerHTML = comparisonChart(subjects, selected.size - subjects.length);
    }
    renderScatter();
}

// Scatter of the current results on two of the role's stats. The top results (by the
// current sort, fit score by default) are navy and the top 5 are named; everyone else is
// grey context. The results table below has every value, so nothing depends on hovering.
let lastFit = new Map();
const SCATTER = { width: 1000, height: 520, left: 64, right: 28, top: 24, bottom: 56, highlight: 10, labelled: 5 };

// Round tick steps (1, 2 or 5 x 10^n) so axis labels are clean numbers.
function niceTicks(min, max, count = 5) {
    const raw = (max - min) / count || 1;
    const power = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= raw);
    const ticks = [];
    for (let t = Math.ceil(min / step) * step; t <= max + step / 1e6; t += step) ticks.push(Number(t.toFixed(10)));
    return ticks;
}

function median(values) {
    const sorted = [...values].sort((a, b) => a - b), mid = sorted.length >> 1;
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function renderScatter() {
    const xSelect = document.querySelector("#scatter-x"), ySelect = document.querySelector("#scatter-y");
    const chart = document.querySelector("#scatter-chart"), note = document.querySelector("#scatter-note");
    const panel = document.querySelector("#scatter-panel");
    // A search can use the same stat twice (a range); the axes need two different stats.
    const stats = [...new Set(metricSelections.map((selection) => selection.id))]
        .map((id) => ({ id, metric: catalogue.metric(id) }))
        .filter((item) => item.metric);
    if (seasonInput.value === core.mergedSeasons || stats.length < 2) {
        panel.hidden = true;
        chart.innerHTML = "";
        return;
    }
    panel.hidden = false;
    // Keep the reader's axis choices while they're still in the role; otherwise the first two stats.
    const keepX = xSelect.value, keepY = ySelect.value;
    for (const select of [xSelect, ySelect]) {
        select.innerHTML = "";
        for (const { id, metric } of stats) select.add(new Option(metric.label, id));
    }
    xSelect.value = stats.some((s) => s.id === keepX) ? keepX : stats[0].id;
    ySelect.value = stats.some((s) => s.id === keepY) && keepY !== xSelect.value ? keepY : stats.find((s) => s.id !== xSelect.value).id;
    const xStat = stats.find((s) => s.id === xSelect.value), yStat = stats.find((s) => s.id === ySelect.value);
    const points = filtered.map((row, rank) => ({ row, rank, x: metricValue(row, xStat.metric), y: metricValue(row, yStat.metric) }))
        .filter((p) => p.x !== null && p.y !== null && Number.isFinite(p.x) && Number.isFinite(p.y));
    if (points.length < 3) {
        note.textContent = "Fewer than three results have both stats, so there's nothing to plot. Loosen the filters or pick other stats.";
        chart.innerHTML = "";
        return;
    }
    const lower = (id) => catalogue.betterDirection(id) === "lower";
    note.textContent = `${points.length.toLocaleString()} players with both stats. The top ${Math.min(SCATTER.highlight, points.length)} by your current sort are navy; the lines are the medians of these results. Select a dot to add that player to the comparison (ringed dots are already in it).${lower(xStat.id) || lower(yStat.id) ? " For a stat marked “lower is better”, the best players are nearer zero." : ""}`;

    const { width, height, left, right, top, bottom } = SCATTER;
    const span = (values) => {
        const min = Math.min(...values), max = Math.max(...values), pad = (max - min) * 0.05 || 1;
        return [Math.max(0, min - pad), max + pad];
    };
    const [x0, x1] = span(points.map((p) => p.x)), [y0, y1] = span(points.map((p) => p.y));
    const sx = (v) => left + (v - x0) / (x1 - x0) * (width - left - right);
    const sy = (v) => height - bottom - (v - y0) / (y1 - y0) * (height - top - bottom);
    const fmt = (v) => Math.abs(v) >= 10 ? v.toFixed(0) : Math.abs(v) >= 1 ? v.toFixed(1) : v.toFixed(2);
    const grid = [
        ...niceTicks(x0, x1).map((t) => `<line class="scatter-grid" x1="${sx(t)}" x2="${sx(t)}" y1="${top}" y2="${height - bottom}"></line><text class="scatter-tick" x="${sx(t)}" y="${height - bottom + 18}" text-anchor="middle">${fmt(t)}</text>`),
        ...niceTicks(y0, y1).map((t) => `<line class="scatter-grid" x1="${left}" x2="${width - right}" y1="${sy(t)}" y2="${sy(t)}"></line><text class="scatter-tick" x="${left - 8}" y="${sy(t) + 4}" text-anchor="end">${fmt(t)}</text>`),
    ].join("");
    const mx = median(points.map((p) => p.x)), my = median(points.map((p) => p.y));
    const medians = `<line class="scatter-median" x1="${sx(mx)}" x2="${sx(mx)}" y1="${top}" y2="${height - bottom}"></line><line class="scatter-median" x1="${left}" x2="${width - right}" y1="${sy(my)}" y2="${sy(my)}"></line><text class="scatter-tick" x="${sx(mx) + 4}" y="${top + 12}">median</text><text class="scatter-tick" x="${width - right}" y="${sy(my) - 6}" text-anchor="end">median</text>`;
    const axisLabel = (stat) => `${stat.metric.label}${lower(stat.id) ? " (lower is better)" : ""}`;
    const axes = `<text class="scatter-axis" x="${(left + width - right) / 2}" y="${height - 12}" text-anchor="middle">${escapeHtml(axisLabel(xStat))}</text><text class="scatter-axis" transform="translate(16 ${(top + height - bottom) / 2}) rotate(-90)" text-anchor="middle">${escapeHtml(axisLabel(yStat))}</text>`;
    // Context first, highlighted on top, so navy dots are never hidden behind grey ones.
    const ordered = [...points].sort((a, b) => b.rank - a.rank);
    const dot = (p) => {
        const top10 = p.rank < SCATTER.highlight, fit = lastFit.get(p.row.reference);
        const title = `${p.row.name}, ${p.row.team} (${p.row.season}). ${xStat.metric.label}: ${fmt(p.x)}. ${yStat.metric.label}: ${fmt(p.y)}.${fit !== undefined ? ` Fit score ${fit}.` : ""}`;
        // The invisible larger circle is the hover target, so a reader doesn't have to hit an 8px dot.
        const compared = selected.has(p.row.reference);
        return `<g class="scatter-point${top10 ? " is-top" : ""}${compared ? " is-compared" : ""}" data-scatter-row="${p.row.id}"><title>${escapeHtml(title)}${compared ? " In your comparison." : " Select to compare."}</title><circle class="scatter-hit" cx="${sx(p.x)}" cy="${sy(p.y)}" r="12"></circle><circle class="scatter-dot" cx="${sx(p.x)}" cy="${sy(p.y)}" r="${top10 ? 6 : 4.5}"></circle></g>`;
    };
    const labels = points.filter((p) => p.rank < SCATTER.labelled).map((p) => {
        // Names near the right edge go on the left of their dot so they aren't cut off.
        const nearEdge = sx(p.x) > width - right - 160;
        return `<text class="scatter-label" x="${sx(p.x) + (nearEdge ? -10 : 10)}" y="${sy(p.y) + 4}" text-anchor="${nearEdge ? "end" : "start"}">${escapeHtml(p.row.name)}</text>`;
    }).join("");
    chart.innerHTML = `<svg class="scatter" viewBox="0 0 ${width} ${height}" role="img" aria-label="Scatter of ${points.length} players: ${escapeHtml(xStat.metric.label)} across, ${escapeHtml(yStat.metric.label)} up. Every value is in the results table below.">${grid}${medians}${ordered.map(dot).join("")}${labels}${axes}</svg>`;
}

// "Compare with anyone": top-five-league players from 2024/25 and 2025/26,
// and Premier League players from 2026/27, at the first compared player's position.
const compareSeasons = ["2024/25", "2025/26"];
function compareCandidates(query) {
    const text = query.trim().toLocaleLowerCase();
    if (text.length < 2) return [];
    const byReference = new Map(records.map((item) => [item.reference, item]));
    const anchor = [...selected.keys()].map((reference) => byReference.get(reference)).find(Boolean);
    const position = anchor ? chartPosition([anchor]) : "";
    return records.filter((row) => {
        if (row.source !== "Merged player seasons" || selected.has(row.reference)) return false;
        const season = core.canonicalSeason(row.season), league = core.canonicalLeague(row.league);
        const inScope = (compareSeasons.includes(season) && league) || (season === liveSeason && league === "Premier League");
        return inScope && (!position || row.position.split(",").map((part) => part.trim()).includes(position)) &&
            `${row.name} ${row.team}`.toLocaleLowerCase().includes(text);
    }).sort((a, b) => (b.minutes || 0) - (a.minutes || 0)).slice(0, 12);
}
function renderCompareSearch() {
    const input = document.querySelector("#compare-search");
    const byReference = new Map(records.map((item) => [item.reference, item]));
    const anchor = [...selected.keys()].map((reference) => byReference.get(reference)).find(Boolean);
    const position = anchor ? chartPosition([anchor]) : "";
    document.querySelector("#compare-search-scope").textContent = `Searching ${position ? `${position} players` : "all players"}: top-five leagues in 2024/25 and 2025/26, and the Premier League in 2026/27.${selected.size >= 3 ? " Remove a player to add another (up to three)." : ""}`;
    const matches = compareCandidates(input.value || "");
    document.querySelector("#compare-search-results").innerHTML = matches.map((row) =>
        `<li><button class="button button-secondary" type="button" data-compare-add="${row.id}"${selected.size >= 3 ? " disabled" : ""}>Add</button> ${escapeHtml(row.name)} · ${crest(row.team)}${escapeHtml(row.team)} · ${escapeHtml(core.canonicalLeague(row.league) || row.league)} ${escapeHtml(row.season)} · ${escapeHtml(show(row.minutes))} min</li>`).join("") ||
        ((input.value || "").trim().length >= 2 ? "<li class=\"chart-caption\">No players match.</li>" : "");
}
function addToComparison(row) {
    if (selected.has(row.reference)) return;
    if (selected.size >= 3) { comparisonStatus.textContent = "You can compare up to three players. Remove one before adding another."; return; }
    selected.set(row.reference, { reference: row.reference, label: `${row.name} — ${row.team}, ${row.season} (${row.source})` });
    renderResults();
    renderComparison();
    renderCompareSearch();
}

function currentSearchState() {
    return {
        version: 1,
        controls: {
            search: searchInput.value, source: sourceInput.value, position: positionInput.value,
            positionGroup: librarySelectedPosition,
            league: leagueInput.value, season: seasonInput.value, club: clubInput.value, minutes: minutesInput.value,
            sort: sortInput.value, role: roleInput.value, roleName: selectedRoleName, metric: metricInput.value,
            query: queryInput.value, column: columnInput.value,
            columnOperator: columnOperator.value, columnValue: columnValue.value,
        },
        metricSelections, metricLogic: metricLogic.value, thresholdQuery, columnQuery, selected: [...selected.values()], sources: [...selectedSources], providers: [...selectedProviders],
        datasets: searchState.datasetsFor(records),
    };
}

function saveState() {
    if (!local || !storageReady) return;
    const state = currentSearchState();
    try {
        if (protectedSession) {
            const updated = { ...protectedSession, active: state };
            sessionStorage.setItem(searchState.sessionKey, JSON.stringify(updated));
            protectedSession = updated;
        } else {
            if (pendingHandoff && localStorage.getItem(storageKey) !== lastSavedRaw) {
                throw new Error("The saved search changed in another tab. This preview's changes were not saved over it.");
            }
            const raw = JSON.stringify(state);
            localStorage.setItem(storageKey, raw);
            lastSavedRaw = raw;
        }
        storageError.hidden = true;
    } catch (error) {
        showStorageError(`Search changes could not be saved in this browser: ${error.message}`);
    }
}

function restoreState(override) {
    if (!local) return false;
    try {
        const saved = override === undefined ? localStorage.getItem(storageKey) : override;
        if (override === undefined) lastSavedRaw = saved;
        if (!saved) return true;
        const state = searchState.validate(typeof saved === "string" ? JSON.parse(saved) : saved);
        const controls = state.controls;
        searchInput.value = controls.search;
        selectedSources = new Set(state.sources || []);
        selectedProviders = new Set(state.providers || []);
        refreshMetricAvailability();
        refillSources(controls.source);
        renderSources();
        positionInput.value = controls.position;
        librarySelectedPosition = [...catalogue.positionGroups, ...libraryPositions].some((entry) => entry.id === controls.positionGroup && entry.position === controls.position) ? controls.positionGroup : "";
        populationOptions(controls.league, controls.season);
        refill(clubInput, [], "All clubs", controls.club || "");
        minutesInput.value = controls.minutes;
        previousSeason = seasonInput.value;
        sortInput.value = controls.sort;
        selectedRoleName = controls.roleName || "";
        refreshRoles(controls.role);
        previousRole = controls.role;
        refreshMetricOptions(controls.metric);
        metricLogic.value = state.metricLogic || "and";
        roleAdd.disabled = !roleInput.value;
        metricAdd.disabled = !availableMetricIds().has(metricInput.value);
        queryInput.value = controls.query;
        refill(columnInput, [], "Choose a column", controls.column);
        columnOperator.value = controls.columnOperator;
        columnValue.value = controls.columnValue;
        metricSelections = state.metricSelections;
        criteriaChanged = metricSelections.length > 0; // a restored search may hold the reader's own edits
        thresholdQuery = state.thresholdQuery;
        columnQuery = state.columnQuery;
        selected.clear();
        for (const item of state.selected) selected.set(item.reference, item);
        renderMetricSelections();
        updateQueryStatuses();
        return true;
    } catch (error) {
        showStorageError(`Saved search could not be restored: ${error.message}. Reset the search to replace it.`);
        return false;
    }
}

function updateQueryStatuses() {
    queryStatus.textContent = thresholdQuery
        ? `Applied: ${core.metrics[thresholdQuery.metric].label} ${thresholdQuery.operator} ${thresholdQuery.threshold}. Only eligible merged-file records are shown.`
        : "No statistic filter applied.";
    columnStatus.textContent = columnQuery
        ? `Applied: ${columnQuery.field} ${columnQuery.operator} ${columnQuery.threshold}. Only merged-file records with numeric values are shown.`
        : "No column filter applied.";
}

function renderMetricSelections() {
    updateDynamicMetrics();
    const available = availableMetricIds();
    const selected = selectedSourceFilter() || [...new Set(records.map((row) => row.source))];
    const advanced = [];
    // Remember which "Fine-tune" folds are open, so redrawing the list doesn't snap them shut.
    const openRows = new Set(metricContainer.querySelectorAll
        ? [...metricContainer.querySelectorAll("details.metric-more[open]")].map((details) => details.closest("[data-metric-index]").dataset.metricIndex)
        : []);
    metricContainer.innerHTML = metricSelections.map((selection, index) => {
        const metric = catalogue.metric(selection.id);
        const name = `${metric.label} (${metric.field})`;
        const unit = metric.unit ? `${metric.unit} (${metric.unitStatus})` : "unit unverified";
        const applicability = metric.applicability ? `Suggested for ${metric.applicability.join(", ")}; applicability ${metric.verification.applicability}.` : "Position applicability unverified.";
        const definition = metric.definition || "Not verified";
        const provenance = metric.sourceProvenance || "Not verified";
        const aggregateUnavailable = seasonInput.value === core.mergedSeasons &&
            (!metric.derived || metric.source !== "Merged player seasons");
        const invalid = core.compileMetricQueries([{ ...selection, field: metric.field }]).invalidFields.length > 0;
        const errorId = `metric-error-${index}`;
        const type = metric.derived ? (metric.source === "OpenPlay player seasons" ? "audited local OpenPlay snapshot only; at least 900 expanded minutes; source-specific model" : "calculated per 90; single-club merged records only, scope unverified") :
            /percentage|_pct$/i.test(metric.field) ? "percentage (inferred from name)" : /p90/i.test(metric.field) ? "recorded per-90 field (unverified)" : "recorded raw field; measurement type unverified";
        const percentile = selection.mode === "percentile", population = percentile ? metricPopulation(selection) : null;
        const level = Number.isInteger(selection.level) ? selection.level : 2;
        const populationText = !percentile ? "Manual input." : describePopulation(population);
        advanced.push(`<div class="metric-advanced-row" data-metric-index="${index}">
            <h4>${escapeHtml(name)}</h4><p class="chart-caption">${escapeHtml(metric.sourceFamily)} field family. Definition: ${escapeHtml(definition)} (${escapeHtml(metric.verification.definition)}). Provenance: ${escapeHtml(provenance)} (${escapeHtml(metric.verification.provenance)}). Scope: ${escapeHtml(metric.verification.scope)}. Comparability with other providers not established. ${escapeHtml(applicability)}</p></div>`);
        // Open the fold when it holds something the reader set or must fix.
        const showMore = openRows.has(String(index)) || invalid || (!percentile && String(selection.threshold || "").trim() !== "");
        // Only warn once data has loaded; before that, nothing is "available" yet.
        const unusable = records.length > 0 && (aggregateUnavailable || !available.has(selection.id));
        // One compact line per stat (name, slider, direction, remove); the exact-number controls
        // and source notes fold away under "Fine-tune", so a whole role fits on one screen.
        return `<div class="data-metric-row compact-metric" data-metric-index="${index}">
            <div class="metric-name"><strong title="${escapeHtml(metric.field)}">${escapeHtml(metric.label)}</strong></div>
            <label class="metric-slider"><span class="visually-hidden">Relative level for ${escapeHtml(name)}: </span><span data-percentile-level>${percentile ? escapeHtml(core.percentileLevels[level].label) : "Manual / choose a level"}</span><input type="range" min="0" max="5" step="1" value="${level}" data-metric-control="level" aria-label="Relative level for ${escapeHtml(name)}" aria-valuetext="${percentile ? escapeHtml(core.percentileLevels[level].label) : "Manual; choose a relative level"}"><span class="slider-ends">${core.percentileLevels.map((entry) => `<span>${escapeHtml(entry.label)}</span>`).join("")}</span></label>
            <label class="metric-direction"><span class="visually-hidden">Direction</span><select data-metric-control="direction" aria-label="Direction for ${escapeHtml(name)}">${["higher", "lower"].map((way) => `<option value="${way}"${selection.direction === way ? " selected" : ""}>${way === "higher" ? "Higher values" : "Lower values"}${catalogue.betterDirection(selection.id) === way ? " (better)" : ""}</option>`).join("")}</select></label>
            <button class="metric-remove" data-metric-remove type="button" aria-label="Remove ${escapeHtml(name)}" title="Remove this stat">×</button>
            ${unusable ? `<p class="notice notice-warm metric-wide">${aggregateUnavailable ? "This condition is unavailable for confirmed merged profiles. Choose a supported confirmed per-90 metric or an individual season." : "Unavailable in the selected loaded population; a valid condition cannot match missing or other-source values."}</p>` : ""}
            <details class="metric-more metric-wide"${showMore ? " open" : ""}>
                <summary><span class="metric-threshold" data-percentile-threshold>${percentile && !population.error && selection.direction ? escapeHtml(displayPercentileThreshold(selection, population)) : percentile ? "Threshold unavailable" : "Ranks players, doesn't filter them"}</span><span class="fine-tune-label">Fine-tune</span></summary>
                ${metric.definition && metric.verification.definition === "verified" ? `<p class="metric-definition">${escapeHtml(metric.definition)}</p>` : ""}
                <div class="profile-metric-controls">
                    <label>Mode<select data-metric-control="mode" aria-label="Mode for ${escapeHtml(name)}"><option value="manual"${!percentile ? " selected" : ""}>Manual threshold</option><option value="percentile"${percentile ? " selected" : ""}>Population percentile</option></select></label>
                    <label>Comparison<select data-metric-control="operator" aria-label="Comparison for ${escapeHtml(name)}"${percentile ? " disabled" : ""}>${[[">=", "At least"], [">", "Above"], ["<=", "At most"], ["<", "Below"], ["=", "Equal to"], ["between", "Between (inclusive)"]].map(([value, text]) => `<option value="${escapeHtml(value)}"${selection.operator === value ? " selected" : ""}>${text}</option>`).join("")}</select></label>
                    <label>Exact threshold<input data-metric-control="threshold" type="text" inputmode="decimal" value="${escapeHtml(selection.threshold)}" placeholder="Optional" aria-label="Exact threshold for ${escapeHtml(name)}" aria-invalid="${invalid}" aria-describedby="${escapeHtml(errorId)}"></label>
                    ${selection.operator === "between" ? `<label${percentile ? " hidden" : ""}>Upper bound<input data-metric-control="thresholdMax" type="text" inputmode="decimal" value="${escapeHtml(selection.thresholdMax || "")}" placeholder="Upper bound" aria-label="Upper bound for ${escapeHtml(name)}" aria-invalid="${invalid}" aria-describedby="${escapeHtml(errorId)}"></label>` : ""}
                </div>
                <p class="chart-caption">Source: ${escapeHtml(metric.source)} only${selected.length && selected.every((source) => source === metric.source) ? " (all selected sources)" : `; not applicable to ${escapeHtml(selected.filter((source) => source !== metric.source).join(", ") || "any currently selected source")}`}. ${escapeHtml(type)} · ${escapeHtml(unit)}.</p>
                <p class="chart-caption" data-population-description>${escapeHtml(populationText)} Levels describe statistical standing, not verified quality. Direction and football interpretation are unverified; ties can include more records than the band suggests.</p>
            </details>
            <p id="${escapeHtml(errorId)}" data-metric-validation class="notice notice-warm metric-wide" role="alert"${invalid ? "" : " hidden"}>Enter valid finite bounds in ascending order, or leave the condition blank. This filter is not applied.</p>
        </div>`;
    }).join("");
    metricAdvanced.innerHTML = advanced.join("");
}

function metricPopulation(selection) {
    const metric = catalogue.metric(selection.id);
    const minMinutes = minutesInput.value === "" ? NaN : Number(minutesInput.value);
    const options = { source: metric.source, field: metric.field, derived: metric.derived, position: positionInput.value,
        season: seasonInput.value, league: leagueInput.value, club: clubInput.value, minMinutes, sources: selectedSourceFilter(), providers: [...selectedProviders] };
    const key = JSON.stringify(options);
    if (!populationCache.has(key)) populationCache.set(key, core.percentilePopulation(seasonInput.value === core.mergedSeasons ? confirmedProfiles : records, options));
    return populationCache.get(key);
}
function updateDynamicMetrics() {
    dynamicIssues = [];
    for (const selection of metricSelections) {
        // Fill in which way is better (e.g. fewer fouls), so nobody has to choose it by hand.
        // A direction the reader picked themselves is kept.
        if (!selection.direction) {
            selection.direction = catalogue.betterDirection(selection.id);
            if (selection.direction === "lower" && selection.operator === ">=" && !selection.threshold) selection.operator = "<=";
        }
        if (selection.mode !== "percentile") continue;
        const metric = catalogue.metric(selection.id), population = metricPopulation(selection);
        if (!selection.direction || population.error) {
            selection.threshold = "";
            dynamicIssues.push(`${metric.label}: ${population.error || "Choose whether higher or lower values are desired."}`);
            continue;
        }
        selection.level = Number.isInteger(selection.level) ? selection.level : 2;
        selection.operator = selection.direction === "higher" ? ">=" : "<=";
        selection.threshold = String(core.percentileThreshold(population.values, selection.level, selection.direction));
        delete selection.thresholdMax;
    }
}

function metricQueries() {
    return core.compileMetricQueries(metricSelections.map((selection) => ({
        field: catalogue.metric(selection.id).field,
        source: catalogue.metric(selection.id).source,
        derived: catalogue.metric(selection.id).derived,
        minMinutes: Number(minutesInput.value),
        mode: selection.mode,
        operator: selection.operator,
        threshold: selection.threshold,
        thresholdMax: selection.thresholdMax,
    })));
}

function addMetrics(ids, repeat = false) {
    criteriaChanged = true;
    const present = new Set(metricSelections.map((selection) => selection.id));
    for (const id of ids) {
        if (catalogue.metric(id) && (repeat || !present.has(id))) {
            metricSelections.push({ id, operator: ">=", threshold: "" });
            present.add(id);
        }
    }
    renderMetricSelections();
    currentPage = 0;
    renderResults();
}

function availableMetricIds() {
    const selected = selectedSourceFilter(), ids = new Set();
    for (const id of metricAvailable) {
        const parts = resultsCore.rawParts(id);
        if (!parts || (selected && !selected.includes(parts.source))) continue;
        ids.add(parts.source === "Merged player seasons" ? mergedMetricsByField.get(parts.field) || id : id);
    }
    for (const [derived, metric] of Object.entries(core.metrics)) {
        const source = metric.source || "Merged player seasons";
        if ((!selected || selected.includes(source)) && records.some((row) =>
            (!selectedProviders.size || selectedProviders.has(reportedProvider(row))) && core.thresholdValue(row, { metric: derived }) !== null)) ids.add(`advanced:${derived}`);
    }
    return ids;
}
function refreshMetricOptions(selectedValue = metricInput.value) {
    const available = availableMetricIds();
    metricInput.innerHTML = "";
    metricInput.add(new Option("Choose a metric", ""));
    const metrics = [...available].map((id) => catalogue.metric(id));
    for (const category of catalogue.metricGroupOrder) {
        const entries = metrics.filter((entry) => catalogue.metricGroup(entry) === category)
            .sort((a, b) => a.label.localeCompare(b.label) || a.source.localeCompare(b.source) || a.id.localeCompare(b.id));
        if (!entries.length) continue;
        const group = document.createElement("optgroup");
        group.label = category;
        for (const metric of entries) group.append(new Option(`${metric.label} (${metric.field}; ${metric.source}; ${metric.classification})`, metric.id));
        metricInput.add(group);
    }
    if (selectedValue && ![...metricInput.options].some((option) => option.value === selectedValue)) {
        metricInput.add(new Option(`${catalogue.metric(selectedValue)?.label || selectedValue} (unavailable)`, selectedValue));
    }
    metricInput.value = selectedValue;
    metricAdd.disabled = !metricInput.value || !available.has(metricInput.value);
}
function refreshRoles(selectedValue = roleInput.value) {
    roleInput.innerHTML = "";
    roleInput.add(new Option("Choose a role lens", ""));
    const positionGroup = [...catalogue.positionGroups, ...libraryPositions].find((entry) => entry.id === librarySelectedPosition);
    const visible = availableRoles.filter((entry) => !!positionInput.value && entry.position === positionInput.value &&
        (!positionGroup || (positionGroup.ids || []).includes(entry.id) ||
            (entry.id.startsWith("custom:") && (entry.groupId === positionGroup.id || (!entry.groupId && entry.position === positionGroup.position)))));
    for (const section of catalogue.discoveryGroups) {
        const entries = visible.filter((role) => section.ids.includes(role.id));
        if (!entries.length) continue;
        const group = document.createElement("optgroup");
        group.label = section.label;
        for (const role of entries) group.append(new Option(`${role.label} (${role.position})`, role.id));
        roleInput.add(group);
    }
    const custom = visible.filter((role) => role.id.startsWith("custom:"));
    if (custom.length) {
        const group = document.createElement("optgroup");
        group.label = "Custom roles";
        for (const role of custom) group.append(new Option(`${role.label} (${role.position})`, role.id));
        roleInput.add(group);
    }
    if (selectedValue && ![...roleInput.options].some((option) => option.value === selectedValue)) {
        roleInput.add(new Option(`${selectedRoleName || selectedValue} (unavailable for this position)`, selectedValue));
    }
    roleInput.value = selectedValue;
    roleAdd.disabled = !availableRoles.some((role) => role.id === selectedValue);
    syncQuickBar();
}
try {
    if (local) {
        roleStore = roleCore.createStore(localStorage, navigator.locks);
        const savedRoles = roleStore.read();
        roleRaw = savedRoles.raw;
        availableRoles = savedRoles.roles;
        libraryPositions = savedRoles.positions;
        customizedRoleIds = new Set(savedRoles.customized);
    }
} catch (error) {
    document.querySelector("#data-role-error").textContent = `Role templates could not be loaded: ${error.message}`;
    document.querySelector("#data-role-error").hidden = false;
    roleStore = null;
}
refreshRoles();
refreshMetricOptions();
roleAdd.disabled = true;
metricAdd.disabled = true;
let previousRole = "";
roleInput.addEventListener("change", () => {
    const role = availableRoles.find((entry) => entry.id === roleInput.value);
    if (!leaveLibraryDraft()) { roleInput.value = previousRole; return; }
    if (role && metricSelections.length && criteriaChanged && !confirm("Replace the current metric criteria with this role's template?")) {
        roleInput.value = previousRole;
        return;
    }
    previousRole = roleInput.value;
    libraryDraft = null;
    libraryEditor.hidden = true;
    selectedRoleName = role?.label || "";
    roleAdd.disabled = !role;
    renderLibrary();
    if (role) {
        metricSelections = JSON.parse(JSON.stringify(role.metrics)); criteriaChanged = false;
        if (role.logic) metricLogic.value = role.logic;
        sortInput.value = "fit"; // a role ranks players by how well they fit it
        renderMetricSelections();
        currentPage = 0;
        renderResults();
    } else saveState();
});
metricInput.addEventListener("change", () => { metricAdd.disabled = !availableMetricIds().has(metricInput.value); saveState(); });
roleAdd.addEventListener("click", () => {
    const role = availableRoles.find((entry) => entry.id === roleInput.value);
    if (role && (!metricSelections.length || confirm("Replace the current metric criteria with this role's template?"))) {
        metricSelections = JSON.parse(JSON.stringify(role.metrics)); criteriaChanged = false;
        if (role.logic) metricLogic.value = role.logic;
        sortInput.value = "fit"; // a role ranks players by how well they fit it
        renderMetricSelections();
        currentPage = 0;
        renderResults();
    }
});
metricAdd.addEventListener("click", () => { if (!metricAdd.disabled) addMetrics([metricInput.value], true); });
metricLogic.addEventListener("change", () => { currentPage = 0; renderResults(); });
for (const [quickId, mainId] of quickPairs) {
    document.querySelector(quickId).addEventListener("change", (event) => {
        const main = document.querySelector(mainId);
        main.value = event.target.value;
        main.dispatchEvent(new Event("change"));
        syncQuickBar();
    });
}
// Changing a scatter axis only redraws the scatter; the search and results stay as they are.
for (const id of ["#scatter-x", "#scatter-y"]) document.querySelector(id).addEventListener("change", renderScatter);
document.querySelector("#data-metric-clear").addEventListener("click", () => {
    metricSelections = [];
    renderMetricSelections();
    currentPage = 0;
    renderResults();
});
metricContainer.addEventListener("click", (event) => {
    if (event.target.dataset.metricControl === "level") {
        const row = event.target.closest("[data-metric-index]");
        const selection = metricSelections[Number(row.dataset.metricIndex)];
        if (selection && selection.mode !== "percentile") updateMetricSelection({ type: "input", target: event.target });
        return;
    }
    const button = event.target.closest("button[data-metric-remove]");
    if (!button) return;
    const index = Number(button.closest("[data-metric-index]").dataset.metricIndex);
    metricSelections.splice(index, 1);
    criteriaChanged = true;
    renderMetricSelections();
    currentPage = 0;
    renderResults();
});
function updateMetricSelection(event) {
    const control = event.target.dataset.metricControl;
    if (!control || (event.type === "input" && !["threshold", "thresholdMax", "level"].includes(control)) ||
        (event.type === "change" && !["operator", "mode", "direction"].includes(control))) return;
    const row = event.target.closest("[data-metric-index]");
    const selection = metricSelections[Number(row.dataset.metricIndex)];
    if (!selection) return;
    criteriaChanged = true;
    if (["operator", "mode", "direction", "level"].includes(control)) {
        selection[control] = control === "level" ? Number(event.target.value) : event.target.value;
        if (control === "mode" && selection.mode === "percentile" && !Number.isInteger(selection.level)) selection.level = 2;
        if (control === "level") {
            selection.mode = "percentile";
            updateDynamicMetrics();
            const population = metricPopulation(selection);
            row.querySelector("[data-percentile-level]").textContent = core.percentileLevels[selection.level].label;
            event.target.setAttribute("aria-valuetext", core.percentileLevels[selection.level].label);
            row.querySelector("[data-percentile-threshold]").textContent = selection.direction && !population.error
                ? displayPercentileThreshold(selection, population) : "Threshold unavailable";
            row.querySelector('[data-metric-control="threshold"]').value = selection.direction && !population.error ? selection.threshold : "";
            row.querySelector("[data-population-description]").textContent = describePopulation(population);
            const mode = row.querySelector('[data-metric-control="mode"]');
            if (mode) {
                mode.value = "percentile";
                const operator = row.querySelector('[data-metric-control="operator"]');
                operator.value = selection.operator;
                operator.disabled = true;
                const upper = row.querySelector('[data-metric-control="thresholdMax"]');
                if (upper) upper.closest("label").hidden = true;
            }
        } else {
            renderMetricSelections();
        }
    }
    else {
        if (control === "threshold") {
            selection.mode = "manual";
            row.querySelector("[data-percentile-level]").textContent = "Manual / choose a level";
            row.querySelector('[data-metric-control="level"]').setAttribute("aria-valuetext", "Manual; choose a relative level");
            row.querySelector("[data-percentile-threshold]").textContent = "Manual threshold";
            row.querySelector("[data-population-description]").textContent = "Manual input. Levels describe statistical standing, not verified quality.";
            const mode = row.querySelector('[data-metric-control="mode"]');
            if (mode) {
                mode.value = "manual";
                const operator = row.querySelector('[data-metric-control="operator"]');
                operator.value = selection.operator;
                operator.disabled = false;
                const upper = row.querySelector('[data-metric-control="thresholdMax"]');
                if (upper) upper.closest("label").hidden = selection.operator !== "between";
            }
        }
        selection[control] = event.target.value;
        const invalid = core.compileMetricQueries([{ ...selection, field: catalogue.metric(selection.id).field }]).invalidFields.length > 0;
        const mainRow = row;
        if (mainRow) {
            mainRow.querySelectorAll("input[data-metric-control]").forEach((input) => input.setAttribute("aria-invalid", String(invalid)));
            mainRow.querySelector("[data-metric-validation]").hidden = !invalid;
        }
    }
    currentPage = 0;
    renderResults();
}
metricContainer.addEventListener("input", updateMetricSelection);
metricContainer.addEventListener("change", updateMetricSelection);

document.querySelector("#find-matching").addEventListener("click", () => {
    renderResults();
    document.querySelector("#matching-results").hidden = false;
    document.querySelector("#results-heading").focus();
});

let roleSaving = false;
async function writeRole(role, remove, success) {
    const errorElement = document.querySelector("#data-role-error");
    if (roleSaving) {
        errorElement.textContent = "A role save is already in progress.";
        errorElement.hidden = false;
        return;
    }
    try {
        if (!roleStore) throw new Error("Local role storage is unavailable.");
        roleSaving = true;
        const result = await roleStore.write(role, remove, roleRaw);
        roleRaw = result.raw;
        availableRoles = result.roles;
        libraryPositions = result.positions;
        customizedRoleIds = new Set(result.customized);
        if (remove && role.id.startsWith("custom:") && roleInput.value === role.id) {
            roleInput.value = "";
            previousRole = "";
            selectedRoleName = "";
        }
        refreshRoles(roleInput.value);
        renderLibrary();
        saveState();
        errorElement.hidden = true;
        document.querySelector("#data-role-status").textContent = success;
    } catch (error) {
        errorElement.textContent = `Role template could not be saved: ${error.message}`;
        errorElement.hidden = false;
    } finally { roleSaving = false; }
}
document.querySelector("#data-role-create").addEventListener("click", async () => {
    const label = document.querySelector("#data-role-name").value.trim();
    if (!label || !positionInput.value) {
        const error = document.querySelector("#data-role-error");
        error.textContent = "Enter a role name and select a broad position first.";
        error.hidden = false;
        return;
    }
    try {
        const group = libraryGroups().find((entry) => entry.id === librarySelectedPosition && entry.position === positionInput.value);
        const role = { id: `custom:${crypto.randomUUID()}`, label, position: positionInput.value, ...(group ? { groupId: group.id } : {}), logic: metricLogic.value, metrics: JSON.parse(JSON.stringify(metricSelections)) };
        await writeRole(role, false, `Created ${label}. Select it from the role list to load it.`);
    } catch (error) {
        const element = document.querySelector("#data-role-error");
        element.textContent = `Role could not be created: ${error.message}`;
        element.hidden = false;
    }
});
document.querySelector("#data-role-save").addEventListener("click", () => {
    const role = availableRoles.find((entry) => entry.id === roleInput.value);
    if (!role) {
        const error = document.querySelector("#data-role-error");
        error.textContent = "Select a role before saving its criteria.";
        error.hidden = false;
        return;
    }
    writeRole({ ...role, logic: metricLogic.value, metrics: JSON.parse(JSON.stringify(metricSelections)) }, false, `Saved criteria for ${role.label}.`);
});
document.querySelector("#data-role-reset").addEventListener("click", () => {
    const role = availableRoles.find((entry) => entry.id === roleInput.value);
    if (!role || !roleCore.defaults.has(role.id)) {
        const error = document.querySelector("#data-role-error");
        error.textContent = "Select a built-in role to reset its template.";
        error.hidden = false;
        return;
    }
    if (confirm(`Reset ${role.label} to its original template? Current search criteria stay unchanged.`)) {
        writeRole(role, true, `Reset ${role.label}. Load the template to use its defaults.`);
    }
});
document.querySelector("#data-role-delete").addEventListener("click", () => {
    const role = availableRoles.find((entry) => entry.id === roleInput.value);
    if (!role || !role.id.startsWith("custom:")) {
        const error = document.querySelector("#data-role-error");
        error.textContent = "Select a user-created role to delete.";
        error.hidden = false;
        return;
    }
    if (confirm(`Delete the custom role ${role.label}? Current search criteria stay unchanged.`)) {
        writeRole(role, true, `Deleted ${role.label}.`);
    }
});

// Fit score: a player's average percentile across the selected stats, compared with the
// current comparison group (position, league, season, minimum minutes). 100 = best in the group.
// It ranks players instead of throwing out anyone who misses one cut-off.
// One player's value for one catalogue stat, or null. The fit score and the scatter
// chart both use this, so the chart always shows the numbers the ranking used.
function metricValue(row, metric) {
    if (row.source !== metric.source) return null;
    // Rows for a mid-season move have another club's numbers blanked when the file is read,
    // so a raw value here always belongs to this row's club spell (or is blank).
    const value = metric.derived ? core.thresholdValue(row, { metric: metric.derived })
        : core.rawNumber(row.raw[metric.field]);
    return value === undefined ? null : value;
}

// The fit score cell: the number, a bar for it, and underneath a fit breakdown, one small
// bar per stat in the role (green 60+, grey 40-59, red under 40), so you can see why a
// player ranks where he does. SVG with percentage sizes, because the page's security
// policy blocks style="" attributes.
function fitCell(score, parts) {
    const tone = (p) => p >= 60 ? "good" : p < 40 ? "poor" : "mid";
    const slot = 100 / Math.max(parts.length, 1);
    const bars = parts.map((p, i) => p === null
        ? `<rect class="fit-part-missing" x="${(i * slot + slot * 0.15).toFixed(2)}%" y="12" width="${(slot * 0.7).toFixed(2)}%" height="2" rx="1"><title>${escapeHtml(fitLabels[i])}: not in his data</title></rect>`
        : `<rect class="fit-part chart-${tone(p)}" x="${(i * slot + slot * 0.15).toFixed(2)}%" y="${(14 - Math.max(p, 4) * 0.14).toFixed(1)}" width="${(slot * 0.7).toFixed(2)}%" height="${(Math.max(p, 4) * 0.14).toFixed(1)}" rx="1"><title>${escapeHtml(fitLabels[i])}: ${ordinal(p)} percentile</title></rect>`).join("");
    return `<span class="fit-score">${score}</span><svg class="fit-bar" width="100%" height="6" aria-hidden="true"><rect class="fit-bar-bg" width="100%" height="6" rx="3"></rect><rect class="fit-bar-fill chart-${tone(score)}" width="${Math.max(score, 2)}%" height="6" rx="3"></rect></svg><svg class="fit-parts" width="100%" height="14" role="img" aria-label="Percentile for each stat: ${parts.map((p, i) => `${escapeHtml(fitLabels[i])} ${p === null ? "not in his data" : p}`).join("; ")}">${bars}</svg>`;
}

// Each player's percentile for every stat in the role, kept for the fit breakdown chart in
// the results (one small bar per stat, null where his data doesn't have that stat).
let fitParts = new Map(), fitLabels = [];

function fitScores(rows) {
    const scores = new Map();
    fitParts = new Map();
    fitLabels = [];
    if (!metricSelections.length || seasonInput.value === core.mergedSeasons || !positionInput.value) return scores;
    const stats = metricSelections.map((selection) => {
        const metric = catalogue.metric(selection.id);
        const population = metric ? metricPopulation(selection) : { error: true };
        if (!metric || population.error) return null;
        const lower = (selection.direction || catalogue.betterDirection(selection.id)) === "lower";
        return { metric, values: population.values, lower };
    }).filter(Boolean);
    if (!stats.length) return scores;
    fitLabels = stats.map(({ metric, lower }) => metric.label + (lower ? " (lower is better)" : ""));
    // values are sorted, so binary search finds how many are below / equal to a value.
    const countBelow = (values, value, orEqual) => {
        let low = 0, high = values.length;
        while (low < high) {
            const mid = (low + high) >> 1;
            if (orEqual ? values[mid] <= value : values[mid] < value) low = mid + 1; else high = mid;
        }
        return low;
    };
    for (const row of rows) {
        const percentiles = [], parts = [];
        for (const { metric, values, lower } of stats) {
            const value = metricValue(row, metric);
            if (value === null) { parts.push(null); continue; }
            const below = countBelow(values, value, false), equalOrBelow = countBelow(values, value, true);
            const percentile = 100 * (below + (equalOrBelow - below) / 2) / values.length;
            percentiles.push(lower ? 100 - percentile : percentile);
            parts.push(Math.round(lower ? 100 - percentile : percentile));
        }
        // Needs at least half the stats, so nobody is ranked on one or two numbers.
        if (percentiles.length && percentiles.length >= stats.length / 2) {
            scores.set(row.reference, Math.round(percentiles.reduce((total, p) => total + p, 0) / percentiles.length));
            fitParts.set(row.reference, parts);
        }
    }
    return scores;
}

function renderResults() {
    updateDynamicMetrics();
    const { queries, invalidFields } = metricQueries();
    metricError.hidden = invalidFields.length === 0 && !dynamicIssues.length;
    metricError.textContent = dynamicIssues.length ? `Search blocked: ${dynamicIssues.join(" ")}`
        : invalidFields.length ? `${invalidFields.length} invalid metric ${invalidFields.length === 1 ? "threshold is" : "thresholds are"} not applied. Correct or remove the highlighted ${invalidFields.length === 1 ? "field" : "fields"}.` : "";
    metricStatus.textContent = queries.length
        ? `${queries.length} metric ${queries.length === 1 ? "condition is" : "conditions are"} active; strict ${metricLogic.value === "or" ? "OR: any may match" : "AND: all must match the same record"}. Conditions never match a different source.`
        : "No metric thresholds active; selected metrics do not filter records.";
    if (seasonInput.value === core.mergedSeasons) metricStatus.textContent += " Merged profiles provide only user-confirmed merged-source per-90 metrics; OpenPlay, unconfirmed and raw season fields do not match.";
    const min = Number(minutesInput.value);
    if (minutesInput.value === "" || !Number.isFinite(min) || min < 0) {
        count.textContent = "Invalid minutes";
        empty.textContent = "Enter a non-negative minimum minutes value.";
        empty.hidden = false;
        filtered = [];
        tbody.innerHTML = ""; pageText.textContent = "Page 0 of 0";
        previous.disabled = true; next.disabled = true;
        saveState();
        renderCharts();
        syncQuickBar();
        return;
    }
    if (sortInput.value.endsWith("90") && (sourceInput.value !== "Merged player seasons" || !positionInput.value || !leagueInput.value || !seasonInput.value)) {
        sortInput.value = "name";
        sortNote.textContent = "Rate ordering requires the merged source, a broad position, one league and one season; sorting was reset to name.";
    } else {
        sortNote.textContent = "Rates divide the row's fb_ counts by playing_time_min; their source and matching scope are not independently verified. Ordering requires one broad position, league and season, and does not adjust for role, team context or sample uncertainty.";
    }
    const merged = seasonInput.value === core.mergedSeasons;
    filtered = core.filterRows(merged ? confirmedProfiles : records, { search: searchInput.value, sources: selectedSourceFilter(), providers: [...selectedProviders], position: positionInput.value, league: leagueInput.value, season: seasonInput.value, club: clubInput.value, minMinutes: min });
    if (thresholdQuery) filtered = filtered.filter((row) =>
        core.meetsThreshold(row, thresholdQuery) &&
        (!core.metrics[thresholdQuery.metric].expected || row.expectedMinutes >= min)
    );
    if (columnQuery) filtered = filtered.filter((row) => core.matchesColumn(row, columnQuery));
    if (queries.length) filtered = filtered.filter((row) => core.matchesColumns(row, queries, metricLogic.value));
    if (dynamicIssues.length) filtered = [];
    const active = resultsCore.activeColumns(queries, columnQuery, thresholdQuery);
    const columns = resultsCore.displayed(resultPreferences, active);
    renderResultControls(active, columns);
    const fit = fitScores(filtered);
    lastFit = fit;
    document.querySelector("#fit-note").textContent = fit.size
        ? `Fit score: each player's average percentile across the ${metricSelections.length} selected stats, compared with ${positionInput.value} players in this comparison group (100 = best). Sliders with a level set still filter players out.`
        : metricSelections.length && !positionInput.value ? "Choose a broad position to see fit scores." : "";
    resultsHead.innerHTML = `<th>Player / club / source</th><th>Season / league</th><th>Position</th>${fit.size ? "<th class=\"fit-column\">Fit score</th>" : ""}${columns.map((id) => {
        const info = resultsCore.describe(id), applied = active.includes(id);
        const direction = resultPreferences.sort?.id === id ? resultPreferences.sort.direction : null;
        const need = squadNeedColumns.has(id);
        return `<th${direction ? ` aria-sort="${direction === "asc" ? "ascending" : "descending"}"` : ""}${columnClass(id, active)}><button type="button" class="result-sort-button" data-result-sort="${escapeHtml(id)}" title="${escapeHtml(need ? `Spurs squad weakness. ${info.note}` : info.note)}">${need ? "★ " : ""}${escapeHtml(info.label)}${applied ? " · filter" : ""}${direction ? direction === "asc" ? " ↑" : " ↓" : ""}</button></th>`;
    }).join("")}<th>Actions</th>`;
    document.querySelector("#result-sort-status").textContent = resultPreferences.sort
        ? `Sorted by ${resultsCore.describe(resultPreferences.sort.id).label}, ${resultPreferences.sort.direction === "asc" ? "ascending" : "descending"}${columns.includes(resultPreferences.sort.id) ? "" : " (column hidden)"}.`
        : `Using existing Sort by control: ${sortInput.value}.`;
    // Only worth showing once a column heading has been clicked to sort.
    document.querySelector("#result-sort-status").hidden = !resultPreferences.sort;
    document.querySelector("#result-sort-clear").hidden = !resultPreferences.sort;
    const rateFields = { goals90: "goals", assists90: "assists", shots90: "shots" };
    filtered.sort((a, b) => {
        if (resultPreferences.sort) return resultsCore.compare(a, b, resultPreferences.sort);
        if (sortInput.value === "fit") {
            const af = fit.get(a.reference), bf = fit.get(b.reference);
            if (af === undefined && bf !== undefined) return 1;
            if (bf === undefined && af !== undefined) return -1;
            return (bf ?? 0) - (af ?? 0) || a.name.localeCompare(b.name) || a.id - b.id;
        }
        if (sortInput.value === "name") return a.name.localeCompare(b.name) || a.id - b.id;
        const field = rateFields[sortInput.value];
        const av = field ? (a.aggregate ? core.thresholdValue(a, { metric: field }) : core.per90(a[field], a.minutes)) : a.minutes;
        const bv = field ? (b.aggregate ? core.thresholdValue(b, { metric: field }) : core.per90(b[field], b.minutes)) : b.minutes;
        if (av == null && bv != null) return 1;
        if (bv == null && av != null) return -1;
        return (bv ?? 0) - (av ?? 0) || a.name.localeCompare(b.name) || a.id - b.id;
    });
    const pages = Math.ceil(filtered.length / pageSize);
    currentPage = Math.max(0, Math.min(currentPage, pages - 1));
    const visible = filtered.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
    count.textContent = `${filtered.length.toLocaleString()} records`;
    empty.hidden = filtered.length !== 0;
    empty.textContent = !records.length ? "Load the player-season CSV to begin." : merged && !confirmedProfiles.length
        ? "No confirmed two-season profiles yet. Use Confirm two-season records or select an individual season."
        : "No records match these filters.";
    pageText.textContent = `Page ${pages ? currentPage + 1 : 0} of ${pages}`;
    previous.disabled = currentPage <= 0;
    next.disabled = currentPage >= pages - 1;
    tbody.innerHTML = visible.map((row) => `<tr>
        <td><strong>${escapeHtml(row.name)}</strong><small>${crest(row.team)}${escapeHtml(row.team)}${row.multiClub ? ' · <span title="He moved clubs this season. Goals, assists and shots are for this club. Other stats are shown only where the data matches this spell; the rest are blank.">moved clubs mid-season</span>' : ""}</small>${
            // The site's own data needs no source line (the About page covers it); added files do.
            row.source !== "Merged player seasons" || row.aggregate ? `<small>${escapeHtml(row.source)}${reportedProvider(row) ? ` · ${escapeHtml(reportedProvider(row))} (source-reported)` : ""}${row.aggregate ? " · user-confirmed pair" : ""}</small>` : ""}${!row.aggregate && possibleDuplicates(row) ? `<small>Possible duplicate-looking name (${possibleDuplicates(row)} other records); identity unverified</small>` : ""}</td>
        <td>${row.aggregate ? "2024/25 + 2025/26" : escapeHtml(row.season)}<small>${escapeHtml(core.canonicalLeague(row.league) || row.league)}</small></td><td>${escapeHtml(row.position || "Not reported")}</td>
        ${fit.size ? `<td class="fit-column">${fit.has(row.reference) ? fitCell(fit.get(row.reference), fitParts.get(row.reference)) : "<span class=\"chart-caption\">n/a</span>"}</td>` : ""}
        ${columns.map((id) => `<td${columnClass(id, active)}>${escapeHtml(resultsCore.display(row, id))}${id.startsWith("advanced:") && core.metrics[id.slice(9)].expected ? `<small>${show(row.expectedMinutes)} us_ minutes</small>` : ""}</td>`).join("")}
        <td>${row.aggregate ? `<details><summary>Compare / Investigate / Shortlist records</summary>${row.members.map((member) => `<p>${escapeHtml(member.season)}: ${rowActions(member)}</p>`).join("")}</details>` : rowActions(row)}</td></tr>`).join("");
    saveState();
    renderCharts();
    syncQuickBar();
}

function applyThreshold() {
    try {
        thresholdQuery = core.parseThreshold(queryInput.value);
        queryError.hidden = true;
        queryStatus.textContent = thresholdQuery
            ? `Applied: ${core.metrics[thresholdQuery.metric].label} ${thresholdQuery.operator} ${thresholdQuery.threshold}. Only eligible merged-file records are shown.`
            : "No statistic filter applied.";
    } catch (error) {
        thresholdQuery = null;
        queryStatus.textContent = "No statistic filter applied.";
        queryError.textContent = error instanceof Error ? error.message : "Could not understand the filter.";
        queryError.hidden = false;
    }
    currentPage = 0;
    renderResults();
}

document.querySelector("#data-query-apply").addEventListener("click", applyThreshold);
queryInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") { event.preventDefault(); applyThreshold(); }
});
document.querySelector("#data-query-clear").addEventListener("click", () => { queryInput.value = ""; applyThreshold(); });

document.querySelector("#data-column-apply").addEventListener("click", () => {
    const value = core.rawNumber(columnValue.value);
    if (!columnInput.value || value == null) {
        columnQuery = null;
        columnStatus.textContent = "No column filter applied.";
        columnError.textContent = "Choose a numeric column and enter a finite number.";
        columnError.hidden = false;
    } else {
        columnQuery = { field: columnInput.value, operator: columnOperator.value, threshold: value };
        columnStatus.textContent = `Applied: ${columnQuery.field} ${columnQuery.operator} ${columnQuery.threshold}. Only merged-file records with numeric values are shown.`;
        columnError.hidden = true;
    }
    currentPage = 0;
    renderResults();
});
document.querySelector("#data-column-clear").addEventListener("click", () => {
    columnQuery = null;
    columnInput.value = "";
    columnValue.value = "";
    columnError.hidden = true;
    columnStatus.textContent = "No column filter applied.";
    currentPage = 0;
    renderResults();
});

function renderComparison() {
    const byReference = new Map(records.map((row) => [row.reference, row]));
    const items = [...selected.keys()].map((reference) => byReference.get(reference)).filter(Boolean);
    const missing = [...selected.values()].filter((item) => !byReference.has(item.reference));
    renderCharts();
    renderCompareSearch();
    unavailable.innerHTML = missing.map((item) => `<p class="notice notice-warm">${escapeHtml(item.label)} — original dataset not loaded or changed. Select the exact original CSV to restore this comparison. <button class="button button-secondary" type="button" data-unavailable-reference="${escapeHtml(item.reference)}">Remove</button></p>`).join("");
    if (!selected.size) {
        comparisonTable.innerHTML = "";
        observations.innerHTML = "";
        comparisonStatus.textContent = "Click Compare on a player, then search for anyone else to compare him with.";
        return;
    }
    comparisonStatus.textContent = `${selected.size} of 3 players in the comparison${missing.length ? ` (${missing.length} from a file that isn't loaded)` : ""}. Players with the same name are kept separate.`;
    if (!items.length) {
        comparisonTable.innerHTML = "";
        observations.innerHTML = "";
        return;
    }
    const fields = [
        ["Source", (r) => escapeHtml(r.source)],
        ["Source-reported provider", (r) => escapeHtml(reportedProvider(r) || "Not reported")],
        ["Club", (r) => escapeHtml(r.team)], ["League", (r) => escapeHtml(r.league)],
        ["Season", (r) => escapeHtml(r.season)], ["Position", (r) => escapeHtml(r.position)],
        ["Exact source reference", (r) => `<code>${escapeHtml(r.reference)}</code>`],
    ];
    const measures = [
        ["Reported age", (r) => show(r.age)], ["Minutes", (r) => show(r.minutes)],
        ["Appearances", (r) => show(r.appearances)], ["Starts", (r) => show(r.starts)],
        ["Goals", (r) => show(r.goals)], ["Assists", (r) => show(r.assists)],
        ["Goals / 90 (merged only)", (r) => show(r.source === "Merged player seasons" ? core.per90(r.goals, r.minutes) : null, 2)],
        ["Assists / 90 (merged only)", (r) => show(r.source === "Merged player seasons" ? core.per90(r.assists, r.minutes) : null, 2)],
        ["Shots / 90 (merged only)", (r) => show(r.source === "Merged player seasons" ? core.per90(r.shots, r.minutes) : null, 2)],
        ["Shots on target", (r) => show(r.shotsOnTarget)],
    ];
    comparisonTable.innerHTML = `<table class="evidence-table"><thead><tr><th scope="col">Record context</th>${items.map((r) => `<th scope="col">${escapeHtml(r.name)} · ${escapeHtml(r.source)}</th>`).join("")}</tr></thead><tbody>${fields.map(([label, getter]) => `<tr><th scope="row">${escapeHtml(label)}</th>${items.map((r) => `<td>${getter(r)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    observations.innerHTML = items.map((r) => `<details><summary>${escapeHtml(r.name)} — ${escapeHtml(r.team)}, ${escapeHtml(r.season)} (${escapeHtml(r.source)}): separate measures and original fields</summary><p class="chart-caption">Comparability not established. Source definitions, units, scope and calculation methods are unverified. Missing values are not zero; some fields are fantasy or game-linked.</p><div class="table-wrap"><table class="evidence-table"><tbody>${measures.map(([label, getter]) => `<tr><th scope="row">${escapeHtml(label)}</th><td>${getter(r)}</td></tr>`).join("")}</tbody></table></div><details><summary>Original source fields</summary><div class="table-wrap"><table class="evidence-table"><tbody>${Object.entries(r.raw).map(([field, value]) => `<tr><th scope="row">${escapeHtml(field)}</th><td>${value.trim() === "" ? "Not reported" : escapeHtml(value)}</td></tr>`).join("")}</tbody></table></div></details></details>`).join("");
}

function showCaseError(error) {
    const element = document.querySelector("#case-search-error");
    element.textContent = error instanceof Error ? error.message : String(error);
    element.hidden = false;
    caseSearchProblem = true;
    document.querySelector("#case-search-panel").hidden = false;
}

function renderCasePanel(resetAcknowledgement = false) {
    const panel = document.querySelector("#case-search-panel");
    const item = pendingHandoff || protectedSession;
    if (!item) {
        panel.hidden = !caseSearchProblem;
        if (caseSearchProblem) {
            document.querySelector("#case-search-heading").textContent = "Protected search unavailable";
            for (const id of ["apply", "cancel", "restore", "latest"]) {
                document.querySelector(`#case-search-${id}`).hidden = true;
            }
        }
        return;
    }
    panel.hidden = false;
    const active = !!protectedSession;
    document.querySelector("#case-search-heading").textContent = active ? "Protected case search" : "Case search preview";
    document.querySelector("#case-search-context").textContent = active
        ? `Case: ${item.title}. ${item.restored ? "The previous search is restored in this tab; the criteria below describe the case, not the current search. " : ""}This tab's edits are stored in session storage; the saved Discovery search in other tabs is not overwritten.`
        : `Case: ${item.title}. Review the search below, then confirm. Your current comparison remains selected.`;
    const lines = searchState.describe(item.criteria);
    document.querySelector("#case-search-details").innerHTML = `<ul>${lines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul><p><strong>Descriptive criteria — not applied:</strong> ${escapeHtml(item.unsupported || "None")}</p>`;
    const difference = searchState.datasetDifference(item.criteria.datasets, searchState.datasetsFor(records));
    const mismatch = difference.unknown || difference.missing.length > 0 || difference.additional.length > 0;
    const format = (entries) => entries.map((entry) => `${entry.source} (${entry.fingerprint})`).join("; ");
    const details = difference.unknown ? "The captured dataset population is unknown." :
        mismatch ? `Missing or changed: ${format(difference.missing) || "none"}. Additional: ${format(difference.additional) || "none"}.` :
            "Loaded datasets match the captured dataset fingerprints.";
    document.querySelector("#case-search-population").textContent = `${details} Dataset fingerprints identify file content, not player identities or verified statistics.`;
    const ack = document.querySelector("#case-search-ack");
    if (resetAcknowledgement) ack.checked = false;
    document.querySelector("#case-search-ack-label").hidden = active || !mismatch;
    document.querySelector("#case-search-apply").hidden = active;
    document.querySelector("#case-search-cancel").hidden = active;
    document.querySelector("#case-search-restore").hidden = !active;
    document.querySelector("#case-search-latest").hidden = !active;
    document.querySelector("#case-search-apply").disabled = fileInput.disabled || (mismatch && !ack.checked);
}

function initializeCaseSearch() {
    if (!local) return true;
    try {
        const saved = sessionStorage.getItem(searchState.sessionKey);
        if (saved) {
            const session = JSON.parse(saved);
            if (session.version !== 1 || typeof session.title !== "string" ||
                typeof session.unsupported !== "string" ||
                !(session.baseRaw === null || typeof session.baseRaw === "string")) throw new Error("Protected search session is invalid.");
            searchState.validate(session.original);
            searchState.validate(session.active);
            searchState.validate(session.criteria);
            protectedSession = session;
        }
        const handoff = sessionStorage.getItem(searchState.handoffKey);
        if (handoff && !protectedSession) {
            const item = JSON.parse(handoff);
            if (item.version !== 1 || typeof item.title !== "string" || typeof item.unsupported !== "string") throw new Error("Case search handoff is invalid.");
            searchState.capture(item.criteria);
            if (item.criteria.selected.length) throw new Error("A case search cannot replace comparison selections.");
            pendingHandoff = item;
        }
        return true;
    } catch (error) {
        showCaseError(`Could not restore the protected search: ${error.message}. Your saved Discovery search was not overwritten.`);
        return false;
    }
}

document.querySelector("#case-search-ack").addEventListener("change", () => renderCasePanel());
document.querySelector("#case-search-apply").addEventListener("click", () => {
    if (!pendingHandoff || !storageReady || fileInput.disabled) return;
    try {
        const diff = searchState.datasetDifference(pendingHandoff.criteria.datasets, searchState.datasetsFor(records));
        if ((diff.unknown || diff.missing.length || diff.additional.length) && !document.querySelector("#case-search-ack").checked) {
            throw new Error("Review and acknowledge the changed or unknown dataset population before applying.");
        }
        const original = JSON.parse(JSON.stringify(currentSearchState()));
        const active = searchState.capture(pendingHandoff.criteria);
        active.selected = original.selected;
        const session = {
            ...pendingHandoff, version: 1, baseRaw: lastSavedRaw,
            original, active,
        };
        sessionStorage.setItem(searchState.sessionKey, JSON.stringify(session));
        protectedSession = session;
        if (!restoreState(active)) throw new Error("Could not load the case criteria.");
        pendingHandoff = null;
        sessionStorage.removeItem(searchState.handoffKey);
        currentPage = 0;
        renderComparison();
        renderResults();
        renderCasePanel();
        document.querySelector("#case-search-message").textContent = "Case search applied in this tab only. Use Restore previous search to return.";
        document.querySelector("#case-search-error").hidden = true;
        caseSearchProblem = false;
    } catch (error) { showCaseError(error); if (protectedSession) renderCasePanel(); }
});
document.querySelector("#case-search-cancel").addEventListener("click", () => {
    try {
        sessionStorage.removeItem(searchState.handoffKey);
        pendingHandoff = null;
        caseSearchProblem = false;
        document.querySelector("#case-search-error").hidden = true;
        renderCasePanel();
    } catch (error) { showCaseError(error); }
});
document.querySelector("#case-search-restore").addEventListener("click", () => {
    if (!protectedSession) return;
    try {
        const changed = localStorage.getItem(storageKey) !== protectedSession.baseRaw;
        if (!restoreState(protectedSession.original)) throw new Error("Could not restore the previous search.");
        if (!changed) {
            sessionStorage.removeItem(searchState.sessionKey);
            protectedSession = null;
        } else protectedSession = { ...protectedSession, restored: true };
        currentPage = 0;
        renderComparison();
        renderResults();
        renderCasePanel();
        if (changed) document.querySelector("#case-search-message").textContent = "Previous search restored in this tab only. The saved search changed elsewhere and was not overwritten. Use latest saved search to leave protected mode.";
    } catch (error) { showCaseError(error); }
});
document.querySelector("#case-search-latest").addEventListener("click", () => {
    if (!protectedSession || !confirm("Leave protected mode and use the latest saved Discovery search? This discards the tab-only search.")) return;
    try {
        const latest = localStorage.getItem(storageKey);
        if (latest) searchState.validate(JSON.parse(latest));
        sessionStorage.removeItem(searchState.sessionKey);
        location.reload();
    } catch (error) { showCaseError(error); }
});

function setRecords(parsed) {
    records = parsed;
    populationCache = new Map();
    records.forEach((row, index) => { row.id = index; });
    nameCounts = new Map();
    for (const row of records) {
        const name = row.name.trim().toLocaleLowerCase();
        nameCounts.set(name, (nameCounts.get(name) || 0) + 1);
    }
    refreshResultChoices();
    refillSources();
    renderSources();
    rebuildConfirmedProfiles();
    renderPairChoices();
    refill(clubInput, records.map((r) => r.team).filter((team) => team !== "Not reported"), "All clubs");
    refill(columnInput, core.numericColumns(records), "Choose a column");
    refreshMetricOptions();
    renderMetricSelections();
    renderComparison();
    renderResults();
    renderCasePanel(true);
}

const sessionAvailable = initializeCaseSearch();
storageReady = sessionAvailable && restoreState(protectedSession ? protectedSession.active : undefined);
renderComparison();
renderCasePanel();

if (!local) {
    fileInput.disabled = true;
    fileError.hidden = false;
    fileError.textContent = "This explorer is restricted to a local HTTP server. No data can be loaded here.";
} else {
    fileInput.addEventListener("change", async () => {
        const version = ++loadVersion;
        const added = [...fileInput.files];
        fileInput.value = "";
        fileError.hidden = true;
        if (!added.length) return;
        const files = [...loadedFiles, ...added];
        fileStatus.textContent = "Reading file locally...";
        fileInput.disabled = true;
        try {
            const identities = files.map((file) => JSON.stringify([file.name, file.size, file.lastModified]));
            if (new Set(identities).size !== identities.length) throw new Error("A selected file is already loaded. Clear loaded files before adding it again.");
            if (files.reduce((sum, file) => sum + file.size, 0) > 20 * 1024 * 1024) throw new Error("The files exceed the 20 MB local preview limit.");
            const texts = await Promise.all(files.map((file) => file.text()));
            if (version !== loadVersion) return;
            const datasets = await Promise.all(texts.map(async (text, index) => {
                try { return await core.prepareDataset(text); }
                catch (error) { throw new Error(`${files[index].name}: ${error instanceof Error ? error.message : "Unable to parse file."}`); }
            }));
            if (version !== loadVersion) return;
            datasets.unshift(...automaticDatasets);
            if (new Set(datasets.map((dataset) => dataset.fingerprint)).size !== datasets.length) {
                throw new Error("The same dataset content is already loaded.");
            }
            const beforeTotal = records.length, beforeMatches = filtered.length;
            const parsed = datasets.flatMap((dataset) => dataset.rows);
            loadedFiles = files;
            setRecords(parsed);
            fileStatus.textContent = `${records.length.toLocaleString()} source records loaded locally. No data was uploaded.`;
            populationStatus.textContent = `Dataset added: loaded records ${beforeTotal.toLocaleString()} → ${records.length.toLocaleString()}; matching records ${beforeMatches.toLocaleString()} → ${filtered.length.toLocaleString()} with the current filters.`;
        } catch (error) {
            if (version !== loadVersion) return;
            fileStatus.textContent = records.length ? "New file not loaded; previous records remain available." : "File not loaded.";
            fileError.textContent = error instanceof Error ? error.message : "Unable to read the file.";
            fileError.hidden = false;
        } finally {
            if (version === loadVersion) { fileInput.disabled = false; renderCasePanel(); }
        }
    });
    document.querySelector("#clear-files").addEventListener("click", () => {
        loadVersion++;
        loadedFiles = [];
        automaticDatasets = [];
        fileInput.disabled = false;
        fileInput.value = "";
        fileError.hidden = true;
        setRecords([]);
        fileStatus.textContent = "No file loaded. Data is read locally and not sent to a server.";
        populationStatus.textContent = "Loaded datasets cleared. Search criteria and comparison selections are retained.";
    });

    // Extra datasets from the optional local service (node scripts/scouting-data-server.cjs).
    // Only tried on your own machine; the bundled CSV already covers "merged".
    async function loadLocalExtras() {
        if (!["127.0.0.1", "localhost"].includes(location.hostname)) return [];
        try {
            const response = await fetch("http://127.0.0.1:51244/datasets", { cache: "no-store" });
            if (!response.ok) return [];
            const inventory = await response.json();
            const extras = (inventory.datasets || []).filter((entry) => entry.available && /^(openplay|fotmob|fpl)$/.test(entry.id));
            return await Promise.all(extras.map(async (entry) => {
                const result = await fetch(`http://127.0.0.1:51244/datasets/${entry.id}`, { cache: "no-store" });
                if (!result.ok) throw new Error(`${entry.label}: local service returned HTTP ${result.status}.`);
                return core.prepareDataset(await result.text());
            }));
        } catch {
            return []; // The local service is optional; the bundled data is enough to use the page.
        }
    }

    async function loadAutomatic() {
        const version = ++loadVersion;
        fileInput.disabled = true;
        fileStatus.textContent = "Loading player data...";
        try {
            const bundled = await Promise.all(bundledFiles.map(async (file) => {
                const response = await fetch(file);
                if (!response.ok) throw new Error(`Player data returned HTTP ${response.status}.`);
                return core.prepareDataset(await response.text());
            }));
            const extras = await loadLocalExtras();
            if (version !== loadVersion) return;
            const fingerprints = new Set(bundled.map((dataset) => dataset.fingerprint));
            const datasets = [...bundled, ...extras.filter((dataset) => !fingerprints.has(dataset.fingerprint))];
            automaticDatasets = datasets;
            setRecords(datasets.flatMap((dataset) => dataset.rows));
            fileStatus.textContent = `${records.length.toLocaleString()} player-season records loaded.`;
            populationStatus.textContent = extras.length ? `Includes ${extras.length} extra local dataset(s) from the local data service.` : "";
            fileError.hidden = true;
        } catch (error) {
            if (version !== loadVersion) return;
            fileStatus.textContent = "Player data could not be loaded.";
            fileError.textContent = `${error instanceof Error ? error.message : "Unable to load player data."} Refresh the page, or add a CSV under "Add your own data".`;
            fileError.hidden = false;
            setRecords([]);
        } finally {
            if (version === loadVersion) { fileInput.disabled = false; renderCasePanel(); }
        }
    }
    loadAutomatic();
}

// Squad-review handoff: /discovery?need=LB shows where Spurs are weakest at that position
// and can turn those stats into "at least 65th percentile" conditions.
let squadNeed = null;
const ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"}`;
function columnIdFor(metricId) {
    const metric = catalogue.metric(metricId);
    return metric.derived ? `advanced:${metric.derived}` : resultsCore.rawId(metric.source, metric.field);
}
async function loadSquadNeed() {
    try {
        const key = new URLSearchParams(location.search || "").get("need");
        if (!key || !/^[A-Z]{1,3}$/.test(key)) return;
        const response = await fetch("/data/squad_needs.json");
        if (!response.ok) return;
        const need = (await response.json()).positions[key];
        if (!need) return;
        const usable = need.stats.filter((stat) => stat.id && catalogue.metric(stat.id));
        const missing = need.stats.filter((stat) => !usable.includes(stat));
        squadNeed = { ...need, usable };
        squadNeedColumns = new Set(usable.map((stat) => columnIdFor(stat.id)));
        document.querySelector("#squad-need-heading").textContent = `What the data flags at ${need.label.toLowerCase()} (signal: ${need.need.toLowerCase()})`;
        document.querySelector("#squad-need-verdict").textContent = need.verdict;
        document.querySelector("#squad-need-stats").innerHTML = need.stats.map((stat) =>
            `<li><strong>${escapeHtml(stat.label)}</strong>: ${ordinal(stat.squadPercentile)} percentile${stat.direction === "lower" ? " (lower is better)" : ""}</li>`).join("");
        document.querySelector("#squad-need-note").textContent = [
            missing.length ? `${missing.map((stat) => stat.label).join(", ")} isn't available in Player discovery, so it can't be searched.` : "",
            "These stats are starred (★) in the results table.",
        ].filter(Boolean).join(" ");
        document.querySelector("#squad-need-panel").hidden = false;
        renderResults();
    } catch {
        // The page works without the handoff; nothing to show.
    }
}
document.querySelector("#squad-need-apply").addEventListener("click", () => {
    if (!squadNeed) return;
    positionInput.value = squadNeed.position;
    if (libraryGroups().find((group) => group.id === librarySelectedPosition)?.position !== positionInput.value) librarySelectedPosition = "";
    refreshRoles(); renderLibrary();
    sortInput.value = "fit";
    metricSelections = squadNeed.usable.map((stat) => ({
        id: stat.id, mode: "percentile", level: 3, direction: stat.direction,
        operator: stat.direction === "higher" ? ">=" : "<=", threshold: "",
    }));
    renderMetricSelections();
    currentPage = 0;
    renderResults();
    saveState();
    document.querySelector("#squad-need-status").textContent =
        `Search set to ${squadNeed.position} players at the 65th percentile or better in ${squadNeed.usable.map((stat) => stat.label).join(", ")}. Change the season or sliders below to widen it.`;
});
document.querySelector("#squad-need-dismiss").addEventListener("click", () => {
    squadNeed = null;
    squadNeedColumns = new Set();
    document.querySelector("#squad-need-panel").hidden = true;
    renderResults();
});
loadSquadNeed();

for (const control of [searchInput, sourceInput, positionInput, leagueInput, seasonInput, clubInput, minutesInput, sortInput]) {
    control.addEventListener(control === searchInput || control === minutesInput ? "input" : "change", () => {
        if (control === seasonInput) {
            // Follow the season default unless the minimum was changed by hand.
            if (minutesInput.value === defaultMinutes(previousSeason)) minutesInput.value = defaultMinutes(seasonInput.value);
            previousSeason = seasonInput.value;
        }
        if (control === positionInput) {
            if (libraryGroups().find((group) => group.id === librarySelectedPosition)?.position !== positionInput.value) librarySelectedPosition = "";
            refreshRoles(); renderLibrary();
        }
        if (control === sourceInput) { renderSources(); refreshMetricOptions(); }
        if ([sourceInput, positionInput, leagueInput, seasonInput, clubInput, minutesInput].includes(control)) renderMetricSelections();
        if (control === sortInput && resultPreferences.sort) {
            resultPreferences.sort = null;
            saveResultPreferences();
        }
        currentPage = 0; renderResults();
    });
}
sourceOptions.addEventListener("change", (event) => {
    const choice = event.target;
    if (!core.sources.includes(choice.dataset.sourceChoice)) return;
    if (choice.checked) selectedSources.add(choice.dataset.sourceChoice);
    else selectedSources.delete(choice.dataset.sourceChoice);
    renderSources();
    refreshMetricOptions();
    renderMetricSelections();
    currentPage = 0;
    renderResults();
});
providerOptions.addEventListener("change", (event) => {
    const label = event.target.dataset.providerChoice;
    if (!label || ![...records.map(reportedProvider), ...selectedProviders].includes(label)) return;
    if (event.target.checked) selectedProviders.add(label);
    else selectedProviders.delete(label);
    renderSources();
    refreshMetricAvailability();
    refreshMetricOptions();
    renderMetricSelections();
    currentPage = 0;
    renderResults();
});
previous.addEventListener("click", () => { currentPage--; renderResults(); });
next.addEventListener("click", () => { currentPage++; renderResults(); });
document.querySelector("#result-column-add").addEventListener("click", () => {
    const id = resultsChoice.value;
    if (!resultAvailable.includes(id)) return;
    if (!resultPreferences.columns.includes(id)) resultPreferences.columns.push(id);
    resultPreferences.hiddenAuto = resultPreferences.hiddenAuto.filter((item) => item !== id);
    saveResultPreferences();
    renderResults();
});
resultsList.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-result-action]");
    if (!button) return;
    const active = resultsCore.activeColumns(metricQueries().queries, columnQuery, thresholdQuery);
    const columns = resultsCore.displayed(resultPreferences, active);
    const id = button.dataset.resultId, index = columns.indexOf(id);
    if (index < 0) return;
    if (button.dataset.resultAction === "remove") {
        resultPreferences.columns = resultPreferences.columns.filter((item) => item !== id);
        if (active.includes(id) && !resultPreferences.hiddenAuto.includes(id)) resultPreferences.hiddenAuto.push(id);
    } else {
        const target = index + (button.dataset.resultAction === "up" ? -1 : 1);
        if (target < 0 || target >= columns.length) return;
        [columns[index], columns[target]] = [columns[target], columns[index]];
        resultPreferences.columns = columns;
    }
    saveResultPreferences();
    renderResults();
});
resultsHead.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-result-sort]");
    if (!button || !resultsCore.validId(button.dataset.resultSort)) return;
    const id = button.dataset.resultSort;
    resultPreferences.sort = { id, direction: resultPreferences.sort?.id === id && resultPreferences.sort.direction === "asc" ? "desc" : "asc" };
    currentPage = 0;
    saveResultPreferences();
    renderResults();
});
document.querySelector("#result-sort-clear").addEventListener("click", () => {
    resultPreferences.sort = null;
    currentPage = 0;
    saveResultPreferences();
    renderResults();
});
document.querySelector("#result-columns-reset").addEventListener("click", () => {
    if (!confirm("Reset result columns and numeric sorting? This replaces saved result preferences, including changes made in other tabs.")) return;
    try {
        if (!local) throw new Error("Local storage is unavailable.");
        const reset = resultsCore.initial(), raw = JSON.stringify(reset);
        localStorage.setItem(resultsCore.storageKey, raw);
        resultPreferences = reset;
        resultRaw = raw;
        resultStorageReady = true;
        resultError.hidden = true;
        currentPage = 0;
        renderResults();
    } catch (error) { showResultError(error); }
});
function shortlistEntry(row) {
    try { return shortlistStore ? shortlistStore.list().find((doc) => doc.source.reference === row.reference) || null : null; }
    catch { return null; }
}
// Each result gets Compare, Investigate + shortlist (opens notes) and Shortlist (stays here).
function rowActions(row) {
    const button = (data, label, extra = "") => `<button class="button button-secondary data-compare-button" type="button" ${data}="${row.id}"${extra}>${label}</button>`;
    const listed = shortlistEntry(row);
    return [
        button("data-row", selected.has(row.reference) ? "Remove" : "Compare", ` aria-pressed="${selected.has(row.reference)}"`),
        button("data-investigate", listed ? "Open notes" : "Investigate + shortlist"),
        listed ? button("data-shortlist", "On shortlist ✓", " disabled") : button("data-shortlist", "Shortlist"),
    ].join(" ");
}
// Saves the player to the shortlist (once) and returns his shortlist ID.
async function saveToShortlist(row) {
    const existing = shortlistEntry(row);
    if (existing) return existing.id;
    const id = crypto.randomUUID();
    if (shortlistStore) {
        const now = new Date().toISOString();
        await shortlistStore.save(globalThis.InvestigationCore.create(row, id, now), null, now);
    }
    return id;
}
async function openInvestigation(row) {
    try {
        const id = await saveToShortlist(row);
        sessionStorage.setItem(`tottenham-investigation-handoff:${id}`, JSON.stringify({ ...row, possibleDuplicateCount: possibleDuplicates(row) }));
        location.href = `/investigations#${id}`;
    } catch (error) {
        showStorageError(`Could not add the player to your shortlist: ${error.message}`);
    }
}
async function shortlistOnly(row) {
    try {
        await saveToShortlist(row);
        document.querySelector("#shortlist-status").textContent = `${row.name} (${row.team}, ${row.season}) added to your shortlist.`;
        renderResults();
    } catch (error) {
        showStorageError(`Could not add the player to your shortlist: ${error.message}`);
    }
}
tbody.addEventListener("click", (event) => {
    const investigate = event.target.closest("button[data-investigate]");
    if (investigate) {
        const row = records[Number(investigate.dataset.investigate)];
        return row ? openInvestigation(row) : undefined;
    }
    const shortlist = event.target.closest("button[data-shortlist]");
    if (shortlist) {
        const row = records[Number(shortlist.dataset.shortlist)];
        return row ? shortlistOnly(row) : undefined;
    }
    const button = event.target.closest("button[data-row]");
    if (!button) return;
    const id = Number(button.dataset.row);
    const row = records[id];
    if (!row) return;
    if (selected.has(row.reference)) {
        selected.delete(row.reference);
        renderResults();
        renderComparison();
        renderCompareSearch();
        return;
    }
    addToComparison(row);
    // Jump to the comparison so the "compare with anyone" search is right there.
    const search = document.querySelector("#compare-search");
    if (search.scrollIntoView) search.scrollIntoView({ block: "center" });
    if (search.focus) search.focus();
});
document.querySelector("#compare-search").addEventListener("input", renderCompareSearch);
// Selecting a scatter dot adds that player to the comparison, or takes him out, like the
// Compare button. It stays on the chart so you can pick several in a row.
document.querySelector("#scatter-chart").addEventListener("click", (event) => {
    const point = event.target.closest && event.target.closest("[data-scatter-row]");
    const row = point && records[Number(point.dataset.scatterRow)];
    if (!row) return;
    if (selected.has(row.reference)) {
        selected.delete(row.reference);
        renderResults();
        renderComparison();
        renderCompareSearch();
    } else addToComparison(row);
});
document.querySelector("#compare-search-results").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-compare-add]");
    const row = button && records[Number(button.dataset.compareAdd)];
    if (row) addToComparison(row);
});
document.querySelector("#data-clear").addEventListener("click", () => { selected.clear(); renderResults(); renderComparison(); renderCompareSearch(); });
unavailable.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-unavailable-reference]");
    if (!button) return;
    selected.delete(button.dataset.unavailableReference);
    renderResults();
    renderComparison();
});
for (const control of [queryInput, columnInput, columnOperator, columnValue]) {
    control.addEventListener(control === queryInput || control === columnValue ? "input" : "change", saveState);
}
document.querySelector("#data-reset").addEventListener("click", () => {
    searchInput.value = "";
    sourceInput.value = "";
    selectedSources.clear();
    selectedProviders.clear();
    refreshMetricAvailability();
    refreshMetricOptions("");
    renderSources();
    positionInput.value = "";
    librarySelectedPosition = "";
    populationOptions();
    clubInput.value = "";
    minutesInput.value = defaultMinutes(seasonInput.value);
    previousSeason = seasonInput.value;
    sortInput.value = "name";
    roleInput.value = "";
    previousRole = "";
    selectedRoleName = "";
    refreshRoles("");
    renderLibrary();
    metricInput.value = "";
    metricLogic.value = "and";
    roleAdd.disabled = true;
    metricAdd.disabled = true;
    queryInput.value = "";
    columnInput.value = "";
    columnOperator.value = ">=";
    columnValue.value = "";
    thresholdQuery = null;
    columnQuery = null;
    metricSelections = [];
    selected.clear();
    currentPage = 0;
    queryError.hidden = true;
    columnError.hidden = true;
    storageReady = sessionAvailable;
    renderMetricSelections();
    updateQueryStatuses();
    renderComparison();
    renderResults();
});

const libraryPosition = document.querySelector("#library-position");
const libraryRolePosition = document.querySelector("#library-role-position");
const libraryMetric = document.querySelector("#library-metric");
const libraryEditor = document.querySelector("#library-editor");
const libraryMetrics = document.querySelector("#library-metrics");
const libraryError = document.querySelector("#library-error");
let libraryDraft = null, libraryOriginal = null;

function libraryGroups() { return [...catalogue.positionGroups, ...libraryPositions]; }
function cloneProfile(value) { return JSON.parse(JSON.stringify(value)); }
function libraryDirty() { return libraryDraft && JSON.stringify(libraryDraft) !== libraryOriginal; }
function leaveLibraryDraft() { return !libraryDirty() || confirm("Discard unsaved role profile changes?"); }
function libraryMessage(message, error = false) {
    libraryError.hidden = !error;
    libraryError.textContent = error ? message : "";
    document.querySelector("#library-status").textContent = error ? "" : message;
}
function setLibraryResult(result) {
    roleRaw = result.raw;
    availableRoles = result.roles;
    libraryPositions = result.positions;
    customizedRoleIds = new Set(result.customized);
    refreshRoles(roleInput.value);
    renderLibrary();
}
async function libraryWrite(operation, success) {
    try {
        if (!roleStore) throw new Error("Local role storage is unavailable.");
        const result = await operation();
        setLibraryResult(result);
        libraryMessage(success);
        return true;
    } catch (error) {
        libraryMessage(error.message, true);
        return false;
    }
}
function renderLibrary() {
    const groups = libraryGroups(), group = groups.find((entry) => entry.id === librarySelectedPosition);
    libraryPosition.innerHTML = "";
    libraryPosition.add(new Option("Choose a position", ""));
    for (const entry of groups) libraryPosition.add(new Option(`${entry.label} (${entry.position})`, entry.id));
    libraryPosition.value = group ? group.id : "";
    const selectedRole = availableRoles.find((role) => role.id === roleInput.value);
    document.querySelector("#role-overview").textContent = selectedRole
        ? `${selectedRole.label} — ${selectedRole.description || "No description provided."}`
        : "Choose a position and role to load a starting profile.";
    document.querySelector("#library-roles").textContent = selectedRole
        ? `${selectedRole.label}: ${selectedRole.description || "No description provided."} · ${selectedRole.metrics.length} conditions · ${selectedRole.id.startsWith("custom:") ? (selectedRole.groupId ? "User-created" : "User-created, legacy unassigned") : customizedRoleIds.has(selectedRole.id) ? "Original template, customized" : "Original template"}`
        : "Select a role above to edit its saved profile.";
    libraryMetric.innerHTML = "";
    libraryMetric.add(new Option("Choose a metric", ""));
    const ids = new Set(resultAvailable.map((id) => {
        const parts = resultsCore.rawParts(id);
        return parts && parts.source === "Merged player seasons" ? mergedMetricsByField.get(parts.field) || id : id;
    }).filter((id) => catalogue.metric(id)));
    for (const derived of Object.keys(core.metrics)) {
        if (records.some((row) => core.thresholdValue(row, { metric: derived }) !== null)) ids.add(`advanced:${derived}`);
    }
    for (const metric of [...ids].map((id) => catalogue.metric(id)).sort((a, b) => a.label.localeCompare(b.label))) {
        libraryMetric.add(new Option(`${metric.label} (${metric.field}; ${metric.source})`, metric.id));
    }
    if (libraryDraft) renderLibraryEditor();
}
function renderLibraryEditor() {
    libraryEditor.hidden = !libraryDraft;
    if (!libraryDraft) return;
    const custom = libraryDraft.id.startsWith("custom:");
    document.querySelector("#library-editor-heading").textContent = `Profile: ${libraryDraft.label || "New role"}`;
    document.querySelector("#library-name").value = libraryDraft.label;
    document.querySelector("#library-name").disabled = !custom;
    document.querySelector("#library-description").value = libraryDraft.description || "";
    document.querySelector("#library-logic").value = libraryDraft.logic || "";
    libraryRolePosition.innerHTML = "";
    if (custom && !libraryDraft.groupId) libraryRolePosition.add(new Option("Legacy role: unassigned", ""));
    for (const group of libraryGroups().filter((entry) => entry.position === libraryDraft.position)) libraryRolePosition.add(new Option(`${group.label} (${group.position})`, group.id));
    libraryRolePosition.value = custom ? (libraryDraft.groupId || "") : librarySelectedPosition;
    libraryRolePosition.disabled = !custom;
    document.querySelector("#library-reset").disabled = custom;
    document.querySelector("#library-delete").disabled = !custom;
    document.querySelector("#library-use").disabled = !availableRoles.some((role) => role.id === libraryDraft.id);
    const available = availableMetricIds();
    libraryMetrics.innerHTML = libraryDraft.metrics.map((selection, index) => {
        const metric = catalogue.metric(selection.id);
        const invalid = core.compileMetricQueries([{ ...selection, field: metric.field }]).invalidFields.length > 0;
        const selected = selectedSourceFilter() || [...new Set(records.map((row) => row.source))];
        const others = selected.filter((source) => source !== metric.source);
        return `<div class="data-metric-row" data-library-index="${index}"><strong>${escapeHtml(metric.label)} (${escapeHtml(metric.field)})</strong>
            ${selection.mode === "percentile" ? '<p class="chart-caption">Saved as a percentile condition. Editing its numeric controls here switches it to manual; use the search slider and Save criteria to configure percentile levels.</p>' : ""}
            <p class="chart-caption">Source: ${escapeHtml(metric.source)} only${others.length ? `; not applicable to ${escapeHtml(others.join(", "))}` : ""}. ${available.has(selection.id) ? "" : "Unavailable in the selected loaded population. "}Measurement and comparability unverified.</p>
            <div class="data-metric-controls"><label>Comparison<select data-library-control="operator">${[[">=", "At least"], [">", "Above"], ["<=", "At most"], ["<", "Below"], ["=", "Equal to"], ["between", "Between (inclusive)"]].map(([value, label]) => `<option value="${escapeHtml(value)}"${selection.operator === value ? " selected" : ""}>${label}</option>`).join("")}</select></label>
            <label>Threshold<input type="text" inputmode="decimal" data-library-control="threshold" value="${escapeHtml(selection.threshold)}"></label>
            ${selection.operator === "between" ? `<label>Upper bound<input type="text" inputmode="decimal" data-library-control="thresholdMax" value="${escapeHtml(selection.thresholdMax || "")}"></label>` : ""}
            <button type="button" class="button button-secondary" data-library-remove>Remove</button></div>
            <p class="notice notice-warm" data-library-validation role="alert"${invalid ? "" : " hidden"}>Enter finite bounds in ascending order, or leave the condition blank.</p></div>`;
    }).join("");
}
function openLibraryRole(role) {
    libraryDraft = cloneProfile(role);
    libraryOriginal = JSON.stringify(libraryDraft);
    libraryEditor.hidden = false;
    renderLibraryEditor();
}
libraryPosition.addEventListener("change", () => {
    if (!leaveLibraryDraft()) { libraryPosition.value = librarySelectedPosition; return; }
    librarySelectedPosition = libraryPosition.value;
    libraryDraft = null;
    libraryEditor.hidden = true;
    const group = libraryGroups().find((entry) => entry.id === librarySelectedPosition);
    positionInput.value = group ? group.position : "";
    refreshRoles("");
    previousRole = "";
    selectedRoleName = "";
    renderLibrary();
    renderMetricSelections();
    currentPage = 0;
    renderResults();
});
document.querySelector("#library-open").addEventListener("click", () => {
    if (!leaveLibraryDraft()) return;
    const role = availableRoles.find((entry) => entry.id === roleInput.value);
    if (role) openLibraryRole(role);
    else libraryMessage("Select a role first.", true);
});
document.querySelector("#library-new").addEventListener("click", () => {
    const group = libraryGroups().find((entry) => entry.id === librarySelectedPosition);
    if (!group) { libraryMessage("Choose a position first.", true); return; }
    if (!leaveLibraryDraft()) return;
    openLibraryRole({ id: `custom:${crypto.randomUUID()}`, label: "", description: "", position: group.position, groupId: group.id, logic: "and", metrics: [] });
    libraryOriginal = null;
});
for (const [id, property] of [["library-name", "label"], ["library-description", "description"], ["library-logic", "logic"], ["library-role-position", "groupId"]]) {
    document.querySelector(`#${id}`).addEventListener(id === "library-logic" || id === "library-role-position" ? "change" : "input", (event) => {
        if (libraryDraft) libraryDraft[property] = event.target.value;
    });
}
document.querySelector("#library-metric-add").addEventListener("click", () => {
    if (!libraryDraft || !libraryMetric.value) { libraryMessage("Open a role and select an available metric.", true); return; }
    libraryDraft.metrics.push({ id: libraryMetric.value, operator: ">=", threshold: "" });
    renderLibraryEditor();
});
libraryMetrics.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-library-remove]");
    if (!button || !libraryDraft) return;
    libraryDraft.metrics.splice(Number(button.closest("[data-library-index]").dataset.libraryIndex), 1);
    renderLibraryEditor();
});
function updateLibraryMetric(event) {
    const control = event.target.dataset.libraryControl;
    if (!libraryDraft || !control || (event.type === "input" && control === "operator") || (event.type === "change" && control !== "operator")) return;
    const row = event.target.closest("[data-library-index]"), item = libraryDraft.metrics[Number(row.dataset.libraryIndex)];
    item[control] = event.target.value;
    if (item.mode === "percentile") item.mode = "manual";
    if (control === "operator") renderLibraryEditor();
    else row.querySelector("[data-library-validation]").hidden = !core.compileMetricQueries([{ ...item, field: catalogue.metric(item.id).field }]).invalidFields.length;
}
libraryMetrics.addEventListener("input", updateLibraryMetric);
libraryMetrics.addEventListener("change", updateLibraryMetric);
document.querySelector("#library-save").addEventListener("click", async () => {
    if (!libraryDraft) return;
    const role = cloneProfile(libraryDraft);
    role.label = role.label.trim();
    if (!role.label) { libraryMessage("Enter a role name.", true); return; }
    if (core.compileMetricQueries(role.metrics.map((item) => ({ ...item, field: catalogue.metric(item.id).field }))).invalidFields.length) {
        libraryMessage("Correct invalid numeric thresholds before saving.", true); return;
    }
    if (role.groupId === "") delete role.groupId;
    if (role.logic === "") delete role.logic;
    if (await libraryWrite(() => roleStore.write(role, false, roleRaw), `Saved ${role.label}.`)) openLibraryRole(availableRoles.find((entry) => entry.id === role.id));
});
document.querySelector("#library-use").addEventListener("click", () => {
    const role = libraryDraft && availableRoles.find((entry) => entry.id === libraryDraft.id);
    if (!role) return;
    if (libraryDirty() && !confirm("Use the saved role, not the unsaved edits?")) return;
    if (metricSelections.length && !confirm("Replace the current search criteria with this saved profile?")) return;
    positionInput.value = role.position;
    refreshRoles(role.id);
    previousRole = role.id;
    selectedRoleName = role.label;
    metricSelections = cloneProfile(role.metrics);
    if (role.logic) metricLogic.value = role.logic;
    renderMetricSelections();
    currentPage = 0;
    renderResults();
    location.hash = "player-search";
});
document.querySelector("#library-reset").addEventListener("click", async () => {
    if (!libraryDraft || !roleCore.defaults.has(libraryDraft.id) || !confirm("Reset this original template? Current search criteria stay unchanged.")) return;
    const id = libraryDraft.id;
    if (await libraryWrite(() => roleStore.write(libraryDraft, true, roleRaw), "Original template restored.")) openLibraryRole(availableRoles.find((role) => role.id === id));
});
document.querySelector("#library-delete").addEventListener("click", async () => {
    if (!libraryDraft || !libraryDraft.id.startsWith("custom:") || !confirm("Delete this custom role? Current search criteria stay unchanged.")) return;
    if (await libraryWrite(() => roleStore.write(libraryDraft, true, roleRaw), "Custom role deleted.")) {
        libraryDraft = null; libraryEditor.hidden = true; renderLibrary();
    }
});
document.querySelector("#library-position-create").addEventListener("click", async () => {
    const label = document.querySelector("#library-position-name").value.trim();
    if (!label) { libraryMessage("Enter a position name.", true); return; }
    if (!leaveLibraryDraft()) return;
    const position = { id: `position:${crypto.randomUUID()}`, label, position: document.querySelector("#library-position-code").value };
    if (await libraryWrite(() => roleStore.writePosition(position, false, roleRaw), `Created ${label}.`)) {
        librarySelectedPosition = position.id; libraryDraft = null; libraryEditor.hidden = true;
        positionInput.value = position.position; refreshRoles(""); previousRole = ""; selectedRoleName = "";
        renderLibrary(); renderMetricSelections(); currentPage = 0; renderResults();
    }
});
document.querySelector("#library-position-rename").addEventListener("click", async () => {
    const position = libraryPositions.find((entry) => entry.id === librarySelectedPosition);
    const label = document.querySelector("#library-position-name").value.trim();
    if (!position || !label) { libraryMessage("Select a custom position and enter its new name.", true); return; }
    await libraryWrite(() => roleStore.writePosition({ ...position, label }, false, roleRaw), `Renamed position to ${label}.`);
});
document.querySelector("#library-position-delete").addEventListener("click", async () => {
    const position = libraryPositions.find((entry) => entry.id === librarySelectedPosition);
    if (!position) { libraryMessage("Select a custom position.", true); return; }
    if (!leaveLibraryDraft() || !confirm(`Delete ${position.label}?`)) return;
    if (await libraryWrite(() => roleStore.writePosition(position, true, roleRaw), "Custom position deleted.")) {
        librarySelectedPosition = ""; libraryDraft = null; libraryEditor.hidden = true; renderLibrary();
    }
});
document.querySelector("#library-export").addEventListener("click", () => {
    try {
        if (!roleStore) throw new Error("Local role storage is unavailable.");
        const url = URL.createObjectURL(new Blob([roleStore.export()], { type: "application/json" }));
        const link = document.createElement("a");
        link.href = url; link.download = "tottenham-role-library.json"; link.click();
        URL.revokeObjectURL(url);
        libraryMessage("Role library exported.");
    } catch (error) { libraryMessage(error.message, true); }
});
document.querySelector("#library-import").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
        const text = await file.text();
        await libraryWrite(() => roleStore.import(text, roleRaw), "Role library imported without overwriting existing roles.");
    } catch (error) { libraryMessage(`Import failed: ${error.message}`, true); }
    event.target.value = "";
});
renderLibrary();
