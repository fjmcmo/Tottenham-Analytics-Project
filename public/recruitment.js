"use strict";

const demoPlayers = recruitmentDemoPlayers;

const categories = [
    ["attacking", "Attacking"],
    ["passing", "Passing & progression"],
    ["defending", "Defending"],
    ["retention", "Ball retention"],
];
const selected = new Set();
const byId = new Map(demoPlayers.map((player) => [player.id, player]));
const search = document.querySelector("#recruit-search");
const position = document.querySelector("#recruit-position");
const league = document.querySelector("#recruit-league");
const season = document.querySelector("#recruit-season");
const sort = document.querySelector("#recruit-sort");
const results = document.querySelector("#recruit-results");
const comparison = document.querySelector("#comparison-content");
const comparisonMessage = document.querySelector("#comparison-message");
const profile = document.querySelector("#profile-content");
const profileEmpty = document.querySelector("#profile-empty");

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[character]);
}

function display(value) {
    return value == null ? "Not available" : escapeHtml(value);
}

function addOptions(select, key) {
    for (const value of [...new Set(demoPlayers.map((player) => player[key]))].sort()) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = value;
        select.append(option);
    }
}

function renderResults() {
    const query = search.value.trim().toLocaleLowerCase();
    const filtered = demoPlayers.filter((player) =>
        `${player.name} ${player.club}`.toLocaleLowerCase().includes(query) &&
        (!position.value || player.position === position.value) &&
        (!league.value || player.league === league.value) &&
        (!season.value || player.season === season.value)
    );
    filtered.sort((a, b) => {
        const numeric = { score: b.score - a.score, age: a.age - b.age, minutes: b.minutes - a.minutes };
        return (numeric[sort.value] || 0) || a.name.localeCompare(b.name);
    });
    document.querySelector("#result-count").textContent = `${filtered.length} demo ${filtered.length === 1 ? "profile" : "profiles"}`;
    document.querySelector("#recruit-empty").hidden = filtered.length !== 0;
    results.innerHTML = filtered.map((player) => `
        <article class="player-card">
            <div class="player-card-top"><span class="position-chip">${escapeHtml(player.position)}</span><span class="age-chip">${player.age} yrs</span></div>
            <h3>${escapeHtml(player.name)}</h3>
            <p class="recruitment-meta">${escapeHtml(player.club)} · ${escapeHtml(player.league)}<br>${escapeHtml(player.season)} · fictional</p>
            <div class="card-metrics"><div><span>Mock score</span><strong>${player.score}/100</strong></div><div><span>Minutes</span><strong>${player.minutes.toLocaleString()}</strong></div><div><span>Data</span><strong>Demo</strong></div></div>
            <div class="recruitment-card-actions">
                <button class="button button-primary" type="button" data-profile="${escapeHtml(player.id)}">View profile</button>
                <button class="button button-secondary" type="button" data-compare="${escapeHtml(player.id)}" aria-pressed="${selected.has(player.id)}">${selected.has(player.id) ? "Remove comparison" : "Add to compare"}</button>
            </div>
        </article>`).join("");
}

function renderComparison() {
    const players = [...selected].map((id) => byId.get(id));
    if (players.length < 2) {
        comparison.innerHTML = "";
        comparisonMessage.textContent = players.length ? "1 selected. Select at least one more profile to compare." : "Select at least two profiles to compare.";
        return;
    }
    comparisonMessage.textContent = `${players.length} fictional profiles selected. Scores and statistics below are illustrative only.`;
    const fields = [
        ["Club", (p) => p.club], ["Position", (p) => p.position], ["League", (p) => p.league],
        ["Season", (p) => p.season], ["Age", (p) => p.age], ["Minutes", (p) => p.minutes.toLocaleString()],
        ["Mock score / 100", (p) => p.score], ...categories.map(([key, label]) => [`${label} (mock category score)`, (p) => p[key]]),
    ];
    comparison.innerHTML = `<div class="table-wrap"><table class="evidence-table">
        <thead><tr><th scope="col">Demo measure</th>${players.map((p) => `<th scope="col">${escapeHtml(p.name)}</th>`).join("")}</tr></thead>
        <tbody>${fields.map(([label, getter]) => `<tr><th scope="row">${escapeHtml(label)}</th>${players.map((p) => `<td>${display(getter(p))}</td>`).join("")}</tr>`).join("")}</tbody>
    </table></div>`;
}

function renderProfile(player) {
    profileEmpty.hidden = true;
    profile.innerHTML = `
        <div class="recruitment-profile-heading">
            <div><h3>${escapeHtml(player.name)}</h3><p class="recruitment-meta">${escapeHtml(player.position)} · ${escapeHtml(player.club)} · ${escapeHtml(player.league)} · ${escapeHtml(player.season)}</p></div>
            <div class="recruitment-score"><strong>${player.score}<small> / 100</small></strong><small>Placeholder suitability score</small></div>
        </div>
        <p class="notice notice-warm">Fictional profile and arbitrary display values. This score is not calculated and has no scouting meaning.</p>
        <div class="card-metrics"><div><span>Age</span><strong>${player.age}</strong></div><div><span>Minutes</span><strong>${player.minutes.toLocaleString()}</strong></div><div><span>Confidence</span><strong>Not assessed</strong></div></div>
        <div class="recruitment-profile-grid">
            <section class="recruitment-profile-box"><h4>Illustrative category scores</h4>
                ${categories.map(([key, label]) => `<div class="recruitment-bar-row"><div class="recruitment-bar-label"><span>${escapeHtml(label)}</span><strong>${player[key] == null ? "Not available" : `${player[key]} / 100`}</strong></div>${player[key] == null ? "" : `<span class="recruitment-track" aria-hidden="true"><span class="recruitment-fill" style="width:${player[key]}%"></span></span>`}</div>`).join("")}
            </section>
            <section class="recruitment-profile-box"><h4>Illustrative metric percentiles</h4>
                ${player.metrics.map((metric) => `<div class="recruitment-bar-row"><div class="recruitment-bar-label"><span>${escapeHtml(metric.label)} · ${display(metric.value)}</span><strong>${metric.percentile == null ? "Not available" : `P${metric.percentile}`}</strong></div>${metric.percentile == null ? "" : `<span class="recruitment-track" aria-hidden="true"><span class="recruitment-fill" style="width:${metric.percentile}%"></span></span>`}</div>`).join("")}
                <p class="recruitment-note">Bars are mock placeholders, not actual metrics or peer comparisons.</p>
            </section>
        </div>
        <p class="recruitment-note">Future profiles will require verified role peers, source-specific metrics, sample sizes and a documented calculation. Missing data is not zero.</p>`;
    document.querySelector("#profile").scrollIntoView({ behavior: "smooth", block: "start" });
}

addOptions(position, "position");
addOptions(league, "league");
addOptions(season, "season");
for (const control of [search, position, league, season, sort]) {
    control.addEventListener(control === search ? "input" : "change", renderResults);
}
results.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const profileId = button.dataset.profile;
    const compareId = button.dataset.compare;
    if (profileId && byId.has(profileId)) renderProfile(byId.get(profileId));
    if (compareId && byId.has(compareId)) {
        if (selected.has(compareId)) selected.delete(compareId);
        else if (selected.size < 3) selected.add(compareId);
        else {
            comparisonMessage.textContent = "You can compare up to three profiles. Remove one before adding another.";
            return;
        }
        renderResults();
        renderComparison();
    }
});
document.querySelector("#clear-comparison").addEventListener("click", () => {
    selected.clear();
    renderResults();
    renderComparison();
});
renderResults();
