import { lstatSync, readdirSync } from 'node:fs';

import { join, relative } from 'node:path';

import { parse } from '../../vendor/acorn.mjs';

import { shouldExcludeDir, shouldExcludeFile, parseGitignore } from './filters.js';

const JS_FAMILY = /\.[cm]?js$/;

const TEST_FILE = /\.(?:test|spec)\.[cm]?js$/;

/**
 * JavaScript files that can consume a symbol: .js, .mjs and .cjs, tests included.
 * Directory filters and .gitignore apply as in the other scans; the default
 * test file patterns do not, because tests are real consumers.
 * @param {string} dir
 * @param {string} [root]
 * @returns {string[]} absolute paths
 */
export function findConsumerFiles(dir, root = dir) {
  try {
    if (!lstatSync(dir).isDirectory()) return [];
  } catch {
    return [];
  }
  if (dir === root) parseGitignore(root);
  let files = [];
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return files;
  }
  let relDir = relative(root, dir);
  for (let entry of entries) {
    let name = entry.name;
    let path = join(dir, name);
    if (entry.isDirectory()) {
      if (!shouldExcludeDir(name, relDir)) files.push(...findConsumerFiles(path, root));
    } else if (entry.isFile() && JS_FAMILY.test(name)
      && (TEST_FILE.test(name) || !shouldExcludeFile(name, relDir))) {
      files.push(path);
    }
  }
  return files;
}

/**
 * Parses a JavaScript file as a module, then as a script (CommonJS), with locations.
 * @param {string} code
 * @returns {Object|null} acorn AST, or null when the file does not parse
 */
export function parseJS(code) {
  for (let sourceType of ['module', 'script']) {
    try {
      return parse(code, {
        ecmaVersion: 'latest',
        sourceType,
        locations: true,
        allowHashBang: true,
      });
    } catch {}
  }
  return null;
}
