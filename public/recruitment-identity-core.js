"use strict";

(function (root, factory) {
    if (typeof module === "object" && module.exports) module.exports = factory();
    else root.RecruitmentIdentity = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
    // First-team signings, summer 2022 to November 2026. Moves, dates and fees come from the
    // Wikipedia season pages; birth dates, nationality and prior Premier League appearances
    // from each player's Wikipedia article. A signing counts if it was permanent and either
    // for a fee (including undisclosed) at 18 or older, or a free transfer at 21 or older.
    const SEASON_PAGES = {
        "2022/23": "https://en.wikipedia.org/wiki/2022%E2%80%9323_Tottenham_Hotspur_F.C._season",
        "2023/24": "https://en.wikipedia.org/wiki/2023%E2%80%9324_Tottenham_Hotspur_F.C._season",
        "2024/25": "https://en.wikipedia.org/wiki/2024%E2%80%9325_Tottenham_Hotspur_F.C._season",
        "2025/26": "https://en.wikipedia.org/wiki/2025%E2%80%9326_Tottenham_Hotspur_F.C._season",
        "2026/27": "https://en.wikipedia.org/wiki/2026%E2%80%9327_Tottenham_Hotspur_F.C._season",
    };
    const wiki = (title) => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;
    // [season, name, birth, joined, from club, previous league, previous season, nationality, position,
    //  Premier League appearance before signing?, fee in £m (null = undisclosed, 0 = free, undefined = not listed), Wikipedia title]
    const rows = [
        ["2022/23", "Ivan Perišić", "1989-02-02", "2022-05-31", "Inter Milan", "Serie A", "2021/22", "Croatia", "Forward", false, 0, "Ivan Perišić"],
        ["2022/23", "Fraser Forster", "1988-03-17", "2022-06-08", "Southampton", "Premier League", "2021/22", "England", "Goalkeeper", true, 0, "Fraser Forster"],
        ["2022/23", "Yves Bissouma", "1996-08-30", "2022-06-17", "Brighton & Hove Albion", "Premier League", "2021/22", "Mali", "Midfielder", true, 25, "Yves Bissouma"],
        ["2022/23", "Richarlison", "1997-05-10", "2022-07-01", "Everton", "Premier League", "2021/22", "Brazil", "Forward", true, 60, "Richarlison"],
        ["2022/23", "Djed Spence", "2000-08-09", "2022-07-19", "Middlesbrough", "Championship", "2021/22", "England", "Defender", false, 12.5, "Djed Spence"],
        ["2022/23", "Destiny Udogie", "2002-11-28", "2022-08-16", "Udinese", "Serie A", "2021/22", "Italy", "Defender", false, 15, "Destiny Udogie"],
        ["2022/23", "Cristian Romero", "1998-04-27", "2022-08-30", "Atalanta", "Serie A", "2021/22", "Argentina", "Defender", true, 42.5, "Cristian Romero"],
        ["2023/24", "Dejan Kulusevski", "2000-04-25", "2023-06-17", "Juventus", "Serie A", "2022/23", "Sweden", "Forward", true, null, "Dejan Kulusevski"],
        ["2023/24", "Pedro Porro", "1999-09-13", "2023-07-01", "Sporting CP", "Primeira Liga", "2022/23", "Spain", "Defender", true, 40, "Pedro Porro"],
        ["2023/24", "Manor Solomon", "1999-07-24", "2023-07-11", "Shakhtar Donetsk", "Ukrainian Premier League", "2022/23", "Israel", "Forward", true, 0, "Manor Solomon"],
        ["2023/24", "Ashley Phillips", "2005-06-26", "2023-08-05", "Blackburn Rovers", "Championship", "2022/23", "England", "Defender", false, null, "Ashley Phillips"],
        ["2023/24", "Alejo Véliz", "2003-09-19", "2023-08-08", "Rosario Central", "Argentine Primera División", "2022", "Argentina", "Forward", false, null, "Alejo Véliz (footballer)"],
        ["2023/24", "Brennan Johnson", "2001-05-23", "2023-09-01", "Nottingham Forest", "Premier League", "2022/23", "Wales", "Forward", true, null, "Brennan Johnson"],
        ["2023/24", "Radu Drăgușin", "2002-02-03", "2024-01-11", "Genoa", "Serie B", "2022/23", "Romania", "Defender", false, 26.7, "Radu Drăgușin"],
        ["2024/25", "Lucas Bergvall", "2006-02-02", "2024-07-01", "Djurgården", "Allsvenskan", "2023", "Sweden", "Midfielder", false, 8.5, "Lucas Bergvall"],
        ["2024/25", "Wilson Odobert", "2004-11-28", "2024-08-16", "Burnley", "Premier League", "2023/24", "France", "Forward", true, 25, "Wilson Odobert"],
        ["2024/25", "Yang Min-hyeok", "2006-04-16", "2025-01-01", "Gangwon", "K League 1", "2024", "South Korea", "Forward", false, null, "Yang Min-hyeok"],
        ["2024/25", "Antonín Kinský", "2003-03-13", "2025-01-05", "Slavia Prague", "Czech First League", "2023/24", "Czech Republic", "Goalkeeper", false, 12.5, "Antonín Kinský (footballer, born 2003)"],
        ["2025/26", "Kevin Danso", "1998-09-19", "2025-06-01", "Lens", "Ligue 1", "2024/25", "Austria", "Defender", true, 21, "Kevin Danso"],
        ["2025/26", "Mathys Tel", "2005-04-27", "2025-06-15", "Bayern Munich", "Bundesliga", "2024/25", "France", "Forward", true, 30, "Mathys Tel"],
        ["2025/26", "Luka Vušković", "2007-02-24", "2025-07-01", "Hajduk Split", "Croatian Football League", "2024/25", "Croatia", "Defender", false, 12, "Luka Vušković"],
        ["2025/26", "Kōta Takai", "2004-09-04", "2025-07-08", "Kawasaki Frontale", "J1 League", "2024", "Japan", "Defender", false, 5, "Kōta Takai"],
        ["2025/26", "Mohammed Kudus", "2000-08-02", "2025-07-10", "West Ham United", "Premier League", "2024/25", "Ghana", "Forward", true, 55, "Mohammed Kudus"],
        ["2025/26", "Xavi Simons", "2003-04-21", "2025-08-29", "RB Leipzig", "Bundesliga", "2024/25", "Netherlands", "Forward", false, 51.8, "Xavi Simons"],
        ["2025/26", "Mason Melia", "2007-09-22", "2026-01-01", "St Patrick's Athletic", "League of Ireland Premier Division", "2025", "Republic of Ireland", "Forward", false, 1.6, "Mason Melia"],
        ["2025/26", "Conor Gallagher", "2000-02-06", "2026-01-14", "Atlético Madrid", "La Liga", "2024/25", "England", "Midfielder", true, 35, "Conor Gallagher"],
        ["2025/26", "Souza", "2006-06-16", "2026-01-22", "Santos", "Brazilian Série A", "2025", "Brazil", "Defender", false, 13, "Souza (footballer, born 2006)"],
        ["2026/27", "Jan Paul van Hecke", "2000-06-08", "2026-06-18", "Brighton & Hove Albion", "Premier League", "2025/26", "Netherlands", "Defender", true, 52, "Jan Paul van Hecke"],
        ["2026/27", "Martin Dúbravka", "1989-01-15", "2026-07-01", "Burnley", "Premier League", "2025/26", "Slovakia", "Goalkeeper", true, 0, "Martin Dúbravka"],
        ["2026/27", "Andy Robertson", "1994-03-11", "2026-07-01", "Liverpool", "Premier League", "2025/26", "Scotland", "Defender", true, undefined, "Andy Robertson"],
        ["2026/27", "Marcos Senesi", "1997-05-10", "2026-07-01", "AFC Bournemouth", "Premier League", "2025/26", "Argentina", "Defender", true, undefined, "Marcos Senesi"],
        ["2026/27", "Mateus Fernandes", "2004-07-10", "2026-07-02", "West Ham United", "Premier League", "2025/26", "Portugal", "Midfielder", true, 85, "Mateus Fernandes (footballer)"],
        ["2026/27", "Sandro Tonali", "2000-05-08", "2026-07-06", "Newcastle United", "Premier League", "2025/26", "Italy", "Midfielder", true, 92.5, "Sandro Tonali"],
        ["2026/27", "Sávio", "2004-04-10", "2026-08-25", "Manchester City", "Premier League", "2025/26", "Brazil", "Forward", true, 75, "Sávio (footballer, born 2004)"],
        ["2026/27", "Tosin Adarabioyo", "1997-09-24", "2026-09-01", "Chelsea", "Premier League", "2025/26", "England", "Defender", true, 7, "Tosin Adarabioyo"],
    ];
    // The original five records were checked against the club's own pages; their links are kept.
    const official = [
        {
            id: "vicario-2023", season: "2023/24", name: "Guglielmo Vicario", birth: "1996-10-07", joined: "2023-06-27",
            club: "Empoli", previousLeague: "Serie A", previousSeason: "2022/23", nationality: "Italy",
            position: "Goalkeeper", premierLeagueExperience: null, feeMillions: null,
            profile: "https://www.tottenhamhotspur.com/player/184254/guglielmo-vicario/biography",
            announcement: "https://www.tottenhamhotspur.com/news/988023",
        },
        {
            id: "maddison-2023", season: "2023/24", name: "James Maddison", birth: "1996-11-23", joined: "2023-06-28",
            club: "Leicester City", previousLeague: "Premier League", previousSeason: "2022/23", nationality: "England",
            position: "Midfielder", premierLeagueExperience: true, feeMillions: null,
            profile: "https://www.tottenhamhotspur.com/player/172780/james-maddison/biography",
            announcement: "https://www.tottenhamhotspur.com/news/988888",
        },
        {
            id: "van-de-ven-2023", season: "2023/24", name: "Micky van de Ven", birth: "2001-04-19", joined: "2023-08-08",
            club: "VfL Wolfsburg", previousLeague: "Bundesliga", previousSeason: "2022/23", nationality: "Netherlands",
            position: "Defender", premierLeagueExperience: null, feeMillions: null,
            profile: "https://www.tottenhamhotspur.com/player/491279/micky-van-de-ven/biography",
            announcement: "https://www.tottenhamhotspur.com/news/988145",
        },
        {
            id: "gray-2024", season: "2024/25", name: "Archie Gray", birth: "2006-03-12", joined: "2024-07-02",
            club: "Leeds United", previousLeague: "Championship", previousSeason: "2023/24", nationality: "England",
            position: "Midfielder", premierLeagueExperience: false, feeMillions: 40,
            profile: "https://www.tottenhamhotspur.com/player/547701/archie-gray/biography",
            announcement: "https://www.tottenhamhotspur.com/news/986523",
        },
        {
            id: "solanke-2024", season: "2024/25", name: "Dominic Solanke", birth: "1997-09-14", joined: "2024-08-10",
            club: "AFC Bournemouth", previousLeague: "Premier League", previousSeason: "2023/24", nationality: "England",
            position: "Forward", premierLeagueExperience: true, feeMillions: 65,
            profile: "https://www.tottenhamhotspur.com/player/154566/dominic-solanke/biography",
            announcement: "https://www.tottenhamhotspur.com/news/986656",
        },
    ];
    const slug = (name) => name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]+/g, "-");
    const records = [
        ...rows.map(([season, name, birth, joined, club, previousLeague, previousSeason, nationality, position, premierLeagueExperience, feeMillions, title]) => ({
            id: `${slug(name)}-${joined.slice(0, 4)}`,
            season, name, birth, joined, club, previousLeague, previousSeason, nationality, position, premierLeagueExperience,
            feeMillions, sources: [["Move", SEASON_PAGES[season]], ["Player", wiki(title)]],
        })),
        ...official.map((record) => ({ ...record, sources: [["Profile", record.profile], ["Signing", record.announcement], ["Move", SEASON_PAGES[record.season]]] })),
    ].sort((a, b) => a.joined.localeCompare(b.joined));

    // Moves that don't count as first-team signings under the rule above, listed so nothing is hidden.
    const otherMoves = {
        youth: [
            ["Tyrell Ashcroft", "2022/23", "17, undisclosed fee"], ["Josh Keeley", "2022/23", "age not verified"],
            ["Will Lankshear", "2022/23", "17, undisclosed fee"], ["Jude Soonsup-Bell", "2022/23", "19, free"],
            ["George Feeney", "2024/25", "16, undisclosed fee"], ["Reiss-Alexander Russell-Denny", "2024/25", "18, free"],
            ["Dan Batty", "2024/25", "age not verified"], ["Luca Furnell-Gill", "2024/25", "age not verified"],
            ["Max McFadden", "2025/26", "age not verified"], ["Conall Glancy", "2025/26", "age not verified"],
            ["Elisha Sowunmi", "2025/26", "age not verified"], ["Joel Vidal-Philbert", "2025/26", "age not verified"],
            ["Cole Ramsey", "2026/27", "age not verified"], ["Maxwell Adedeji", "2026/27", "age not verified"],
            ["Jacob Knightbridge", "2026/27", "age not verified"], ["Kwasi Senyah", "2026/27", "age not verified"],
            ["Isaac Allen", "2026/27", "age not verified"],
        ],
        loans: [
            ["Clément Lenglet", "2022/23"], ["Arnaut Danjuma", "2022/23"], ["Timo Werner", "2023/24"],
            ["João Palhinha", "2025/26"], ["Randal Kolo Muani", "2025/26"], ["James Wilson", "2025/26"],
            ["Omar Marmoush", "2026/27"], ["Mykhailo Mudryk", "2026/27"],
        ],
    };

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

    // Signings and reported spending per season. Undisclosed and unlisted fees are counted
    // separately, never as zero, so each total is a floor rather than the full spend.
    function bySeason(entries) {
        const seasons = [...new Set(entries.map((record) => record.season).filter(Boolean))].sort();
        return seasons.map((season) => {
            const signings = entries.filter((record) => record.season === season);
            const fees = signings.filter((record) => typeof record.feeMillions === "number");
            return {
                season, count: signings.length,
                reportedSpend: Math.round(10 * fees.reduce((total, record) => total + record.feeMillions, 0)) / 10,
                free: signings.filter((record) => record.feeMillions === 0).length,
                undisclosed: signings.filter((record) => record.feeMillions === null || record.feeMillions === undefined).length,
            };
        });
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
            seasons: bySeason(entries),
        };
    }

    return { records, otherMoves, ageAtSigning, summarize };
});
