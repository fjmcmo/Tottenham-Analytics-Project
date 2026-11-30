"use strict";

(function (root) {
    const data = typeof module !== "undefined" && module.exports ? require("./scouting-data-core.js") : root.ScoutingDataCore;
    const catalogue = typeof module !== "undefined" && module.exports ? require("./scouting-catalogue.js") : root.ScoutingCatalogue;
    const storageKey = "tottenham-player-discovery-v1";
    const handoffKey = "tottenham-discovery-case-handoff-v1";
    const sessionKey = "tottenham-discovery-case-session-v1";
    const operators = [">=", ">", "<=", "<", "="];
    const names = ["search", "source", "position", "league", "season", "minutes", "sort", "role", "metric", "query", "column", "columnOperator", "columnValue"];

    function validMetricSelections(selections) {
        return Array.isArray(selections) && !selections.some((item) => !item || !catalogue.metric(item.id) ||
            ![...operators, "between"].includes(item.operator) || typeof item.threshold !== "string" ||
            (item.thresholdMax !== undefined && typeof item.thresholdMax !== "string") ||
            (item.mode !== undefined && !["manual", "percentile"].includes(item.mode)) ||
            (item.level !== undefined && (!Number.isInteger(item.level) || item.level < 0 || item.level > 5)) ||
            (item.direction !== undefined && !["", "higher", "lower"].includes(item.direction)));
    }

    function validate(state) {
        const c = state?.controls;
        if (!state || state.version !== 1 || !c || names.some((name) => typeof c[name] !== "string") ||
            !validMetricSelections(state.metricSelections) || !Array.isArray(state.selected) || state.selected.length > 3 ||
            (state.metricLogic !== undefined && !["and", "or"].includes(state.metricLogic)) ||
            state.selected.some((item) => !item || typeof item.reference !== "string" || typeof item.label !== "string") ||
            new Set(state.selected.map((item) => item.reference)).size !== state.selected.length ||
            (state.thresholdQuery !== null && (!state.thresholdQuery || !Object.hasOwn(data.metrics, state.thresholdQuery.metric) || ![">=", ">", "<=", "<"].includes(state.thresholdQuery.operator) || !Number.isFinite(state.thresholdQuery.threshold))) ||
            (state.columnQuery !== null && (!state.columnQuery || typeof state.columnQuery.field !== "string" || !operators.includes(state.columnQuery.operator) || !Number.isFinite(state.columnQuery.threshold))) ||
            !["", "GK", "DF", "MF", "FW"].includes(c.position) ||
            (c.club !== undefined && typeof c.club !== "string") ||
            (state.sources !== undefined && (!Array.isArray(state.sources) || state.sources.some((source) => !data.sources.includes(source)) || new Set(state.sources).size !== state.sources.length)) ||
            (state.providers !== undefined && (!Array.isArray(state.providers) || state.providers.some((provider) => typeof provider !== "string" || !provider.trim()) || new Set(state.providers).size !== state.providers.length)) ||
            (c.source === "__multiple__" && !Array.isArray(state.sources)) ||
            !["fit", "name", "minutes", "goals90", "assists90", "shots90"].includes(c.sort) ||
            !operators.includes(c.columnOperator) ||
            (c.roleName !== undefined && typeof c.roleName !== "string") ||
            (c.positionGroup !== undefined && typeof c.positionGroup !== "string") ||
            (c.metric && !catalogue.metric(c.metric)) ||
            (state.datasets !== undefined && (!Array.isArray(state.datasets) || state.datasets.some((item) =>
                !item || typeof item.source !== "string" || !item.source || typeof item.fingerprint !== "string" || !/^[0-9a-f]{64}$/.test(item.fingerprint)) ||
                new Set(state.datasets.map((item) => `${item.source}:${item.fingerprint}`)).size !== state.datasets.length))) {
            throw new Error("Saved search has an unsupported or invalid format.");
        }
        return state;
    }

    function capture(state) {
        validate(state);
        const minutes = data.rawNumber(state.controls.minutes);
        if (minutes === null || minutes < 0) throw new Error("Correct the Discovery minimum minutes before capturing this search.");
        const { controls, metricSelections, thresholdQuery, columnQuery, datasets, metricLogic, sources, providers } = state;
        return JSON.parse(JSON.stringify({
            version: 1, controls, metricSelections, thresholdQuery, columnQuery,
            datasets: datasets || [], selected: [], metricLogic: metricLogic || "and",
            ...(sources !== undefined ? { sources } : {}),
            ...(providers !== undefined ? { providers } : {}),
        }));
    }

    function describe(state) {
        validate(state);
        const c = state.controls;
        const lines = [
            `Name/club: ${c.search || "any"}; source: ${c.source === "__multiple__" ? (state.sources.join(", ") || "none selected") : c.source || "all"}; position: ${c.position || "all"}; league: ${c.league === "__top_five__" ? "five major leagues" : c.league || "all"}; season: ${c.season === "__merged_average__" ? "2024/25 + 2025/26 (locally confirmed pairs only)" : c.season || "all"}; club: ${c.club || "all"}; minimum minutes: ${c.minutes}.`,
            `Source-reported provider labels: ${state.providers?.length ? state.providers.join(", ") : "all, including unreported"}.`,
            `Sort: ${c.sort}; role lens: ${c.roleName || catalogue.discoveryRoles.find((role) => role.id === c.role)?.label || (c.role ? `${c.role} (template unavailable)` : "none")} (lens alone does not filter).`,
            `Metric conditions: strict ${(state.metricLogic || "and").toUpperCase()} logic; conditions do not match records from another source.`,
        ];
        for (const selection of state.metricSelections) {
            const metric = catalogue.metric(selection.id);
            const compiled = data.compileMetricQueries([{ field: metric.field, ...selection }]);
            const condition = selection.operator === "between" ? `between ${selection.threshold} and ${selection.thresholdMax || ""}` : `${selection.operator} ${selection.threshold}`;
            lines.push(`${metric.label} (${metric.field}; ${metric.source}): ${selection.mode === "percentile" ? `dynamic ${data.percentileLevels[selection.level ?? 2].label} percentile, direction ${selection.direction || "not selected"}; threshold recalculated for the loaded population; ` : ""}${compiled.queries.length ? `${condition} (active, this source only)` : compiled.invalidFields.length ? `invalid ${condition}; not applied` : "blank; not applied"}.`);
        }
        lines.push(state.thresholdQuery ? `Advanced statistic: ${data.metrics[state.thresholdQuery.metric].label} ${state.thresholdQuery.operator} ${state.thresholdQuery.threshold} (active).` : "Advanced statistic: not applied.");
        lines.push(state.columnQuery ? `Raw column: ${state.columnQuery.field} ${state.columnQuery.operator} ${state.columnQuery.threshold} (active).` : "Raw column: not applied.");
        if (c.query) lines.push(`Statistic input text: "${c.query}" (only the active filter above is applied).`);
        if (c.column || c.columnValue) lines.push(`Raw column input: ${c.column || "none"} ${c.columnOperator} ${c.columnValue || "(blank)"} (only the active filter above is applied).`);
        return lines;
    }

    function datasetsFor(rows) {
        const result = new Map();
        for (const row of rows) {
            const [fingerprint, source] = JSON.parse(row.reference);
            result.set(`${source}:${fingerprint}`, { source, fingerprint });
        }
        return [...result.values()].sort((a, b) => a.source.localeCompare(b.source) || a.fingerprint.localeCompare(b.fingerprint));
    }

    function datasetDifference(expected, actual) {
        if (!expected || !expected.length) return { unknown: true, missing: [], additional: actual };
        const key = (entry) => `${entry.source}:${entry.fingerprint}`;
        const wanted = new Set(expected.map(key)), present = new Set(actual.map(key));
        return { unknown: false, missing: expected.filter((entry) => !present.has(key(entry))), additional: actual.filter((entry) => !wanted.has(key(entry))) };
    }

    const api = { storageKey, handoffKey, sessionKey, validate, validMetricSelections, capture, describe, datasetsFor, datasetDifference };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    else root.ScoutingSearchState = api;
})(globalThis);
