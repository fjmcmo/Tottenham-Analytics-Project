"use strict";

// One-off: downloads a photo of each Spurs squad player from the lead image of his English
// Wikipedia article, into public/images/players/, and writes app/data/player_photos.json
// (file, photographer, licence and source page, used for the credits on the About page).
// Run with: node scripts/fetch_player_photos.cjs           (downloads)
//           node scripts/fetch_player_photos.cjs --check   (only prints what it would do)
//
// The player -> article table is written by hand (never matched by name automatically).
// A photo is used only if it is on Wikimedia Commons under CC BY, CC BY-SA, CC0 or public
// domain; anything else (including non-free images hosted on Wikipedia itself) is skipped.
// Re-run when the squad changes, after adding the new players to the table by hand.

const fs = require("node:fs");
const path = require("node:path");

// Name exactly as in app/data/squad_2026_27.json -> English Wikipedia article title.
const ARTICLES = {
    "Antonín Kinský": "Antonín Kinský (footballer, born 2003)", "Martin Dúbravka": "Martin Dúbravka", "Brandon Austin": "Brandon Austin",
    "Luca Gunter": "Luca Gunter",
    "Micky van de Ven": "Micky van de Ven", "Jan Paul van Hecke": "Jan Paul van Hecke", "Marcos Senesi": "Marcos Senesi",
    "Tosin Adarabioyo": "Tosin Adarabioyo", "Ben Davies": "Ben Davies (footballer, born 1993)",
    "Andrew Robertson": "Andy Robertson", "Destiny Udogie": "Destiny Udogie", "Pedro Porro": "Pedro Porro",
    "Jun'ai Byfield": "Jun'ai Byfield", "James Rowswell": "James Rowswell",
    "Sandro Tonali": "Sandro Tonali", "Archie Gray": "Archie Gray", "Mateus Fernandes": "Mateus Fernandes (footballer)",
    "Rodrigo Bentancur": "Rodrigo Bentancur", "Lucas Bergvall": "Lucas Bergvall", "James Maddison": "James Maddison",
    "Conor Gallagher": "Conor Gallagher", "Xavi Simons": "Xavi Simons", "Luca Williams-Barnett": "Luca Williams-Barnett",
    "Callum Olusesi": "Callum Olusesi", "Dejan Kulusevski": "Dejan Kulusevski",
    "Mohammed Kudus": "Mohammed Kudus", "Savinho": "Sávio (footballer, born 2004)", "Mathys Tel": "Mathys Tel",
    "Wilson Odobert": "Wilson Odobert", "Mykhailo Mudryk": "Mykhailo Mudryk",
    "Dominic Solanke": "Dominic Solanke", "Omar Marmoush": "Omar Marmoush",
};

// Free licence isn't enough: the site never uses official or agency photos, or ones whose
// origin is unclear. Checked by hand on each file's Commons page.
const EXCLUDE = {
    "Mateus Fernandes": "news agency photo (Agência Lusa)",
    "Wilson Odobert": "club's official photo (ESTAC Troyes)",
    "Tosin Adarabioyo": "official White House photo",
    "Savinho": "crop of a team line-up photo of unclear origin",
    "Martin Dúbravka": "group photo: he can't be picked out in a headshot crop",
};

const ROOT = path.join(__dirname, "..");
const OUT_DIR = path.join(ROOT, "public", "images", "players");
const OUT_JSON = path.join(ROOT, "app", "data", "player_photos.json");
// Wikimedia asks automated clients to identify themselves; a generic name, no personal details.
const HEADERS = { "User-Agent": "TottenhamAnalyticsFanSite/1.0 (one-off player photo download)" };
const FREE = /^(CC BY(-SA)? \d\.\d|CC BY(-SA)? \d\.\d [a-z]{2,}|CC0|Public domain)/i;
const checkOnly = process.argv.includes("--check");

// Wikimedia rate-limits fast clients: pause between requests, and wait longer if told to.
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function get(url) {
    for (let attempt = 0; attempt < 4; attempt += 1) {
        await pause(1500);
        const response = await fetch(url, { headers: HEADERS });
        if (response.status !== 429) {
            if (!response.ok) throw new Error(`${response.status} for ${url}`);
            return response;
        }
        await pause(30000 * (attempt + 1));
    }
    throw new Error(`Still rate-limited: ${url}`);
}
const api = async (host, params) =>
    (await get(`https://${host}/w/api.php?${new URLSearchParams({ format: "json", formatversion: "2", ...params })}`)).json();
const plain = (html) => String(html || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
const slug = (name) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function main() {
    const credits = {};
    if (!checkOnly) fs.mkdirSync(OUT_DIR, { recursive: true });
    // One request for every article, then one for every image (the API takes up to 50 titles).
    const articles = await api("en.wikipedia.org", { action: "query", titles: Object.values(ARTICLES).join("|"), prop: "pageimages|description", piprop: "name" });
    const pages = new Map(articles.query.pages.map((page) => [page.title, page]));
    // The API normalises titles (e.g. underscores); map them back to what the table says.
    for (const { from, to } of articles.query.normalized || []) pages.set(from, pages.get(to));
    const wanted = new Map();
    for (const [name, title] of Object.entries(ARTICLES)) {
        if (EXCLUDE[name]) { console.log(`SKIP ${name}: ${EXCLUDE[name]}`); continue; }
        const page = pages.get(title);
        // Guard against a wrong or missing article: it must exist and describe a footballer.
        if (!page || page.missing || !/football|soccer/i.test(page.description || "")) { console.log(`SKIP ${name}: no footballer article (${page?.description || "missing"})`); continue; }
        if (!page.pageimage) { console.log(`SKIP ${name}: article has no lead image`); continue; }
        wanted.set(name, page);
    }
    const files = await api("commons.wikimedia.org", { action: "query", titles: [...wanted.values()].map((page) => `File:${page.pageimage}`).join("|"), prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "480" });
    const byFile = new Map(files.query.pages.map((file) => [file.title, file]));
    for (const { from, to } of files.query.normalized || []) byFile.set(from, byFile.get(to));
    for (const [name, page] of wanted) {
        const file = byFile.get(`File:${page.pageimage}`) || byFile.get(`File:${page.pageimage.replace(/_/g, " ")}`);
        if (!file || file.missing || !file.imageinfo) { console.log(`SKIP ${name}: image is not on Commons (likely non-free)`); continue; }
        const info = file.imageinfo[0], meta = info.extmetadata || {};
        const licence = plain(meta.LicenseShortName?.value);
        if (!FREE.test(licence)) { console.log(`SKIP ${name}: licence "${licence}" is not CC BY / CC BY-SA / CC0 / public domain`); continue; }
        // Keep the thumbnail's own format (Wikimedia serves PNG sources as PNG).
        const out = `${slug(name)}.${/\.png$/i.test(info.thumburl) ? "png" : "jpg"}`;
        credits[name] = {
            file: `/images/players/${out}`, author: plain(meta.Artist?.value) || "Unknown", licence,
            licenceUrl: plain(meta.LicenseUrl?.value), source: info.descriptionurl, article: page.title,
        };
        console.log(`OK   ${name}: ${page.pageimage} · ${licence} · ${credits[name].author}`);
        if (checkOnly) continue;
        fs.writeFileSync(path.join(OUT_DIR, out), Buffer.from(await (await get(info.thumburl)).arrayBuffer()));
    }
    if (!checkOnly) fs.writeFileSync(OUT_JSON, `${JSON.stringify(credits, null, 2)}\n`);
    console.log(`${Object.keys(credits).length} of ${Object.keys(ARTICLES).length} players have a free photo.`);
}

main().catch((error) => { console.error(error); process.exit(1); });
