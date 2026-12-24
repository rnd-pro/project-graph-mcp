import { parseProject as e, parseFile as t, findJSFiles as n, findAllProjectFiles as r } from "../core/parser.js";

import { buildGraph as s, createSkeleton as o } from "../core/graph-builder.js";

import {
  readFileSync as c,
  writeFileSync as a,
  existsSync as l,
  unlinkSync as f,
  mkdirSync as b,
  statSync as st,
  readdirSync as rd,
} from 'node:fs';

import { execSync as u } from "child_process";

import { createHash as w } from "crypto";

import { tmpdir as x } from "os";

import { join as p, resolve as k, dirname as j } from "path";

import { getWorkspaceRoot } from "../core/workspace.js";

import { assertSingleProject, containerProjects } from "../core/project-container.js";

import { findUsageSites } from "../core/usage-sites.js";

let activeGraph = null;

let pendingCacheNote = null;

const JS_FILE = /\.[cm]?js$/;

// Measured 2026-12-24, one process per case, get_skeleton, peak RSS of the process:
// Agent Portal checkout, 17.1 MB source: entry 8.5 MB, peak 332 MB.
// Dense synthetic single projects: 8.4 MB source, entry 11.2 MB, peak 338 MB; 16.8 MB, entry not stored (22.6 MB), peak 491 MB;
// 25.2 MB, not stored (34.3 MB), peak 687 MB; 32.5 MB (31.0 MiB), not stored, peak 826 MB.
// 33.6 MB (over the limit): refused before parsing, peak 75 MB.
// sourceBytes 32 MiB: the largest dense case under the limit peaks at 826 MB, within the 1 GB target.
// cacheEntryBytes 16 MiB: the checkout entry fits; dense code exceeds it from about 12 MB of source.
// cacheDirBytes 64 MiB: holds about seven checkout-size entries.
const GRAPH_LIMITS = Object.freeze({
  sourceBytes: 32 * 1024 * 1024,
  cacheEntryBytes: 16 * 1024 * 1024,
  cacheDirBytes: 64 * 1024 * 1024,
});

const CACHE_ENTRY_NAME = /^[0-9a-f]{16}\.json$/;

export class GraphLimitError extends Error {
  /**
   * @param {string} message
   */
  constructor(message) {
    super(message);
    this.name = 'GraphLimitError';
  }
}

function graphLimitMessage(root, bytes) {
  return `Project graph refused: ${root} has ${bytes} bytes of source, the limit is `
    + `${GRAPH_LIMITS.sourceBytes} bytes. Ask for a subfolder of this project, for example one of its src or packages folders.`;
}

/**
 * Lists the inputs with their sizes before any byte is read, and refuses an input over the limit.
 * @param {string} root
 * @returns {{ file: string, size: number }[]}
 */
function sourceEntries(root) {
  let entries = [];
  let total = 0;
  for (let file of n(root, root, true)) {
    let size = st(file).size;
    total += size;
    if (total > GRAPH_LIMITS.sourceBytes) throw new GraphLimitError(graphLimitMessage(root, total));
    entries.push({ file, size });
  }
  return entries;
}

// Parses a folder without the cache, after the same source limit as getGraph.
async function parseWithinLimit(root, raw = false) {
  assertSingleProject(root);
  sourceEntries(root);
  let parsed = await e(root);
  return raw ? parsed : s(parsed);
}

// The helper's cache files are named by hash only; other files in the shared cache folder are never touched.
function evictCacheDir(keep) {
  let dir = j(graphCacheFile(keep));
  let entries;
  let evicted = 0;
  try {
    entries = rd(dir).filter(name => CACHE_ENTRY_NAME.test(name)).map(name => {
      let file = p(dir, name);
      return { file, size: st(file).size, time: st(file).mtimeMs };
    });
  } catch {
    return 0;
  }
  let total = entries.reduce((sum, entry) => sum + entry.size, 0);
  let keepFile = graphCacheFile(keep);
  entries.sort((a, b) => a.time - b.time);
  for (let entry of entries) {
    if (total <= GRAPH_LIMITS.cacheDirBytes) break;
    if (entry.file === keepFile) continue;
    try {
      f(entry.file);
      total -= entry.size;
      evicted++;
    } catch {
      // A file that cannot be removed stays counted; the next write tries again.
    }
  }
  return evicted;
}

function cacheFile(e, suffix) {
  return p(process.env.PROJECT_GRAPH_CACHE_DIR || p(x(), "project-graph-mcp-cache"), w("sha256").update(k(e)).digest("hex").slice(0, 16) + suffix);
}

function graphCacheFile(root) {
  return cacheFile(root, '.json');
}

// Legend symbols belong to the graph of one skeleton path. The last skeleton path of the
// workspace is kept next to the graph cache, so a later CLI process resolves its symbols.
function rememberSkeletonRoot(path) {
  try {
    const file = cacheFile(getWorkspaceRoot(), ".skeleton-root.json");
    b(j(file), { recursive: true });
    a(file, JSON.stringify({
      workspace: k(getWorkspaceRoot()),
      path: k(path)
    }), "utf-8");
  } catch {}
}

function rememberedSkeletonRoot() {
  try {
    const saved = JSON.parse(c(cacheFile(getWorkspaceRoot(), ".skeleton-root.json"), "utf-8"));
    if (saved.workspace !== k(getWorkspaceRoot()) || !l(saved.path)) return null;
    return containerProjects(saved.path) ? null : saved.path;
  } catch {
    return null;
  }
}

function legendRoot(path) {
  return path || activeGraph?.path || rememberedSkeletonRoot() || '.';
}

// A bare name is usable only when it identifies one definition.
function resolveSymbol(graph, symbol) {
  if (!symbol) return {};
  if (Object.hasOwn(graph.reverseLegend, symbol)) return { symbol };
  if (Object.hasOwn(graph.nodes, symbol) && graph.nodes[symbol].t === 'T') return { symbol };
  let matches = Object.entries(graph.nodes).filter(([alias, node]) =>
    node.t !== 'T' && (node.n === symbol || node.q === symbol));
  if (matches.length === 1) return { symbol: matches[0][0] };
  if (matches.length > 1) {
    let candidates = matches.map(([alias, node]) => ({
      symbol: alias, fullName: graph.reverseLegend[alias], file: node.f, line: node.l,
    })).sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
    return { error: `Ambiguous symbol: ${symbol}. Use a legend symbol.`, candidates };
  }
  if (Object.hasOwn(graph.legend, symbol)) return { symbol: graph.legend[symbol] };
  let separator = symbol.lastIndexOf('.');
  if (separator > 0) {
    let owner = resolveSymbol(graph, symbol.slice(0, separator));
    if (owner.error) return owner;
    let member = symbol.slice(separator + 1);
    let children = graph.nodes[owner.symbol]?.m || [];
    let matches = children.filter(alias => alias === member || graph.nodes[alias]?.n === member);
    if (matches.length === 1) return { symbol: matches[0] };
  }
  return { error: `Unknown symbol: ${symbol}. Run get_skeleton and use an L symbol.` };
}

// Classes expose the outgoing dependencies of their methods as a convenience view.
function classCalls(graph, alias) {
  let members = new Set([alias, ...(graph.nodes[alias]?.m || [])]);
  let calls = new Set();
  for (let [caller, kind, target] of graph.edges) {
    if (kind === '→' && members.has(caller) && !members.has(target)) calls.add(target);
  }
  return [...calls];
}

// Fingerprint both membership and bytes. Editors and checkouts may restore timestamps.
function graphInputs(root) {
  let digest = w('sha256');
  let files = new Map();
  // A failed read cannot authorize a cache hit or a partial replacement.
  for (let { file } of sourceEntries(root)) {
    let data = c(file);
    digest.update(JSON.stringify([file, data.length])).update(data);
    files.set(k(file), data);
  }
  return { revision: digest.digest('hex'), files };
}

function readCache(root, revision) {
  try {
    if (st(graphCacheFile(root)).size > GRAPH_LIMITS.cacheEntryBytes) return null;
    let entry = JSON.parse(c(graphCacheFile(root), 'utf8'));
    if (entry.version === 3 && entry.graph && entry.path === root && entry.revision === revision) {
      return entry;
    }
  } catch {
    // Missing or incomplete caches are rebuilt from the project.
  }
  return null;
}

function writeCache(entry) {
  let file = graphCacheFile(entry.path);
  let text = JSON.stringify(entry);
  let bytes = Buffer.byteLength(text, 'utf8');
  if (bytes > GRAPH_LIMITS.cacheEntryBytes) {
    return { stored: false, reason: 'entry-limit', bytes, limit: GRAPH_LIMITS.cacheEntryBytes };
  }
  try {
    b(j(file), { recursive: true });
    a(file, text, 'utf8');
  } catch {
    // A read-only cache directory must not prevent an in-memory analysis.
    return { stored: false, reason: 'unwritable' };
  }
  let evicted = evictCacheDir(entry.path);
  return { stored: true, evicted, limit: GRAPH_LIMITS.cacheDirBytes };
}

// The note describes one build of the graph. It is handed to the first object answer after that build, once.
function cacheNoteFor(cache) {
  if (!cache) return null;
  if (!cache.stored && cache.reason === 'entry-limit') {
    return `Graph not cached: its cache entry is ${cache.bytes} bytes, over the entry limit of ${cache.limit} bytes; `
      + 'it is kept in memory only.';
  }
  if (!cache.stored) return `Graph not cached (${cache.reason}); it is kept in memory only.`;
  if (cache.evicted > 0) {
    return `Cache folder limit of ${cache.limit} bytes reached: ${cache.evicted} older cached graph(s) removed.`;
  }
  return null;
}

/**
 * @param {string} root
 * @returns {Promise<ReturnType<typeof s>>}
 */
export async function getGraph(root) {
  assertSingleProject(root);
  let inputs = graphInputs(root);
  if (activeGraph?.path === root && activeGraph.revision === inputs.revision) {
    return activeGraph.graph;
  }
  if (activeGraph?.path !== root) {
    let entry = readCache(root, inputs.revision);
    if (entry) {
      activeGraph = entry;
      return entry.graph;
    }
  }
  // Parse exactly the bytes that produced this revision, without a second filesystem walk.
  let graph = s(await e(root, { sources: inputs.files }));
  activeGraph = { version: 3, path: root, revision: inputs.revision, graph };
  let stored = writeCache(activeGraph);
  let note = cacheNoteFor(stored);
  if (stored.stored) pendingCacheNote = note;
  else activeGraph.uncachedNote = note;
  return graph;
}

/**
 * @param {string} root
 * @returns {Promise<ReturnType<typeof o>>}
 */
export async function getSkeleton(root) {
  let graph = await getGraph(root);
  let files = r(root);
  rememberSkeletonRoot(root);
  return withCacheNote(o(graph, files));
}

// The graph-not-cached note stays on object answers while that graph is in memory.
// The cache-folder eviction note is an event: it goes to the next object answer once.
// Arrays cannot carry a note, so an event note waits for the next object answer.
function withCacheNote(answer) {
  let notes = [activeGraph?.uncachedNote, pendingCacheNote].filter(Boolean);
  if (notes.length && answer && typeof answer === 'object' && !Array.isArray(answer)) {
    pendingCacheNote = null;
    answer.cacheNote = notes.join(' ');
  }
  return answer;
}

/**
 * @param {{path?: string, recentFiles?: string[], useGitDiff?: boolean}} e
 * @returns {Promise<{focusFiles: string[], expanded: object, expandable: string[]}>}
 */
export async function getFocusZone(e = {}) {
  const root = e.path || ".", r = await getGraph(root);
  let s = e.recentFiles || [];
  if (e.useGitDiff) try {
    s = u("git diff --name-only HEAD~5", {
      encoding: "utf-8"
    }).split("\n").filter(e => e.endsWith(".js"));
  } catch (e) {}
  const o = {};
  for (const e of s) {
    const n = c(e, "utf-8"), s = await t(n, e);
    for (const e of s.classes) {
      const t = Object.keys(r.nodes).find(symbol => r.nodes[symbol].t === 'C'
        && r.nodes[symbol].n === e.name && r.nodes[symbol].l === e.line
        && k(root, r.nodes[symbol].f) === k(e.file));
      t && r.nodes[t] && (o[t] = {
        ...r.nodes[t],
        methods: e.methods,
        properties: e.properties,
        file: e.file,
        line: e.line
      });
    }
  }
  return withCacheNote({
    focusFiles: s,
    expanded: o,
    expandable: Object.keys(r.nodes).filter(e => !o[e])
  });
}

/**
 * @param {string} symbol
 * @param {string} [path]
 * @returns {Promise<object>}
 */
export async function expand(symbol, path) {
  let root = legendRoot(path);
  let graph = await getGraph(root);
  return withCacheNote(expandNode(root, graph, symbol));
}

function expandNode(root, graph, symbol) {
  let result = resolveSymbol(graph, symbol);
  if (result.error) return result;
  let alias = result.symbol;
  let node = graph.nodes[alias];
  if (!node) return { error: `Symbol not found: ${symbol}` };
  let fullName = graph.reverseLegend[alias];
  if (node.t === 'F') {
    let output = {
      symbol, fullName, type: 'function', file: node.f, line: node.l,
      exported: node.e, calls: node.c || [],
    };
    if (node.b !== undefined && node.z !== undefined && node.q.includes('.')) {
      output.code = c(p(root, node.f), 'utf8').slice(node.b, node.z);
    }
    return output;
  }
  if (node.t === 'C') {
    let calls = new Set(node.c || []);
    for (let member of node.m || []) {
      for (let call of graph.nodes[member]?.c || []) calls.add(call);
    }
    return {
      symbol, fullName, file: node.f, line: node.l, extends: node.x,
      methods: (node.m || []).map(member => graph.nodes[member]?.n || member),
      properties: node.$ || [], calls: [...calls],
    };
  }
  return { symbol, fullName, file: node.f, line: node.l };
}

/**
 * @param {string} symbol
 * @param {string} [path]
 * @returns {Promise<object>}
 */
export async function deps(symbol, path) {
  let graph = await getGraph(legendRoot(path));
  return withCacheNote(depsNode(graph, symbol));
}

function depsNode(graph, symbol) {
  let result = resolveSymbol(graph, symbol);
  if (result.error) return result;
  let alias = result.symbol;
  let node = graph.nodes[alias];
  if (!node) return { error: `Symbol not found: ${symbol}` };
  let targets = new Set([alias, ...(node.m || [])]);
  let usedBy = graph.edges.filter(edge => edge[1] !== 'F→' && targets.has(edge[2]))
    .map(edge => edge[0]);
  let outgoing = type => [...new Set(graph.edges
    .filter(edge => edge[0] === alias && edge[1] === type).map(edge => edge[2]))];
  return {
    symbol: alias, fullName: graph.reverseLegend[alias] || alias, imports: node.i || [],
    usedBy: [...new Set(usedBy)], calls: node.t === 'C' ? classCalls(graph, alias) : outgoing('→'),
    files: outgoing('F→'),
    elements: outgoing('E→'), web: node.w || graph.web?.[alias] || null,
  };
}

async function usageName(symbol, scope, explicit) {
  let skeletonRoot = activeGraph?.path || rememberedSkeletonRoot();
  let roots = [...new Set([skeletonRoot, JS_FILE.test(scope) ? null : scope].filter(Boolean))];
  for (const root of roots) {
    let graph;
    try {
      graph = root === skeletonRoot ? await getGraph(root) : await parseWithinLimit(root);
    } catch (error) {
      let skippable = explicit && root === skeletonRoot && root !== scope && error instanceof GraphLimitError;
      if (!skippable) throw error;
      continue;
    }
    let alias = Object.hasOwn(graph.reverseLegend, symbol) ? symbol : graph.legend[symbol];
    if (alias && graph.nodes[alias]) return graph.nodes[alias].n || symbol;
  }
  return symbol.split('.').pop();
}

/**
 * @param {string} symbol
 * @param {string} [path]
 * @returns {Promise<Array<{file: string, line: number, context: string}>>}
 */
export async function usages(symbol, path) {
  let scope = path || activeGraph?.path || '.';
  assertSingleProject(scope);
  let name = await usageName(symbol, scope, Boolean(path));
  let found = findUsageSites(scope, name);
  if (!JS_FILE.test(scope) && n(scope).some(file => !JS_FILE.test(file))) {
    const parsed = await parseWithinLimit(scope, true);
    for (const item of [ ...parsed.classes, ...parsed.functions ]) {
      if (JS_FILE.test(item.file) || !item.calls?.some(call => call === name || call.endsWith(`.${name}`))) continue;
      found.push({
        file: item.file,
        line: item.line,
        context: `${item.name} calls ${name}`
      });
    }
  }
  return found;
}

/**
 * @param {{from?: string, to?: string, path?: string}} [options]
 * @returns {Promise<string[] | {error: string, candidates?: object[]}>}
 */
export async function getCallChain(options = {}) {
  let { from, to, path } = options;
  if (!from || !to) return { error: 'Both "from" and "to" parameters are required' };
  let graph = await getGraph(path || activeGraph?.path || '.');
  let start = resolveSymbol(graph, from);
  let end = resolveSymbol(graph, to);
  if (start.error) return start;
  if (end.error) return end;
  let adjacency = new Map();
  for (let [caller, kind, target] of graph.edges) {
    if (kind !== '→') continue;
    if (!adjacency.has(caller)) adjacency.set(caller, []);
    adjacency.get(caller).push(target);
  }
  let queue = [[start.symbol]];
  let seen = new Set([start.symbol]);
  for (let index = 0; index < queue.length; index++) {
    let chain = queue[index];
    let current = chain[chain.length - 1];
    if (current === end.symbol) return chain.map(alias => graph.reverseLegend[alias] || alias);
    for (let target of adjacency.get(current) || []) {
      if (seen.has(target)) continue;
      seen.add(target);
      queue.push([...chain, target]);
    }
  }
  return { error: `No call path found from "${from}" to "${to}"` };
}

/** @returns {void} */
export function invalidateCache() {
  if (!activeGraph) return;
  let file = graphCacheFile(activeGraph.path);
  activeGraph = null;
  try {
    if (l(file)) f(file);
  } catch {
    // Disk eviction is best effort. A subsequent read must still validate the inputs.
  }
}
