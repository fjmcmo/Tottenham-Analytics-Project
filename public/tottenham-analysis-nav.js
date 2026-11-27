"use strict";

(() => {
    const navigation = document.querySelector("[data-analysis-navigation]");
    if (!navigation) return;
    const links = [
        ["/squad-analysis", "Squad Overview"],
        ["/scouting-data.html", "Player Discovery"],
        ["/player-investigation.html", "Player Investigations"],
        ["/recruitment-intelligence.html", "Recruitment Intelligence"],
        ["/recruitment-identity.html", "Recruitment Identity"],
    ];
    for (const [href, label] of links) {
        const link = document.createElement("a");
        link.href = href;
        link.textContent = label;
        if (location.pathname === href) link.setAttribute("aria-current", "page");
        navigation.append(link);
    }
    if (location.pathname === "/tottenham-analysis.html") {
        navigation.querySelector("a").setAttribute("aria-current", "page");
    }
})();
