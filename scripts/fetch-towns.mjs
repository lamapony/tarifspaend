#!/usr/bin/env node
// Refreshes data/byer.json (town -> kommune codes, Danmarks Statistik BY1) without refetching tariffs or spot.
// `npm run data` does the same as part of the full refresh. Run with: node scripts/fetch-towns.mjs
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BY1_URL, byerFile, bynavneSource } from "./towns-core.mjs";

const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
const load = async (f) => JSON.parse(await readFile(path.join(DATA, f), "utf8"));
const write = (f, v) => writeFile(path.join(DATA, f), JSON.stringify(v, null, 1) + "\n");

const res = await fetch(BY1_URL, { headers: { accept: "application/json", "user-agent": "tarifspaend-data-fetch" } });
if (!res.ok) throw new Error(`BY1 tableinfo: HTTP ${res.status}`);
const tableinfo = await res.json();
const kommuneNames = Object.fromEntries(Object.entries((await load("kommuner.json")).kommuner).map(([code, k]) => [code, k.name]));
const { file, values, kept } = byerFile(tableinfo, kommuneNames);
await write("byer.json", file);

const manifest = await load("manifest.json");
const entry = bynavneSource(new Date().toISOString(), values, kept);
const at = manifest.sources.findIndex((s) => s.id === "bynavne");
if (at >= 0) manifest.sources[at] = entry;
else manifest.sources.push(entry);
await write("manifest.json", manifest);
console.log(`data/byer.json: ${kept} towns from ${values} BY1 values`);
