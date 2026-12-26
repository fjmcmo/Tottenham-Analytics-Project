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

    // The percentile "pizza": one slice per stat, longer = higher percentile (100 = best in
    // his comparison group), coloured green 60+, grey 40-59, red under 40. Stats where less
    // is better are already flipped by the profile, so longer is always better. Missing stats
    // leave an empty slice. Drawn as SVG (the page's security policy blocks style="").
    function pizza(model) {
        const stats = model.sections.flatMap((section) => section.stats.map((item, index) => ({ ...item, section: section.label, first: index === 0 })));
        const width = 640, height = 470, cx = 320, cy = 232, inner = 36, outer = 158;
        const step = 2 * Math.PI / stats.length, gap = 0.035;
        const point = (radius, angle) => `${(cx + radius * Math.sin(angle)).toFixed(1)},${(cy - radius * Math.cos(angle)).toFixed(1)}`;
        const slice = (radius, a0, a1) => `M${point(inner, a0)} L${point(radius, a0)} A${radius.toFixed(1)} ${radius.toFixed(1)} 0 0 1 ${point(radius, a1)} L${point(inner, a1)} A${inner} ${inner} 0 0 0 ${point(inner, a0)} Z`;
        // Long stat names go on two lines so they fit beside the chart.
        const lines = (text) => {
            const words = text.split(" "), out = [""];
            for (const word of words) {
                // A short token like "%" stays with the word before it.
                if (out[out.length - 1] && word.length > 2 && (out[out.length - 1] + " " + word).length > 17) out.push(word);
                else out[out.length - 1] = out[out.length - 1] ? `${out[out.length - 1]} ${word}` : word;
            }
            return out;
        };
        const parts = stats.map((item, i) => {
            const a0 = i * step + gap / 2, a1 = (i + 1) * step - gap / 2, mid = (a0 + a1) / 2;
            const value = item.values[0];
            const name = item.label.replace(" / 90", "");
            const sin = Math.sin(mid);
            const anchor = sin > 0.15 ? "start" : sin < -0.15 ? "end" : "middle";
            const words = lines(value ? name : `${name} (n/a)`);
            const [lx, ly] = point(outer + 16, mid).split(",").map(Number);
            const label = `<text class="pizza-label${value ? "" : " is-missing"}" x="${lx}" y="${(ly - (words.length - 1) * 6.5).toFixed(1)}" text-anchor="${anchor}">${words.map((word, n) => `<tspan x="${lx}" dy="${n ? 13 : 0}">${escapeHtml(word)}</tspan>`).join("")}</text>`;
            const divider = item.first && i > 0 ? `<line class="pizza-sep" x1="${point(inner, i * step).split(",")[0]}" y1="${point(inner, i * step).split(",")[1]}" x2="${point(outer + 6, i * step).split(",")[0]}" y2="${point(outer + 6, i * step).split(",")[1]}"></line>` : "";
            const background = `<path class="pizza-bg" d="${slice(outer, a0, a1)}"></path>`;
            if (!value) return background + divider + label;
            const radius = inner + (outer - inner) * Math.max(value.percentile, 3) / 100;
            const inside = radius - inner > 30;
            const [nx, ny] = point(inside ? radius - 13 : radius + 11, mid).split(",");
            return `${background}<path class="pizza-slice ${tone(value.percentile)}" d="${slice(radius, a0, a1)}"><title>${escapeHtml(item.label)}: ${escapeHtml(value.value.toFixed(2))}, ${ordinal(value.percentile)} percentile${item.direction === "lower" ? " (lower is better)" : ""}</title></path>`
                + `<text class="pizza-num${inside ? " is-inside" : ""}" x="${nx}" y="${ny}" text-anchor="middle" dominant-baseline="central">${Math.round(value.percentile)}</text>${divider}${label}`;
        }).join("");
        const half = inner + (outer - inner) / 2;
        const summary = stats.map((item) => `${item.label} ${item.values[0] ? Math.round(item.values[0].percentile) : "not recorded"}`).join("; ");
        return `<svg class="pizza" viewBox="0 0 ${width} ${height}" role="img" aria-label="Percentile for each stat: ${escapeHtml(summary)}">${parts}<circle class="pizza-grid" cx="${cx}" cy="${cy}" r="${half}"></circle><circle class="pizza-core" cx="${cx}" cy="${cy}" r="${inner - 2}"></circle><text class="pizza-core-text" x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central">pct</text></svg>`;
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
        // Each part of his game as a coloured chip: the part and where it ranks.
        const glance = summary.sections.filter((section) => section.average !== null).map((section) =>
            `<li class="glance-chip ${tone(section.average)}" title="Average percentile ${Math.round(section.average)}"><span>${escapeHtml(section.label)}</span><strong>${escapeHtml(charts.band(section.average))}</strong></li>`).join("");
        const listItem = (item) => `<li><strong>${escapeHtml(item.label)}</strong>: ${escapeHtml(item.value.toFixed(2))}, ${ordinal(item.percentile)} percentile${item.direction === "lower" ? " (lower is better)" : ""}</li>`;
        const standouts = `<div class="type-lists">
        <div><h4>Stands out for</h4>${summary.strengths.length ? `<ul>${summary.strengths.map(listItem).join("")}</ul>` : "<p class=\"chart-caption\">Nothing in the top 25% of his group.</p>"}</div>
        <div><h4>Below average for</h4>${summary.weaknesses.length ? `<ul>${summary.weaknesses.map(listItem).join("")}</ul>` : "<p class=\"chart-caption\">Nothing in the bottom 25% of his group.</p>"}</div></div>`;
        const detail = model.sections.map((section) => `<h4>${escapeHtml(section.label)}</h4>${section.stats.map((item) => {
            const value = item.values[0];
            const label = `${escapeHtml(item.label)}${item.direction === "lower" ? " <small>(lower is better)</small>" : ""}`;
            return value ? percentileBar(label, value.percentile, `${escapeHtml(value.value.toFixed(2))} · <strong>${ordinal(value.percentile)}</strong>`)
                : `<div class="pct-row"><span class="pct-label">${label}</span><span class="pct-track empty" aria-hidden="true"></span><span class="pct-value">not recorded</span></div>`;
        }).join("")}`).join("");
        return `${thin}<p class="chart-caption">Ranked against ${group.size} ${who} with ${group.minMinutes}+ minutes. Percentiles: 50 is a typical player, 100 the best in the group.</p>
        <div class="profile-layout">
            <figure class="pizza-wrap">${pizza(model)}<figcaption class="chart-caption">Each slice is one stat; the longer it is, the higher his percentile. Green 60+, grey 40–59, red under 40. Stats where less is better are flipped, so longer is always better.</figcaption></figure>
            <div class="profile-side"><h3>His game at a glance</h3><ul class="glance-chips">${glance}</ul>${standouts}</div>
        </div>
        <details class="type-detail"><summary>Every stat, with his numbers</summary><div class="pct-chart">${detail}</div></details>`;
    }

    const api = { html, tone, ordinal, escapeHtml };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    else root.PlayerProfile = api;
})(globalThis);
