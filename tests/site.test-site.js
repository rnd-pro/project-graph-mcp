import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { TOOLS } from '../src/mcp/tool-defs.js';
import { DOCS_NAV_ROUTES, PRIMARY_NAV_ROUTES, ROUTES } from '../site/manifest.js';
import { getRelativePath } from '../site/utils.js';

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
    const html = fs.readFileSync(path.join(siteDir, 'index.html'), 'utf8');
    assert.ok(/<ol\b[^>]*class=(?:"[^"]*sequence-grid[^"]*"|'[^']*sequence-grid[^']*'|sequence-grid)/.test(html));
    assert.strictEqual((html.match(/<li\b[^>]*class=(?:"[^"]*sequence-card[^"]*"|'[^']*sequence-card[^']*'|sequence-card)/g) || []).length, 5);
    assert.ok(html.includes('motion-ready'));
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

  await t.test('keeps the auxiliary page semantic', () => {
    const html = fs.readFileSync(path.join(siteDir, '404.html'), 'utf8');
    assert.strictEqual((html.match(/<h1\b/g) || []).length, 1);
    assert.ok(hasAttributeValue(html, 'href', routeHref('/')));
  });
});
