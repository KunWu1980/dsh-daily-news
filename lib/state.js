/** Local state store: state.json, digests/, cache/, panel-config.json. */
import fs from 'node:fs';
import path from 'node:path';

export function paths(dir) {
  return {
    dir,
    state: path.join(dir, 'state.json'),
    digests: path.join(dir, 'digests'),
    cache: path.join(dir, 'cache'),
    panelConfig: path.join(dir, 'panel-config.json'),
  };
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

export function readJson(file, fallback = null) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    if (e && e.code !== 'ENOENT') {
      // Keep a corrupt file aside instead of overwriting user data on the next save.
      try { fs.renameSync(file, `${file}.corrupt-${Date.now()}`); } catch { /* ignore */ }
    }
    return fallback;
  }
}

export function writeJsonAtomic(file, value) {
  ensureDir(path.dirname(file));
  // Unique temp name: a fixed one lets two hosts sharing ~/.dsh rename each other's
  // half-written file, which then looks like a corrupt cache and gets archived.
  const tmp = `${file}.${process.pid}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 1), 'utf8');
  fs.renameSync(tmp, file);
}

export function readState(dir) {
  return readJson(paths(dir).state, null);
}

export function writeState(dir, state) {
  writeJsonAtomic(paths(dir).state, state);
}

export function readDigest(dir, dateKey) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateKey || ''))) return null;
  return readJson(path.join(paths(dir).digests, `${dateKey}.json`), null);
}

export function writeDigest(dir, digest) {
  ensureDir(paths(dir).digests);
  writeJsonAtomic(path.join(paths(dir).digests, `${digest.date}.json`), digest);
  fs.writeFileSync(path.join(paths(dir).digests, `${digest.date}.md`), digest.markdown, 'utf8');
}

export function listDigestDates(dir) {
  try {
    return fs
      .readdirSync(paths(dir).digests)
      .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
      .map((f) => f.slice(0, 10))
      .sort()
      .reverse();
  } catch {
    return [];
  }
}

export function loadPanelConfig(dir) {
  return readJson(paths(dir).panelConfig, null);
}

export function savePanelConfig(dir, value) {
  writeJsonAtomic(paths(dir).panelConfig, value);
}

export function readCache(dir, id) {
  return readJson(path.join(paths(dir).cache, `${id}.json`), null);
}

export function writeCache(dir, id, value) {
  writeJsonAtomic(path.join(paths(dir).cache, `${id}.json`), value);
}
