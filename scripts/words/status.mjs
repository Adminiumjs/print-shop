// SPDX-License-Identifier: AGPL-3.0-only
/**
 * THE REVIEW LEDGER, ONE FILE PER LANGUAGE: `translations/status/<tag>.json`.
 *
 * In the folder each language has its own status file, which is also where
 * `adminium words accept` records the status of each word it writes (under
 * the word's part: `{ "staff": { "<key>": { status, srcHash } } }`). An app's
 * own ledger therefore keeps to a name no part has. Apps kept one of two
 * ledgers before the folder, and `config.status.mode` says which:
 *
 * `surfaces` (the default; `src/i18n/review-status.json`). Every translation
 * is a draft until a native speaker has read it: a note, what each surface of
 * the words is, and per language and surface whether it was read and by whom.
 * Kept under `surfaces`:
 *
 *   { "note": "…",
 *     "surfaces": { "screens": { "what": "…", "reviewed": false, "by": null }, … } }
 *
 * `what` says where that surface's words are now; `paths` renames the old
 * file's descriptions (a surface not named keeps its own).
 *
 * `copy` (`src/i18n/reviewed-copy.json`). A gate over change, not over
 * translation: one fingerprint per screen key over its words in every
 * language, so that no word is added, changed or removed in any language
 * without a person reading it. In the folder each language pins its own
 * words, part by part, under `copy`:
 *
 *   { "note": "…", "copy": { "shared": { "<key>": "<fingerprint>" }, "customer": { … }, "staff": { … } } }
 *
 * English too, since a new English word is read as well. The old ledger is
 * carried over only for the words it was read for: a key whose fingerprint
 * no longer matches the old modules (changed since it was read), or that it
 * does not name, stops the move, so the move never passes an unread word.
 * A key the folder does not hold (a word an area took from a kit) is read
 * where it is written, and is not pinned here.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { DIR, jsonText } from './folder.mjs';

export const STATUS_DIR = `${DIR}/status`;

/** The ledger as `{ path: text }` files, from the old one-file ledger. */
export function statusFiles(ledger, { what = {} } = {}) {
  if (ledger === null || typeof ledger !== 'object' || typeof ledger.languages !== 'object' || typeof ledger.surfaces !== 'object') {
    throw new Error('The review ledger has no "surfaces" and "languages".');
  }
  const files = {};
  for (const [tag, bySurface] of Object.entries(ledger.languages)) {
    const surfaces = {};
    for (const [surface, described] of Object.entries(ledger.surfaces)) {
      const entry = bySurface[surface];
      if (entry === undefined) throw new Error(`The review ledger says nothing of ${tag}'s ${surface}.`);
      surfaces[surface] = { what: what[surface] ?? described, reviewed: entry.reviewed === true, by: entry.by ?? null };
    }
    const extra = Object.keys(bySurface).filter((surface) => !(surface in ledger.surfaces));
    if (extra.length > 0) throw new Error(`The review ledger's ${tag} names surfaces it does not describe: ${extra.join(', ')}.`);
    files[`${STATUS_DIR}/${tag}.json`] = jsonText({ ...(typeof ledger.note === 'string' ? { note: ledger.note } : {}), surfaces });
  }
  return files;
}

/** The fingerprint the copy ledger pins a word with: the first 12 hex digits of its SHA-256. */
export const fingerprint = (text) => createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 12);

/** The old copy ledger's fingerprint for one key: over its words in every language that has it (`{ tag: text }`). */
export const acrossLanguages = (byTag) => fingerprint(Object.entries(byTag).map(([tag, text]) => `${tag}\x00${String(text)}`).sort().join('\x01'));

/** The screens' parts, in the order a copy entry lists them. */
const COPY_PARTS = ['shared', 'customer', 'staff'];

/**
 * Each language's pins, from the folder's screen words (`{ part: { tag: { key: text } } }`):
 * `{ tag: { part: { key: fingerprint } } }`, every key in its part's order.
 */
export function pinned(words) {
  const out = {};
  for (const part of COPY_PARTS) {
    for (const [tag, own] of Object.entries(words[part] ?? {})) {
      const into = ((out[tag] ??= {})[part] = {});
      for (const [key, text] of Object.entries(own)) into[key] = fingerprint(text);
    }
  }
  return out;
}

/** A status file's text with its `copy` set to `copy` (and `note` when given), whatever else it keeps left as it is. */
export function withCopy(text, copy, note) {
  const held = text === null || text === undefined ? {} : JSON.parse(text);
  return jsonText({ ...(note === undefined ? {} : { note }), ...held, ...(note === undefined ? {} : { note }), copy });
}

/**
 * The status files from the old copy ledger (`{ key: fingerprint }`). `old` is the old modules' words as they read
 * (`{ tag: { key: text } }`, before any plural forms were added), which the ledger must match key for key; `words`
 * is the folder's screen words, which are pinned.
 */
export function copyFiles(ledger, { old, words, note }) {
  if (ledger === null || typeof ledger !== 'object' || Array.isArray(ledger)) throw new Error('The copy ledger is not a map of keys to fingerprints.');
  if (old === null || old === undefined) throw new Error('The copy ledger is still there and the old modules are not: it can only be checked against the words it was read for.');
  const byKey = {};
  for (const [tag, own] of Object.entries(old)) for (const [key, text] of Object.entries(own)) (byKey[key] ??= {})[tag] = text;
  const problems = [];
  for (const [key, byTag] of Object.entries(byKey)) {
    if (ledger[key] === undefined) problems.push(`"${key}" was never read (the copy ledger does not name it).`);
    else if (ledger[key] !== acrossLanguages(byTag)) problems.push(`"${key}" changed after it was read (its fingerprint is not the copy ledger's).`);
  }
  for (const key of Object.keys(ledger)) if (byKey[key] === undefined) problems.push(`"${key}" is in the copy ledger and in no area.`);
  if (problems.length > 0) throw new Error(`The copy ledger does not match the old modules, so it cannot be carried over:\n  ${problems.join('\n  ')}`);
  const files = {};
  for (const [tag, copy] of Object.entries(pinned(words))) files[`${STATUS_DIR}/${tag}.json`] = withCopy(null, copy, note);
  return files;
}

/**
 * The status files for the app's old ledger, or null when there is none (the folder has them already). A `copy`
 * ledger needs the old modules' words and the folder's (`{ old, words }`).
 */
export function read(appDir, { mode = 'surfaces', from, what, note }, { old = null, words = {} } = {}) {
  const file = join(appDir, from);
  if (!existsSync(file)) return null;
  const ledger = JSON.parse(readFileSync(file, 'utf8'));
  if (mode === 'copy') return copyFiles(ledger, { old, words, note });
  if (mode !== 'surfaces') throw new Error(`The review ledger's mode is "surfaces" or "copy", not "${String(mode)}".`);
  return statusFiles(ledger, { what });
}
