import raw from '../data/jobs.json';

// A description line is plain text and [colour, text] pairs ("green", "yellow" or "orange").
export type DescriptionPart = string | [string, string];

export interface Action {
  name: string;
  icon: number;
  level: number | null;
  category: string | null;
  affinity: string | null;
  range: number | null;
  radius: number;
  cast: number;
  recast: number;
  cost?: string;
  resource?: string;
  description: DescriptionPart[][];
}

export interface JobQuest {
  id: number;
  name: string;
  level: number;
  location: string | null;
  coords?: [number, number];
  patch: string | null;
  actions: number[];
  fromClass?: boolean;
  unlocksJob?: number;
}

export interface Job {
  key: string;
  abbr: string;
  name: string;
  icon: number;
  startLevel: number;
  baseClass?: { abbr: string; name: string; icon: number };
  unlock: {
    quest: { id: number; name: string; location: string | null; coords?: [number, number] };
    level?: number;
    category?: string;
    msq?: string;
    patch: string | null;
    expansion: string | null;
  };
  quests: JobQuest[];
}

export interface Role {
  name: string;
  jobs: Job[];
}

const data = raw as unknown as { generatedAt: string; roles: Role[]; actions: Record<string, Action> };

export const roles = data.roles;
export const jobByKey = new Map(roles.flatMap((r) => r.jobs.map((j) => [j.key, j])));
export const roleOf = (job: Job) => roles.find((r) => r.jobs.includes(job))!;
export const actionById = (id: number) => data.actions[id];

export const jobIcon = (icon: number) => `${import.meta.env.BASE_URL}xiv/jobs/${icon}.webp`;
export const actionIcon = (a: Action) => `${import.meta.env.BASE_URL}xiv/actions/${a.icon}.webp`;

export const formatCoords = ([x, y]: [number, number]) => `X: ${x.toFixed(1)} Y: ${y.toFixed(1)}`;

export function jobQuestUrl(q: JobQuest) {
  return `https://www.garlandtools.org/db/#quest/${q.id}`;
}
