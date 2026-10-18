import { roles, type Job, type JobQuest } from './jobs';
import { matchScore, normalize, searchQuests, type Quest } from './msq';

export type SearchResult = { kind: 'msq'; quest: Quest } | { kind: 'job'; quest: JobQuest; job: Job };

// Class quests appear under every job built on that class (Arcanist under Summoner and Scholar);
// index each quest once, under the first job that lists it.
const jobIndex: { quest: JobQuest; job: Job; name: string }[] = [];
const seen = new Set<number>();
for (const r of roles) {
  for (const job of r.jobs) {
    for (const quest of job.quests) {
      if (seen.has(quest.id)) continue;
      seen.add(quest.id);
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
