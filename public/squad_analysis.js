(() => {
    const roleFilter = document.querySelector("#role-filter");
    const playerFilter = document.querySelector("#player-filter");
    const roleCards = [...document.querySelectorAll("[data-role-card]")];
    const noResults = document.querySelector("#role-no-results");
    const unmappedPanel = document.querySelector("#unmapped-player-panel");
    if (!roleFilter || !playerFilter || roleCards.length === 0 || !noResults || !unmappedPanel) return;
    const unmappedPlayers = [...unmappedPanel.querySelectorAll("[data-unmapped-player]")];

    const applyFilter = () => {
        const selectedRole = roleFilter.value;
        const selectedPlayer = playerFilter.value;
        let visibleCount = 0;
        roleCards.forEach((card) => {
            const playerRows = [...card.querySelectorAll("[data-player-id]")];
            playerRows.forEach((row) => {
                row.hidden = selectedPlayer !== "all" && row.dataset.playerId !== selectedPlayer;
                if (!row.hidden && selectedPlayer !== "all") row.open = true;
            });
            const roleMatches = selectedRole === "all" || card.dataset.role === selectedRole;
            const playerMatches = selectedPlayer === "all" || playerRows.some((row) => row.dataset.playerId === selectedPlayer);
            const visible = roleMatches && playerMatches;
            card.hidden = !visible;
            if (visible && (selectedRole !== "all" || selectedPlayer !== "all")) card.open = true;
            if (visible) visibleCount += 1;
        });
        const showUnmapped = selectedRole === "all" && unmappedPlayers.some((player) =>
            selectedPlayer === "all" || player.dataset.unmappedPlayer === selectedPlayer);
        unmappedPlayers.forEach((player) => {
            player.hidden = selectedPlayer !== "all"
                && player.dataset.unmappedPlayer !== selectedPlayer;
        });
        unmappedPanel.hidden = !showUnmapped;
        noResults.hidden = visibleCount > 0 || showUnmapped;
    };

    roleFilter.addEventListener("change", applyFilter);
    playerFilter.addEventListener("change", applyFilter);
})();
