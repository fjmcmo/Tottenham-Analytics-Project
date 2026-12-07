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
            let rows = keepOrder ? items : [...items].sort((a, b) => b.count - a.count);
            // Long lists (nationality, previous league) show the top 8 and fold the rest into
            // one "Other" row; every signing is still listed in the table below.
            if (rows.length > 10) {
                const tail = rows.slice(8);
                rows = [...rows.slice(0, 8), { label: `Other (${tail.length} more)`, count: tail.reduce((sum, item) => sum + item.count, 0) }];
            }
            for (const item of rows) {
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

        // Column chart of reported fees per season. Heights are set from code, which the
        // page's security policy allows (it only blocks style="" written in the HTML).
        const feesChart = document.getElementById("fees-chart");
        const maxSpend = Math.max(...summary.seasons.map((season) => season.reportedSpend), 1);
        for (const season of summary.seasons) {
            const column = document.createElement("div");
            column.className = "column";
            column.title = `${season.season}: ${money(season.reportedSpend)} reported across ${season.count} signings (${season.undisclosed} fees undisclosed)`;
            const value = document.createElement("span");
            value.className = "column-value";
            value.textContent = money(season.reportedSpend);
            const plot = document.createElement("div");
            plot.className = "column-plot";
            const bar = document.createElement("div");
            bar.className = "column-bar";
            // 140px is the tallest column; every other one is in proportion to it.
            bar.style.height = `${Math.round(140 * season.reportedSpend / maxSpend)}px`;
            // The value sits on top of its column (on the cap).
            plot.append(value, bar);
            const label = document.createElement("span");
            label.className = "column-label";
            label.textContent = season.season;
            const note = document.createElement("small");
            note.textContent = `${season.count} signings${season.undisclosed ? ` · ${season.undisclosed} undisclosed` : ""}`;
            label.append(note);
            column.append(plot, label);
            feesChart.append(column);
        }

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
