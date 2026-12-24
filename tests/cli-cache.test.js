import { describe as e, it as s, beforeEach as b, afterEach as t } from "node:test";

import o from "node:assert";

import {
  mkdtempSync as r,
  rmSync as c,
  existsSync as i,
  readdirSync as d,
  readFileSync as f,
  writeFileSync as w,
  utimesSync as u,
  mkdirSync,
  symlinkSync,
} from 'node:fs';

import { tmpdir as m } from "node:os";

import { join as j, resolve as k } from "node:path";

import { createHash as h } from "node:crypto";

import { spawnSync as p } from "node:child_process";

import { fileURLToPath as x } from "node:url";

import { scaffold as z } from "./lib/fixture.js";

const SERVER = x(new URL("../src/network/server.js", import.meta.url));

const dirs = [];

let cacheDir, prevCache, prevRoot;

function tmp(n) {
  const v = r(j(m(), n));
  dirs.push(v);
  return v;
}

// Fresh module instance => fresh in-memory cache state, so reads hit disk.
function load() {
  return import(`../src/mcp/tools.js?fresh=${Math.random()}`);
}

function cacheName(root) {
  return h("sha256").update(k(root)).digest("hex").slice(0, 16) + ".json";
}

b(() => {
  prevCache = process.env.PROJECT_GRAPH_CACHE_DIR;
  prevRoot = process.env.PROJECT_ROOT;
  cacheDir = tmp("pgm-cache-");
  process.env.PROJECT_GRAPH_CACHE_DIR = cacheDir;
});

t(() => {
  restoreEnv("PROJECT_GRAPH_CACHE_DIR", prevCache);
  restoreEnv("PROJECT_ROOT", prevRoot);
  for (const v of dirs.splice(0)) c(v, { recursive: true, force: true });
});

function restoreEnv(key, val) {
  if (val === undefined) delete process.env[key];
  else process.env[key] = val;
}

e("graph cache location", () => {
  s("stores the cache in PROJECT_GRAPH_CACHE_DIR, not in the scanned root", async () => {
    const root = tmp("pgm-fixture-");
    z(root);
    const { getGraph } = await load();
    await getGraph(root);

    o.deepStrictEqual(d(cacheDir), [cacheName(root)]);
    o.ok(!i(j(root, ".project-graph-cache.json")), "no in-repo cache file");
  });

  s("second call reads the cache from disk, and a source change invalidates it", async () => {
    const root = tmp("pgm-fixture-");
    z(root);
    const { getGraph } = await load();
    await getGraph(root);

    const file = j(cacheDir, cacheName(root));
    const data = JSON.parse(f(file, "utf-8"));
    data.graph.__fromDisk = true;
    w(file, JSON.stringify(data), "utf-8");

    const cached = await (await load()).getGraph(root);
    o.strictEqual(cached.__fromDisk, true, "graph was served from the cache file");

    const src = j(root, "src/math.js");
    w(src, f(src, "utf-8") + "\nexport const EXTRA = 1;\n", "utf-8");
    const future = new Date(Date.now() + 5000);
    u(src, future, future);

    const rebuilt = await (await load()).getGraph(root);
    o.strictEqual(rebuilt.__fromDisk, undefined, "stale cache was rebuilt");
  });

  s('detects equal-size edits with restored timestamps in memory and after restart', async () => {
    let root = tmp('pgm-source-');
    let graph = await load();
    let file = j(root, 'index.js');
    let write = name => {
      w(file, `import './${name}.js';\nexport function ${name}() {}\n`);
      u(file, 1700000000, 1700000000);
    };
    write('first');
    await graph.getSkeleton(root);
    write('later');
    for (let reader of [await load(), graph]) {
      let updated = await reader.getSkeleton(root, ['imports']);
      o.deepStrictEqual(Object.values(updated.L), ['later']);
      o.deepStrictEqual(updated.I['index.js'], ['./later.js']);
    }
  });

  s('tracks missing, edited and removed template and style inputs', async () => {
    let root = tmp('pgm-component-');
    let graph = await load();
    let template = j(root, 'Panel.tpl.js');
    let style = j(root, 'Panel.css.js');
    w(j(root, 'Panel.js'), [
      `import template from './Panel.tpl.js';`,
      `import style from './Panel.css.js';`,
      'export class Panel extends Symbiote { render() { return template; } }',
    ].join('\n'));
    let panel = async () => Object.values((await graph.getSkeleton(root, ['web'])).W)[0];
    o.ok(!(await panel()).template);
    for (let name of ['header', 'footer']) {
      w(template, `export default '<section ref="${name}"></section>';`);
      w(style, `export default 'section { color: var(--${name}); }';`);
      let metadata = await panel();
      o.deepStrictEqual(metadata.refs, [name]);
      o.deepStrictEqual(metadata.tokens, ['--' + name]);
    }
    c(template);
    o.ok(!(await panel()).template);
  });

  s('does not carry ignored filenames to a different root or beyond rule removal', async () => {
    let first = tmp('pgm-first-');
    let second = tmp('pgm-second-');
    let graph = await load();
    for (let root of [first, second]) w(j(root, 'shared.js'), 'export function shared() {}');
    let rules = j(first, '.gitignore');
    w(rules, 'shared.js\n');
    let names = async root => Object.values((await graph.getSkeleton(root)).L);
    o.deepStrictEqual(await names(first), []);
    o.deepStrictEqual(await names(second), ['shared']);
    o.deepStrictEqual(await names(first), []);
    c(rules);
    o.deepStrictEqual(await names(first), ['shared']);
  });

  s('keeps excluded metadata and symlink targets out of fresh and persisted graphs', async () => {
    let base = tmp('pgm-scope-');
    let root = j(base, 'app');
    let outside = j(base, 'outside');
    mkdirSync(root);
    mkdirSync(outside);
    w(j(root, '.gitignore'), 'private.css.js\n');
    w(j(root, 'private.css.js'), `export default 'button { color: var(--forbidden); }';`);
    w(j(outside, 'secret.tpl.js'), `export default '<div ref="forbidden"></div>';`);
    w(j(outside, 'external.js'), 'export function forbidden() {}');
    w(j(outside, 'private.txt'), 'private');
    symlinkSync(outside, j(root, 'linked-folder'), 'dir');
    symlinkSync(j(outside, 'external.js'), j(root, 'linked.js'), 'file');
    symlinkSync(j(outside, 'private.txt'), j(root, 'linked.txt'), 'file');
    w(j(root, 'Panel.js'), [
      `import template from '../outside/secret.tpl.js';`,
      `import style from './private.css.js';`,
      'export class Panel extends Symbiote { render() { return template; } }',
    ].join('\n'));
    for (let reader of [await load(), await load()]) {
      let result = await reader.getSkeleton(root, ['web']);
      let [panel] = Object.values(result.W);
      o.ok(panel);
      o.ok(!panel.template && !panel.style);
      o.doesNotMatch(JSON.stringify(result), /forbidden|linked|private\.txt|external\.js/);
    }
  });
});

e("default root", () => {
  s("expand/deps/usages work without src/components when cwd is the project", async () => {
    const root = tmp("pgm-noroot-");
    z(root);
    o.ok(!i(j(root, "src/components")), "fixture has no src/components");

    const prev = process.cwd();
    process.chdir(root);
    try {
      const mod = await load();
      const g = await mod.getGraph(".");
      const ex = await mod.expand(g.legend.Dog);
      o.ok(!ex.error, `expand: ${ex.error}`);
      o.strictEqual(ex.fullName, "Dog");

      const dp = await mod.deps(g.legend.Dog);
      o.ok(!dp.error, `deps: ${dp.error}`);
      o.strictEqual(dp.symbol, g.legend.Dog);

      const us = await mod.usages(g.legend.Animal);
      o.ok(Array.isArray(us), `usages: ${JSON.stringify(us)}`);
    } finally {
      process.chdir(prev);
    }
  });
});

e("CLI root selection", () => {
  for (const cmd of ["expand", "deps", "usages"]) {
    s(`${cmd} <symbol> <path> resolves the root`, async () => {
      const root = tmp("pgm-cli-");
      z(root);
      const sym = (await (await load()).getGraph(root)).legend.Dog;
      assertResult(cmd, runCli([cmd, sym, "."], root), sym);
    });

    s(`${cmd} <symbol> --root <dir> resolves the root`, async () => {
      const root = tmp("pgm-cli-");
      z(root);
      const sym = (await (await load()).getGraph(root)).legend.Dog;
      assertResult(cmd, runCli([cmd, sym, "--root", root], root), sym);
    });
  }
});

function runCli(args, root) {
  return p(process.execPath, [SERVER, ...args], {
    cwd: root,
    env: { ...process.env, PROJECT_GRAPH_CACHE_DIR: cacheDir, PROJECT_ROOT: root },
    encoding: "utf-8"
  });
}

function assertResult(cmd, out, sym) {
  o.strictEqual(out.status, 0, `exit ${out.status}: ${out.stderr}`);
  o.ok(!out.stdout.includes("Unknown symbol"), out.stdout);
  const parsed = JSON.parse(out.stdout);
  if (cmd === "usages") o.ok(Array.isArray(parsed), out.stdout);
  else {
    o.ok(!parsed.error, out.stdout);
    o.strictEqual(parsed.symbol, sym);
  }
}
