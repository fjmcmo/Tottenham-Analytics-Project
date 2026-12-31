"use strict";

// Squad page: selecting a player's name in a depth chart opens his full statistical profile
// (the same charts as his Shortlist notes) under that position's depth chart. Cards in the
// squad directory open the same profile in a dialog, with his photo.
(() => {
    const dataCore = globalThis.ScoutingDataCore;
    const profile = globalThis.PlayerProfile;
    const escapeHtml = profile.escapeHtml;
    // This season lives in its own file; 2024/25 and 2025/26 are in player_seasons.csv.
    const fileFor = (key) => JSON.parse(key)[1] === "2026/27" ? "/data/player_seasons_2026_27.csv" : "/data/player_seasons.csv";
    // Each file is downloaded and read once, then reused for every player.
    const loaded = new Map();
    const rowsIn = (file) => {
        if (!loaded.has(file)) {
            loaded.set(file, fetch(file)
                .then((response) => { if (!response.ok) throw new Error(`Player data returned HTTP ${response.status}.`); return response.text(); })
                .then((text) => dataCore.prepareDataset(text))
                .then((dataset) => dataset.rows));
        }
        return loaded.get(file);
    };

    async function show(panel, name, seasons, key, photo = "") {
        const tabs = seasons.map((season) => `<button type="button" class="profile-season" data-key="${escapeHtml(season.key)}"${season.key === key ? ' aria-pressed="true"' : ' aria-pressed="false"'}>${escapeHtml(season.label)}</button>`).join("");
        const head = `<div class="profile-head">${photo ? `<img class="profile-photo" src="${escapeHtml(photo)}" alt="">` : ""}<h3>${escapeHtml(name)}</h3><div class="profile-seasons" role="group" aria-label="Season">${tabs}</div><button type="button" class="link-button profile-close">Close</button></div>`;
        panel.hidden = false;
        if (panel.showModal && !panel.open) panel.showModal(); // the directory's dialog
        panel.innerHTML = `${head}<p class="chart-caption">Loading the players he's compared with…</p>`;
        panel.dataset.name = name;
        panel.dataset.seasons = JSON.stringify(seasons);
        panel.dataset.photo = photo;
        try {
            const rows = await rowsIn(fileFor(key));
            // The squad review stores each season's exact row, so this finds him without matching names.
            const row = rows.find((candidate) => candidate.sourceKey === key);
            if (panel.dataset.name !== name) return; // the reader opened someone else meanwhile
            panel.innerHTML = head + (row ? profile.html(rows, row) : "<p class=\"chart-caption\">This season's row isn't in the current data file.</p>");
        } catch (error) {
            panel.innerHTML = `${head}<p class="notice notice-warm">${escapeHtml(error.message)}</p>`;
        }
    }

    document.addEventListener("click", (event) => {
        const open = event.target.closest(".profile-open");
        if (open) {
            const panel = document.getElementById(open.dataset.panel);
            const seasons = JSON.parse(open.dataset.seasons);
            show(panel, open.dataset.name, seasons, seasons[0].key, open.dataset.photo || "");
            if (!panel.showModal) panel.scrollIntoView({ block: "nearest", behavior: "smooth" });
            return;
        }
        const season = event.target.closest(".profile-season");
        if (season) {
            const panel = season.closest(".squad-profile");
            show(panel, panel.dataset.name, JSON.parse(panel.dataset.seasons), season.dataset.key, panel.dataset.photo || "");
            return;
        }
        const close = event.target.closest(".profile-close");
        if (close) {
            const panel = close.closest(".squad-profile");
            if (panel.close) panel.close(); else panel.hidden = true;
            panel.innerHTML = "";
            delete panel.dataset.name;
        }
    });
})();
