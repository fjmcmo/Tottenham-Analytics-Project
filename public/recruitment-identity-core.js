"use strict";

(function (root, factory) {
    if (typeof module === "object" && module.exports) module.exports = factory();
    else root.RecruitmentIdentity = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
    const records = [
        {
            id: "vicario-2023", name: "Guglielmo Vicario", birth: "1996-10-07", joined: "2023-06-27",
            club: "Empoli", previousLeague: "Serie A", previousSeason: "2022/23", nationality: "Italy",
            position: "Goalkeeper", premierLeagueExperience: null,
            profile: "https://www.tottenhamhotspur.com/player/184254/guglielmo-vicario/biography",
            announcement: "https://www.tottenhamhotspur.com/news/988023",
        },
        {
            id: "maddison-2023", name: "James Maddison", birth: "1996-11-23", joined: "2023-06-28",
            club: "Leicester City", previousLeague: "Premier League", previousSeason: "2022/23", nationality: "England",
            position: "Midfielder", premierLeagueExperience: true,
            profile: "https://www.tottenhamhotspur.com/player/172780/james-maddison/biography",
            announcement: "https://www.tottenhamhotspur.com/news/988888",
        },
        {
            id: "van-de-ven-2023", name: "Micky van de Ven", birth: "2001-04-19", joined: "2023-08-08",
            club: "VfL Wolfsburg", previousLeague: "Bundesliga", previousSeason: "2022/23", nationality: "Netherlands",
            position: "Defender", premierLeagueExperience: null,
            profile: "https://www.tottenhamhotspur.com/player/491279/micky-van-de-ven/biography",
            announcement: "https://www.tottenhamhotspur.com/news/988145",
        },
        {
            id: "gray-2024", name: "Archie Gray", birth: "2006-03-12", joined: "2024-07-02",
            club: "Leeds United", previousLeague: "Championship", previousSeason: "2023/24", nationality: "England",
            position: "Midfielder", premierLeagueExperience: false,
            profile: "https://www.tottenhamhotspur.com/player/547701/archie-gray/biography",
            announcement: "https://www.tottenhamhotspur.com/news/986523",
        },
        {
            id: "solanke-2024", name: "Dominic Solanke", birth: "1997-09-14", joined: "2024-08-10",
            club: "AFC Bournemouth", previousLeague: "Premier League", previousSeason: "2023/24", nationality: "England",
            position: "Forward", premierLeagueExperience: true,
            profile: "https://www.tottenhamhotspur.com/player/154566/dominic-solanke/biography",
            announcement: "https://www.tottenhamhotspur.com/news/986656",
        },
    ];

    function parseDate(value) {
        if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Dates must use YYYY-MM-DD.");
        const [year, month, day] = value.split("-").map(Number);
        const date = new Date(Date.UTC(year, month - 1, day));
        if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
            throw new Error(`Invalid date: ${value}`);
        }
        return { year, month, day };
    }

    function ageAtSigning(birth, joined) {
        const dob = parseDate(birth);
        const date = parseDate(joined);
        if (joined < birth) throw new Error("Signing date precedes date of birth.");
        return date.year - dob.year - Number(date.month < dob.month || (date.month === dob.month && date.day < dob.day));
    }

    function counts(values, labels) {
        return labels.map((label) => ({ label, count: values.filter((value) => value === label).length }));
    }

    function summarize(input) {
        const ids = new Set();
        const people = new Set();
        const entries = input.map((record) => {
            if (!record.id || ids.has(record.id)) throw new Error("Missing or duplicate record ID.");
            ids.add(record.id);
            const person = `${record.name}|${record.birth}|${record.joined}`;
            if (people.has(person)) throw new Error("Duplicate signing record.");
            people.add(person);
            return { ...record, age: ageAtSigning(record.birth, record.joined) };
        });
        const ages = entries.map((record) => record.age);
        const groups = ages.map((age) => age < 21 ? "Under 21" : age <= 24 ? "21–24" : age <= 28 ? "25–28" : "29 or older");
        const leagues = entries.map((record) => record.previousLeague || "Unknown");
        const positions = entries.map((record) => record.position || "Unknown");
        const nationalities = entries.map((record) => record.nationality || "Unknown");
        const experience = entries.map((record) => record.premierLeagueExperience === true ? "Yes" : record.premierLeagueExperience === false ? "No" : "Unknown");
        return {
            entries,
            averageAge: ages.length ? ages.reduce((total, age) => total + age, 0) / ages.length : null,
            ageGroups: counts(groups, ["Under 21", "21–24", "25–28", "29 or older"]),
            leagues: counts(leagues, [...new Set(leagues)]),
            positions: counts(positions, [...new Set(positions)]),
            nationalities: counts(nationalities, [...new Set(nationalities)]),
            experience: counts(experience, ["Yes", "No", "Unknown"]),
        };
    }

    return { records, ageAtSigning, summarize };
});
