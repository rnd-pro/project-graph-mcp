import { parseProject as e, parseFile as t, findJSFiles as n, findAllProjectFiles as r } from "../core/parser.js";

import { buildGraph as s, createSkeleton as o } from "../core/graph-builder.js";

import {
  readFileSync as c,
  writeFileSync as a,
  existsSync as l,
  unlinkSync as f,
  mkdirSync as b,
} from 'node:fs';

import { execSync as u } from "child_process";

import { createHash as w } from "crypto";

import { tmpdir as x } from "os";

import { join as p, resolve as k, dirname as j } from "path";

import { getWorkspaceRoot } from "../core/workspace.js";

import { findUsageSites } from "../core/usage-sites.js";

let activeGraph = null;

const JS_FILE = /\.[cm]?js$/;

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
    return saved.workspace === k(getWorkspaceRoot()) && l(saved.path) ? saved.path : null;
  } catch {
    return null;
  }
}

function legendRoot(path) {
  return path || activeGraph?.path || rememberedSkeletonRoot() || '.';
}

function legendName(graph, symbol) {
  return Object.hasOwn(graph.reverseLegend, symbol) ? graph.reverseLegend[symbol] : Object.hasOwn(graph.legend, symbol) ? symbol : void 0;
}

// Fingerprint both membership and bytes. Editors and checkouts may restore timestamps.
function graphInputs(root) {
  let digest = w('sha256');
  let files = new Map();
  // A failed read cannot authorize a cache hit or a partial replacement.
  for (let file of n(root, root, true)) {
    let data = c(file);
    digest.update(JSON.stringify([file, data.length])).update(data);
    files.set(k(file), data);
  }
  return { revision: digest.digest('hex'), files };
}

function readCache(root, revision) {
  try {
    let entry = JSON.parse(c(graphCacheFile(root), 'utf8'));
    if (entry.version === 2 && entry.graph && entry.path === root && entry.revision === revision) {
      return entry;
    }
  } catch {
    // Missing or incomplete caches are rebuilt from the project.
  }
  return null;
}

function writeCache(entry) {
  let file = graphCacheFile(entry.path);
  try {
    b(j(file), { recursive: true });
    a(file, JSON.stringify(entry), 'utf8');
  } catch {
    // A read-only cache directory must not prevent an in-memory analysis.
  }
}

/**
 * @param {string} root
 * @returns {Promise<ReturnType<typeof s>>}
 */
export async function getGraph(root) {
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
  activeGraph = { version: 2, path: root, revision: inputs.revision, graph };
  writeCache(activeGraph);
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
  return o(graph, files);
}

export async function getFocusZone(e = {}) {
  const n = e.path || ".", r = await getGraph(n);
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
      const t = r.legend[e.name];
      t && r.nodes[t] && (o[t] = {
        ...r.nodes[t],
        methods: e.methods,
        properties: e.properties,
        file: e.file,
        line: e.line
      });
    }
  }
  return {
    focusFiles: s,
    expanded: o,
    expandable: Object.keys(r.nodes).filter(e => !o[e])
  };
}

export async function expand(t, v) {
  const n = legendRoot(v), r = await getGraph(n), [s, o] = t.split("."), i = legendName(r, s);
  if (!i) return {
    error: `Unknown symbol: ${t}. Run get_skeleton on your project first, then use symbols from the L (Legend) field.`
  };
  const a = await e(n), l = a.classes.find(e => e.name === i), f = a.functions.find(e => e.name === i);
  if (!l && !f) return {
    error: `Symbol not found: ${i}`
  };
  if (f && !o) return {
    symbol: t,
    fullName: i,
    type: "function",
    file: f.file,
    line: f.line,
    exported: f.exported,
    calls: f.calls
  };
  if (o && l) {
    const e = r.reverseLegend[o] || o, n = function(e, t) {
      const n = new RegExp(`((?:\\/\\*\\*[\\s\\S]*?\\*\\/\\s*)?)(?:async\\s+)?${t}\\s*\\([^)]*\\)\\s*{`, "g").exec(e);
      if (!n) return "";
      const r = n.index;
      let s = 0, o = n.index + n[0].length - 1;
      for (;o < e.length; ) {
        if ("{" === e[o]) s++; else if ("}" === e[o] && (s--, 0 === s)) return e.slice(r, o + 1);
        o++;
      }
      return e.slice(r);
    }(c(l.file, "utf-8"), e);
    return {
      symbol: t,
      fullName: `${i}.${e}`,
      file: l.file,
      line: l.line,
      code: n
    };
  }
  return {
    symbol: t,
    fullName: i,
    file: l.file,
    line: l.line,
    extends: l.extends,
    methods: l.methods,
    properties: l.properties,
    calls: l.calls
  };
}

export async function deps(symbol, v) {
  const t = legendRoot(v), n = await getGraph(t), e = Object.hasOwn(n.nodes, symbol) ? symbol : Object.hasOwn(n.legend, symbol) ? n.legend[symbol] : void 0, r = e && n.nodes[e];
  if (!r) return {
    error: `Unknown symbol: ${symbol}. Run get_skeleton on your project first, then use symbols from the L (Legend) field.`
  };
  const s = n.edges.filter(t => "F→" !== t[1] && (t[2] === e || t[2].startsWith(`${e}.`))).map(e => e[0]), o = n.edges.filter(t => t[0] === e && "→" === t[1]).map(e => e[2]), c = n.edges.filter(t => t[0] === e && "F→" === t[1]).map(e => e[2]), i = n.edges.filter(t => t[0] === e && "E→" === t[1]).map(e => e[2]);
  return {
    symbol: e,
    fullName: n.reverseLegend[e] || e,
    imports: r.i || [],
    usedBy: [ ...new Set(s) ],
    calls: [ ...new Set(o) ],
    files: [ ...new Set(c) ],
    elements: [ ...new Set(i) ],
    web: r.w || n.web?.[e] || null
  };
}

// A legend symbol resolves against the last skeleton graph, then against the graph of the
// search scope, built without replacing the cached graph; a full name is used as is.
async function usageName(symbol, scope) {
  let skeletonRoot = activeGraph?.path || rememberedSkeletonRoot() || scope;
  let roots = skeletonRoot === scope ? [skeletonRoot] : [skeletonRoot, scope];
  for (const root of roots) {
    const graph = root === skeletonRoot ? await getGraph(root) : s(await e(root));
    if (Object.hasOwn(graph.legend, symbol)) return symbol;
    if (Object.hasOwn(graph.reverseLegend, symbol)) return graph.reverseLegend[symbol];
  }
  return symbol;
}

// JavaScript call sites come from the AST of every .js/.mjs/.cjs file in the scope, tests
// included; other languages keep their parser's class and function calls.
export async function usages(symbol, path) {
  let scope = path || activeGraph?.path || '.';
  let name = await usageName(symbol, scope);
  let found = findUsageSites(scope, name);
  if (!JS_FILE.test(scope) && n(scope).some(file => !JS_FILE.test(file))) {
    const parsed = await e(scope);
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

export async function getCallChain(e = {}) {
  const {from: t, to: n, path: r} = e;
  if (!t || !n) return {
    error: 'Both "from" and "to" parameters are required'
  };
  let s = r || activeGraph?.path || '.';
  let o = await getGraph(s), c = o.legend[t] || t, i = o.legend[n] || n, a = {};
  for (const [e, t, n] of o.edges) a[e] || (a[e] = []), a[e].push(n);
  const l = [ {
    current: c,
    path: [ c ]
  } ], f = new Set, u = new Set;
  for (f.add(c); l.length > 0; ) {
    const {current: e, path: t} = l.shift(), n = e.split(".")[0], r = e.split(".")[1];
    if (e === i || n === i || r === i) return t.map(e => {
      const t = e.split("."), n = o.reverseLegend[t[0]] || t[0];
      return 2 === t.length ? `${n}.${o.reverseLegend[t[1]] || t[1]}` : n;
    });
    if (u.has(n)) continue;
    u.add(n);
    const s = a[n] || [];
    for (const e of s) f.has(e) || (f.add(e), l.push({
      current: e,
      path: [ ...t, e ]
    }));
  }
  return {
    error: `No call path found from "${t}" to "${n}"`
  };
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
