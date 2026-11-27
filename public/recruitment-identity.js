"use strict";

(() => {
    const content = document.getElementById("identity-content");
    const error = document.getElementById("identity-error");
    try {
        const summary = RecruitmentIdentity.summarize(RecruitmentIdentity.records);
        const total = summary.entries.length;
        if (!total) throw new Error("No verified sample records are available.");
        document.getElementById("identity-summary").textContent = `${total} selected signings · mean age ${summary.averageAge.toFixed(1)}`;

        function chart(id, items) {
            const container = document.getElementById(id);
            for (const item of items) {
                const row = document.createElement("div");
                row.className = "identity-bar";
                const label = document.createElement("span");
                label.textContent = item.label;
                const track = document.createElement("div");
                track.className = "identity-track";
                track.setAttribute("aria-hidden", "true");
                const fill = document.createElement("div");
                fill.className = "identity-fill";
                fill.style.width = `${100 * item.count / total}%`;
                track.append(fill);
                const count = document.createElement("span");
                count.className = "identity-count";
                count.textContent = `${item.count}/${total} · ${(100 * item.count / total).toFixed(0)}%`;
                row.append(label, track, count);
                container.append(row);
            }
        }

        chart("age-chart", summary.ageGroups);
        chart("league-chart", summary.leagues);
        chart("position-chart", summary.positions);
        chart("nationality-chart", summary.nationalities);
        chart("experience-chart", summary.experience);
        const body = document.getElementById("identity-records");
        for (const record of summary.entries) {
            const row = document.createElement("tr");
            for (const value of [record.name, record.joined, record.age, record.club, `${record.previousLeague} / ${record.previousSeason}`]) {
                const cell = document.createElement("td");
                cell.textContent = value;
                row.append(cell);
            }
            const sources = document.createElement("td");
            for (const [label, url] of [["Profile", record.profile], ["Signing", record.announcement]]) {
                const link = document.createElement("a");
                link.href = url;
                link.textContent = label;
                link.target = "_blank";
                link.rel = "noopener noreferrer";
                if (sources.hasChildNodes()) sources.append(document.createTextNode(" · "));
                sources.append(link);
            }
            row.append(sources);
            body.append(row);
        }
        content.hidden = false;
    } catch (problem) {
        error.textContent = `Recruitment Identity could not be calculated: ${problem.message}`;
        error.hidden = false;
    }
})();
