import raw from '../data/msq.json';

export interface Quest {
  id: number;
  name: string;
  genre: number;
  patch: string;
  location: string | null;
  level: number | null;
  prev: number[];
  next: number[];
  step: number;
  revisedIn?: string;
}

export interface Patch {
  id: string;
  name: string;
  expansion: string;
}

export interface Range {
  first: number;
  last: number;
  count: number;
}

export interface ExpansionInfo extends Range {
  name: string;
  short: string;
  key: string;
  patches: (Patch & Range)[];
}

const data = raw as {
  generatedAt: string;
  currentPatch: string;
  patches: Patch[];
  genres: { id: number; name: string; category: string }[];
  quests: Quest[];
};

export const quests: Quest[] = data.quests;
export const generatedAt = new Date(data.generatedAt);
export const questById = new Map(quests.map((q) => [q.id, q]));
export const totalSteps = Math.max(...quests.map((q) => q.step));

const EXPANSION_META: Record<string, { short: string; key: string }> = {
  'A Realm Reborn': { short: 'ARR', key: 'arr' },
  Heavensward: { short: 'HW', key: 'hw' },
  Stormblood: { short: 'StB', key: 'sb' },
  Shadowbringers: { short: 'ShB', key: 'shb' },
  Endwalker: { short: 'EW', key: 'ew' },
  Dawntrail: { short: 'DT', key: 'dt' },
};

function rangeOf(list: Quest[]): Range {
  const first = Math.min(...list.map((q) => q.step));
  const last = Math.max(...list.map((q) => q.step));
  return { first, last, count: last - first + 1 };
}

export const expansions: ExpansionInfo[] = (() => {
  const result: ExpansionInfo[] = [];
  for (const p of data.patches) {
    const inPatch = quests.filter((q) => q.patch === p.id);
    if (!inPatch.length) continue;
    let exp = result.find((e) => e.name === p.expansion);
    if (!exp) {
      const meta = EXPANSION_META[p.expansion] ?? { short: p.expansion, key: 'arr' };
      exp = { name: p.expansion, ...meta, first: 0, last: 0, count: 0, patches: [] };
      result.push(exp);
    }
    exp.patches.push({ ...p, ...rangeOf(inPatch) });
  }
  // Expansion ranges span from their first patch to the step before the next expansion starts,
  // so the small gaps between patches are attributed somewhere and segments tile the full bar.
  result.forEach((e, i) => {
    e.first = i === 0 ? 1 : result[i - 1].last + 1;
    e.last = i === result.length - 1 ? totalSteps : result[i + 1].patches[0].first - 1;
    e.count = e.last - e.first + 1;
  });
  return result;
})();

export const latestPatch = data.patches.at(-1)!;

export function patchOf(q: Quest) {
  for (const e of expansions) {
    const p = e.patches.find((p) => p.id === q.patch);
    if (p) return { expansion: e, patch: p };
  }
  throw new Error(`Unknown patch ${q.patch}`);
}

export function isBasePatch(patchId: string) {
  return patchId.endsWith('.0');
}

export interface Progress {
  done: number;
  total: number;
  pct: number;
}

function progress(step: number, r: Range): Progress {
  const done = Math.min(Math.max(step - r.first, 0), r.count);
  return { done, total: r.count, pct: (done / r.count) * 100 };
}

export function questProgress(q: Quest) {
  const { expansion, patch } = patchOf(q);
  return {
    expansion,
    patch,
    overall: progress(q.step, { first: 1, last: totalSteps, count: totalSteps }),
    inExpansion: progress(q.step, expansion),
    inPatch: progress(q.step, patch),
    remaining: totalSteps - q.step + 1,
  };
}

// ---- Search ----

export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’'`]/g, "'")
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const searchIndex = quests.map((q) => ({ q, name: normalize(q.name) }));

// How well a normalized name matches a normalized search term: lower is better, null is no match.
export function matchScore(name: string, term: string): number | null {
  if (name === term) return 0;
  if (name.startsWith(term)) return 1;
  if (name.includes(term)) return 2;
  if (term.split(' ').every((w) => name.includes(w))) return 3;
  return null;
}

export function searchQuests(input: string, limit = 8): Quest[] {
  const term = normalize(input);
  if (!term) return [];
  const scored: { q: Quest; score: number }[] = [];
  for (const { q, name } of searchIndex) {
    const score = matchScore(name, term);
    if (score !== null) scored.push({ q, score });
  }
  scored.sort((a, b) => a.score - b.score || a.q.name.length - b.q.name.length || a.q.step - b.q.step);
  // Per-class copies (e.g. three Gridania "Close to Home"s) are the same quest to the reader.
  const seen = new Set<string>();
  const unique = scored.filter(({ q }) => {
    const key = `${q.name}|${q.location}|${q.step}`;
    return !seen.has(key) && seen.add(key);
  });
  return unique.slice(0, limit).map((s) => s.q);
}

// One representative quest per step (city/GC variants share a step; the first one wins).
const firstAtStep = new Map<number, Quest>();
for (const q of quests) if (!firstAtStep.has(q.step)) firstAtStep.set(q.step, q);

export function questAtStep(step: number): Quest {
  return firstAtStep.get(step)!;
}

const genreById = new Map(data.genres.map((g) => [g.id, g]));

// The journal category the game files this quest under, e.g. "Heavensward Main Scenario Quests".
export function questCategory(q: Quest) {
  return genreById.get(q.genre)?.category ?? 'Main Scenario Quests';
}

export const logoUrl = (e: ExpansionInfo) => `${import.meta.env.BASE_URL}xiv/logo-${e.key}.webp`;
export const msqIcon = `${import.meta.env.BASE_URL}xiv/msq.png`;
export const msqIconSmall = `${import.meta.env.BASE_URL}xiv/msq-small.png`;

export function garlandUrl(q: Quest) {
  return `https://www.garlandtools.org/db/#quest/${q.id}`;
}

export function wikiUrl(q: Quest) {
  return `https://ffxiv.consolegameswiki.com/wiki/${encodeURIComponent(q.name.replace(/ /g, '_'))}`;
}
