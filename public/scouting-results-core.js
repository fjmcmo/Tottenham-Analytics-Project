"use strict";

(function (root) {
    const data = typeof module !== "undefined" && module.exports ? require("./scouting-data-core.js") : root.ScoutingDataCore;
    const catalogue = typeof module !== "undefined" && module.exports ? require("./scouting-catalogue.js") : root.ScoutingCatalogue;
    const storageKey = "tottenham-discovery-results-v1";
    const common = {
        "common:appearances": { label: "Appearances", field: "appearances" },
        "common:minutes": { label: "Minutes", field: "minutes" },
        "common:goals": { label: "Goals", field: "goals" },
        "common:assists": { label: "Assists", field: "assists" },
        "derived:goals90": { label: "Goals / 90 (merged)", field: "goals", rate: true },
        "derived:assists90": { label: "Assists / 90 (merged)", field: "assists", rate: true },
    };
    const mergedFields = new Map(catalogue.datasets["merged-player-seasons"].fields.map((field) => [field.field, field]));
    const defaults = ["common:appearances", "common:minutes", "common:goals", "common:assists", "derived:goals90", "derived:assists90"];
    const rawId = data.rawFieldId, rawParts = data.parseRawFieldId;

    function validId(id) {
        return typeof id === "string" && (Object.hasOwn(common, id) || !!rawParts(id) ||
            (id.startsWith("advanced:") && Object.hasOwn(data.metrics, id.slice(9))));
    }

    function initial() { return { version: 1, columns: [...defaults], hiddenAuto: [], sort: null }; }

    function parse(raw) {
        if (raw === null) return initial();
        const value = JSON.parse(raw);
        if (!value || value.version !== 1 || !Array.isArray(value.columns) || !Array.isArray(value.hiddenAuto) ||
            value.columns.some((id) => !validId(id)) || value.hiddenAuto.some((id) => !validId(id)) ||
            new Set(value.columns).size !== value.columns.length || new Set(value.hiddenAuto).size !== value.hiddenAuto.length ||
            !(value.sort === null || (value.sort && validId(value.sort.id) && ["asc", "desc"].includes(value.sort.direction)))) {
            throw new Error("Saved results preferences have an invalid or unsupported format.");
        }
        return value;
    }

    function describe(id) {
        if (Object.hasOwn(common, id)) return { ...common[id], id, note: common[id].rate ? "Calculated per 90; merged rows only, scope unverified." : "Source-reported values; definitions and scopes may differ." };
        if (id.startsWith("advanced:") && Object.hasOwn(data.metrics, id.slice(9))) {
            const metric = data.metrics[id.slice(9)];
            return { id, label: metric.label, note: `${metric.source || "Merged player seasons"} calculation; scope and identity unverified.` };
        }
        const parts = rawParts(id);
        if (!parts) throw new Error("Invalid results column.");
        const meta = parts.source === "Merged player seasons" ? mergedFields.get(parts.field) : null;
        return {
            id, ...parts, label: `${meta?.label || parts.field} (${parts.field}) — ${parts.source}`,
            note: meta ? `${meta.category}; ${meta.classification}; unit ${meta.unit ? `${meta.unit} (${meta.unitStatus})` : "unverified"}; definition ${meta.verification.definition}; provenance ${meta.verification.provenance}.` :
                "Original source field; definition, unit and provenance unverified.",
        };
    }

    function available(rows) {
        const ids = new Set();
        for (const id of Object.keys(common)) {
            if (rows.some((row) => value(row, id) !== null)) ids.add(id);
        }
        for (const row of rows) {
            for (const [field, raw] of Object.entries(row.raw)) {
                if (data.rawNumber(raw) !== null) ids.add(rawId(row.source, field));
            }
        }
        return [...ids];
    }

    function value(row, id) {
        if (Object.hasOwn(common, id)) {
            const info = common[id];
            if (row.aggregate && info.rate) return data.thresholdValue(row, { metric: info.field });
            if (info.rate) return row.source === "Merged player seasons" ? data.per90(row[info.field], row.minutes) : null;
            return row[info.field] ?? null;
        }
        if (id.startsWith("advanced:")) return data.thresholdValue(row, { metric: id.slice(9) });
        const parts = rawParts(id);
        return parts && row.source === parts.source ? data.rawNumber(row.raw[parts.field]) : null;
    }

    function display(row, id) {
        const parts = rawParts(id);
        if (parts) {
            const raw = row.source === parts.source ? row.raw[parts.field] : undefined;
            return typeof raw === "string" && data.rawNumber(raw) !== null ? raw : "Not reported";
        }
        const number = value(row, id);
        if (number === null) return "Not reported";
        return id.startsWith("derived:") || id.startsWith("advanced:") ? number.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : number.toLocaleString();
    }

    function activeColumns(queries, columnQuery, thresholdQuery) {
        const ids = queries.map((query) => query.derived ? `advanced:${query.derived}` : rawId(query.source || "Merged player seasons", query.field));
        if (columnQuery) ids.push(rawId("Merged player seasons", columnQuery.field));
        if (thresholdQuery) ids.push(`advanced:${thresholdQuery.metric}`);
        return [...new Set(ids)];
    }

    function displayed(prefs, active) {
        const columns = [...prefs.columns];
        for (const id of active) if (!columns.includes(id) && !prefs.hiddenAuto.includes(id)) columns.push(id);
        return columns;
    }

    function compare(a, b, sort) {
        const av = value(a, sort.id), bv = value(b, sort.id);
        if (av === null && bv !== null) return 1;
        if (bv === null && av !== null) return -1;
        if (av !== null && bv !== null && av !== bv) return (av - bv) * (sort.direction === "asc" ? 1 : -1);
        return a.name.localeCompare(b.name) || a.reference.localeCompare(b.reference);
    }

    function groups(row) {
        const groups = new Map();
        for (const [field, raw] of Object.entries(row.raw)) {
            const meta = row.source === "Merged player seasons" ? mergedFields.get(field) : null;
            const category = meta?.category || "Other source fields (unmapped)";
            if (!groups.has(category)) groups.set(category, []);
            groups.get(category).push({
                field, raw, label: meta?.label || field,
                note: meta ? `${meta.classification}; unit ${meta.unit ? `${meta.unit} (${meta.unitStatus})` : "unverified"}; definition ${meta.verification.definition}; provenance ${meta.verification.provenance}; scope ${meta.verification.scope}.` :
                    "Definition, unit, provenance and scope unverified.",
            });
        }
        return [...groups].map(([label, fields]) => ({ label, fields }));
    }

    const api = { storageKey, initial, parse, rawId, rawParts, validId, describe, available, value, display, activeColumns, displayed, compare, groups };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    else root.ScoutingResultsCore = api;
})(globalThis);
