"use strict";

// Reports page: every research case whose findings have been filed (step 4), newest first,
// laid out as a readable write-up. It only reads your saved cases; it never changes them.
(() => {
    const $ = (selector) => document.querySelector(selector);
    const casesCore = globalThis.RecruitmentCasesCore;
    const investigationCore = globalThis.InvestigationCore;
    const PLAYER_STATUS_LABELS = {
        "Identified": "Just added", "Under investigation": "Looking into him", "Video review pending": "Needs watching on video",
        "Further assessment needed": "Needs more research", "Recommended": "Recommended", "Ruled out": "Ruled out",
    };
    const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[character]);
    // Keeps your line breaks: each paragraph you typed becomes its own paragraph.
    const paragraphs = (text) => text.trim()
        ? text.trim().split(/\n\s*\n|\n/).map((line) => `<p>${escapeHtml(line)}</p>`).join("")
        : "<p class=\"empty-note\">Not written.</p>";
    const playerLabel = (source) => `${source.name} · ${source.team} · ${source.season}`;

    function reportHtml(doc, investigations) {
        const report = doc.report;
        const players = casesCore.shortlist(doc.candidates, investigations);
        const nameFor = (id) => {
            const row = players.find((entry) => entry.candidate.investigationId === id);
            return row && row.investigation ? playerLabel(row.investigation.source) : "a player no longer on your shortlist";
        };
        const recommendation = report.recommendation === "none" ? "No signing for now"
            : report.recommendation ? `Sign ${nameFor(report.recommendation)}` : "Not decided";
        const facts = [doc.position && `Position: ${doc.position}`, doc.priority && `Urgency: ${doc.priority}`,
            `Filed ${report.completedAt.slice(0, 10)}`].filter(Boolean).map(escapeHtml).join(" · ");
        const playerList = players.length ? `<ul class="report-players">${players.map(({ candidate, investigation }) =>
            `<li><strong>${escapeHtml(investigation ? playerLabel(investigation.source) : "A player no longer on your shortlist")}</strong> · ${escapeHtml(PLAYER_STATUS_LABELS[candidate.status] || candidate.status)}${candidate.notes.trim() ? `<br><span>${escapeHtml(candidate.notes)}</span>` : ""}</li>`).join("")}</ul>`
            : "<p class=\"empty-note\">No players were added to this case.</p>";
        return `<article class="panel report" id="${escapeHtml(doc.id)}">
            <header class="report-head">
                <div><p class="eyebrow">Recruitment report</p><h2>${escapeHtml(doc.title)}</h2><p class="chart-caption">${facts}</p></div>
                <div class="report-actions">
                    <button class="button button-secondary" type="button" data-print="${escapeHtml(doc.id)}">Print or save as PDF</button>
                    <a class="button button-secondary" href="/cases?open=${encodeURIComponent(doc.id)}">Open case</a>
                </div>
            </header>
            <div class="report-recommendation"><span>Recommendation</span><strong>${escapeHtml(recommendation)}</strong></div>
            <section><h3>The question</h3>${paragraphs(doc.description)}${doc.conditions.trim() ? `<h4>Must-haves</h4>${paragraphs(doc.conditions)}` : ""}</section>
            <section><h3>Summary of findings</h3>${paragraphs(report.summary)}</section>
            <section><h3>Why</h3>${paragraphs(report.why)}</section>
            <section><h3>Players considered</h3>${playerList}</section>
            <section><h3>Risks and what's still unknown</h3>${paragraphs(report.risks)}</section>
            <section><h3>Next steps</h3>${paragraphs(report.nextSteps)}</section>
            <p class="chart-caption report-note">Written by me from my own research. Statistics referred to come from the site's data; see the About page for its sources and limits.</p>
        </article>`;
    }

    function render() {
        try {
            const cases = casesCore.createStore(localStorage, navigator.locks, () => crypto.randomUUID()).list();
            const investigations = investigationCore.createStore(localStorage, navigator.locks).list();
            const filed = cases.filter((doc) => doc.report && doc.report.completedAt)
                .sort((a, b) => b.report.completedAt.localeCompare(a.report.completedAt));
            $("#report-list").innerHTML = filed.length ? filed.map((doc) => reportHtml(doc, investigations)).join("")
                : "<p class=\"empty-note\">No reports yet. When you finish a research case, write up your findings in its step 4 and click “Complete case and file report”.</p>";
        } catch (error) {
            $("#reports-error").textContent = error.message;
            $("#reports-error").hidden = false;
        }
    }

    // Print one report: mark it, hide the others while the print dialog is open.
    $("#report-list").addEventListener("click", (event) => {
        const button = event.target.closest("[data-print]");
        if (!button) return;
        const article = document.getElementById(button.dataset.print);
        document.body.classList.add("print-one");
        article.classList.add("printing");
        window.print();
        document.body.classList.remove("print-one");
        article.classList.remove("printing");
    });

    render();
    // Show a report filed in another tab without needing a reload.
    window.addEventListener("storage", (event) => { if (event.key === casesCore.storageKey) render(); });
})();
