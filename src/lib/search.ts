import { roles, type Job, type JobQuest } from './jobs';
import { matchScore, normalize, quests, searchQuests, type Quest } from './msq';

export type SearchResult = { kind: 'msq'; quest: Quest } | { kind: 'job'; quest: JobQuest; job: Job };

// Exact-name lookup (ignoring case, accents and punctuation), used when suggestions are off.
const byName = new Map<string, SearchResult>();
for (const quest of quests) {
  const key = normalize(quest.name);
  // City and class variants share a name; the earliest step represents them.
  const seen = byName.get(key);
  if (!seen || (seen.kind === 'msq' && quest.step < seen.quest.step)) byName.set(key, { kind: 'msq', quest });
}
// Class quests appear under every job built on that class (Arcanist under Summoner and Scholar);
// the first job that lists one wins, and main scenario quests win over job quests.
for (const r of roles) {
  for (const job of r.jobs) {
    for (const quest of job.quests) {
      const key = normalize(quest.name);
      if (!byName.has(key)) byName.set(key, { kind: 'job', quest, job });
    }
  }
}

export function findQuest(input: string): SearchResult | null {
  return byName.get(normalize(input)) ?? null;
}

// ---- Live suggestions (SEARCH_SUGGESTIONS) ----

// Class quests are indexed once, under the first job that lists them.
const jobIndex: { quest: JobQuest; job: Job; name: string }[] = [];
const seenJobQuests = new Set<number>();
for (const r of roles) {
  for (const job of r.jobs) {
    for (const quest of job.quests) {
      if (seenJobQuests.has(quest.id)) continue;
      seenJobQuests.add(quest.id);
      jobIndex.push({ quest, job, name: normalize(quest.name) });
    }
  }
}

// Main scenario and job quests together, best matches first (main scenario wins ties).
export function searchAll(input: string, limit = 8): SearchResult[] {
  const term = normalize(input);
  if (!term) return [];
  const scored: { r: SearchResult; score: number; len: number }[] = searchQuests(input, limit).map((q) => ({
    r: { kind: 'msq', quest: q },
    score: matchScore(normalize(q.name), term)!,
    len: q.name.length,
  }));
  for (const { quest, job, name } of jobIndex) {
    const score = matchScore(name, term);
    if (score !== null) scored.push({ r: { kind: 'job', quest, job }, score: score + 0.5, len: quest.name.length });
  }
  scored.sort((a, b) => a.score - b.score || a.len - b.len);
  return scored.slice(0, limit).map((s) => s.r);
}
