"use strict";

(function (root) {
    const data = typeof module !== "undefined" && module.exports ? require("./scouting-data-core.js") : root.ScoutingDataCore;
    const catalogue = typeof module !== "undefined" && module.exports ? require("./scouting-catalogue.js") : root.ScoutingCatalogue;
    const source = "Merged player seasons";
    const countFields = new Set([
        "ss_saves", "ss_highClaims", "ss_runsOut", "ss_successfulRunsOut", "ss_cleanSheet", "ss_assists",
        "ss_accuratePasses", "ss_totalPasses", "ss_accurateFinalThirdPasses", "ss_accurateLongBalls",
        "ss_accurateCrosses", "ss_interceptions", "ss_aerialDuelsWon", "ss_tackles", "ss_ballRecovery",
        "ss_totalDuelsWon", "ss_groundDuelsWon", "ss_successfulDribbles", "ss_keyPasses",
        "ss_bigChancesCreated", "ss_clearances", "ss_possessionWonAttThird", "ss_dispossessed",
    ]);
    const percentages = new Set(["ss_accuratePassesPercentage", "ss_aerialDuelsWonPercentage"]);
    const defaultRoles = { GK: "goalkeeper", DF: "centre-back", MF: "central-midfielder", FW: "striker" };
    const derivedFields = { fb_gls: "goals", fb_ast: "assists", fb_sh: "shots", us_xg: "xg", us_np_xg: "merged-npxg", us_np_goals: "merged-np-goals", us_xa: "xa" };
    const fieldAliases = {
        "merged-npxg": "us_np_xg", "merged-np-goals": "us_np_goals", "merged-passes": "ss_accuratePasses",
        "merged-key-passes": "ss_keyPasses", "merged-aerials-won": "ss_aerialDuelsWon",
        "merged-dispossessed": "ss_dispossessed", goals: "fb_gls", assists: "fb_ast", shots: "fb_sh",
        xg: "us_xg", xa: "us_xa",
    };

    function definition(id) {
        const info = catalogue.metric(id);
        if (!info || info.source !== source) return null;
        const metric = info.derived || derivedFields[info.field];
        if (metric && data.metrics[metric] && !data.metrics[metric].source) {
            const field = fieldAliases[metric] || metric;
            return {
                key: field, label: data.metrics[metric].label, direction: field === "ss_dispossessed" ? "lower" : "higher",
                value: (row) => data.thresholdValue(row, { metric }),
                eligible: (row, min) => data.metricEligible(row, metric, min),
            };
        }
        const field = info.field;
        if (field === "fb_sot") return {
            key: field, label: "Shots on target / 90", direction: "higher",
            value: (row) => data.per90(row.shotsOnTarget, row.minutes),
            eligible: (row, min) => row.minutes > 0 && row.minutes >= min,
        };
        if (countFields.has(field)) return {
            key: field, label: `${info.label} / 90`, direction: field === "ss_dispossessed" ? "lower" : "higher",
            value: (row) => {
                const value = data.rawNumber(row.raw[field]), minutes = data.rawNumber(row.raw.ss_minutesPlayed);
                return value === null || value < 0 ? null : data.per90(value, minutes);
            },
            eligible: (row, min) => {
                const minutes = data.rawNumber(row.raw.ss_minutesPlayed);
                return minutes !== null && minutes > 0 && minutes >= min;
            },
        };
        const attempts = (row) => {
            if (field === "ss_accuratePassesPercentage") return data.rawNumber(row.raw.ss_totalPasses);
            const won = data.rawNumber(row.raw.ss_aerialDuelsWon), lost = data.rawNumber(row.raw.ss_aerialLost);
            return won === null || lost === null || won < 0 || lost < 0 ? null : won + lost;
        };
        if (percentages.has(field)) return {
            key: field, label: info.label, direction: "higher",
            value: (row) => {
                const value = data.rawNumber(row.raw[field]);
                if (!(attempts(row) > 0)) return null;
                return value !== null && value >= 0 && value <= 100 ? value : null;
            },
            eligible: (row, min) => {
                const minutes = data.rawNumber(row.raw.ss_minutesPlayed);
                return minutes !== null && minutes > 0 && minutes >= min;
            },
            attempts,
        };
        return null;
    }

    function percentile(values, value, direction) {
        const less = values.filter((item) => item < value).length;
        const equal = values.filter((item) => item === value).length;
        const rank = 100 * (less + equal / 2) / values.length;
        return direction === "lower" ? 100 - rank : rank;
    }

    function build(rows, subjects, selections, position, minMinutes) {
        if (!subjects.length) return { error: "Select player records to see a chart." };
        if (!Number.isFinite(minMinutes) || minMinutes < 0) return { error: "Enter a valid minimum minutes value for the reference group." };
        if (!["GK", "DF", "MF", "FW"].includes(position)) return { error: "Choose a broad position in the reference population to see percentiles." };
        const first = subjects[0];
        const season = data.canonicalSeason(first.season);
        const fingerprint = JSON.parse(first.reference)[0];
        const provider = data.reportedProvider(first);
        const eligible = (row) => row.source === source && row.raw.multi_club === "False" &&
            data.canonicalSeason(row.season) === season && data.canonicalLeague(row.league) &&
            row.position.split(",").map((part) => part.trim()).includes(position) &&
            row.minutes !== null && row.minutes >= minMinutes &&
            JSON.parse(row.reference)[0] === fingerprint && data.reportedProvider(row) === provider;
        if (!season || subjects.some((row) => !eligible(row))) return {
            error: "Charts require single-club merged records from the same dataset and season, in the five major leagues, matching the selected broad position and minimum minutes. Other records remain available in the table.",
        };
        const usingDefault = !selections.length;
        const ids = usingDefault
            ? catalogue.discoveryRoles.find((role) => role.id === defaultRoles[position]).metrics
            : selections.map((item) => item.id);
        const metrics = [], omitted = [], seen = new Set();
        for (const id of ids) {
            const info = catalogue.metric(id);
            const metric = definition(id);
            if (!metric) { omitted.push(`${info ? info.label : id}: no supported comparable measure`); continue; }
            if (seen.has(metric.key)) continue;
            seen.add(metric.key);
            const population = data.percentilePopulation(rows.filter((row) => JSON.parse(row.reference)[0] === fingerprint), {
                source, field: metric.key, position, season, league: data.topFive, club: "", minMinutes,
                sources: [source], providers: provider ? [provider] : [],
                valueForRow: metric.value, eligibleForRow: (row, min) => row.minutes !== null && metric.eligible(row, min),
            });
            if (population.error || population.fingerprint !== fingerprint) {
                omitted.push(`${metric.label}: ${population.error || "reference dataset differs"}`);
                continue;
            }
            const values = subjects.map((row) => {
                const value = metric.eligible(row, minMinutes) ? metric.value(row) : null;
                return value === null ? null : { value, percentile: percentile(population.values, value, metric.direction), attempts: metric.attempts ? metric.attempts(row) : null };
            });
            metrics.push({ label: metric.label, direction: metric.direction, observed: population.observed, values });
        }
        return { metrics, omitted, season, position, minMinutes, usingDefault };
    }

    const api = { build, percentile };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    else root.ScoutingCharts = api;
})(globalThis);
