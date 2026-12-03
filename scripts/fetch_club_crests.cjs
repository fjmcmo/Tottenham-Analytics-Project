"use strict";

// One-off: downloads a small crest for every club in the site's data, from each club's
// English Wikipedia article, into public/images/crests/, and writes public/club-crests.js.
// Run with: node scripts/fetch_club_crests.cjs
//
// The club -> article table is written by hand (not matched by name automatically),
// so each crest is the right club's. Re-run only when a new club appears in the data.

const fs = require("node:fs");
const path = require("node:path");

// Team name exactly as it appears in the data files -> English Wikipedia article title.
const ARTICLES = {
    // Premier League
    "Arsenal": "Arsenal F.C.", "Aston Villa": "Aston Villa F.C.", "Bournemouth": "AFC Bournemouth",
    "Brentford": "Brentford F.C.", "Brighton": "Brighton & Hove Albion F.C.", "Burnley": "Burnley F.C.",
    "Chelsea": "Chelsea F.C.", "Coventry City": "Coventry City F.C.", "Crystal Palace": "Crystal Palace F.C.",
    "Everton": "Everton F.C.", "Fulham": "Fulham F.C.", "Hull City": "Hull City A.F.C.",
    "Ipswich Town": "Ipswich Town F.C.", "Leeds United": "Leeds United F.C.", "Leicester City": "Leicester City F.C.",
    "Liverpool": "Liverpool F.C.", "Manchester City": "Manchester City F.C.", "Manchester Utd": "Manchester United F.C.",
    "Newcastle": "Newcastle United F.C.", "Nottingham": "Nottingham Forest F.C.", "Southampton": "Southampton F.C.",
    "Sunderland": "Sunderland A.F.C.", "Tottenham": "Tottenham Hotspur F.C.", "West Ham": "West Ham United F.C.",
    "Wolves": "Wolverhampton Wanderers F.C.",
    // La Liga
    "Alavés": "Deportivo Alavés", "Athletic Club": "Athletic Bilbao", "Atlético Madrid": "Atlético Madrid",
    "Barcelona": "FC Barcelona", "Celta Vigo": "RC Celta de Vigo", "Elche": "Elche CF", "Espanyol": "RCD Espanyol",
    "Getafe": "Getafe CF", "Girona": "Girona FC", "Las Palmas": "UD Las Palmas", "Leganés": "CD Leganés",
    "Levante": "Levante UD", "Mallorca": "RCD Mallorca", "Osasuna": "CA Osasuna", "Oviedo": "Real Oviedo",
    "Rayo Vallecano": "Rayo Vallecano", "Real Betis": "Real Betis", "Real Madrid": "Real Madrid CF",
    "Real Sociedad": "Real Sociedad", "Sevilla": "Sevilla FC", "Valencia": "Valencia CF",
    "Valladolid": "Real Valladolid", "Villarreal": "Villarreal CF",
    // Serie A
    "Atalanta": "Atalanta BC", "Bologna": "Bologna FC 1909", "Cagliari": "Cagliari Calcio", "Como": "Como 1907",
    "Cremonese": "US Cremonese", "Empoli": "Empoli FC", "Fiorentina": "ACF Fiorentina", "Genoa": "Genoa CFC",
    "Hellas Verona": "Hellas Verona FC", "Inter": "Inter Milan", "Juventus": "Juventus FC", "Lazio": "SS Lazio",
    "Lecce": "US Lecce", "Milan": "AC Milan", "Monza": "AC Monza", "Napoli": "SSC Napoli",
    "Parma": "Parma Calcio 1913", "Pisa": "Pisa SC", "Roma": "AS Roma", "Sassuolo": "US Sassuolo Calcio",
    "Torino": "Torino FC", "Udinese": "Udinese Calcio", "Venezia": "Venezia FC",
    // Bundesliga
    "Augsburg": "FC Augsburg", "Bayern Munich": "FC Bayern Munich", "Bochum": "VfL Bochum",
    "Dortmund": "Borussia Dortmund", "Frankfurt": "Eintracht Frankfurt", "Freiburg": "SC Freiburg",
    "Gladbach": "Borussia Mönchengladbach", "Hamburger SV": "Hamburger SV", "Heidenheim": "1. FC Heidenheim",
    "Hoffenheim": "TSG Hoffenheim", "Holstein Kiel": "Holstein Kiel", "Köln": "1. FC Köln",
    "Leverkusen": "Bayer 04 Leverkusen", "Mainz 05": "1. FSV Mainz 05", "RB Leipzig": "RB Leipzig",
    "St Pauli": "FC St. Pauli", "Stuttgart": "VfB Stuttgart", "Union Berlin": "1. FC Union Berlin",
    "Werder Bremen": "SV Werder Bremen", "Wolfsburg": "VfL Wolfsburg",
    // Ligue 1 ("Paris" is Paris FC, a different club from PSG)
    "Angers": "Angers SCO", "Auxerre": "AJ Auxerre", "Brest": "Stade Brestois 29", "Le Havre": "Le Havre AC",
    "Lens": "RC Lens", "Lille": "Lille OSC", "Lorient": "FC Lorient", "Lyon": "Olympique Lyonnais",
    "Marseille": "Olympique de Marseille", "Metz": "FC Metz", "Monaco": "AS Monaco FC",
    "Montpellier": "Montpellier HSC", "Nantes": "FC Nantes", "Nice": "OGC Nice", "Paris": "Paris FC",
    "PSG": "Paris Saint-Germain FC", "Reims": "Stade de Reims", "Rennes": "Stade Rennais FC",
    "Saint-Étienne": "AS Saint-Étienne", "Strasbourg": "RC Strasbourg Alsace", "Toulouse": "Toulouse FC",
};

const ROOT = path.join(__dirname, "..");
const OUT_DIR = path.join(ROOT, "public", "images", "crests");
// Wikimedia asks automated clients to identify themselves; a generic name, no personal details.
const HEADERS = { "User-Agent": "TottenhamAnalyticsFanSite/1.0 (one-off crest download)" };

// "Bayern Munich" -> "bayern-munich", "Köln" -> "koln": a safe file name.
const slug = (team) => team.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function crestUrls(titles) {
    const params = new URLSearchParams({
        action: "query", format: "json", formatversion: "2", redirects: "1",
        prop: "pageimages", piprop: "thumbnail|name", pithumbsize: "96",
        // Club crests are non-free files on English Wikipedia, so ask for any licence.
        pilicense: "any", titles: titles.join("|"),
    });
    const response = await fetch(`https://en.wikipedia.org/w/api.php?${params}`, { headers: HEADERS });
    if (!response.ok) throw new Error(`Wikipedia API returned HTTP ${response.status}`);
    const data = await response.json();
    // Follow redirects back to the title we asked for.
    const asked = new Map(titles.map((title) => [title, title]));
    for (const item of data.query.normalized || []) asked.set(item.to, asked.get(item.from));
    for (const item of data.query.redirects || []) asked.set(item.to, asked.get(item.from) || item.from);
    const result = new Map();
    for (const page of data.query.pages) {
        if (page.thumbnail) result.set(asked.get(page.title) || page.title, { url: page.thumbnail.source, file: page.pageimage });
    }
    return result;
}

async function main() {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    const teams = Object.keys(ARTICLES);
    const found = new Map();
    for (let i = 0; i < teams.length; i += 40) {
        const batch = teams.slice(i, i + 40).map((team) => ARTICLES[team]);
        for (const [title, crest] of await crestUrls(batch)) found.set(title, crest);
    }
    const crests = {};
    for (const team of teams) {
        const crest = found.get(ARTICLES[team]);
        if (!crest) { console.log(`NO IMAGE  ${team} (${ARTICLES[team]})`); continue; }
        const response = await fetch(crest.url, { headers: HEADERS });
        if (!response.ok) { console.log(`FAILED    ${team}: HTTP ${response.status}`); continue; }
        const file = `${slug(team)}.png`;
        fs.writeFileSync(path.join(OUT_DIR, file), Buffer.from(await response.arrayBuffer()));
        crests[team] = `/images/crests/${file}`;
        console.log(`ok        ${team.padEnd(18)} ${crest.file}`);
        // Be gentle with Wikimedia's servers.
        await new Promise((resolve) => setTimeout(resolve, 150));
    }
    const helper = [
        "// A small crest image for a team, or \"\" if there's none. alt=\"\" because the team name is always shown beside it.",
        "globalThis.crestImg = (team) => globalThis.ClubCrests[team]",
        "    ? `<img class=\"crest\" src=\"${globalThis.ClubCrests[team]}\" alt=\"\" width=\"20\" height=\"20\" loading=\"lazy\">` : \"\";",
    ].join("\n");
    const js = `"use strict";\n// Built by scripts/fetch_club_crests.cjs: team name -> crest image (from each club's Wikipedia article).\nglobalThis.ClubCrests = ${JSON.stringify(crests, null, 4)};\n${helper}\n`;
    fs.writeFileSync(path.join(ROOT, "public", "club-crests.js"), js);
    console.log(`\n${Object.keys(crests).length} of ${teams.length} crests saved.`);
}

main().catch((error) => { console.error(error); process.exit(1); });
