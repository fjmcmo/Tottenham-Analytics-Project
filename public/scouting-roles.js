"use strict";

(function (root) {
    const catalogue = typeof module !== "undefined" && module.exports ? require("./scouting-catalogue.js") : root.ScoutingCatalogue;
    const search = typeof module !== "undefined" && module.exports ? require("./scouting-search-state.js") : root.ScoutingSearchState;
    const storageKey = "tottenham-discovery-roles-v1";
    const defaults = new Map(catalogue.discoveryRoles.map((role) => [role.id, role]));
    const customId = /^custom:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const positionId = /^position:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const broadPositions = ["GK", "DF", "MF", "FW"];

    function parse(raw) {
        const data = raw === null ? { version: 1, roles: [] } : JSON.parse(raw);
        // Built-in roles that were removed; drop old saved copies instead of rejecting the whole file.
        const retired = new Set(["tottenham-complete-striker"]);
        if (data && Array.isArray(data.roles)) data.roles = data.roles.filter((role) => !role || !retired.has(role.id));
        if (!data || data.version !== 1 || !Array.isArray(data.roles) ||
            (data.positions !== undefined && (!Array.isArray(data.positions) ||
                data.positions.some((item) => !item || !positionId.test(item.id) || typeof item.label !== "string" || !item.label.trim() || !broadPositions.includes(item.position)) ||
                new Set(data.positions.map((item) => item.id)).size !== data.positions.length)) ||
            data.roles.some((role) => !role || typeof role.id !== "string" ||
                (!defaults.has(role.id) && !customId.test(role.id)) ||
                typeof role.label !== "string" || !role.label.trim() ||
                !broadPositions.includes(role.position) ||
                (defaults.has(role.id) && (role.position !== defaults.get(role.id).position || role.label !== defaults.get(role.id).label)) ||
                (role.description !== undefined && typeof role.description !== "string") ||
                (role.logic !== undefined && !["and", "or"].includes(role.logic)) ||
                (role.groupId !== undefined && (!role.id.startsWith("custom:") ||
                    ![...catalogue.positionGroups, ...(data.positions || [])].some((group) => group.id === role.groupId && group.position === role.position))) ||
                !search.validMetricSelections(role.metrics)) ||
            new Set(data.roles.map((role) => role.id)).size !== data.roles.length) {
            throw new Error("Saved role templates have an invalid or unsupported format.");
        }
        return data;
    }

    function list(data) {
        const saved = new Map(data.roles.map((role) => [role.id, role]));
        return catalogue.discoveryRoles.map((role) => saved.has(role.id) ? { ...role, ...saved.get(role.id) } : {
            ...role, metrics: role.metrics.map((id) => ({ id, operator: ">=", threshold: "" })),
        }).concat(data.roles.filter((role) => !defaults.has(role.id)));
    }

    function createStore(storage, locks) {
        return {
            read() {
                const raw = storage.getItem(storageKey);
                const data = parse(raw);
                return { raw, roles: list(data), positions: data.positions || [], customized: data.roles.map((role) => role.id) };
            },
            update(expected, change) {
                if (!locks || typeof locks.request !== "function") throw new Error("This browser cannot safely coordinate role edits.");
                return locks.request(storageKey, () => {
                    const raw = storage.getItem(storageKey);
                    if (raw !== expected) throw new Error("Role templates changed in another tab. Reload before saving; your edits were not overwritten.");
                    const data = parse(raw);
                    change(data);
                    parse(JSON.stringify(data));
                    const next = JSON.stringify(data);
                    storage.setItem(storageKey, next);
                    return { raw: next, roles: list(data), positions: data.positions || [], customized: data.roles.map((item) => item.id) };
                });
            },
            write(role, remove, expected) {
                return this.update(expected, (data) => {
                    data.roles = data.roles.filter((item) => item.id !== role.id);
                    if (!remove) data.roles.push(role);
                });
            },
            writePosition(position, remove, expected) {
                return this.update(expected, (data) => {
                    if (remove && data.roles.some((role) => role.groupId === position.id)) throw new Error("Move or delete roles in this position before deleting it.");
                    data.positions = (data.positions || []).filter((item) => item.id !== position.id);
                    if (!remove) data.positions.push(position);
                });
            },
            export() {
                const data = parse(storage.getItem(storageKey));
                return JSON.stringify({ format: "tottenham-role-library", version: 1, roles: data.roles, positions: data.positions || [] }, null, 2);
            },
            import(text, expected) {
                const backup = JSON.parse(text);
                if (!backup || backup.format !== "tottenham-role-library" || backup.version !== 1) throw new Error("Invalid role library backup.");
                if (!Array.isArray(backup.roles) || !Array.isArray(backup.positions)) throw new Error("Invalid role library backup.");
                const incoming = parse(JSON.stringify({ version: 1, roles: backup.roles, positions: backup.positions }));
                return this.update(expected, (data) => {
                    const roles = new Set(data.roles.map((role) => role.id));
                    const positions = new Set((data.positions || []).map((item) => item.id));
                    if (incoming.roles.some((role) => roles.has(role.id)) || (incoming.positions || []).some((item) => positions.has(item.id))) throw new Error("Import conflict: a role or position already exists. Nothing was imported.");
                    data.roles.push(...incoming.roles);
                    data.positions = [...(data.positions || []), ...(incoming.positions || [])];
                });
            },
        };
    }

    const api = { storageKey, defaults, parse, list, createStore };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    else root.ScoutingRoles = api;
})(globalThis);
