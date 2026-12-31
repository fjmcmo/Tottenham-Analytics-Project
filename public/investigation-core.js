"use strict";

(function (root) {
    const storageKey = "tottenham-investigations-v1";
    const lockName = "tottenham-investigations-v1";
    const statuses = ["Unreviewed", "Initial review", "Further scouting required", "Under consideration", "Rejected", "Archived"];
    const categories = ["Strength", "Weakness", "Unresolved question"];
    const priorities = ["", "Low", "Medium", "High"];
    // The text boxes in one match-notes entry (one entry per game watched).
    const matchFields = ["match", "beforeWatching", "withBall", "withoutBall", "transitions", "summary"];
    // The optional formal scouting report: nine written sections plus a recommendation.
    // Notes don't need one; it's for when a player is worth writing up properly.
    const reportSections = [
        ["overview", "Player overview"], ["playingStyle", "Playing style"], ["technical", "Technical assessment"],
        ["physical", "Physical assessment"], ["tactical", "Tactical suitability"], ["strengths", "Strengths"],
        ["weaknesses", "Weaknesses and concerns"], ["evidence", "Statistical evidence"], ["recommendationNotes", "Recruitment recommendation"],
    ];
    const recommendations = ["", "Sign", "Monitor", "Further scouting needed", "Do not pursue"];
    const emptyReport = () => ({ ...Object.fromEntries(reportSections.map(([key]) => [key, ""])), recommendation: "" });
    const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    function validReference(reference) {
        try {
            const parts = JSON.parse(reference);
            return Array.isArray(parts) && parts.length === 3 &&
                typeof parts[0] === "string" && /^[0-9a-f]{64}$/.test(parts[0]) &&
                typeof parts[1] === "string" && parts[1].length > 0 &&
                typeof parts[2] === "string" && Array.isArray(JSON.parse(parts[2]));
        } catch (error) {
            if (error instanceof SyntaxError) return false;
            throw error;
        }
    }

    function validVideoUrl(value) {
        try {
            const url = new URL(value);
            return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password;
        } catch (error) {
            if (error instanceof TypeError) return false;
            throw error;
        }
    }

    function matchesSource(source, row) {
        return !!source && !!row && source.reference === row.reference &&
            ["name", "team", "league", "season", "position", "source"].every((key) => source[key] === row[key]);
    }

    function validate(doc) {
        const text = (value) => typeof value === "string";
        const identity = (value) => text(value) && idPattern.test(value);
        const date = (value) => text(value) && (value === "" || /^\d{4}-\d{2}-\d{2}$/.test(value));
        if (!doc || doc.version !== 1 || !identity(doc.id) || !Number.isInteger(doc.revision) || doc.revision < 0 ||
            !text(doc.createdAt) || !text(doc.updatedAt) || !doc.source || !validReference(doc.source.reference) ||
            !["name", "team", "league", "season", "position", "source"].every((key) => text(doc.source[key])) ||
            JSON.parse(doc.source.reference)[1] !== doc.source.source ||
            !statuses.includes(doc.status) || !text(doc.role) || !text(doc.verifiedInformation) || !text(doc.personalNotes) || !text(doc.tacticalQuestions) ||
            !text(doc.tacticalInterpretation) || !text(doc.verdict) || !text(doc.outstandingQuestions) ||
            !priorities.includes(doc.priority) || !Array.isArray(doc.observations) || !Array.isArray(doc.videos)) {
            throw new Error("Invalid or unsupported investigation data.");
        }
        if (doc.observations.some((item) => !item || !identity(item.id) || !categories.includes(item.category) ||
            !date(item.date) || !text(item.text) || !item.text.trim() || !text(item.evidence)) ||
            new Set(doc.observations.map((item) => item.id)).size !== doc.observations.length) {
            throw new Error("Each observation needs a category, valid date and description.");
        }
        if (doc.videos.some((item) => !item || !identity(item.id) || !text(item.url) || !validVideoUrl(item.url) ||
            !text(item.match) || !text(item.timestamp) || !text(item.notes)) ||
            new Set(doc.videos.map((item) => item.id)).size !== doc.videos.length) {
            throw new Error("Each video needs a valid http or https URL without credentials.");
        }
        // Match notes were added later, so notes saved before then don't have them.
        if (doc.matches !== undefined && (!Array.isArray(doc.matches) ||
            doc.matches.some((item) => !item || !identity(item.id) || !date(item.date) || !matchFields.every((field) => text(item[field]))) ||
            new Set(doc.matches.map((item) => item.id)).size !== doc.matches.length)) {
            throw new Error("Invalid match notes.");
        }
        // Formal reports were added later, so older notes don't have one.
        if (doc.report !== undefined && (!doc.report || !reportSections.every(([key]) => text(doc.report[key])) ||
            !recommendations.includes(doc.report.recommendation))) {
            throw new Error("Invalid scouting report.");
        }
        return doc;
    }

    function create(row, id, now) {
        if (!row || !validReference(row.reference) || !idPattern.test(id)) throw new Error("Invalid source record reference.");
        const parts = JSON.parse(row.reference);
        if (parts[1] !== row.source || parts[2] !== row.sourceKey) throw new Error("Source record does not match its reference.");
        const doc = {
            version: 1, id, revision: 0, createdAt: now, updatedAt: now,
            source: {
                reference: row.reference, name: row.name, team: row.team, league: row.league,
                season: row.season, position: row.position, source: row.source,
            },
            status: "Unreviewed", role: "", observations: [], videos: [], matches: [],
            verifiedInformation: "", personalNotes: "", tacticalQuestions: "", tacticalInterpretation: "",
            verdict: "", outstandingQuestions: "", priority: "",
        };
        return validate(doc);
    }

    function parseCollection(raw) {
        if (raw === null) return { version: 1, investigations: [] };
        const data = JSON.parse(raw);
        if (!data || data.version !== 1 || !Array.isArray(data.investigations)) throw new Error("Unsupported investigation storage format.");
        for (const doc of data.investigations) validate(doc);
        if (new Set(data.investigations.map((doc) => doc.id)).size !== data.investigations.length) throw new Error("Duplicate investigation IDs.");
        return data;
    }

    function createStore(storage, locks) {
        const read = () => parseCollection(storage.getItem(storageKey));
        const locked = (operation) => {
            if (!locks || typeof locks.request !== "function") throw new Error("This browser cannot safely coordinate investigation edits. Saving is disabled.");
            return locks.request(lockName, operation);
        };
        return {
            list: () => read().investigations,
            save: (doc, expectedRevision, now) => locked(() => {
                validate(doc);
                const data = read();
                const index = data.investigations.findIndex((entry) => entry.id === doc.id);
                const current = index < 0 ? null : data.investigations[index];
                if ((current && current.revision !== expectedRevision) || (!current && expectedRevision !== null)) {
                    throw new Error("Conflict: this investigation changed in another tab. Your edits were not saved.");
                }
                if (current && current.source.reference !== doc.source.reference) throw new Error("The source record reference cannot be changed.");
                const saved = { ...doc, revision: current ? current.revision + 1 : 1, updatedAt: now };
                validate(saved);
                if (index < 0) data.investigations.push(saved);
                else data.investigations[index] = saved;
                storage.setItem(storageKey, JSON.stringify(data));
                return saved;
            }),
            // Takes a player off the shortlist. The revision check stops a stale tab deleting newer notes.
            remove: (id, expectedRevision) => locked(() => {
                const data = read();
                const current = data.investigations.find((entry) => entry.id === id);
                if (!current) throw new Error("This player is no longer on the shortlist.");
                if (current.revision !== expectedRevision) throw new Error("Conflict: this investigation changed in another tab. Nothing was removed.");
                data.investigations = data.investigations.filter((entry) => entry.id !== id);
                storage.setItem(storageKey, JSON.stringify(data));
            }),
            export: () => JSON.stringify({ format: "tottenham-investigations", ...read() }, null, 2),
            import: (raw) => locked(() => {
                const imported = JSON.parse(raw);
                if (!imported || imported.format !== "tottenham-investigations") throw new Error("Not an investigation backup.");
                const incoming = parseCollection(JSON.stringify(imported));
                const data = read();
                const ids = new Set(data.investigations.map((doc) => doc.id));
                if (incoming.investigations.some((doc) => ids.has(doc.id))) {
                    throw new Error("Import conflict: an investigation ID already exists. Nothing was imported.");
                }
                data.investigations.push(...incoming.investigations);
                storage.setItem(storageKey, JSON.stringify(data));
                return incoming.investigations.length;
            }),
        };
    }

    const api = { storageKey, reportSections, recommendations, emptyReport, statuses, categories, priorities, matchFields, validReference, validVideoUrl, matchesSource, validate, create, parseCollection, createStore };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    else root.InvestigationCore = api;
})(globalThis);
