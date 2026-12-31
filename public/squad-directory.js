"use strict";

// Squad page directory: filter by line (GK / DEF / MID / ATT), search by name and sort the
// player cards. The cards are already on the page; this only hides and reorders them.
(() => {
    const groups = [...document.querySelectorAll(".directory-group")];
    const filters = [...document.querySelectorAll(".directory-filter")];
    const search = document.querySelector("#directory-search");
    const sort = document.querySelector("#directory-sort");
    if (!groups.length || !search || !sort) return;
    let line = "";
    // Lower comes first: most minutes, best rating, youngest. Missing values were written as
    // -1 (rating) and 99 (age) so they sort last.
    const sortKey = {
        share: (card) => -Number(card.dataset.share),
        rating: (card) => -Number(card.dataset.rating),
        age: (card) => Number(card.dataset.age),
        name: () => 0,
    };

    function update() {
        const text = search.value.trim().toLowerCase();
        let total = 0;
        for (const section of groups) {
            const list = section.querySelector(".squad-cards");
            const cards = [...list.children].sort((a, b) =>
                sortKey[sort.value](a) - sortKey[sort.value](b) || a.dataset.name.localeCompare(b.dataset.name));
            let shown = 0;
            for (const card of cards) {
                card.hidden = text !== "" && !card.dataset.name.includes(text);
                if (!card.hidden) shown += 1;
                list.append(card); // re-appending moves it into the new order
            }
            section.hidden = (line !== "" && section.dataset.group !== line) || shown === 0;
            if (!section.hidden) total += shown;
        }
        document.querySelector("#directory-empty").hidden = total > 0;
    }

    for (const button of filters) {
        button.addEventListener("click", () => {
            line = button.dataset.group;
            for (const other of filters) other.setAttribute("aria-pressed", String(other === button));
            update();
        });
    }
    search.addEventListener("input", update);
    sort.addEventListener("change", update);
})();
