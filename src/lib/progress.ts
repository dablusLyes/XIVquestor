import { useCallback, useEffect, useState } from 'react';
import { forksOf, questById, type Fork, type Quest } from './msq';

// The reader's own progress, kept in this browser only.
export interface Saved {
  // The main scenario quest they are on.
  current: number | null;
  // Per story fork (keyed by the quest where the paths rejoin), the order they play its paths in,
  // as each path's first quest. Paths not listed come after, in the default order.
  forkOrder: Record<number, number[]>;
}

const KEY = 'xivquestor.progress';
const EMPTY: Saved = { current: null, forkOrder: {} };

function load(): Saved {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!raw || typeof raw !== 'object') return EMPTY;
    return {
      current: questById.has(raw.current) ? raw.current : null,
      forkOrder: raw.forkOrder && typeof raw.forkOrder === 'object' ? raw.forkOrder : {},
    };
  } catch {
    return EMPTY;
  }
}

function store(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Storage blocked (private mode, disabled site data): progress lasts for this visit only.
  }
}

export function useSaved() {
  const [saved, setSaved] = useState<Saved>(load);

  // Keep several open tabs in step.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === KEY && setSaved(load());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const update = useCallback((fn: (s: Saved) => Saved) => {
    setSaved((s) => {
      const next = fn(s);
      store(next);
      return next;
    });
  }, []);

  return [saved, update] as const;
}

/** Branch indexes of a fork in the order this reader plays them. */
export function branchOrder(fork: Fork, saved: Saved): number[] {
  const order = recordedOrder(fork, saved);
  for (let i = 0; i < fork.branches.length; i++) if (!order.includes(i)) order.push(i);
  return order;
}

/** The paths this reader is known to have played, in order. */
function recordedOrder(fork: Fork, saved: Saved): number[] {
  const firsts = fork.branches.map((b) => b[0]);
  const stored = saved.forkOrder[fork.join];
  const ids = Array.isArray(stored) ? stored : [];
  return [...new Set(ids.map((id) => firsts.indexOf(id)).filter((i) => i >= 0))];
}

function withOrder(saved: Saved, fork: Fork, order: number[]): Saved {
  return { ...saved, forkOrder: { ...saved.forkOrder, [fork.join]: order.map((i) => fork.branches[i][0]) } };
}

/**
 * The quest's number in this reader's playthrough. Paths of a fork share one block of numbers;
 * a path played second starts after the first one, whatever order the data lists them in.
 */
export function stepFor(q: Quest, saved: Saved): number {
  let step = q.step;
  for (const { fork, branch } of forksOf(q)) {
    const sizeBefore = (order: number[]) => {
      let n = 0;
      for (const i of order) {
        if (i === branch) break;
        n += fork.branches[i].length;
      }
      return n;
    };
    step += sizeBefore(branchOrder(fork, saved)) - sizeBefore(fork.branches.map((_, i) => i));
  }
  return step;
}

/** Saves the quest as current and notes which fork paths they have started. */
export function setCurrent(saved: Saved, q: Quest): Saved {
  let next: Saved = { ...saved, current: q.id };
  for (const { fork, branch } of forksOf(q)) {
    // A path seen for the first time comes after every path already recorded.
    const recorded = recordedOrder(fork, saved);
    if (!recorded.includes(branch)) next = withOrder(next, fork, [...recorded, branch]);
  }
  return next;
}

/** Marks another path of a fork as finished (or not) before the path `branch` is played. */
export function setPathDone(saved: Saved, fork: Fork, branch: number, other: number, done: boolean): Saved {
  const recorded = recordedOrder(fork, saved).filter((i) => i !== other);
  const at = recorded.includes(branch) ? recorded.indexOf(branch) : recorded.length;
  const before = recorded.slice(0, at);
  const after = recorded.slice(at + 1);
  // Unmarked, the other path is simply unknown again (assumed to come later).
  return withOrder(saved, fork, done ? [...before, other, branch, ...after] : [...before, branch, ...after]);
}

export const pathDoneBefore = (fork: Fork, saved: Saved, branch: number, other: number) => {
  const order = branchOrder(fork, saved);
  return order.indexOf(other) < order.indexOf(branch);
};

export const savedQuest = (s: Saved) => (s.current != null ? questById.get(s.current) ?? null : null);
