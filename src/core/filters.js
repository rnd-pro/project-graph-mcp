import { readFileSync, lstatSync } from 'node:fs';

import { join } from 'node:path';

const i = [ "node_modules", "dist", "build", "coverage", ".next", ".nuxt", ".output", "__pycache__", ".cache", ".turbo", "out" ], n = [ "*.test.js", "*.spec.js", "*.min.js", "*.bundle.js", "*.d.ts", ".project-graph-cache.json" ];

let s = {
  excludeDirs: [ ...i ],
  excludePatterns: [ ...n ],
  includeHidden: !1,
  useGitignore: !0,
  gitignorePatterns: []
};

export function getFilters() {
  return {
    ...s
  };
}

export function setFilters(e) {
  return void 0 !== e.excludeDirs && (s.excludeDirs = e.excludeDirs), void 0 !== e.excludePatterns && (s.excludePatterns = e.excludePatterns), 
  void 0 !== e.includeHidden && (s.includeHidden = e.includeHidden), void 0 !== e.useGitignore && (s.useGitignore = e.useGitignore), 
  getFilters();
}

export function addExcludes(e) {
  return s.excludeDirs = [ ...new Set([ ...s.excludeDirs, ...e ]) ], getFilters();
}

export function removeExcludes(e) {
  return s.excludeDirs = s.excludeDirs.filter(t => !e.includes(t)), getFilters();
}

export function resetFilters() {
  return s = {
    excludeDirs: [ ...i ],
    excludePatterns: [ ...n ],
    includeHidden: !1,
    useGitignore: !0,
    gitignorePatterns: []
  }, getFilters();
}

/**
 * Load exclusions for this scan, even when the previous root had different rules.
 * @param {string} root
 * @returns {string[]}
 */
export function parseGitignore(root) {
  let file = join(root, '.gitignore');
  s.gitignorePatterns = [];
  if (!lstatSync(file, { throwIfNoEntry: false })?.isFile()) return s.gitignorePatterns;
  try {
    s.gitignorePatterns = readFileSync(file, 'utf8').split('\n')
      .map(line => line.trim())
      .filter(line => line && !line.startsWith('#'))
      .map(line => line.replace(/\/$/, ''));
  } catch (error) {
    // The rules may disappear between checking and reading the file.
    if (error.code !== 'ENOENT') throw error;
  }
  return s.gitignorePatterns;
}

export function shouldExcludeDir(e, t = "") {
  if (!s.includeHidden && e.startsWith(".")) return !0;
  if (s.excludeDirs.includes(e)) return !0;
  if (s.useGitignore) for (const r of s.gitignorePatterns) if (o(r, e, t)) return !0;
  return !1;
}

export function shouldExcludeFile(e, t = "") {
  for (const t of s.excludePatterns) if (u(t, e)) return !0;
  if (s.useGitignore) for (const r of s.gitignorePatterns) if (o(r, e, t)) return !0;
  return !1;
}

function u(e, t) {
  const r = e.replace(/\./g, "\\.").replace(/\*/g, ".*");
  return new RegExp(`^${r}$`).test(t);
}

function o(e, t, r) {
  return e === t || (e.includes("*") ? u(e, t) : !!(r ? `${r}/${t}` : t).includes(e));
}
