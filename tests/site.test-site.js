import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { TOOLS } from '../src/mcp/tool-defs.js';
import { DOCS_NAV_ROUTES, PRIMARY_NAV_ROUTES, ROUTES } from '../site/manifest.js';
import { getRelativePath } from '../site/utils.js';
import * as timelineModel from '../site/timeline-model.js';

const siteDir = path.resolve('_site');
const configuredBasePath = (process.env.BASE_PATH || '').replace(/\/$/, '');
const configuredBaseUrl = (process.env.BASE_URL || 'https://rnd-pro.github.io/project-graph-mcp').replace(/\/$/, '');

function routeOutputPath(routePath) {
  return routePath === '/' ? 'index.html' : `${routePath.slice(1)}index.html`;
}

function routeHref(routePath) {
  if (routePath === '/') {
    return configuredBasePath ? `${configuredBasePath}/` : '/';
  }
  return `${configuredBasePath}${routePath}`;
}

function canonicalUrl(routePath) {
  return `${configuredBaseUrl}${routePath}`;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasAttributeValue(html, attribute, value) {
  const escapedValue = escapeRegex(value);
  return new RegExp(`${attribute}=(?:"${escapedValue}"|'${escapedValue}'|${escapedValue}(?=[\\s>]))`).test(html);
}

function listHtmlFiles(directory, relativeDirectory = '') {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const relativePath = path.join(relativeDirectory, entry.name);
    if (entry.isDirectory()) {
      return listHtmlFiles(path.join(directory, entry.name), relativePath);
    }
    return entry.name.endsWith('.html') ? [relativePath.split(path.sep).join('/')] : [];
  });
}

test('Pages build output contract', async (t) => {
  await t.test('uses the JSDA site directories', async () => {
    const config = await import('../project.cfg.js');
    assert.strictEqual(config.default.static.sourceDir, './site');
    assert.strictEqual(config.default.static.outputDir, './_site');
  });

  await t.test('supports repository-root and synthetic base paths', () => {
    const originalBasePath = process.env.BASE_PATH;
    try {
      delete process.env.BASE_PATH;
      assert.strictEqual(getRelativePath('/'), '/');
      assert.strictEqual(getRelativePath('/docs/'), '/docs/');
      process.env.BASE_PATH = '/synthetic-base';
      assert.strictEqual(getRelativePath('/'), '/synthetic-base/');
      assert.strictEqual(getRelativePath('/docs/'), '/synthetic-base/docs/');
    } finally {
      if (originalBasePath === undefined) {
        delete process.env.BASE_PATH;
      } else {
        process.env.BASE_PATH = originalBasePath;
      }
    }
  });

  await t.test('emits exactly the manifest routes and 404 page', () => {
    const expectedHtmlFiles = [
      '404.html',
      ...ROUTES.map(({ path: routePath }) => routeOutputPath(routePath))
    ].sort();
    assert.deepStrictEqual(listHtmlFiles(siteDir).sort(), expectedHtmlFiles);

    for (const file of ['robots.txt', 'sitemap.xml', 'llms.txt']) {
      assert.ok(fs.existsSync(path.join(siteDir, file)), `Missing build output: ${file}`);
    }
  });

  await t.test('renders semantic pages and manifest-driven navigation', () => {
    for (const route of ROUTES) {
      const html = fs.readFileSync(path.join(siteDir, routeOutputPath(route.path)), 'utf8');
      assert.strictEqual((html.match(/<h1\b/g) || []).length, 1, `${route.path} must contain one h1`);
      assert.ok(html.includes('<header'), `${route.path} must contain a header`);
      assert.ok(html.includes('<nav'), `${route.path} must contain navigation`);
      assert.ok(html.includes('id="main-content"') || html.includes('id=main-content'), `${route.path} must contain main-content`);
      assert.ok(html.includes('<footer'), `${route.path} must contain a footer`);
      assert.ok(!html.includes('<base'), `${route.path} must not use a base element`);
      assert.ok(html.includes('prefers-reduced-motion:reduce') || html.includes('prefers-reduced-motion: reduce'), `${route.path} must support reduced motion`);
      assert.ok(hasAttributeValue(html, 'href', canonicalUrl(route.path)), `${route.path} must have its canonical URL`);

      for (const primaryRoute of PRIMARY_NAV_ROUTES) {
        assert.ok(hasAttributeValue(html, 'href', routeHref(primaryRoute.path)), `${route.path} is missing primary route ${primaryRoute.path}`);
      }

      if (route.type === 'doc') {
        for (const docsRoute of DOCS_NAV_ROUTES) {
          assert.ok(hasAttributeValue(html, 'href', routeHref(docsRoute.path)), `${route.path} is missing docs route ${docsRoute.path}`);
        }
      }
    }
  });

  await t.test('renders a semantic progressive-enhancement sequence', () => {
    const phases = Object.values(timelineModel.PHASES);
    assert.deepStrictEqual(phases, ['source', 'parse', 'skeleton', 'focus', 'result']);

    assert.strictEqual(timelineModel.clampTime(-1000), 0);
    assert.strictEqual(timelineModel.clampTime(5000), 5000);
    assert.strictEqual(timelineModel.clampTime(12000), 10000);

    assert.throws(() => timelineModel.assertFiniteTime(NaN), TypeError);
    assert.throws(() => timelineModel.assertFiniteTime(Infinity), TypeError);
    assert.throws(() => timelineModel.assertFiniteTime(-Infinity), TypeError);
    assert.throws(() => timelineModel.assertFiniteTime('not-a-number'), TypeError);
    assert.throws(() => timelineModel.clampTime(NaN), TypeError);
    assert.throws(() => timelineModel.wrapTime(Infinity), TypeError);

    assert.strictEqual(timelineModel.wrapTime(11000), 1000);
    assert.strictEqual(timelineModel.wrapTime(-1000), 9000);

    const stateAt0 = timelineModel.getStateAtTime(0);
    assert.strictEqual(stateAt0.phase, 'source');
    assert.strictEqual(stateAt0.label, 'Source Tree');

    const stateAt2000 = timelineModel.getStateAtTime(2000);
    assert.strictEqual(stateAt2000.phase, 'parse');
    assert.strictEqual(stateAt2000.label, 'AST Parser');

    const stateAt9000 = timelineModel.getStateAtTime(9000);
    assert.strictEqual(stateAt9000.phase, 'result');
    assert.strictEqual(stateAt9000.label, 'MCP Result');
    assert.strictEqual(stateAt9000.phaseProgress, 0.5);

    const html = fs.readFileSync(path.join(siteDir, 'index.html'), 'utf8');

    assert.ok(/<ol\b[^>]*class=(?:"[^"]*sequence-grid[^"]*"|'[^']*sequence-grid[^']*'|sequence-grid)/.test(html));
    assert.strictEqual((html.match(/<li\b[^>]*class=(?:"[^"]*sequence-card[^"]*"|'[^']*sequence-card[^']*'|sequence-card)/g) || []).length, 5);

    assert.ok(html.includes('id="interactive-scene"') || html.includes('id=interactive-scene'));

    assert.ok(html.includes('id="btn-play-pause"') || html.includes('id=btn-play-pause'));
    assert.ok(html.includes('id="btn-replay"') || html.includes('id=btn-replay'));
    assert.ok(html.includes('id="timeline-seek"') || html.includes('id=timeline-seek'));

    assert.ok(html.includes('data-phase="source"') || html.includes('data-phase=source'));
    assert.ok(html.includes('data-phase="parse"') || html.includes('data-phase=parse'));
    assert.ok(html.includes('data-phase="skeleton"') || html.includes('data-phase=skeleton'));
    assert.ok(html.includes('data-phase="focus"') || html.includes('data-phase=focus'));
    assert.ok(html.includes('data-phase="result"') || html.includes('data-phase=result'));

    assert.ok(html.includes('id="aria-live-status"') || html.includes('id=aria-live-status'));
    assert.ok(html.includes('role="status"') || html.includes('role=status'));

    assert.ok(html.includes('interactive-scene-container'));
    assert.ok(html.includes('sequence-grid'));

    assert.ok(html.includes('prefers-reduced-motion'));

    assert.ok(!html.includes('AudioContext'));
    assert.ok(!html.includes('<audio'));
  });


  await t.test('publishes the live MCP tool catalog', () => {
    assert.strictEqual(TOOLS.length, 19, 'The public grouped-tool contract must remain at 19 tools');
    const html = fs.readFileSync(path.join(siteDir, 'docs/tools/index.html'), 'utf8');
    assert.ok(html.includes(`${TOOLS.length} MCP tools`));
    for (const tool of TOOLS) {
      assert.ok(html.includes(tool.name), `Tools catalog is missing ${tool.name}`);
    }
  });

  await t.test('keeps the concept demo offline and fixture-only', () => {
    const html = fs.readFileSync(path.join(siteDir, 'demo/index.html'), 'utf8');
    const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((match) => match[1]).join('\n');
    assert.ok(html.includes('offline simulation'));
    assert.ok(html.includes('Readable Source Code'));
    assert.ok(html.includes('Processed Output'));
    assert.ok(!/\bfetch\s*\(/.test(scripts));
    assert.ok(!/\bnew\s+WebSocket\b/.test(scripts));
    assert.ok(!html.includes('Token Saving'));
  });

  await t.test('generates sitemap and robots URLs from the route contract', () => {
    const sitemap = fs.readFileSync(path.join(siteDir, 'sitemap.xml'), 'utf8');
    const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
    assert.deepStrictEqual(sitemapUrls, ROUTES.map(({ path: routePath }) => canonicalUrl(routePath)));

    const robots = fs.readFileSync(path.join(siteDir, 'robots.txt'), 'utf8');
    assert.ok(robots.includes(`Sitemap: ${configuredBaseUrl}/sitemap.xml`));
  });

  await t.test('emits responsive image stylesheet rule on docs pages', () => {
    const html = fs.readFileSync(path.join(siteDir, 'docs/index.html'), 'utf8');
    const minCSS = html.replace(/\s+/g, '');
    assert.ok(minCSS.includes('img{max-width:100%;height:auto}'));
  });

  await t.test('keeps the auxiliary page semantic', () => {
    const html = fs.readFileSync(path.join(siteDir, '404.html'), 'utf8');
    assert.strictEqual((html.match(/<h1\b/g) || []).length, 1);
    assert.ok(hasAttributeValue(html, 'href', routeHref('/')));
  });

  await t.test('Animation Controller behavior', async (t) => {
    let observerCallback = null;
    let observerDisconnectCount = 0;
    let observedElements = [];

    let addListenerCounts = {
      window: 0,
      document: 0,
      media: 0,
      elements: {}
    };

    let removeListenerCounts = {
      window: 0,
      document: 0,
      media: 0,
      elements: {}
    };

    let rafCallbacks = [];
    let cancelledRafIds = [];
    let nextRafId = 0;

    let windowListeners = [];
    let documentListeners = [];
    let mediaChangeListeners = [];

    let activeListeners = {
      window: [],
      document: [],
      media: [],
      elements: new Map()
    };

    function assertCleanedUp(controller, cancelSucceeded = true) {
      assert.strictEqual(activeListeners.window.length, 0, 'window active listeners should be empty');
      assert.strictEqual(activeListeners.document.length, 0, 'document active listeners should be empty');
      assert.strictEqual(activeListeners.media.length, 0, 'media active listeners should be empty');
      for (const [id, list] of activeListeners.elements.entries()) {
        assert.strictEqual(list.length, 0, `element ${id} active listeners should be empty`);
      }
      assert.strictEqual(observedElements.length, 0, 'observedElements should be empty');
      assert.strictEqual(controller.observer, null, 'controller.observer should be null');
      assert.strictEqual(rafCallbacks.length, 0, 'rafCallbacks should be empty');
      if (cancelSucceeded) {
        assert.strictEqual(controller.animationFrameId, null, 'controller.animationFrameId should be null');
      }
      assert.ok(!mockElements['sequence-section'].classList.contains('motion-ready'), 'motion-ready should be absent');
    }

    function createMockElement(id, tagName = 'div', dataset = {}, classList = []) {
      const classes = new Set(classList);
      const attributes = { ...dataset };
      const elementListeners = new Map();
      return {
        id,
        tagName: tagName.toUpperCase(),
        textContent: '',
        disabled: false,
        dataset,
        attributes,
        classList: {
          add: (c) => classes.add(c),
          remove: (c) => classes.delete(c),
          toggle: (c, force) => {
            if (force === undefined) {
              if (classes.has(c)) { classes.delete(c); } else { classes.add(c); }
            } else if (force) {
              classes.add(c);
            } else {
              classes.delete(c);
            }
          },
          contains: (c) => classes.has(c)
        },
        addEventListener: (evt, cb) => {
          addListenerCounts.elements[id] = (addListenerCounts.elements[id] || 0) + 1;
          if (!elementListeners.has(evt)) elementListeners.set(evt, []);
          elementListeners.get(evt).push(cb);

          if (!activeListeners.elements.has(id)) {
            activeListeners.elements.set(id, []);
          }
          activeListeners.elements.get(id).push({ evt, cb });
        },
        removeEventListener: (evt, cb) => {
          removeListenerCounts.elements[id] = (removeListenerCounts.elements[id] || 0) + 1;
          const list = elementListeners.get(evt) || [];
          const index = list.indexOf(cb);
          if (index !== -1) list.splice(index, 1);

          const activeList = activeListeners.elements.get(id) || [];
          const activeIdx = activeList.findIndex(item => item.evt === evt && item.cb === cb);
          if (activeIdx !== -1) activeList.splice(activeIdx, 1);
        },
        trigger: (evt, data) => {
          const list = elementListeners.get(evt) || [];
          list.forEach((cb) => cb(data));
        },
        setAttribute: (name, value) => { attributes[name] = value; },
        getAttribute: (name) => attributes[name],
        removeAttribute: (name) => { delete attributes[name]; },
        closest: (sel) => {
          if (sel === '.sequence-section') return mockElements['sequence-section'];
          return null;
        },
        style: {}
      };
    }

    let mockElements = {};
    let mockPhaseButtons = [];

    function createHarness() {
      addListenerCounts = {
        window: 0,
        document: 0,
        media: 0,
        elements: {}
      };
      removeListenerCounts = {
        window: 0,
        document: 0,
        media: 0,
        elements: {}
      };
      windowListeners = [];
      documentListeners = [];
      mediaChangeListeners = [];
      rafCallbacks = [];
      cancelledRafIds = [];
      nextRafId = 0;
      observerDisconnectCount = 0;
      observedElements = [];
      observerCallback = null;

      activeListeners = {
        window: [],
        document: [],
        media: [],
        elements: new Map()
      };

      mockElements = {
        'interactive-scene': createMockElement('interactive-scene', 'div'),
        'btn-play-pause': createMockElement('btn-play-pause', 'button'),
        'txt-play-pause': createMockElement('txt-play-pause', 'span'),
        'play-pause-icon': createMockElement('play-pause-icon', 'svg'),
        'btn-replay': createMockElement('btn-replay', 'button'),
        'timeline-seek': createMockElement('timeline-seek', 'input', { value: '0' }),
        'time-display': createMockElement('time-display', 'span'),
        'status-label': createMockElement('status-label', 'span'),
        'status-explanation': createMockElement('status-explanation', 'span'),
        'caption-text': createMockElement('caption-text', 'p'),
        'aria-live-status': createMockElement('aria-live-status', 'div'),
        'svg-packet': createMockElement('svg-packet', 'circle'),
        'sequence-section': createMockElement('sequence-section', 'section'),
        'path-source-parse': createMockElement('path-source-parse', 'path'),
        'path-parse-skeleton': createMockElement('path-parse-skeleton', 'path'),
        'path-skeleton-focus': createMockElement('path-skeleton-focus', 'path'),
        'path-focus-result': createMockElement('path-focus-result', 'path')
      };

      mockPhaseButtons = [
        createMockElement('btn-phase-0', 'button', { phase: 'source', seekTime: '0' }, ['phase-btn']),
        createMockElement('btn-phase-1', 'button', { phase: 'parse', seekTime: '2000' }, ['phase-btn']),
        createMockElement('btn-phase-2', 'button', { phase: 'skeleton', seekTime: '4000' }, ['phase-btn']),
        createMockElement('btn-phase-3', 'button', { phase: 'focus', seekTime: '6000' }, ['phase-btn']),
        createMockElement('btn-phase-4', 'button', { phase: 'result', seekTime: '8000' }, ['phase-btn'])
      ];

      const mockDocument = {
        getElementById: (id) => mockElements[id] || null,
        querySelectorAll: (selector) => {
          if (selector === '.phase-btn') return mockPhaseButtons;
          return [];
        },
        activeElement: null,
        hidden: false,
        addEventListener: (evt, cb) => {
          addListenerCounts.document++;
          documentListeners.push({ evt, cb });
          activeListeners.document.push({ evt, cb });
        },
        removeEventListener: (evt, cb) => {
          removeListenerCounts.document++;
          const idx = documentListeners.findIndex(l => l.evt === evt && l.cb === cb);
          if (idx !== -1) documentListeners.splice(idx, 1);
          const activeIdx = activeListeners.document.findIndex(l => l.evt === evt && l.cb === cb);
          if (activeIdx !== -1) activeListeners.document.splice(activeIdx, 1);
        }
      };

      const mockWindow = {
        matchMedia: (query) => ({
          matches: false,
          addEventListener: (evt, cb) => {
            addListenerCounts.media++;
            mediaChangeListeners.push({ query, evt, cb });
            activeListeners.media.push({ query, evt, cb });
          },
          removeEventListener: (evt, cb) => {
            removeListenerCounts.media++;
            const idx = mediaChangeListeners.findIndex(l => l.query === query && l.evt === evt && l.cb === cb);
            if (idx !== -1) mediaChangeListeners.splice(idx, 1);
            const activeIdx = activeListeners.media.findIndex(l => l.query === query && l.evt === evt && l.cb === cb);
            if (activeIdx !== -1) activeListeners.media.splice(activeIdx, 1);
          }
        }),
        addEventListener: (evt, cb) => {
          addListenerCounts.window++;
          windowListeners.push({ evt, cb });
          activeListeners.window.push({ evt, cb });
        },
        removeEventListener: (evt, cb) => {
          removeListenerCounts.window++;
          const idx = windowListeners.findIndex(l => l.evt === evt && l.cb === cb);
          if (idx !== -1) windowListeners.splice(idx, 1);
          const activeIdx = activeListeners.window.findIndex(l => l.evt === evt && l.cb === cb);
          if (activeIdx !== -1) activeListeners.window.splice(activeIdx, 1);
        }
      };

      const mockIntersectionObserver = class MockIntersectionObserver {
        constructor(cb) {
          observerCallback = cb;
        }
        observe(el) {
          observedElements.push(el);
        }
        disconnect() {
          observerDisconnectCount++;
          observedElements = [];
        }
      };

      const mockPerformance = {
        now: () => Date.now()
      };

      const mockRequestAnimationFrame = (cb) => {
        const id = nextRafId++;
        rafCallbacks.push({ id, cb });
        return id;
      };

      const mockCancelAnimationFrame = (id) => {
        cancelledRafIds.push(id);
        const idx = rafCallbacks.findIndex(item => item.id === id);
        if (idx !== -1) rafCallbacks.splice(idx, 1);
      };

      const runFrame = (id) => {
        const idx = rafCallbacks.findIndex(item => item.id === id);
        if (idx === -1) {
          throw new Error(`Frame with id ${id} not found in queue`);
        }
        const { cb } = rafCallbacks[idx];
        rafCallbacks.splice(idx, 1);
        cb();
      };

      return {
        window: mockWindow,
        document: mockDocument,
        IntersectionObserver: mockIntersectionObserver,
        performance: mockPerformance,
        requestAnimationFrame: mockRequestAnimationFrame,
        cancelAnimationFrame: mockCancelAnimationFrame,
        runFrame
      };
    }

    const clientUrl = '../site/animation-client.js?bust=' + Date.now();
    const { ProjectGraphAnimation } = await import(clientUrl);

    await t.test('readiness checks and listener counts during repeated init', () => {
      const h = createHarness();
      const controller = new ProjectGraphAnimation(h);

      controller.initialize();
      assert.strictEqual(controller.initialized, true);
      assert.strictEqual(controller.animationFrameId, 0);
      assert.strictEqual(rafCallbacks.length, 1);

      const docAdd = addListenerCounts.document;
      const winAdd = addListenerCounts.window;
      const mediaAdd = addListenerCounts.media;
      const elementsAdd = { ...addListenerCounts.elements };
      const initialQueue = [...rafCallbacks];

      controller.initialize();
      assert.strictEqual(addListenerCounts.document, docAdd);
      assert.strictEqual(addListenerCounts.window, winAdd);
      assert.strictEqual(addListenerCounts.media, mediaAdd);
      assert.deepStrictEqual(addListenerCounts.elements, elementsAdd);
      assert.strictEqual(observedElements.length, 1);
      assert.strictEqual(controller.animationFrameId, 0);
      assert.strictEqual(rafCallbacks.length, 1);
      assert.deepStrictEqual(rafCallbacks, initialQueue);

      controller.cleanup();
      assert.strictEqual(removeListenerCounts.document, docAdd);
      assert.strictEqual(removeListenerCounts.window, winAdd);
      assert.strictEqual(removeListenerCounts.media, mediaAdd);
      assert.deepStrictEqual(removeListenerCounts.elements, elementsAdd);
      assert.strictEqual(observerDisconnectCount, 1);

      assertCleanedUp(controller);
    });

    await t.test('idempotency, cancellation paths, and baseline reset', () => {
      const h = createHarness();
      const controller = new ProjectGraphAnimation(h);
      controller.initialize();

      assert.strictEqual(controller.animationFrameId, 0);
      assert.strictEqual(controller.isPlaying, true);

      const baselineTime = controller.lastFrameTime;
      controller.play();
      assert.strictEqual(controller.animationFrameId, 0);
      assert.strictEqual(controller.lastFrameTime, baselineTime);
      assert.strictEqual(rafCallbacks.length, 1);

      controller.pause();
      assert.strictEqual(controller.isPlaying, false);
      assert.strictEqual(controller.animationFrameId, null);
      assert.ok(cancelledRafIds.includes(0));

      const hNoCancel = createHarness();
      hNoCancel.cancelAnimationFrame = null;
      const controllerNoCancel = new ProjectGraphAnimation(hNoCancel);
      controllerNoCancel.initialize();

      assert.strictEqual(controllerNoCancel.animationFrameId, 0);
      assert.strictEqual(rafCallbacks.length, 1);

      controllerNoCancel.pause();
      assert.strictEqual(controllerNoCancel.isPlaying, false);
      assert.strictEqual(controllerNoCancel.animationFrameId, 0);
      assert.strictEqual(rafCallbacks.length, 1);

      controllerNoCancel.play();
      assert.strictEqual(controllerNoCancel.isPlaying, true);
      assert.strictEqual(controllerNoCancel.animationFrameId, 0);
      assert.strictEqual(rafCallbacks.length, 1);

      let mockNow = 10000;
      controllerNoCancel.performance.now = () => mockNow;

      hNoCancel.runFrame(0);
      assert.strictEqual(controllerNoCancel.timeMs, 0);
      assert.strictEqual(controllerNoCancel.animationFrameId, 1);
      assert.strictEqual(rafCallbacks.length, 1);

      const hThrowCancel = createHarness();
      hThrowCancel.cancelAnimationFrame = () => {
        throw new Error('Cancel failed');
      };
      const controllerThrowCancel = new ProjectGraphAnimation(hThrowCancel);
      controllerThrowCancel.initialize();

      assert.strictEqual(controllerThrowCancel.animationFrameId, 0);
      assert.strictEqual(rafCallbacks.length, 1);

      controllerThrowCancel.pause();
      assert.strictEqual(controllerThrowCancel.isPlaying, false);
      assert.strictEqual(controllerThrowCancel.animationFrameId, 0);
      assert.strictEqual(rafCallbacks.length, 1);

      controllerThrowCancel.play();
      assert.strictEqual(controllerThrowCancel.isPlaying, true);
      assert.strictEqual(controllerThrowCancel.animationFrameId, 0);
      assert.strictEqual(rafCallbacks.length, 1);

      controllerThrowCancel.performance.now = () => mockNow;

      hThrowCancel.runFrame(0);
      assert.strictEqual(controllerThrowCancel.timeMs, 0);
      assert.strictEqual(controllerThrowCancel.animationFrameId, 1);
      assert.strictEqual(rafCallbacks.length, 1);

      controller.cleanup();
      controllerNoCancel.cleanup();
      controllerThrowCancel.cleanup();
    });

    await t.test('late render failure and scheduler failure rollback', () => {
      const hRender = createHarness();
      const controllerRender = new ProjectGraphAnimation(hRender);
      controllerRender.render = () => {
        throw new Error('Render fail');
      };

      assert.throws(() => {
        controllerRender.initialize();
      }, /Render fail/);

      assertCleanedUp(controllerRender);

      const hScheduler = createHarness();
      hScheduler.requestAnimationFrame = () => {
        throw new Error('Scheduler fail');
      };
      const controllerScheduler = new ProjectGraphAnimation(hScheduler);

      assert.throws(() => {
        controllerScheduler.initialize();
      }, /Scheduler fail/);

      assertCleanedUp(controllerScheduler);
    });

    await t.test('combined lifecycle gates and pending frame cardinality', () => {
      const h = createHarness();
      const controller = new ProjectGraphAnimation(h);
      controller.initialize();

      assert.strictEqual(controller.isPlaying, true);
      assert.strictEqual(rafCallbacks.length, 1);

      windowListeners.forEach(l => { if (l.evt === 'pagehide') l.cb({ persisted: true }); });
      assert.strictEqual(controller.pageActive, false);
      assert.strictEqual(controller.isPlaying, false);
      assert.strictEqual(rafCallbacks.length, 0);

      windowListeners.forEach(l => { if (l.evt === 'pageshow') l.cb({ persisted: true }); });
      assert.strictEqual(controller.pageActive, true);
      assert.strictEqual(controller.isPlaying, true);
      assert.strictEqual(rafCallbacks.length, 1);

      observerCallback([{ isIntersecting: false }]);
      assert.strictEqual(controller.viewportVisible, false);
      assert.strictEqual(controller.isPlaying, false);
      assert.strictEqual(rafCallbacks.length, 0);

      observerCallback([{ isIntersecting: true }]);
      assert.strictEqual(controller.viewportVisible, true);
      assert.strictEqual(controller.isPlaying, true);
      assert.strictEqual(rafCallbacks.length, 1);

      h.document.hidden = true;
      documentListeners.forEach(l => { if (l.evt === 'visibilitychange') l.cb(); });
      assert.strictEqual(controller.documentVisible, false);
      assert.strictEqual(controller.isPlaying, false);
      assert.strictEqual(rafCallbacks.length, 0);

      h.document.hidden = false;
      documentListeners.forEach(l => { if (l.evt === 'visibilitychange') l.cb(); });
      assert.strictEqual(controller.documentVisible, true);
      assert.strictEqual(controller.isPlaying, true);
      assert.strictEqual(rafCallbacks.length, 1);

      windowListeners.forEach(l => { if (l.evt === 'blur') l.cb(); });
      assert.strictEqual(controller.windowFocused, false);
      assert.strictEqual(controller.isPlaying, false);
      assert.strictEqual(rafCallbacks.length, 0);

      windowListeners.forEach(l => { if (l.evt === 'focus') l.cb(); });
      assert.strictEqual(controller.windowFocused, true);
      assert.strictEqual(controller.isPlaying, true);
      assert.strictEqual(rafCallbacks.length, 1);

      mediaChangeListeners.forEach(l => { if (l.evt === 'change') l.cb({ matches: true }); });
      assert.strictEqual(controller.userPlayingIntent, true);
      assert.strictEqual(controller.reducedMotion, true);
      assert.strictEqual(controller.isPlaying, false);
      assert.strictEqual(rafCallbacks.length, 0);

      mediaChangeListeners.forEach(l => { if (l.evt === 'change') l.cb({ matches: false }); });
      assert.strictEqual(controller.reducedMotion, false);
      assert.strictEqual(controller.isPlaying, true);
      assert.strictEqual(rafCallbacks.length, 1);

      controller.handlePlayPauseClick();
      assert.strictEqual(controller.userPlayingIntent, false);

      mediaChangeListeners.forEach(l => { if (l.evt === 'change') l.cb({ matches: true }); });
      mediaChangeListeners.forEach(l => { if (l.evt === 'change') l.cb({ matches: false }); });
      assert.strictEqual(controller.isPlaying, false);
      assert.strictEqual(rafCallbacks.length, 0);

      controller.cleanup();
      assertCleanedUp(controller);
    });

    await t.test('accessibility selector-scoped and computed contrast validations', () => {
      const html = fs.readFileSync(path.join(siteDir, 'index.html'), 'utf8');

      function escapeRegExp(string) {
        return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      }

      function normalizeColor(colorStr) {
        if (!colorStr) return null;
        colorStr = colorStr.trim().toLowerCase();
        if (colorStr === 'white') return '#ffffff';
        if (colorStr === 'black') return '#000000';
        if (colorStr.startsWith('#')) {
          const hex = colorStr.slice(1);
          if (hex.length === 3) {
            return '#' + hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
          }
          if (hex.length === 4) {
            return '#' + hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
          }
          return colorStr;
        }
        return colorStr;
      }

      function getCSSRules(htmlStr, selector, mediaQuery = null) {
        const styleBlocks = [];
        const styleRegex = /<style[^>]*>([\s\S]*?)<\/style>/gi;
        let match;
        while ((match = styleRegex.exec(htmlStr)) !== null) {
          styleBlocks.push(match[1]);
        }
        const fullStyle = styleBlocks.join('\n');

        const minStyle = fullStyle.replace(/\s+/g, '').replace(/['"]/g, '');
        const minSelector = selector.replace(/\s+/g, '').replace(/['"]/g, '');

        let cssToParse = minStyle;

        if (mediaQuery) {
          const minMedia = mediaQuery.replace(/\s+/g, '').replace(/['"]/g, '');
          const alternatives = [minMedia];
          if (minMedia.includes('max-width:480px')) {
            alternatives.push(minMedia.replace('max-width:480px', 'width<=480px'));
          }
          if (minMedia.includes('min-width:641px')) {
            alternatives.push(minMedia.replace('min-width:641px', 'width>=641px'));
          }

          let mediaContent = null;
          for (const alt of alternatives) {
            const idx = minStyle.indexOf(alt + '{');
            if (idx !== -1) {
              let braceCount = 1;
              let scanIdx = idx + alt.length + 1;
              let contentStart = scanIdx;
              while (scanIdx < minStyle.length && braceCount > 0) {
                const char = minStyle[scanIdx];
                if (char === '{') {
                  braceCount++;
                } else if (char === '}') {
                  braceCount--;
                }
                scanIdx++;
              }
              if (braceCount === 0) {
                mediaContent = minStyle.substring(contentStart, scanIdx - 1);
                break;
              }
            }
          }
          if (!mediaContent) return null;
          cssToParse = mediaContent;
        }

        const rules = [];
        let idx = 0;
        while (idx < cssToParse.length) {
          const openBrace = cssToParse.indexOf('{', idx);
          if (openBrace === -1) break;
          const closeBrace = cssToParse.indexOf('}', openBrace);
          if (closeBrace === -1) break;
          const prelude = cssToParse.substring(idx, openBrace);
          const body = cssToParse.substring(openBrace + 1, closeBrace);
          rules.push({ prelude, body });
          idx = closeBrace + 1;
        }

        for (const rule of rules) {
          const selectors = rule.prelude.split(',');
          if (selectors.includes(minSelector)) {
            return rule.body;
          }
        }
        return null;
      }

      function getElementAttributes(htmlStr, className) {
        const regex = new RegExp('<[^>]*\\bclass=["\']?' + className.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '["\']?[^>]*>');
        const match = htmlStr.match(regex);
        if (!match) return null;
        const tag = match[0];
        const attrs = {};
        const attrRegex = /(\b[a-zA-Z0-9\-]+)(?:=(?:["']([^"']*)["']|([^ >"'+=]+)))?/g;
        let m;
        while ((m = attrRegex.exec(tag)) !== null) {
          attrs[m[1]] = m[2] !== undefined ? m[2] : (m[3] !== undefined ? m[3] : true);
        }
        return attrs;
      }

      function getLuminance(hex) {
        const cleanHex = hex.replace('#', '');
        const r = parseInt(cleanHex.substring(0, 2), 16) / 255;
        const g = parseInt(cleanHex.substring(2, 4), 16) / 255;
        const b = parseInt(cleanHex.substring(4, 6), 16) / 255;
        const a = [r, g, b].map(v => {
          return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        });
        return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
      }

      function getContrastRatio(hex1, hex2) {
        const l1 = getLuminance(hex1);
        const l2 = getLuminance(hex2);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      }

      const wrapperAttrs = getElementAttributes(html, 'svg-viewport-wrapper');
      assert.ok(wrapperAttrs);
      assert.strictEqual(wrapperAttrs.tabindex, '0');
      assert.strictEqual(wrapperAttrs.role, 'region');
      assert.strictEqual(wrapperAttrs['aria-label'], 'Timeline diagram');
      assert.strictEqual(wrapperAttrs['aria-describedby'], 'timeline-scroll-cue');

      const cueAttrs = getElementAttributes(html, 'scroll-cue');
      assert.ok(cueAttrs);
      assert.strictEqual(cueAttrs.id, 'timeline-scroll-cue');
      assert.ok(!cueAttrs['aria-hidden']);

      const statusRules = getCSSRules(html, '.scene-status-pill');
      assert.ok(statusRules, 'statusRules should be non-null');
      assert.ok(statusRules.includes('max-width:100%'));
      assert.ok(statusRules.includes('flex-wrap:wrap'));

      const explanationRules = getCSSRules(html, '.status-explanation');
      assert.ok(explanationRules, 'explanationRules should be non-null');
      assert.ok(explanationRules.includes('flex:1'));
      assert.ok(explanationRules.includes('min-width:0'));
      assert.ok(explanationRules.includes('white-space:normal'));

      const controlRules = getCSSRules(html, '.playback-controls');
      assert.ok(controlRules, 'controlRules should be non-null');
      assert.ok(controlRules.includes('flex-wrap:wrap'));

      const rangeRules = getCSSRules(html, '.timeline-seek-container input[type="range"]');
      assert.ok(rangeRules, 'rangeRules should be non-null');
      assert.ok(rangeRules.includes('width:100%'));
      assert.ok(rangeRules.includes('min-width:0'));
      assert.ok(rangeRules.includes('flex:1'));

      const narrowSceneRules = getCSSRules(html, '.interactive-scene-container', '@media (max-width: 480px)');
      assert.ok(narrowSceneRules, 'narrowSceneRules should be non-null');
      assert.ok(narrowSceneRules.includes('padding:1rem'));

      const narrowViewportRules = getCSSRules(html, '.svg-viewport-wrapper', '@media (max-width: 480px)');
      assert.ok(narrowViewportRules, 'narrowViewportRules should be non-null');
      assert.ok(narrowViewportRules.includes('padding:0.5rem') || narrowViewportRules.includes('padding:.5rem'));

      const narrowControlRules = getCSSRules(html, '.playback-controls', '@media (max-width: 480px)');
      assert.ok(narrowControlRules, 'narrowControlRules should be non-null');
      assert.ok(narrowControlRules.includes('gap:0.75rem') || narrowControlRules.includes('gap:.75rem'));

      const narrowPhaseRules = getCSSRules(html, '.phase-btn', '@media (max-width: 480px)');
      assert.ok(narrowPhaseRules, 'narrowPhaseRules should be non-null');
      assert.ok(narrowPhaseRules.includes('padding:0.5rem') || narrowPhaseRules.includes('padding:.5rem'));

      const activeRules = getCSSRules(html, '.phase-btn.active');
      assert.ok(activeRules, 'activeRules should be non-null');
      const bgMatch = activeRules.match(/background-color:([^;]+)/);
      const fgMatch = activeRules.match(/color:([^;]+)/);
      assert.ok(bgMatch && fgMatch, 'bgMatch and fgMatch should be found in activeRules');
      const lightBg = normalizeColor(bgMatch[1]);
      const lightFg = normalizeColor(fgMatch[1]);
      assert.ok(lightBg && lightFg, 'Normalized light theme colors should be valid');

      const activeDarkRules = getCSSRules(html, '[data-theme="dark"] .phase-btn.active');
      assert.ok(activeDarkRules, 'activeDarkRules should be non-null');
      const darkBgMatch = activeDarkRules.match(/background-color:([^;]+)/);
      const darkFgMatch = activeDarkRules.match(/color:([^;]+)/);
      assert.ok(darkBgMatch && darkFgMatch, 'darkBgMatch and darkFgMatch should be found in activeDarkRules');
      const darkBg = normalizeColor(darkBgMatch[1]);
      const darkFg = normalizeColor(darkFgMatch[1]);
      assert.ok(darkBg && darkFg, 'Normalized dark theme colors should be valid');

      const lightContrast = getContrastRatio(lightBg, lightFg);
      const darkContrast = getContrastRatio(darkBg, darkFg);
      assert.ok(lightContrast >= 4.5, `Light theme contrast ${lightContrast} must be >= 4.5`);
      assert.ok(darkContrast >= 4.5, `Dark theme contrast ${darkContrast} must be >= 4.5`);

      const partialMatchRules = getCSSRules(html, '.active');
      assert.strictEqual(partialMatchRules, null, 'Partial active selector match must return null');

      const prefixMatchRules = getCSSRules(html, 'btn.active');
      assert.strictEqual(prefixMatchRules, null, 'Partial prefix selector match must return null');

      const baseRules = getCSSRules(html, '.phase-btn');
      assert.ok(baseRules, 'Base rules should be parsed successfully');
      assert.ok(!baseRules.includes('background-color:#047857'), 'Base rules must not match active subclass rules');
    });

    await t.test('requestAnimationFrame and cancelAnimationFrame receiver verification', () => {
      const windowHadOwn = Object.prototype.hasOwnProperty.call(globalThis, 'window');
      const windowDesc = Object.getOwnPropertyDescriptor(globalThis, 'window');
      const rafHadOwn = Object.prototype.hasOwnProperty.call(globalThis, 'requestAnimationFrame');
      const rafDesc = Object.getOwnPropertyDescriptor(globalThis, 'requestAnimationFrame');
      const cancelHadOwn = Object.prototype.hasOwnProperty.call(globalThis, 'cancelAnimationFrame');
      const cancelDesc = Object.getOwnPropertyDescriptor(globalThis, 'cancelAnimationFrame');

      const harness = createHarness();
      const mockWindowObj = Object.create(harness.window);
      mockWindowObj.name = 'mock-window';

      try {
        globalThis.window = mockWindowObj;
        globalThis.requestAnimationFrame = function(cb) {
          if (this !== mockWindowObj) {
            throw new TypeError('Illegal invocation');
          }
          return 999;
        };
        globalThis.cancelAnimationFrame = function(id) {
          if (this !== mockWindowObj) {
            throw new TypeError('Illegal invocation');
          }
        };

        const controller = new ProjectGraphAnimation({
          document: harness.document,
          IntersectionObserver: harness.IntersectionObserver,
          performance: harness.performance
        });
        controller.initialize();
        assert.strictEqual(controller.animationFrameId, 999);
        controller.pause();
        assert.strictEqual(controller.animationFrameId, null);
        controller.cleanup();
      } finally {
        if (windowHadOwn) {
          Object.defineProperty(globalThis, 'window', windowDesc);
        } else {
          delete globalThis.window;
        }

        if (rafHadOwn) {
          Object.defineProperty(globalThis, 'requestAnimationFrame', rafDesc);
        } else {
          delete globalThis.requestAnimationFrame;
        }

        if (cancelHadOwn) {
          Object.defineProperty(globalThis, 'cancelAnimationFrame', cancelDesc);
        } else {
          delete globalThis.cancelAnimationFrame;
        }
      }

      const currentWindowHadOwn = Object.prototype.hasOwnProperty.call(globalThis, 'window');
      assert.strictEqual(currentWindowHadOwn, windowHadOwn);
      if (windowHadOwn) {
        assert.deepStrictEqual(Object.getOwnPropertyDescriptor(globalThis, 'window'), windowDesc);
      }

      const currentRafHadOwn = Object.prototype.hasOwnProperty.call(globalThis, 'requestAnimationFrame');
      assert.strictEqual(currentRafHadOwn, rafHadOwn);
      if (rafHadOwn) {
        assert.deepStrictEqual(Object.getOwnPropertyDescriptor(globalThis, 'requestAnimationFrame'), rafDesc);
      }

      const currentCancelHadOwn = Object.prototype.hasOwnProperty.call(globalThis, 'cancelAnimationFrame');
      assert.strictEqual(currentCancelHadOwn, cancelHadOwn);
      if (cancelHadOwn) {
        assert.deepStrictEqual(Object.getOwnPropertyDescriptor(globalThis, 'cancelAnimationFrame'), cancelDesc);
      }
    });

    await t.test('test-only hooks and residues absence check', async () => {
      const html = fs.readFileSync(path.join(siteDir, 'index.html'), 'utf8');

      const clientModule = await import(clientUrl);
      const exports = Object.keys(clientModule);
      assert.ok(!exports.includes('testGetState'));
      assert.ok(!exports.includes('testTriggerIntersection'));
      assert.ok(!exports.includes('testTriggerVisibilityChange'));
      assert.ok(!exports.includes('testSetSceneHovered'));
      assert.ok(!exports.includes('testSetSceneFocused'));
      assert.ok(!exports.includes('testTriggerKeydown'));
      assert.ok(!exports.includes('testSetTimeMs'));

      assert.ok(!html.includes('__IS_TEST_ENVIRONMENT__'));
      assert.ok(!html.includes('__cleanupAnimation'));
    });
  });
});
