const searchInput = document.querySelector("#player-search");
const positionFilter = document.querySelector("#position-filter");
const playerCards = [...document.querySelectorAll("[data-player-card]")];
const noResults = document.querySelector("#no-results");
const visibleCount = document.querySelector("#visible-count");

function filterPlayers() {
    const query = searchInput.value.trim().toLocaleLowerCase();
    const selectedPosition = positionFilter.value;
    let visible = 0;

    for (const card of playerCards) {
        const matchesSearch = card.dataset.name.includes(query);
        const matchesPosition =
            selectedPosition === "All positions" ||
            card.dataset.position === selectedPosition;
        const showCard = matchesSearch && matchesPosition;
        card.hidden = !showCard;
        if (showCard) {
            visible += 1;
        }
    }

    noResults.hidden = visible !== 0;
    visibleCount.textContent = `${visible} ${visible === 1 ? "player" : "players"}`;
}

searchInput.addEventListener("input", filterPlayers);
positionFilter.addEventListener("change", filterPlayers);
