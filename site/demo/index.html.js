import { renderPage } from '../layout.js';

const content = `
<style>
  .demo-header {
    text-align: center;
    margin-bottom: 2rem;
  }

  .demo-header h1 {
    font-size: 2.25rem;
  }

  .warning-banner {
    background-color: #fef3c7;
    border: 1px solid #f59e0b;
    color: #b45309;
    padding: 0.75rem 1rem;
    border-radius: 6px;
    margin-bottom: 2rem;
    font-size: 0.9rem;
    font-weight: 500;
  }

  [data-theme="dark"] .warning-banner {
    background-color: #78350f;
    border-color: #d97706;
    color: #fef3c7;
  }

  .demo-container {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2rem;
  }

  @media (max-width: 768px) {
    .demo-container {
      grid-template-columns: 1fr;
    }
  }

  .panel {
    border: 1px solid var(--border);
    border-radius: 8px;
    background-color: var(--card-bg);
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .panel h2 {
    margin-top: 0;
    font-size: 1.25rem;
  }

  .control-group {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .select-fixture {
    padding: 0.5rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background-color: var(--bg);
    color: var(--fg);
    font-size: 0.9rem;
  }

  .editor-textarea {
    width: 100%;
    height: 300px;
    font-family: var(--font-mono);
    font-size: 0.85rem;
    padding: 0.75rem;
    border-radius: 6px;
    border: 1px solid var(--border);
    background-color: var(--bg);
    color: var(--fg);
    resize: vertical;
  }

  .btn-demo {
    padding: 0.5rem 1rem;
    border-radius: 0.375rem;
    font-weight: 600;
    cursor: pointer;
    border: none;
    transition: background-color 0.2s;
  }

  .btn-primary-demo {
    background-color: var(--primary);
    color: white;
  }
  .btn-primary-demo:hover {
    background-color: var(--primary-hover);
  }

  .btn-secondary-demo {
    background-color: transparent;
    border: 1px solid var(--border);
    color: var(--fg);
  }
  .btn-secondary-demo:hover {
    background-color: var(--bg);
  }

  .output-panel {
    background-color: var(--bg);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 0.75rem;
    font-family: var(--font-mono);
    font-size: 0.85rem;
    white-space: pre-wrap;
    overflow-x: auto;
    height: 300px;
    color: var(--fg);
  }

  .explainer-box {
    margin-top: 2rem;
    border-top: 1px solid var(--border);
    padding-top: 2rem;
  }

  .explainer-box h3 {
    font-size: 1.2rem;
    margin-bottom: 0.5rem;
  }

  .explainer-box ul {
    padding-left: 1.5rem;
    margin-bottom: 1rem;
  }
</style>

<div class="demo-header">
  <h1>Conceptual Explorer</h1>
</div>

<div class="warning-banner" role="alert">
  ⚠️ <strong>Local Conceptual Explorer:</strong> This tool is an offline simulation running over safe static fixtures. It does not open WebSockets, call any backend, or access your local file system.
</div>

<div class="demo-container">
  <!-- Left Panel: Input & Controls -->
  <section class="panel" aria-labelledby="input-heading">
    <h2 id="input-heading">Readable Source Code</h2>

    <div class="control-group">
      <label for="fixture-select" style="align-self: center; font-size: 0.9rem;">Select Fixture:</label>
      <select id="fixture-select" class="select-fixture">
        <option value="parser">AST Parser module</option>
        <option value="builder">Graph Builder module</option>
        <option value="rules">Custom Rules validator</option>
      </select>
    </div>

    <textarea id="editor" class="editor-textarea" aria-label="Source code editor">// @ctx .context/core/parser.ctx
/**
 * AST Parser wrapper utilizing Acorn.
 * Resolves source files to syntax trees.
 * @param {string} fileContent - Raw file code
 * @param {string} path - Rel path
 */
import { parse } from '../vendor/acorn.mjs';
import { walk } from '../vendor/walk.mjs';

export async function parseFile(fileContent, path) {
  // Acorn parsing configuration
  const ast = parse(fileContent, {
    ecmaVersion: 'latest',
    sourceType: 'module'
  });

  const results = [];
  walk(ast, {
    FunctionDeclaration(node) {
      results.push(node.id.name);
    }
  });

  return { path, results };
}</textarea>

    <div class="control-group">
      <button id="btn-compact" class="btn-demo btn-primary-demo">Show Compacted Fixture</button>
      <button id="btn-expand" class="btn-demo btn-secondary-demo">Expand/Restore Code</button>
      <button id="btn-skeleton" class="btn-demo btn-secondary-demo">Generate Skeleton Map</button>
    </div>
  </section>

  <!-- Right Panel: Output & Metrics -->
  <section class="panel" aria-labelledby="output-heading">
    <h2 id="output-heading">Processed Output</h2>

    <div class="control-group" style="font-size: 0.9rem; justify-content: space-between; width: 100%;" aria-live="polite">
      <span>Output Format: <strong id="output-format">Compacted (Minified)</strong></span>
      <span>Fixture View: <strong id="fixture-view" style="color: var(--primary);">Compacted example</strong></span>
    </div>

    <div id="output" class="output-panel" tabindex="0" aria-label="Processed output display" aria-live="polite">// @ctx .context/core/parser.ctx
import{parse}from'../vendor/acorn.mjs';import{walk}from'../vendor/walk.mjs';export async function parseFile(f,p){const a=parse(f,{ecmaVersion:'latest',sourceType:'module'});const r=[];walk(a,{FunctionDeclaration(n){r.push(n.id.name);}});return{path:p,results:r};}</div>

    <div class="control-group" style="align-items: center;">
      <button id="btn-copy" class="btn-demo btn-secondary-demo">Copy to Clipboard</button>
      <span id="copy-status" aria-live="polite" style="font-size: 0.85rem; margin-left: 1rem; color: var(--primary);"></span>
    </div>
  </section>
</div>

<article class="explainer-box">
  <h3>What's happening?</h3>
  <ul>
    <li><strong>Compact Mode</strong> strips indentation, JSDoc comments, block/line comments, and collapses multi-line imports in this deterministic example.</li>
    <li><strong>The Skeleton Map</strong> produces a minified JSON AST layout of classes, methods, and call dependencies, enabling high-level navigation.</li>
    <li><strong>Expand/Restore</strong> reconstructs the human-readable formatting using metadata definitions, making edits seamless.</li>
  </ul>
</article>

<script>
  // Safe deterministic offline fixtures
  const fixtures = {
    parser: \`// @ctx .context/core/parser.ctx
/**
 * AST Parser wrapper utilizing Acorn.
 * Resolves source files to syntax trees.
 * @param {string} fileContent - Raw file code
 * @param {string} path - Rel path
 */
import { parse } from '../vendor/acorn.mjs';
import { walk } from '../vendor/walk.mjs';

export async function parseFile(fileContent, path) {
  // Acorn parsing configuration
  const ast = parse(fileContent, {
    ecmaVersion: 'latest',
    sourceType: 'module'
  });

  const results = [];
  walk(ast, {
    FunctionDeclaration(node) {
      results.push(node.id.name);
    }
  });

  return { path, results };
}\`,

    builder: \`// @ctx .context/core/graph-builder.ctx
/**
 * Builds dependency relationships from parsed files.
 */
import { resolve } from 'path';

export function buildGraph(parsedData) {
  const nodes = {};
  const edges = [];

  for (const item of parsedData) {
    nodes[item.path] = {
      exports: item.results,
      imports: []
    };
  }

  return { nodes, edges };
}\`,

    rules: \`// @ctx .context/analysis/custom-rules.ctx
/**
 * Custom rule matching engine.
 */
export function checkRules(code, rulesList) {
  const violations = [];
  for (const rule of rulesList) {
    const rx = new RegExp(rule.pattern, 'g');
    if (rx.test(code)) {
      violations.push({
        id: rule.id,
        severity: rule.severity || 'warning',
        message: rule.description
      });
    }
  }
  return violations;
}\`
  };

  const compacted = {
    parser: \`// @ctx .context/core/parser.ctx
import{parse}from'../vendor/acorn.mjs';import{walk}from'../vendor/walk.mjs';export async function parseFile(f,p){const a=parse(f,{ecmaVersion:'latest',sourceType:'module'});const r=[];walk(a,{FunctionDeclaration(n){r.push(n.id.name);}});return{path:p,results:r};}\`,

    builder: \`// @ctx .context/core/graph-builder.ctx
import{resolve}from'path';export function buildGraph(p){const n={};const e=[];for(const i of p){n[i.path]={exports:i.results,imports:[]};}return{nodes:n,edges:e};}\`,

    rules: \`// @ctx .context/analysis/custom-rules.ctx
export function checkRules(c,r){const v=[];for(const o of r){const x=new RegExp(o.pattern,'g');if(x.test(c)){v.push({id:o.id,severity:o.severity||'warning',message:o.description});}}return v;}\`
  };

  const skeletons = {
    parser: \`{
  "legend": {
    "P": "parseFile"
  },
  "nodes": {
    "P": {
      "file": "src/core/parser.js",
      "methods": [],
      "properties": [],
      "calls": ["parse", "walk"]
    }
  },
  "edges": [
    ["P", "F→", "acorn.parse"],
    ["P", "F→", "walk"]
  ]
}\`,

    builder: \`{
  "legend": {
    "B": "buildGraph"
  },
  "nodes": {
    "B": {
      "file": "src/core/graph-builder.js",
      "methods": [],
      "properties": [],
      "calls": []
    }
  },
  "edges": []
}\`,

    rules: \`{
  "legend": {
    "C": "checkRules"
  },
  "nodes": {
    "C": {
      "file": "src/analysis/custom-rules.js",
      "methods": [],
      "properties": [],
      "calls": ["RegExp", "test"]
    }
  },
  "edges": []
}\`
  };

  document.addEventListener('DOMContentLoaded', () => {
    const select = document.getElementById('fixture-select');
    const editor = document.getElementById('editor');
    const output = document.getElementById('output');
    const outputFormat = document.getElementById('output-format');
    const fixtureView = document.getElementById('fixture-view');

    const loadFixture = () => {
      const val = select.value;
      editor.value = fixtures[val];
      output.textContent = '';
      outputFormat.textContent = 'Plain Source';
      fixtureView.textContent = 'Original fixture';
    };

    select.addEventListener('change', loadFixture);

    document.getElementById('btn-compact').addEventListener('click', () => {
      const val = select.value;
      output.textContent = compacted[val];
      outputFormat.textContent = 'Compacted (Minified)';
      fixtureView.textContent = 'Compacted fixture';
    });

    document.getElementById('btn-expand').addEventListener('click', () => {
      const val = select.value;
      output.textContent = fixtures[val];
      outputFormat.textContent = 'Expanded Source';
      fixtureView.textContent = 'Original fixture';
    });

    document.getElementById('btn-skeleton').addEventListener('click', () => {
      const val = select.value;
      output.textContent = skeletons[val];
      outputFormat.textContent = 'Skeleton JSON';
      fixtureView.textContent = 'Skeleton fixture';
    });

    document.getElementById('btn-copy').addEventListener('click', () => {
      const txt = output.textContent;
      const status = document.getElementById('copy-status');
      if (!txt) {
        status.textContent = 'Nothing to copy';
        status.style.color = 'var(--text-muted)';
        return;
      }
      navigator.clipboard.writeText(txt).then(() => {
        status.textContent = 'Copied to clipboard!';
        status.style.color = 'var(--primary)';
        setTimeout(() => status.textContent = '', 3000);
      }).catch(() => {
        status.textContent = 'Copy failed';
        status.style.color = 'red';
      });
    });
  });
</script>
`;

export default renderPage({
  title: 'Conceptual Explorer',
  description: 'Interactive simulator for compact code mode and AST skeletons.',
  content,
  activeNav: 'demo',
  route: '/demo/'
});
