"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const dataRoot = path.join(__dirname, "..", "data");
const datasets = {
    merged: { label: "Merged player seasons", file: path.join(__dirname, "..", "public", "data", "player_seasons.csv") },
    openplay: { label: "OpenPlay player seasons", file: path.join(dataRoot, "derived", "openplay", "player_season_stats.csv") },
    fotmob: { label: "FotMob PDF extracts", file: path.join(dataRoot, "derived", "fotmob_pdf", "player_season_stats.csv") },
    fpl: { label: "FPL snapshot", file: path.join(dataRoot, "derived", "fpl", "2026-2027", "premier_league_player_season_stats.csv") },
};
const origins = new Set([
    "http://127.0.0.1:51243", "http://localhost:51243",
    "http://127.0.0.1:5000", "http://localhost:5000",
]);

const server = http.createServer((request, response) => {
    const origin = request.headers.origin;
    const datasetId = request.url === "/player-seasons" ? "merged" : request.url.startsWith("/datasets/") ? request.url.slice("/datasets/".length) : null;
    if (request.headers.host !== "127.0.0.1:51244" || !origins.has(origin) ||
        request.method !== "GET" || !(request.url === "/datasets" || Object.hasOwn(datasets, datasetId))) {
        response.writeHead(403, { "Cache-Control": "no-store" });
        response.end("Forbidden");
        return;
    }
    const headers = { "Access-Control-Allow-Origin": origin, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Vary": "Origin" };
    if (request.url === "/datasets") {
        Promise.all(Object.entries(datasets).map(async ([id, entry]) => {
            try {
                const stat = await fs.promises.stat(entry.file);
                if (!stat.isFile()) throw new Error("Not a regular file.");
                return { id, label: entry.label, available: true, modified: stat.mtime.toISOString() };
            } catch (error) {
                if (error.code === "ENOENT") return { id, label: entry.label, available: false, error: "File not found." };
                return { id, label: entry.label, available: false, error: `File unavailable: ${error.message}` };
            }
        })).then((entries) => {
            response.writeHead(200, { ...headers, "Content-Type": "application/json; charset=utf-8" });
            response.end(JSON.stringify({ datasets: entries }));
        }).catch((error) => {
            console.error("Could not inspect local scouting datasets:", error.message);
            response.writeHead(500, headers).end("Local dataset inventory unavailable.");
        });
        return;
    }
    fs.readFile(datasets[datasetId].file, (error, data) => {
        if (error) {
            console.error("Could not read the local player-season CSV:", error.message);
            response.writeHead(500, headers);
            response.end("Local player-season file unavailable.");
            return;
        }
        response.writeHead(200, {
            ...headers,
            "Content-Type": "text/csv; charset=utf-8",
        });
        response.end(data);
    });
});

server.on("error", (error) => {
    console.error("Local scouting data service failed:", error.message);
    process.exitCode = 1;
});
server.listen(51244, "127.0.0.1", () => {
    console.log("Local scouting data service listening on 127.0.0.1:51244.");
});
