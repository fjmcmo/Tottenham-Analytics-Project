"use strict";

// "What type of player is he?": the charts shown in a player's Shortlist notes and when
// you open a player on the Squad page. One file, so both pages always show the same thing.
(function (root) {
    const charts = typeof module !== "undefined" && module.exports ? require("./scouting-charts.js") : root.ScoutingCharts;

    function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, (character) => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
        })[character]);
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

    // The charts for one player-season (row), ranked against everyone in rows at his position,
    // league and season. Returns HTML, or a short message when there's nothing to compare against.
    function html(rows, row) {
        const position = String(row.position).split(",")[0].trim();
        const model = charts.profile(rows, [row], position);
        if (model.error) return `<p class="chart-caption">${escapeHtml(model.error)}</p>`;
        const group = model.comparisonGroups[0];
        if (group.size < 10) return `<p class="chart-caption">Only ${group.size} ${escapeHtml(position)} players in ${escapeHtml(group.league)} ${escapeHtml(group.season)} have ${group.minMinutes}+ minutes, too few to rank him fairly.</p>`;
        const summary = charts.typeSummary(model);
        const who = `${escapeHtml(position)} players in ${escapeHtml(group.league)}, ${escapeHtml(group.season)}`;
        const thin = row.minutes !== null && row.minutes < group.minMinutes
            ? `<p class="notice notice-warm">He has played ${row.minutes} minutes, fewer than the ${group.minMinutes} the comparison group needs, so treat these percentiles as rough.</p>` : "";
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

    const api = { html, tone, ordinal, escapeHtml };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    else root.PlayerProfile = api;
})(globalThis);
