import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  truncateSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { createServer } from '../src/mcp/mcp-server.js';

const SERVER = fileURLToPath(new URL('../src/network/server.js', import.meta.url));
const MIB = 1024 * 1024;
const IDLE_RELEASE_MS = 2 * 60 * 1000;

let folders = [];
let cacheDir;
let previousCacheDir;

function makeFolder(name) {
  let folder = mkdtempSync(join(tmpdir(), `project-graph-limits-${name}-`));
  folders.push(folder);
  return folder;
}

function makeProject(folder = makeFolder('project')) {
  mkdirSync(folder, {
    recursive: true,
  });
  writeFileSync(join(folder, 'package.json'), '{}');
  writeFileSync(join(folder, 'dep.js'), 'export function dep() {}\n');
  writeFileSync(join(folder, 'Panel.tpl.js'), 'export default \'<section ref="header"></section>\';\n');
  writeFileSync(join(folder, 'index.js'), [
    'import { dep } from \'./dep.js\';',
    'import template from \'./Panel.tpl.js\';',
    'export class Panel extends Symbiote { render() { dep(); return template; } }',
    '',
  ].join('\n'));
  return folder;
}

/** A sparse file: it has the size without taking the disk space. */
function writeSparse(file, bytes) {
  writeFileSync(file, '');
  truncateSync(file, bytes);
}

/** The name is stored several times in a cache entry, so one long name makes a large entry of a small source. */
function writeLargeEntrySource(root) {
  writeFileSync(join(root, 'long.js'), `export function ${'n'.repeat(6 * MIB)}() {}\n`);
}

/** A fresh module instance holds no graph, like a restarted process. */
function loadTools() {
  return import(`../src/mcp/tools.js?fresh=${Math.random()}`);
}

function cacheEntries() {
  return readdirSync(cacheDir).filter(name => /^[0-9a-f]{16}\.json$/.test(name)).sort();
}

function fillCache(count, bytes, time) {
  return Array.from({ length: count }, (_, index) => {
    let name = `${String(index).padStart(16, '0')}.json`;
    let file = join(cacheDir, name);
    writeSparse(file, bytes);
    utimesSync(file, time + index, time + index);
    return name;
  });
}

function runCli(args, root) {
  return spawnSync(process.execPath, [SERVER, ...args], {
    cwd: root,
    env: {
      ...process.env,
      PROJECT_ROOT: root,
    },
    encoding: 'utf8',
  });
}

async function connect(root) {
  let server = createServer(() => {});
  await server.handleMessage({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      roots: [
        {
          uri: `file://${root}`,
        },
      ],
    },
  });
  return (name, args) => server.handleMessage({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: {
      name,
      arguments: args,
    },
  });
}

beforeEach(() => {
  previousCacheDir = process.env.PROJECT_GRAPH_CACHE_DIR;
  cacheDir = makeFolder('cache');
  process.env.PROJECT_GRAPH_CACHE_DIR = cacheDir;
});

afterEach(() => {
  if (previousCacheDir === undefined) delete process.env.PROJECT_GRAPH_CACHE_DIR;
  else process.env.PROJECT_GRAPH_CACHE_DIR = previousCacheDir;
  for (let folder of folders.splice(0)) {
    rmSync(folder, {
      recursive: true,
      force: true,
    });
  }
});

describe('source limit', () => {
  it('refuses a project whose files together exceed 32 MiB and accepts its subfolder', async () => {
    let root = makeProject();
    makeProject(join(root, 'src'));
    writeSparse(join(root, 'first.js'), 17 * MIB);
    writeSparse(join(root, 'second.js'), 17 * MIB);
    let tools = await loadTools();
    let refusal = {
      name: 'GraphLimitError',
      message: /has \d+ bytes of source, the limit is 33554432 bytes\. Ask for a subfolder/,
    };

    await assert.rejects(tools.getSkeleton(root), refusal);
    assert.deepEqual(cacheEntries(), []);
    assert.ok(Object.values((await tools.getSkeleton(join(root, 'src'))).L).includes('Panel'));
  });

  it('refuses usages that would parse an oversized folder without the cache', async () => {
    let root = makeProject();
    writeSparse(join(root, 'large.py'), 33 * MIB);
    let tools = await loadTools();
    await tools.getSkeleton(makeProject());

    await assert.rejects(tools.usages('dep', root), {
      name: 'GraphLimitError',
    });
  });
});

describe('cache entry limit', () => {
  it('keeps a graph over the entry limit in memory only and says so in every object answer', async () => {
    let root = makeProject();
    writeLargeEntrySource(root);
    let tools = await loadTools();

    let first = await tools.getSkeleton(root);
    assert.match(first.cacheNote, /^Graph not cached: its cache entry is \d+ bytes, over the entry limit of 16777216 bytes/);
    assert.deepEqual(cacheEntries(), []);
    assert.equal((await tools.deps('Panel', root)).cacheNote, first.cacheNote);

    rmSync(join(root, 'long.js'));
    assert.equal((await tools.getSkeleton(root)).cacheNote, undefined);
    assert.equal(cacheEntries().length, 1);
  });

  it('rebuilds instead of reading an entry over the limit', async () => {
    let root = makeProject();
    await (await loadTools()).getGraph(root);
    let file = join(cacheDir, cacheEntries()[0]);
    let entry = JSON.parse(readFileSync(file, 'utf8'));
    entry.graph.fromDisk = true;
    let text = JSON.stringify(entry);

    writeFileSync(file, text);
    assert.equal((await (await loadTools()).getGraph(root)).fromDisk, true);
    writeFileSync(file, text + ' '.repeat(16 * MIB));
    assert.equal((await (await loadTools()).getGraph(root)).fromDisk, undefined);
  });
});

describe('cache folder limit', () => {
  it('removes the oldest entries first, leaves other files alone and reports the eviction once', async () => {
    let entries = fillCache(6, 15 * MIB, 1700000000);
    let foreign = join(cacheDir, 'other-tool.json');
    writeSparse(foreign, 70 * MIB);
    utimesSync(foreign, 1600000000, 1600000000);
    let root = makeProject();
    let tools = await loadTools();

    let answer = await tools.getSkeleton(root);
    assert.equal(answer.cacheNote, 'Cache folder limit of 67108864 bytes reached: 2 older cached graph(s) removed.');
    let left = cacheEntries();
    assert.deepEqual(left.filter(name => entries.includes(name)), entries.slice(2));
    assert.equal(left.length, 5);
    assert.ok(existsSync(foreign));
    assert.equal((await tools.getSkeleton(root)).cacheNote, undefined);
  });

  it('keeps the entry just written even when it is the oldest', async () => {
    let entries = fillCache(5, 15 * MIB, Math.floor(Date.now() / 1000) + 3600);
    await (await loadTools()).getSkeleton(makeProject());

    let left = cacheEntries();
    assert.deepEqual(left.filter(name => entries.includes(name)), entries.slice(1));
    assert.equal(left.length, 5);
  });

  it('keeps the eviction note for the next object answer when the first answer is a list', async () => {
    fillCache(5, 15 * MIB, 1700000000);
    let root = makeProject();
    let tools = await loadTools();
    await tools.getGraph(root);

    assert.ok(Array.isArray(await tools.usages('dep', root)));
    assert.match((await tools.deps('dep', root)).cacheNote, /1 older cached graph\(s\) removed/);
  });
});

describe('release of an idle graph', () => {
  it('holds the graph for two minutes after the last query and then reloads it from the cache', async t => {
    t.mock.timers.enable({
      apis: ['setTimeout'],
    });
    let root = makeProject();
    let tools = await loadTools();
    let held = await tools.getGraph(root);

    t.mock.timers.tick(IDLE_RELEASE_MS - 1);
    assert.equal(await tools.getGraph(root), held);
    t.mock.timers.tick(IDLE_RELEASE_MS - 1);
    assert.equal(await tools.getGraph(root), held);

    t.mock.timers.tick(IDLE_RELEASE_MS);
    let reloaded = await tools.getGraph(root);
    assert.notEqual(reloaded, held);
    assert.deepEqual({ ...reloaded.reverseLegend }, { ...held.reverseLegend });
    assert.deepEqual(reloaded.web, held.web);
    // Calls without a path keep the root of the released graph.
    t.mock.timers.tick(IDLE_RELEASE_MS);
    assert.equal((await tools.deps('Panel')).fullName, 'Panel');
  });
});

describe('folder with several projects', () => {
  it('is refused with the path of one project, and that path is accepted', async () => {
    let base = makeFolder('container');
    let container = join(base, 'projects');
    makeProject(join(container, 'first'));
    makeProject(join(container, 'group', 'second'));
    let alias = join(base, 'alias');
    symlinkSync(container, alias, 'dir');
    let tools = await loadTools();

    for (let folder of [container, alias]) {
      let error = await tools.getSkeleton(folder).then(() => null, reason => reason);
      assert.equal(error?.name, 'ProjectContainerError');
      assert.match(error.message, /is a folder with several projects \(for example first, group\/second\)/);
      let suggested = error.message.match(/for example "([^"]+)"\.$/)[1];
      assert.equal(suggested, join(folder, 'first'));
      assert.ok(Object.values((await tools.getSkeleton(suggested)).L).includes('Panel'));
    }
  });

  it('is refused by the tools that scan a folder', async () => {
    let container = makeFolder('container');
    makeProject(join(container, 'first'));
    makeProject(join(container, 'second'));
    let call = await connect(container);
    for (let [name, args] of [
      ['get_skeleton', {}],
      ['get_ai_context', {}],
      ['navigate', { action: 'usages', symbol: 'dep' }],
      ['analyze', { action: 'full_analysis' }],
      ['docs', { action: 'get' }],
    ]) {
      let response = await call(name, {
        ...args,
        path: '.',
      });
      assert.match(JSON.stringify(response), /is a folder with several projects/, name);
    }
  });

  it('is accepted with one project, an own manifest or an own checkout', async () => {
    let tools = await loadTools();
    let single = makeFolder('single');
    makeProject(join(single, 'only'));
    let manifest = makeProject();
    let checkout = makeFolder('checkout');
    mkdirSync(join(checkout, '.git'));
    for (let root of [manifest, checkout]) {
      makeProject(join(root, 'packages', 'first'));
      makeProject(join(root, 'packages', 'second'));
    }
    for (let root of [single, manifest, checkout]) {
      assert.ok((await tools.getSkeleton(root)).s.files > 0, root);
    }
  });
});

describe('skeleton include', () => {
  it('returns imports and web component data only when they are named', async () => {
    let root = makeProject();
    let tools = await loadTools();
    let fields = async include => {
      let skeleton = await tools.getSkeleton(root, include);
      return ['I', 'W'].filter(field => Object.hasOwn(skeleton, field));
    };

    assert.deepEqual(await fields(), []);
    assert.deepEqual(await fields(['imports']), ['I']);
    assert.deepEqual(await fields(['web']), ['W']);
    assert.deepEqual(await fields(['imports', 'web']), ['I', 'W']);
  });

  it('refuses a wrong value in the MCP tool and the CLI and names the supported ones', async () => {
    let root = makeProject();
    let call = await connect(root);
    for (let [include, message] of [
      [['imports', 'import'], /Unknown include .*import.*Supported: imports, web/],
      ['imports', /include must be an array\. Supported: imports, web/],
    ]) {
      let response = await call('get_skeleton', {
        path: '.',
        include,
      });
      assert.match(JSON.stringify(response), message);
    }

    let refused = runCli(['skeleton', '.', '--include=import'], root);
    assert.notEqual(refused.status, 0);
    assert.match(refused.stderr, /Unknown include "import"\. Supported: imports, web/);
    let accepted = runCli(['skeleton', '.', '--include=imports,web'], root);
    assert.equal(accepted.status, 0, accepted.stderr);
    assert.ok(JSON.parse(accepted.stdout).I);
  });
});
