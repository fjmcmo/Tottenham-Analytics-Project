"use strict";

(() => {
    const frame = document.querySelector("#workspace-content");
    const links = Array.from(document.querySelectorAll("[data-workspace-path]"));

    frame.addEventListener("load", () => {
        const page = frame.contentDocument;
        if (!page) return;
        const pathname = frame.contentWindow.location.pathname;
        const section = pathname === "/scouting" || pathname.startsWith("/scouting/players/")
            ? "/squad-analysis" : pathname;
        for (const link of links) {
            if (link.dataset.workspacePath === section) link.setAttribute("aria-current", "page");
            else link.removeAttribute("aria-current");
        }
        page.documentElement.classList.add("in-workspace");
        page.addEventListener("click", (event) => {
            const link = event.target.closest("a[href]");
            if (!link || event.defaultPrevented ||
                event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            const url = new URL(link.href);
            if (url.origin === location.origin && url.pathname === "/" && !link.target) {
                link.target = "_top";
                return;
            }
            if (link.target !== "_blank") return;
            if (url.origin !== location.origin ||
                !links.some((item) => item.dataset.workspacePath === url.pathname)) return;
            event.preventDefault();
            frame.contentWindow.location.href = url.href;
        });
    });
})();
