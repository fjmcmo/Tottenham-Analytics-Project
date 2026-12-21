"use strict";

(function (root) {
    const searchState = typeof module !== "undefined" && module.exports ? require("./scouting-search-state.js") : root.ScoutingSearchState;
    const storageKey = "tottenham-recruitment-cases-v1";
    const lockName = storageKey;
    const caseStatuses = ["Research", "Open", "On hold", "Closed", "Archived"];
    const priorities = ["", "Low", "Medium", "High"];
    const candidateStatuses = ["Identified", "Under investigation", "Video review pending", "Further assessment needed", "Recommended", "Ruled out"];
    const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const isId = (value) => typeof value === "string" && idPattern.test(value);
    const isText = (value) => typeof value === "string";
    // A case's report: recommendation is "" (not decided), "none" (no signing for now) or the
    // id of one of the case's players. completedAt is "" until the report is filed.
    const reportFields = ["summary", "recommendation", "why", "risks", "nextSteps", "completedAt"];
    const emptyReport = () => Object.fromEntries(reportFields.map((key) => [key, ""]));

    function validate(doc) {
        if (!doc || doc.version !== 1 || !isId(doc.id) || !Number.isInteger(doc.revision) || doc.revision < 0 ||
            !(doc.revision === 0 ? doc.token === "" : isId(doc.token)) || !isText(doc.createdAt) || !isText(doc.updatedAt) ||
            !["title", "position", "role", "description", "conditions", "uncertainties", "questions"].every((key) => isText(doc[key])) ||
            !doc.title.trim() || !caseStatuses.includes(doc.status) || !priorities.includes(doc.priority) ||
            !Array.isArray(doc.candidates)) throw new Error("Invalid or unsupported recruitment case.");
        if (doc.assessment !== null) {
            const evidence = doc.assessment;
            if (!evidence || !["key", "title", "sourceWindow", "limitations", "capturedAt"].every((key) => isText(evidence[key]) && evidence[key].trim()) ||
                !/^[a-z0-9-]+$/.test(evidence.key) || !Array.isArray(evidence.excerpts) || !evidence.excerpts.length ||
                evidence.excerpts.some((item) => !item || !isText(item.heading) || !item.heading.trim() || !isText(item.text) || !item.text.trim())) {
                throw new Error("Assessment evidence must include its source, limitations and selected excerpts.");
            }
        }
        if (doc.searchCriteria !== undefined && doc.searchCriteria !== null) {
            searchState.capture(doc.searchCriteria);
            if (doc.searchCriteria.selected.length) throw new Error("Case search criteria cannot contain comparison selections.");
        }
        if (doc.unsupportedCriteria !== undefined && !isText(doc.unsupportedCriteria)) throw new Error("Invalid descriptive search notes.");
        // The written-up findings (step 4). Cases saved before reports existed have none.
        if (doc.report !== undefined && doc.report !== null) {
            const report = doc.report;
            if (!report || !reportFields.every((key) => isText(report[key])) ||
                !(report.recommendation === "" || report.recommendation === "none" || isId(report.recommendation)) ||
                (report.completedAt && !report.summary.trim())) {
                throw new Error("Invalid case report: a filed report needs a summary of findings.");
            }
        }
        if (doc.candidates.some((entry) => !entry || !isId(entry.investigationId) ||
            !candidateStatuses.includes(entry.status) || !isText(entry.notes)) ||
            new Set(doc.candidates.map((entry) => entry.investigationId)).size !== doc.candidates.length) {
            throw new Error("Invalid or duplicate investigation reference in shortlist.");
        }
        return doc;
    }

    function create(id, now) {
        if (!isId(id) || !isText(now)) throw new Error("Invalid case identity or timestamp.");
        return {
            version: 1, id, revision: 0, token: "", createdAt: now, updatedAt: now,
            title: "", position: "", role: "", description: "", priority: "", status: "Research",
            conditions: "", uncertainties: "", questions: "", assessment: null, candidates: [],
            searchCriteria: null, unsupportedCriteria: "", report: emptyReport(),
        };
    }

    function parse(raw) {
        if (raw === null) return { version: 1, cases: [] };
        const collection = JSON.parse(raw);
        if (!collection || collection.version !== 1 || !Array.isArray(collection.cases)) throw new Error("Unsupported recruitment case storage format.");
        for (const doc of collection.cases) {
            validate(doc);
            if (doc.revision === 0) throw new Error("Unsaved cases cannot be imported or restored.");
        }
        if (new Set(collection.cases.map((doc) => doc.id)).size !== collection.cases.length) throw new Error("Duplicate case IDs.");
        return collection;
    }

    function shortlist(candidates, investigations) {
        const byId = new Map(investigations.map((item) => [item.id, item]));
        const counts = new Map();
        for (const candidate of candidates) {
            const doc = byId.get(candidate.investigationId);
            if (doc) counts.set(doc.source.reference, (counts.get(doc.source.reference) || 0) + 1);
        }
        return candidates.map((candidate) => {
            const investigation = byId.get(candidate.investigationId) || null;
            return { candidate, investigation, duplicateSource: !!investigation && counts.get(investigation.source.reference) > 1 };
        });
    }

    function createStore(storage, locks, newToken) {
        const read = () => parse(storage.getItem(storageKey));
        const locked = (operation) => {
            if (!locks || typeof locks.request !== "function") throw new Error("This browser cannot safely coordinate case edits. Saving is disabled.");
            return locks.request(lockName, operation);
        };
        const token = () => {
            const value = newToken();
            if (!isId(value)) throw new Error("Could not create a case revision token.");
            return value;
        };
        return {
            list: () => read().cases,
            save: (doc, expectedToken, now) => locked(() => {
                validate(doc);
                const data = read();
                const index = data.cases.findIndex((entry) => entry.id === doc.id);
                const previous = index < 0 ? null : data.cases[index];
                if ((previous && previous.token !== expectedToken) || (!previous && expectedToken !== null)) {
                    throw new Error("Conflict: this case changed or was deleted in another tab. Your edits were not saved.");
                }
                const saved = { ...doc, revision: previous ? previous.revision + 1 : 1, token: token(), updatedAt: now };
                validate(saved);
                if (previous) data.cases[index] = saved; else data.cases.push(saved);
                storage.setItem(storageKey, JSON.stringify(data));
                return saved;
            }),
            remove: (id, expectedToken) => locked(() => {
                const data = read();
                const index = data.cases.findIndex((entry) => entry.id === id);
                if (index < 0 || data.cases[index].token !== expectedToken) throw new Error("Conflict: this case changed or was deleted. Nothing was deleted.");
                data.cases.splice(index, 1);
                storage.setItem(storageKey, JSON.stringify(data));
            }),
            export: () => JSON.stringify({ format: "tottenham-recruitment-cases", ...read() }, null, 2),
            import: (raw) => locked(() => {
                const backup = JSON.parse(raw);
                if (!backup || backup.format !== "tottenham-recruitment-cases") throw new Error("Not a recruitment case backup.");
                const incoming = parse(JSON.stringify(backup));
                const data = read();
                const ids = new Set(data.cases.map((doc) => doc.id));
                if (incoming.cases.some((doc) => ids.has(doc.id))) throw new Error("Import conflict: a case ID already exists. Nothing was imported.");
                data.cases.push(...incoming.cases.map((doc) => ({ ...doc, token: token() })));
                storage.setItem(storageKey, JSON.stringify(data));
                return incoming.cases.length;
            }),
        };
    }
    const api = { storageKey, caseStatuses, priorities, candidateStatuses, reportFields, emptyReport, create, validate, parse, shortlist, createStore };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    else root.RecruitmentCasesCore = api;
})(globalThis);
