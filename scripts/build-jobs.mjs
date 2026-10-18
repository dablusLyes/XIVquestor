// Builds src/data/jobs.json (class & job quests and the actions they unlock) from Garland Tools,
// and downloads job and action icons from XIVAPI into public/xiv.
// Usage: node scripts/build-jobs.mjs
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { GT, cacheDir, cached, pool } from './garland.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outFile = path.join(root, 'src', 'data', 'jobs.json');
const iconDir = path.join(root, 'public', 'xiv');
const patchId = (n) => (Number.isInteger(n) ? n.toFixed(1) : String(n));

// Display groups, in the order the game's character window lists them.
const ROLES = [
  ['Tank', ['PLD', 'WAR', 'DRK', 'GNB']],
  ['Healer', ['WHM', 'SCH', 'AST', 'SGE']],
  ['Melee DPS', ['MNK', 'DRG', 'NIN', 'SAM', 'RPR', 'VPR']],
  ['Physical Ranged DPS', ['BRD', 'MCH', 'DNC']],
  ['Magical Ranged DPS', ['BLM', 'SMN', 'RDM', 'PCT']],
  ['Limited Job', ['BLU', 'BST']],
  ['Disciple of the Hand', ['CRP', 'BSM', 'ARM', 'GSM', 'LTW', 'WVR', 'ALC', 'CUL']],
  ['Disciple of the Land', ['MIN', 'BTN', 'FSH']],
];
// Jobs that start from a base class: the class quests (levels 1–30) come first.
const BASE_CLASS = { PLD: 'GLA', MNK: 'PGL', WAR: 'MRD', DRG: 'LNC', BRD: 'ARC', NIN: 'ROG', WHM: 'CNJ', BLM: 'THM', SMN: 'ACN', SCH: 'ACN' };

await mkdir(cacheDir, { recursive: true });
await mkdir(path.join(iconDir, 'jobs'), { recursive: true });
await mkdir(path.join(iconDir, 'actions'), { recursive: true });

const core = await cached('core.json', `${GT}/core/en/3/data.json`);
const browse = (await cached('browse.json', `${GT}/browse/en/2/quest.json`)).browse;
const jobByAbbr = new Map(Object.values(core.jobs).filter((j) => j.abbreviation).map((j) => [j.abbreviation, j]));
const genreByName = new Map(Object.values(core.questGenreIndex).map((g) => [g.name, g]));
const genreOf = (abbr) => genreByName.get(`${jobByAbbr.get(abbr).name} Quests`);

const wantedGenres = new Set();
for (const [, abbrs] of ROLES) for (const a of abbrs) [a, BASE_CLASS[a]].filter(Boolean).forEach((x) => wantedGenres.add(genreOf(x).id));
const listed = browse.filter((q) => wantedGenres.has(q.g));
console.log(`Fetching ${listed.length} class and job quests...`);

// Garland descriptions are HTML: <br> line breaks, "highlight-*" coloured spans (plain "highlight"
// marks other action names, which the game tints orange), and nested "alternative" spans giving the
// text before and after traits upgrade the action; we keep the last, fully upgraded one.
// The result is lines of plain strings and [colour, text] pairs, so the page never renders raw HTML.
const decode = (s) =>
  s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
function parseDescription(html) {
  if (!html) return [];
  const tokens = html.split(/(<[^>]+>)/).filter(Boolean);
  let i = 0;
  function nodes() {
    const out = [];
    while (i < tokens.length) {
      const t = tokens[i++];
      if (t.startsWith('</')) break;
      if (/^<br/i.test(t)) out.push('\n');
      else if (t.startsWith('<span')) out.push({ cls: t.match(/class="([^"]*)"/)?.[1] ?? '', children: nodes() });
      else if (!t.startsWith('<')) out.push(decode(t));
    }
    return out;
  }
  const lines = [[]];
  function emit(list, color) {
    for (const n of list) {
      if (n === '\n') lines.push([]);
      else if (typeof n === 'string') {
        const line = lines.at(-1);
        const prev = line.at(-1);
        const prevColor = Array.isArray(prev) ? prev[0] : prev != null ? null : undefined;
        if (prev != null && prevColor === color) line[line.length - 1] = color ? [color, prev[1] + n] : prev + n;
        else line.push(color ? [color, n] : n);
      } else if (n.cls === 'alternative-container') {
        const alts = n.children.filter((c) => c.cls === 'alternative');
        if (!alts.length) continue;
        const chosen = alts.at(-1).children;
        emit(chosen, color);
        // Garland sometimes ends only the earlier alternatives with the line break that follows them.
        if (chosen.at(-1) !== '\n' && alts.some((a) => a.children.at(-1) === '\n')) lines.push([]);
      } else if (n.cls.startsWith('highlight')) emit(n.children, n.cls.split('-')[1] ?? 'orange');
      else emit(n.children, color);
    }
  }
  emit(nodes(), null);
  return lines
    .map((l) => l.filter((p) => (typeof p === 'string' ? p : p[1]).trim() !== '' || typeof p === 'string'))
    .filter((l) => l.some((p) => (typeof p === 'string' ? p : p[1]).trim()));
}

const categoryName = (id) => core.action.categoryIndex[id]?.name ?? null;
const zoneName = (id) => core.locationIndex[id]?.name ?? null;
const affinityName = (id) => core.jobCategories?.[id]?.name ?? null;

async function loadAction(id) {
  const a = (await cached(`a${id}.json`, `${GT}/action/en/2/${id}.json`)).action;
  return {
    name: a.name,
    icon: a.icon,
    level: a.lvl ?? null,
    category: categoryName(a.category),
    affinity: affinityName(a.affinity),
    range: a.range ?? null, // yalms; 0 = self, -1 = melee
    radius: a.size ?? 0,
    cast: (a.cast ?? 0) / 1000,
    recast: (a.recast ?? 0) / 1000,
    // Gauge costs (Oath, Kenki…) are already spelled out in the description; the tooltip box shows MP/CP/GP.
    ...(a.cost && ['MP', 'CP', 'GP', undefined].includes(a.resource) ? { cost: String(a.cost), resource: a.resource ?? 'MP' } : {}), // e.g. Flare's "800+"
    description: parseDescription(a.description),
  };
}

// Where to pick the quest up: the issuer's zone and map coordinates.
async function loadIssuer(id) {
  if (!id) return null;
  const n = (await cached(`n${id}.json`, `${GT}/npc/en/2/${id}.json`))?.npc;
  if (!n?.coords) return null;
  return { zone: zoneName(n.zoneid), coords: n.coords.map((c) => Math.round(c * 10) / 10) };
}

const actions = {};
const questsByGenre = new Map();
await pool(listed, 8, async (b) => {
  const doc = await cached(`q${b.i}.json`, `${GT}/quest/en/2/${b.i}.json`);
  const d = doc.quest;
  const actionIds = [d.reward?.action].flat().filter(Boolean);
  for (const id of actionIds) actions[id] ??= await loadAction(id);
  const issuer = await loadIssuer(d.issuer);
  const q = {
    id: d.id,
    name: d.name,
    level: d.reqs?.jobs?.[0]?.lvl ?? 1, // "Way of the …" openers carry no level requirement
    location: issuer?.zone ?? d.location ?? b.l ?? null,
    ...(issuer ? { coords: issuer.coords } : {}),
    patch: d.patch != null ? patchId(Number(d.patch)) : null,
    sort: d.sort ?? b.s ?? 0,
    actions: actionIds.filter((id) => actions[id]),
    ...(d.reward?.job ? { unlocksJob: d.reward.job } : {}),
  };
  if (!questsByGenre.has(b.g)) questsByGenre.set(b.g, []);
  questsByGenre.get(b.g).push(q);
});

// Garland's sort value is the journal order, which keeps unlock quests (e.g. Dark Knight's level 50 "Our End") first.
const byLevel = (a, b) => a.sort - b.sort || (a.level ?? 0) - (b.level ?? 0);
const clean = ({ sort, ...q }) => q;
// Some quests exist twice (e.g. a starting-class and a later-class "Way of the Gladiator"); show one.
function dedupe(list) {
  const byName = new Map();
  for (const q of list) {
    const seen = byName.get(q.name);
    if (!seen) byName.set(q.name, q);
    else {
      seen.level ??= q.level;
      seen.actions = [...new Set([...seen.actions, ...q.actions])];
    }
  }
  return [...byName.values()].sort(byLevel);
}

const roles = ROLES.map(([name, abbrs]) => ({
  name,
  jobs: abbrs.map((abbr) => {
    const job = jobByAbbr.get(abbr);
    const cls = BASE_CLASS[abbr] && jobByAbbr.get(BASE_CLASS[abbr]);
    const classQuests = cls ? dedupe(questsByGenre.get(genreOf(cls.abbreviation).id) ?? []) : [];
    const jobQuests = dedupe(questsByGenre.get(genreOf(abbr).id) ?? []);
    return {
      key: abbr.toLowerCase(),
      abbr,
      name: job.name,
      icon: job.id,
      startLevel: job.startingLevel,
      ...(cls ? { baseClass: { abbr: cls.abbreviation, name: cls.name, icon: cls.id } } : {}),
      quests: [...classQuests.map((q) => ({ ...clean(q), fromClass: true })), ...jobQuests.map(clean)],
    };
  }),
}));

// How each job is unlocked. Its first quest's prerequisites name the unlock quest (when that quest
// lives outside the job's own list, e.g. Dark Knight's "Our End") and any main scenario quest required.
const msqIds = new Set(JSON.parse(await readFile(path.join(root, 'src', 'data', 'msq.json'), 'utf8')).quests.map((q) => q.id));
const EXPANSIONS = { 2: 'A Realm Reborn', 3: 'Heavensward', 4: 'Stormblood', 5: 'Shadowbringers', 6: 'Endwalker', 7: 'Dawntrail' };
const levelReq = (d) => {
  const r = d.reqs?.jobs?.[0];
  return r ? { level: r.lvl, category: core.jobCategories[r.id]?.name ?? null } : null;
};
for (const role of roles) {
  for (const job of role.jobs) {
    const first = job.quests.find((q) => !q.fromClass) ?? job.quests[0];
    const own = new Set(job.quests.map((q) => q.id));
    const doc = (await cached(`q${first.id}.json`, `${GT}/quest/en/2/${first.id}.json`)).quest;
    const prereqs = doc.reqs?.quests ?? [];
    let msq = prereqs.find((id) => msqIds.has(id));
    const outside = prereqs.find((id) => !msqIds.has(id) && !own.has(id));
    let quest = first;
    let req = levelReq(doc);
    if (outside) {
      const u = (await cached(`q${outside}.json`, `${GT}/quest/en/2/${outside}.json`)).quest;
      const issuer = await loadIssuer(u.issuer);
      quest = { id: u.id, name: u.name, location: issuer?.zone ?? u.location ?? null, ...(issuer ? { coords: issuer.coords } : {}) };
      req = levelReq(u) ?? req;
      msq ??= (u.reqs?.quests ?? []).find((id) => msqIds.has(id));
    }
    const msqName = msq && (await cached(`q${msq}.json`, `${GT}/quest/en/2/${msq}.json`)).quest.name;
    const major = Number(first.patch?.split('.')[0]);
    job.unlock = {
      quest: { id: quest.id, name: quest.name, location: quest.location, ...(quest.coords ? { coords: quest.coords } : {}) },
      ...(req && !job.baseClass ? req : {}),
      ...(msqName ? { msq: msqName } : {}),
      patch: first.patch,
      expansion: EXPANSIONS[major] ?? null,
    };
  }
}

// Icons: the flat class/job icon set (062100 + id) and each action's own icon.
const iconPath = (id) => {
  const s = String(id).padStart(6, '0');
  return `ui/icon/${s.slice(0, 3)}000/${s}_hr1.tex`;
};
async function saveIcon(id, file, size) {
  if (existsSync(file)) return;
  const res = await fetch(`https://v2.xivapi.com/api/asset?path=${iconPath(id)}&format=png`);
  if (!res.ok) return console.warn(`  icon ${id}: ${res.status}`);
  const out = await sharp(Buffer.from(await res.arrayBuffer())).resize({ width: size }).webp({ quality: 90 }).toBuffer();
  await writeFile(file, out);
}
const jobIcons = new Set(roles.flatMap((r) => r.jobs.flatMap((j) => [j.icon, j.baseClass?.icon].filter(Boolean))));
console.log(`Downloading ${jobIcons.size} job icons and ${Object.keys(actions).length} action icons...`);
await pool([...jobIcons], 6, (id) => saveIcon(62100 + id, path.join(iconDir, 'jobs', `${id}.webp`), 64));
await pool([...new Set(Object.values(actions).map((a) => a.icon))], 6, (icon) =>
  saveIcon(icon, path.join(iconDir, 'actions', `${icon}.webp`), 48),
);

await writeFile(outFile, JSON.stringify({ generatedAt: new Date().toISOString(), roles, actions }));
const total = roles.reduce((n, r) => n + r.jobs.reduce((m, j) => m + j.quests.length, 0), 0);
console.log(`Wrote ${roles.flatMap((r) => r.jobs).length} jobs, ${total} quest entries, ${Object.keys(actions).length} actions.`);
