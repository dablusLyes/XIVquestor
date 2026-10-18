// Shared helpers for scripts that read Garland Tools (responses are cached in scripts/.cache).
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const GT = 'https://www.garlandtools.org/db/doc';
export const cacheDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '.cache');

// Returns null when Garland answers with an empty body (it does for a few NPCs).
export async function cached(name, url) {
  const file = path.join(cacheDir, name);
  const parse = (text) => (text.trim() ? JSON.parse(text) : null);
  if (existsSync(file)) return parse(await readFile(file, 'utf8'));
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url);
    if (res.ok) {
      const text = await res.text();
      await writeFile(file, text);
      return parse(text);
    }
    if (attempt >= 4) throw new Error(`${res.status} ${url}`);
    await new Promise((r) => setTimeout(r, 500 * attempt));
  }
}

export async function pool(items, size, fn) {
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
