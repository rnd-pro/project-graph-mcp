import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { createServer } from '../src/mcp/mcp-server.js';
import { getDeadCode } from '../src/analysis/dead-code.js';

const SERVER = fileURLToPath(new URL('../src/network/server.js', import.meta.url));

// `Sun` (src/a.js) and `Store` (src/lib/core.js) share the legend code `sS`: in the graph of
// src/lib `sS` is Store, in the graph of src or the whole project it is Sun and Store is `sS1`.
const FILES = {
  'package.json': JSON.stringify({
    name: 'navigation-fixture',
    type: 'module',
  }),
  'src/a.js': [
    "import { Store } from './lib/core.js';",
    'export class Sun {',
    '  shine() {',
    '    return Store.create();',
    '  }',
    '}',
    '',
  ].join('\n'),
  'src/lib/core.js': [
    'export function helper(x) {',
    '  return x + 1;',
    '}',
    'export function onlyMjs() {}',
    'export function onlyTest() {}',
    'export function onlyDynamic() {}',
    'export function reexported() {}',
    'export function unused() {}',
    'export class Store {',
    '  static create() {',
    '    return new Store();',
    '  }',
    '  save(v) {',
    '    return helper(v);',
    '  }',
    '}',
    '',
  ].join('\n'),
  'src/lib/index.js': "export { reexported } from './core.js';\n",
  'src/lib/extra.js': 'export function onlyNamespace() {}\n',
  'src/app.js': [
    "import { helper, Store } from './lib/core.js';",
    'export function run(v, step = helper) {',
    '  const store = new Store();',
    '  store.save(v);',
    '  return helper(v);',
    '}',
    'export const arrow = () => helper(2);',
    '',
  ].join('\n'),
  'src/tool.mjs': [
    '#!/usr/bin/env node',
    "import { onlyMjs, helper } from './lib/core.js';",
    "import * as extra from './lib/extra.js';",
    'onlyMjs();',
    'helper(3);',
    'extra.onlyNamespace();',
    '',
  ].join('\n'),
  'tests/core.test.js': [
    "import { onlyTest, Store } from '../src/lib/core.js';",
    'onlyTest();',
    'new Store().save(1);',
    "const { onlyDynamic } = await import('../src/lib/core.js');",
    'onlyDynamic();',
    '',
  ].join('\n'),
};

let roots = [];

function makeProject() {
  let root = mkdtempSync(join(tmpdir(), 'project-graph-navigation-'));
  let cache = mkdtempSync(join(tmpdir(), 'project-graph-navigation-cache-'));
  roots.push(root, cache);
  for (let [rel, text] of Object.entries(FILES)) {
    mkdirSync(dirname(join(root, rel)), {
      recursive: true,
    });
    writeFileSync(join(root, rel), text);
  }
  return {
    root,
    cache,
  };
}

function cli({ root, cache }, args) {
  let out = spawnSync(process.execPath, [SERVER, ...args], {
    cwd: root,
    env: {
      ...process.env,
      PROJECT_GRAPH_CACHE_DIR: cache,
      PROJECT_ROOT: root,
    },
    encoding: 'utf-8',
  });
  assert.equal(out.status, 0, `${args.join(' ')}: ${out.stderr}`);
  return JSON.parse(out.stdout);
}

function sites(list) {
  return list.map(item => `${item.file}:${item.line} ${item.context}`);
}

afterEach(() => {
  for (let root of roots.splice(0)) {
    rmSync(root, {
      recursive: true,
      force: true,
    });
  }
});

describe('usages', () => {
  it('finds calls from functions, methods, module level, tests and .mjs files at the call line', () => {
    let project = makeProject();
    assert.deepEqual(sites(cli(project, ['usages', 'helper'])), [
      'src/app.js:2 run references helper',
      'src/app.js:5 run calls helper',
      'src/app.js:7 arrow calls helper',
      'src/lib/core.js:14 Store.save calls helper',
      'src/tool.mjs:5 (module) calls helper',
    ]);
    assert.deepEqual(sites(cli(project, ['usages', 'onlyTest'])), [
      'tests/core.test.js:2 (module) calls onlyTest',
    ]);
  });

  it('finds method calls through any object', () => {
    let project = makeProject();
    assert.deepEqual(sites(cli(project, ['usages', 'save'])), [
      'src/app.js:4 run calls store.save',
      'tests/core.test.js:3 (module) calls new Store().save',
    ]);
  });

  it('limits the search to the given path, relative to it', () => {
    let project = makeProject();
    assert.deepEqual(sites(cli(project, ['usages', 'Store', 'tests'])), [
      'core.test.js:3 (module) creates Store',
    ]);
  });
});

describe('legend symbols across CLI processes', () => {
  it('expand and deps resolve symbols of the last skeleton path, not of the project root', () => {
    let project = makeProject();
    let skeleton = cli(project, ['skeleton', 'src/lib']);
    assert.equal(skeleton.L.sS, 'Store');
    assert.equal(cli(project, ['expand', 'sS']).fullName, 'Store');
    assert.equal(cli(project, ['deps', 'sS']).fullName, 'Store');
    assert.equal(cli(project, ['deps', 'sS', '.']).fullName, 'Sun');
    assert.deepEqual(readdirSync(project.root).sort(), ['package.json', 'src', 'tests']);
  });

  it('deps and expand accept full names', () => {
    let project = makeProject();
    let deps = cli(project, ['deps', 'Store', 'src/lib']);
    assert.equal(deps.symbol, 'sS');
    assert.deepEqual(deps.calls, ['he']);
    assert.equal(cli(project, ['expand', 'helper', 'src/lib']).fullName, 'helper');
  });

  it('deps lists calls between functions and matches callers by exact symbol', () => {
    let project = makeProject();
    let symbolOf = Object.fromEntries(
      Object.entries(cli(project, ['skeleton', 'src']).L).map(([symbol, name]) => [name, symbol]),
    );
    for (let name of ['Store.save', 'Store.create', 'Sun.shine']) {
      symbolOf[name] = cli(project, ['deps', name, 'src']).symbol;
    }
    for (let name of ['Store', 'Sun', 'run', 'helper', 'arrow', 'Store.save',
      'Store.create', 'Sun.shine']) {
      assert.equal(typeof symbolOf[name], 'string', name);
      assert.ok(symbolOf[name], name);
    }
    assert.deepEqual(cli(project, ['deps', 'run', 'src']).calls,
      [symbolOf.Store, symbolOf['Store.save'], symbolOf.helper]);
    assert.deepEqual(cli(project, ['deps', 'helper', 'src']).usedBy.sort(),
      [symbolOf['Store.save'], symbolOf.run, symbolOf.arrow].sort());
    assert.deepEqual(cli(project, ['deps', 'Store', 'src']).usedBy.sort(),
      [symbolOf['Sun.shine'], symbolOf['Store.create'], symbolOf.run].sort());
    assert.deepEqual(cli(project, ['deps', 'Sun', 'src']).usedBy, []);
  });
});

describe('navigate', () => {
  it('uses the given path for deps, expand and usages', async () => {
    let { root, cache } = makeProject();
    let previous = process.cwd();
    let previousCache = process.env.PROJECT_GRAPH_CACHE_DIR;
    process.chdir(root);
    process.env.PROJECT_GRAPH_CACHE_DIR = cache;
    try {
      let server = createServer(() => {});
      await server.handleMessage({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          roots: [
            {
              uri: 'file://' + root,
            },
          ],
        },
      });
      let call = async (args) => {
        let response = await server.handleMessage({
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/call',
          params: {
            name: args.name,
            arguments: args.arguments,
          },
        });
        assert.ifError(response.error);
        return JSON.parse(response.result.content[0].text);
      };
      await call({
        name: 'get_skeleton',
        arguments: {
          path: 'src/lib',
        },
      });
      let deps = await call({
        name: 'navigate',
        arguments: {
          action: 'deps',
          symbol: 'ru',
          path: 'src',
        },
      });
      assert.equal(deps.fullName, 'run');
      let expanded = await call({
        name: 'navigate',
        arguments: {
          action: 'expand',
          symbol: 'ru',
          path: 'src',
        },
      });
      assert.equal(expanded.file, 'app.js');
      let found = await call({
        name: 'navigate',
        arguments: {
          action: 'usages',
          symbol: 'onlyTest',
          path: 'tests',
        },
      });
      assert.deepEqual(sites(found), ['core.test.js:2 (module) calls onlyTest']);
    } finally {
      process.chdir(previous);
      if (previousCache === undefined) {
        delete process.env.PROJECT_GRAPH_CACHE_DIR;
      } else {
        process.env.PROJECT_GRAPH_CACHE_DIR = previousCache;
      }
    }
  });
});

describe('deadcode consumers', () => {
  it('counts imports from tests, .mjs files, dynamic and namespace imports and re-exports', async () => {
    let { root } = makeProject();
    let result = await getDeadCode(join(root, 'src/lib'));
    let exports = result.items.filter(item => item.type === 'export').map(item => `${item.file} ${item.name}`);
    assert.deepEqual(exports, ['core.js unused', 'index.js reexported']);
  });
});
