// Builds src/data/msq.json from Garland Tools.
// Usage: node scripts/build-data.mjs   (responses are cached in scripts/.cache)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cacheDir = path.join(root, 'scripts', '.cache');
const outFile = path.join(root, 'src', 'data', 'msq.json');
const GT = 'https://www.garlandtools.org/db/doc';
// Garland stores patches as numbers (2, 2.55, 3.56); keep sub-patches like 3.56 distinct.
const patchId = (n) => (Number.isInteger(n) ? n.toFixed(1) : String(n));
const MSQ_GENRES = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);

async function cached(name, url) {
  const file = path.join(cacheDir, name);
  if (existsSync(file)) return JSON.parse(await readFile(file, 'utf8'));
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url);
    if (res.ok) {
      const text = await res.text();
      await writeFile(file, text);
      return JSON.parse(text);
    }
    if (attempt >= 4) throw new Error(`${res.status} ${url}`);
    await new Promise((r) => setTimeout(r, 500 * attempt));
  }
}

async function pool(items, size, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}

await mkdir(cacheDir, { recursive: true });
await mkdir(path.dirname(outFile), { recursive: true });

const core = await cached('core.json', `${GT}/core/en/3/data.json`);
const browse = (await cached('browse.json', `${GT}/browse/en/2/quest.json`)).browse;
const listed = browse.filter((q) => MSQ_GENRES.has(q.g));
console.log(`Fetching ${listed.length} MSQ quests...`);

let done = 0;
const details = await pool(listed, 8, async (q) => {
  const d = (await cached(`q${q.i}.json`, `${GT}/quest/en/2/${q.i}.json`)).quest;
  if (++done % 100 === 0) console.log(`  ${done}/${listed.length}`);
  return d;
});

const byId = new Map();
for (const [i, d] of details.entries()) {
  const b = listed[i];
  byId.set(d.id, {
    id: d.id,
    name: d.name,
    genre: d.genre ?? b.g,
    patch: d.patch != null ? patchId(Number(d.patch)) : null,
    location: d.location ?? b.l ?? null,
    level: d.reqs?.jobs?.[0]?.lvl ?? null,
    sort: d.sort ?? b.s ?? 0,
    prev: d.reqs?.quests ?? [],
    next: d.next ?? [],
  });
}

// Keep only MSQ links, then compute each quest's step (longest MSQ prerequisite chain).
for (const q of byId.values()) {
  q.prev = q.prev.filter((id) => byId.has(id));
  q.next = q.next.filter((id) => byId.has(id));
}
const depth = new Map();
function step(q, seen = new Set()) {
  if (depth.has(q.id)) return depth.get(q.id);
  if (seen.has(q.id)) return 0; // defensive: cycles shouldn't exist
  seen.add(q.id);
  const d = q.prev.length ? 1 + Math.max(...q.prev.map((id) => step(byId.get(id), seen))) : 1;
  depth.set(q.id, d);
  return d;
}
for (const q of byId.values()) q.step = step(q);

// Garland's patch is sometimes the patch a quest was *revised* in (e.g. ARR streamlining in 5.3/6.1).
// A quest can't belong to a later patch than anything that follows it, so when it does,
// treat it as a revision and inherit its story patch from its prerequisites instead.
const sorted = [...byId.values()].sort((a, b) => a.step - b.step || a.genre - b.genre || a.sort - b.sort);
const minAfter = new Map();
for (const q of [...sorted].reverse()) {
  const own = q.patch ? Number(q.patch) : Infinity;
  minAfter.set(q.id, Math.min(own, ...q.next.map((id) => minAfter.get(id))));
}
for (const q of sorted) {
  const raw = q.patch ? Number(q.patch) : Infinity;
  const later = Math.min(...q.next.map((id) => minAfter.get(id)));
  if (raw > later || raw === Infinity) {
    const fromPrev = Math.max(...q.prev.map((id) => Number(byId.get(id).patch)));
    const fixed = q.prev.length ? fromPrev : later;
    if (q.patch !== patchId(fixed)) q.revisedIn = q.patch;
    q.patch = patchId(fixed);
  }
}

const EXPANSIONS = { 2: 'A Realm Reborn', 3: 'Heavensward', 4: 'Stormblood', 5: 'Shadowbringers', 6: 'Endwalker', 7: 'Dawntrail' };
const usedPatches = [...new Set(sorted.map((q) => q.patch))].sort((a, b) => a - b);
const patches = usedPatches.map((id) => {
  // x.55/x.56 are the second half of an x.5 story patch and have no entry of their own.
  const p = core.patch.partialIndex[id];
  const parent = core.patch.partialIndex[id.slice(0, 3)];
  const name = p?.name ?? (parent ? `${parent.name}, part 2` : `Patch ${id}`);
  return { id, name, expansion: p?.series ?? parent?.series ?? EXPANSIONS[id.split('.')[0]] };
});
const genres = Object.values(core.questGenreIndex)
  .filter((g) => MSQ_GENRES.has(g.id))
  .map((g) => ({ id: g.id, name: g.name, category: g.category }));

const data = {
  generatedAt: new Date().toISOString(),
  currentPatch: core.patch.current,
  patches,
  genres,
  quests: sorted.map(({ sort, ...q }) => q),
};
await writeFile(outFile, JSON.stringify(data));
console.log(`Wrote ${data.quests.length} quests, max step ${sorted.at(-1).step}, to ${path.relative(root, outFile)}`);
