import { roles, type Job, type JobQuest } from './jobs';
import { normalize, quests, type Quest } from './msq';

export type SearchResult = { kind: 'msq'; quest: Quest } | { kind: 'job'; quest: JobQuest; job: Job };

// Search only answers exact names (ignoring case, accents and punctuation): suggesting partial
// matches would show players the names of quests they haven't reached yet.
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
