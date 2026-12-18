// Builds src/data/msq.json from Garland Tools.
// Usage: node scripts/build-data.mjs   (responses are cached in scripts/.cache)
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GT, cacheDir, cached, pool } from './garland.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outFile = path.join(root, 'src', 'data', 'msq.json');
// Garland stores patches as numbers (2, 2.55, 3.56); keep sub-patches like 3.56 distinct.
const patchId = (n) => (Number.isInteger(n) ? n.toFixed(1) : String(n));
const MSQ_GENRES = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);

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
    // "all": every prerequisite is required (parallel story branches, e.g. Endwalker's split).
    // "any": prerequisites are alternatives (ARR starting city / Grand Company variants).
    prevAll: d.reqs?.questsType === 'all',
    next: d.next ?? [],
  });
}

// Keep only MSQ links.
for (const q of byId.values()) {
  q.prev = q.prev.filter((id) => byId.has(id));
  q.next = q.next.filter((id) => byId.has(id));
}

// The set of MSQ quests a player must have completed before each quest. For "any" joins
// only one alternative is needed; take the longest so variants line up with the main path.
const ancestors = new Map();
function required(q, seen = new Set()) {
  if (ancestors.has(q.id)) return ancestors.get(q.id);
  if (seen.has(q.id)) return new Set(); // defensive: cycles shouldn't exist
  seen.add(q.id);
  const set = new Set();
  for (const id of chosenPrev(q, seen)) {
    set.add(id);
    for (const a of required(byId.get(id), seen)) set.add(a);
  }
  ancestors.set(q.id, set);
  return set;
}
function chosenPrev(q, seen = new Set()) {
  if (q.prevAll || q.prev.length <= 1) return q.prev;
  const best = q.prev.reduce((a, b) => (required(byId.get(b), seen).size > required(byId.get(a), seen).size ? b : a));
  return [best];
}
for (const q of byId.values()) required(q);

// Number quests along one playthrough: walk back from the last quest depth-first, so each side of
// a story fork is numbered contiguously and the quest where they rejoin counts both branches.
// Quests off that path (other cities' / Grand Companies' variants) get their prerequisite count.
const last = [...byId.values()].reduce((a, b) => (ancestors.get(b.id).size > ancestors.get(a.id).size ? b : a));
const order = [];
const placed = new Set();
function place(q) {
  if (placed.has(q.id)) return;
  placed.add(q.id);
  const prev = chosenPrev(q).map((id) => byId.get(id));
  prev.sort((a, b) => ancestors.get(a.id).size - ancestors.get(b.id).size || a.genre - b.genre || a.sort - b.sort);
  for (const p of prev) place(p);
  order.push(q);
}
place(last);
const position = new Map(order.map((q, i) => [q.id, i + 1]));
for (const q of byId.values()) q.step = position.get(q.id) ?? ancestors.get(q.id).size + 1;

// Story forks: a quest that needs several prerequisites, each leading back along its own path.
// A branch is the quests only one of those paths needs; players can do the branches in any order.
const forks = [];
for (const q of order) {
  if (!q.prevAll || q.prev.length < 2) continue;
  const closures = q.prev.map((id) => new Set([id, ...ancestors.get(id)]));
  const branches = closures
    .map((c, i) => [...c].filter((id) => closures.every((o, j) => j === i || !o.has(id))))
    .map((ids) => ids.map((id) => byId.get(id)).sort((a, b) => a.step - b.step).map((b) => b.id))
    .sort((a, b) => byId.get(a[0]).step - byId.get(b[0]).step);
  forks.push({ join: q.id, branches });
}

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
  forks,
  quests: sorted.map(({ sort, prevAll, ...q }) => q),
};
await writeFile(outFile, JSON.stringify(data));
console.log(`Wrote ${data.quests.length} quests, max step ${sorted.at(-1).step}, to ${path.relative(root, outFile)}`);
