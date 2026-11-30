"use strict";

(() => {
    const content = document.getElementById("identity-content");
    const error = document.getElementById("identity-error");
    const cell = (row, value) => {
        const td = document.createElement("td");
        td.textContent = value;
        row.append(td);
        return td;
    };
    // £m with one decimal only when needed, e.g. "£92.5m", "£25m".
    const money = (millions) => `£${Number.isInteger(millions) ? millions : millions.toFixed(1)}m`;
    const feeText = (fee) => fee === 0 ? "Free" : fee === null ? "Undisclosed" : fee === undefined ? "Not listed" : money(fee);
    try {
        const summary = RecruitmentIdentity.summarize(RecruitmentIdentity.records);
        const total = summary.entries.length;
        if (!total) throw new Error("No verified signing records are available.");
        document.getElementById("identity-summary").textContent = `${total} first-team signings · mean age at signing ${summary.averageAge.toFixed(1)}`;

        // Charts are sorted largest first, except where the order means something (age, yes/no).
        function chart(id, items, keepOrder = false) {
            const container = document.getElementById(id);
            for (const item of keepOrder ? items : [...items].sort((a, b) => b.count - a.count)) {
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
        chart("age-chart", summary.ageGroups, true);
        chart("league-chart", summary.leagues);
        chart("position-chart", summary.positions);
        chart("nationality-chart", summary.nationalities);
        chart("experience-chart", summary.experience, true);

        const seasons = document.getElementById("identity-seasons");
        for (const season of summary.seasons) {
            const row = document.createElement("tr");
            cell(row, season.season);
            cell(row, season.count);
            cell(row, money(season.reportedSpend));
            cell(row, season.free);
            cell(row, season.undisclosed);
            seasons.append(row);
        }

        const body = document.getElementById("identity-records");
        for (const record of [...summary.entries].reverse()) {
            const row = document.createElement("tr");
            for (const value of [record.season, record.name, record.position, record.age, record.club, `${record.previousLeague} (${record.previousSeason})`, feeText(record.feeMillions)]) cell(row, value);
            const sources = cell(row, "");
            for (const [label, url] of record.sources || []) {
                const link = document.createElement("a");
                link.href = url;
                link.textContent = label;
                link.target = "_blank";
                link.rel = "noopener noreferrer";
                if (sources.hasChildNodes()) sources.append(document.createTextNode(" · "));
                sources.append(link);
            }
            body.append(row);
        }

        const list = (id, items) => {
            document.getElementById(id).textContent = items.join(", ") + ".";
        };
        list("identity-youth", RecruitmentIdentity.otherMoves.youth.map(([name, season, reason]) => `${name} (${season}, ${reason})`));
        list("identity-loans", RecruitmentIdentity.otherMoves.loans.map(([name, season]) => `${name} (${season})`));
        content.hidden = false;
    } catch (problem) {
        error.textContent = `Recruitment history could not be calculated: ${problem.message}`;
        error.hidden = false;
    }
})();
