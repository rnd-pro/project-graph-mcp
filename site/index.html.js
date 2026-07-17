import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderPage } from './layout.js';
import { getRelativePath } from './utils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const timelineModelRaw = fs.readFileSync(path.join(__dirname, 'timeline-model.js'), 'utf8');
const timelineModelContent = timelineModelRaw.split('// --- MODULE EXPORTS ---')[0];
const animationClientRaw = fs.readFileSync(path.join(__dirname, 'animation-client.js'), 'utf8');
const animationClientContent = animationClientRaw.replace(/^import\s+[\s\S]*?\s+from\s+['"].\/timeline-model.js['"];?/gm, '');

const content = `
<style>
  .hero {
    text-align: center;
    padding: 3rem 1rem;
    max-width: 800px;
    margin: 0 auto;
  }

  .hero h1 {
    font-size: 2.75rem;
    margin-bottom: 1rem;
    line-height: 1.15;
    background: linear-gradient(135deg, var(--primary) 0%, #10b981 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }

  .hero p {
    font-size: 1.25rem;
    color: var(--text-muted);
    margin-bottom: 2rem;
  }

  .cta-buttons {
    display: flex;
    justify-content: center;
    gap: 1rem;
    margin-bottom: 3rem;
    flex-wrap: wrap;
  }

  .btn {
    display: inline-block;
    padding: 0.75rem 1.5rem;
    border-radius: 0.375rem;
    font-weight: 500;
    text-decoration: none;
    transition: background-color 0.2s;
  }

  .btn-primary {
    background-color: var(--primary);
    color: white;
  }

  .btn-primary:hover {
    background-color: var(--primary-hover);
  }

  .btn-secondary {
    background-color: var(--border);
    color: var(--fg);
  }

  .btn-secondary:hover {
    background-color: var(--card-bg);
  }

  .sequence-section {
    padding: 2rem 0;
    max-width: 1000px;
    margin: 0 auto;
    text-align: center;
  }

  .sequence-section h2 {
    font-size: 2rem;
    margin-bottom: 1.5rem;
  }

  .sequence-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 1.5rem;
    list-style: none;
    padding: 0;
    margin: 0;
  }

  .sequence-card {
    background-color: var(--card-bg);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 1.5rem;
    text-align: left;
    display: flex;
    flex-direction: column;
    height: 100%;
  }

  .sequence-num {
    font-size: 0.85rem;
    color: var(--text-muted);
    font-weight: 600;
    margin-bottom: 0.5rem;
  }

  .sequence-card h3 {
    font-size: 1.25rem;
    margin-bottom: 0.5rem;
  }

  .sequence-card p {
    font-size: 0.95rem;
    color: var(--text-muted);
    line-height: 1.5;
  }

  .features-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 1.5rem;
    margin: 3rem 0;
  }

  .feature-box {
    border: 1px solid var(--border);
    padding: 1.5rem;
    border-radius: 6px;
  }

  .feature-box h3 {
    font-size: 1.15rem;
    margin-bottom: 0.5rem;
  }

  .feature-box p {
    font-size: 0.9rem;
    color: var(--text-muted);
    margin-bottom: 0;
  }

  .interactive-scene-container {
    display: none;
    background-color: var(--card-bg);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 2rem;
    margin-top: 2rem;
    box-shadow: var(--shadow);
    text-align: left;
  }

  .motion-ready .interactive-scene-container {
    display: block;
  }

  .motion-ready .sequence-grid {
    display: none;
  }

  .scene-status-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    background-color: var(--code-bg);
    border: 1px solid var(--border);
    padding: 0.4rem 0.8rem;
    border-radius: 50px;
    font-size: 0.85rem;
    font-weight: 600;
    margin-bottom: 1rem;
    max-width: 100%;
    box-sizing: border-box;
    flex-wrap: wrap;
  }

  .status-dot {
    width: 8px;
    height: 8px;
    background-color: var(--primary);
    border-radius: 50%;
    display: inline-block;
  }

  .status-separator {
    color: var(--text-muted);
    margin: 0 0.2rem;
  }

  .status-explanation {
    flex: 1;
    min-width: 0;
    white-space: normal;
    word-break: break-word;
  }

  .scene-caption-text {
    font-size: 1.1rem;
    margin-bottom: 2rem;
    color: var(--fg);
    min-height: 2.5rem;
  }

  .svg-viewport-wrapper {
    background-color: var(--bg);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 1rem;
    display: flex;
    justify-content: flex-start;
    align-items: center;
    margin-bottom: 1rem;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
  }

  .svg-viewport-wrapper:focus-visible {
    outline: 2px solid var(--primary);
    outline-offset: 2px;
  }

  [data-theme="dark"] .svg-viewport-wrapper:focus-visible {
    outline-color: #34d399;
  }

  .scene-svg {
    width: 100%;
    min-width: 600px;
    height: auto;
    display: block;
  }

  @media (min-width: 641px) {
    .svg-viewport-wrapper {
      justify-content: center;
    }
    .scene-svg {
      min-width: auto;
    }
  }

  .scroll-cue {
    display: block;
    font-size: 0.8rem;
    color: var(--text-muted);
    text-align: center;
    margin-top: -0.5rem;
    margin-bottom: 1.5rem;
  }

  @media (min-width: 641px) {
    .scroll-cue {
      display: none;
    }
  }

  .svg-group {
    transition: opacity 0.4s ease, transform 0.4s ease;
  }

  .interactive-scene-container[data-phase="source"] .svg-source-group {
    opacity: 1;
    transform: scale(1.02);
    transform-origin: 100px 125px;
  }
  .interactive-scene-container[data-phase="source"] .svg-group:not(.svg-source-group) {
    opacity: 0.25;
  }

  .interactive-scene-container[data-phase="parse"] .svg-parse-group {
    opacity: 1;
    transform: scale(1.02);
    transform-origin: 250px 125px;
  }
  .interactive-scene-container[data-phase="parse"] .svg-group:not(.svg-parse-group) {
    opacity: 0.25;
  }

  .interactive-scene-container[data-phase="skeleton"] .svg-skeleton-group {
    opacity: 1;
    transform: scale(1.02);
    transform-origin: 400px 125px;
  }
  .interactive-scene-container[data-phase="skeleton"] .svg-group:not(.svg-skeleton-group) {
    opacity: 0.25;
  }

  .interactive-scene-container[data-phase="focus"] .svg-focus-group {
    opacity: 1;
    transform: scale(1.02);
    transform-origin: 550px 125px;
  }
  .interactive-scene-container[data-phase="focus"] .svg-group:not(.svg-focus-group) {
    opacity: 0.25;
  }

  .interactive-scene-container[data-phase="result"] .svg-result-group {
    opacity: 1;
    transform: scale(1.02);
    transform-origin: 700px 125px;
  }
  .interactive-scene-container[data-phase="result"] .svg-group:not(.svg-result-group) {
    opacity: 0.25;
  }

  .interactive-scene-container[data-phase="source"] #path-source-parse {
    stroke: var(--primary);
    stroke-dasharray: none;
  }
  .interactive-scene-container[data-phase="parse"] #path-parse-skeleton {
    stroke: var(--primary);
    stroke-dasharray: none;
  }
  .interactive-scene-container[data-phase="skeleton"] #path-skeleton-focus {
    stroke: var(--primary);
    stroke-dasharray: none;
  }
  .interactive-scene-container[data-phase="focus"] #path-focus-result {
    stroke: var(--primary);
    stroke-dasharray: none;
  }

  .playback-controls {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 1.5rem;
    margin: 1.5rem 0;
    flex-wrap: wrap;
  }

  .playback-controls button {
    background-color: var(--bg);
    border: 1px solid var(--border);
    color: var(--fg);
    padding: 0.5rem 1rem;
    border-radius: 6px;
    font-weight: 600;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    transition: all 0.2s ease;
  }

  .playback-controls button:hover, .playback-controls button:focus {
    border-color: var(--primary);
    background-color: var(--card-bg);
  }

  .timeline-seek-container {
    display: flex;
    align-items: center;
    gap: 1rem;
    flex: 1;
    min-width: 0;
  }

  .timeline-seek-container input[type="range"] {
    flex: 1;
    height: 6px;
    background: var(--border);
    border-radius: 3px;
    outline: none;
    accent-color: var(--primary);
    cursor: pointer;
    width: 100%;
    min-width: 0;
  }

  .time-display {
    font-family: var(--font-mono);
    font-size: 0.85rem;
    color: var(--text-muted);
    min-width: 100px;
    text-align: right;
  }

  .phase-selector-row {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
    flex-wrap: wrap;
    margin-top: 1rem;
  }

  .phase-btn {
    flex: 1;
    min-width: 120px;
    background-color: var(--bg);
    border: 1px solid var(--border);
    color: var(--text-muted);
    padding: 0.6rem;
    border-radius: 6px;
    font-weight: 500;
    font-size: 0.9rem;
    cursor: pointer;
    text-align: center;
    transition: all 0.2s ease;
  }

  .phase-btn:hover, .phase-btn:focus {
    border-color: var(--primary);
    color: var(--fg);
  }

  .phase-btn.active {
    background-color: #047857;
    color: #ffffff;
    border-color: #047857;
  }

  [data-theme="dark"] .phase-btn.active {
    background-color: #34d399;
    color: #0f172a;
    border-color: #34d399;
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    border: 0;
  }

  .playback-controls button:focus-visible,
  .phase-btn:focus-visible,
  .timeline-seek-container input[type="range"]:focus-visible {
    outline: 2px solid var(--primary);
    outline-offset: 2px;
  }

  [data-theme="dark"] .playback-controls button:focus-visible,
  [data-theme="dark"] .phase-btn:focus-visible,
  [data-theme="dark"] .timeline-seek-container input[type="range"]:focus-visible {
    outline-color: #34d399;
  }

  @media (max-width: 480px) {
    .interactive-scene-container {
      padding: 1rem;
    }
    .svg-viewport-wrapper {
      padding: 0.5rem;
    }
    .playback-controls {
      gap: 0.75rem;
      flex-direction: column;
      align-items: stretch;
    }
    .timeline-seek-container {
      width: 100%;
      min-width: 0;
      flex: none;
    }
    .phase-btn {
      min-width: 100px;
      font-size: 0.8rem;
      padding: 0.5rem;
    }
    .phase-selector-row {
      gap: 0.25rem;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .svg-group {
      transition: none !important;
      transform: none !important;
    }
  }
</style>

<section class="hero">
  <h1>Maximize Your AI Agent's Context Window</h1>
  <p>An MCP server that enables AI agents to read, navigate, and edit codebases through compact structural context while preserving source-level names.</p>
  <div class="cta-buttons">
    <a href="${getRelativePath('/docs/getting-started/')}" class="btn btn-primary">Get Started</a>
    <a href="${getRelativePath('/docs/')}" class="btn btn-secondary">Read Documentation</a>
    <a href="${getRelativePath('/demo/')}" class="btn btn-secondary">Try Live Concept Demo</a>
  </div>
</section>

<section id="sequence-section" class="sequence-section">
  <h2>From Source Tree to Compact MCP Results</h2>
  <p style="text-align: center; max-width: 600px; margin: -2rem auto 3rem auto; color: var(--text-muted);">
    Below is a progressive visual sequence demonstrating how Project Graph compiles structure contexts.
  </p>

  <ol class="sequence-grid">
    <li class="sequence-card">
      <div class="sequence-num">PHASE 1</div>
      <h3>Source Tree</h3>
      <p>Identify code files in your workspace, imports, and dependencies.</p>
    </li>
    <li class="sequence-card">
      <div class="sequence-num">PHASE 2</div>
      <h3>AST Parser</h3>
      <p>Parse files to produce structural facts like classes and functions.</p>
    </li>
    <li class="sequence-card">
      <div class="sequence-num">PHASE 3</div>
      <h3>Compact Skeleton</h3>
      <p>Create an AI-efficient structure substituting long names with short symbols.</p>
    </li>
    <li class="sequence-card">
      <div class="sequence-num">PHASE 4</div>
      <h3>Focus Zone</h3>
      <p>Isolate code changes in your git diff or target focus area.</p>
    </li>
    <li class="sequence-card">
      <div class="sequence-num">PHASE 5</div>
      <h3>MCP Result</h3>
      <p>Deliver optimized structured context straight to the AI agent.</p>
    </li>
  </ol>

  <div id="interactive-scene" class="interactive-scene-container" data-phase="source" tabindex="0">
    <div class="scene-status-pill">
      <span class="status-dot"></span>
      <span id="status-label" class="status-label">SOURCE TREE</span>
      <span class="status-separator">·</span>
      <span id="status-explanation" class="status-explanation">source files and changesets loaded</span>
    </div>

    <p id="caption-text" class="scene-caption-text">Identify code files in your workspace, including imports and dependency relations.</p>

    <div class="svg-viewport-wrapper" tabindex="0" role="region" aria-label="Timeline diagram" aria-describedby="timeline-scroll-cue">
      <svg id="project-graph-svg" viewBox="0 0 800 250" class="scene-svg" role="img" aria-labelledby="svg-title svg-desc">
        <title id="svg-title">Project Graph MCP Timeline Visualization</title>
        <desc id="svg-desc">An interactive diagram showing the phases: Source Tree, AST Parser, Compact Skeleton, Focus Zone, and MCP Result.</desc>

        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="var(--text-muted)"></path>
          </marker>
          <marker id="arrow-active" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="var(--primary)"></path>
          </marker>
        </defs>

        <g class="svg-connections" stroke="var(--border)" stroke-width="2" stroke-dasharray="4 4" fill="none">
          <path id="path-source-parse" d="M 160 125 L 205 125" marker-end="url(#arrow)"></path>
          <path id="path-parse-skeleton" d="M 300 125 L 345 125" marker-end="url(#arrow)"></path>
          <path id="path-skeleton-focus" d="M 450 125 L 495 125" marker-end="url(#arrow)"></path>
          <path id="path-focus-result" d="M 600 125 L 645 125" marker-end="url(#arrow)"></path>
        </g>

        <g class="svg-group svg-source-group">
          <rect x="75" y="70" width="50" height="35" rx="3" fill="var(--code-bg)" stroke="var(--fg)" stroke-width="2"></rect>
          <path d="M 75 75 L 95 75 L 100 80 L 125 80" fill="none" stroke="var(--fg)" stroke-width="2"></path>
          <rect x="65" y="145" width="22" height="30" rx="2" fill="var(--bg)" stroke="var(--text-muted)" stroke-width="1.5"></rect>
          <rect x="94" y="145" width="22" height="30" rx="2" fill="var(--bg)" stroke="var(--text-muted)" stroke-width="1.5"></rect>
          <rect x="123" y="145" width="22" height="30" rx="2" fill="var(--bg)" stroke="var(--text-muted)" stroke-width="1.5"></rect>
          <path d="M 100 105 L 100 125 M 76 125 L 134 125 M 76 125 L 76 145 M 100 125 L 100 145 M 134 125 L 134 145" fill="none" stroke="var(--border)" stroke-width="1.5"></path>
          <text x="100" y="195" text-anchor="middle" font-size="12" fill="var(--fg)" font-weight="600">Workspace</text>
        </g>

        <g class="svg-group svg-parse-group">
          <circle cx="250" cy="75" r="14" fill="var(--code-bg)" stroke="var(--fg)" stroke-width="2"></circle>
          <circle cx="220" cy="125" r="10" fill="var(--bg)" stroke="var(--text-muted)" stroke-width="1.5"></circle>
          <circle cx="280" cy="125" r="10" fill="var(--bg)" stroke="var(--text-muted)" stroke-width="1.5"></circle>
          <circle cx="280" cy="165" r="8" fill="var(--bg)" stroke="var(--text-muted)" stroke-width="1.5"></circle>
          <line x1="250" y1="89" x2="220" y2="115" stroke="var(--border)" stroke-width="1.5"></line>
          <line x1="250" y1="89" x2="280" y2="115" stroke="var(--border)" stroke-width="1.5"></line>
          <line x1="280" y1="135" x2="280" y2="157" stroke="var(--border)" stroke-width="1.5"></line>
          <text x="250" y="195" text-anchor="middle" font-size="12" fill="var(--fg)" font-weight="600">AST Tree</text>
        </g>

        <g class="svg-group svg-skeleton-group">
          <circle cx="380" cy="75" r="12" fill="var(--code-bg)" stroke="var(--fg)" stroke-width="2"></circle>
          <text x="380" y="79" text-anchor="middle" font-size="10" font-family="monospace" fill="var(--fg)" font-weight="bold">P</text>

          <circle cx="420" cy="85" r="12" fill="var(--code-bg)" stroke="var(--fg)" stroke-width="2"></circle>
          <text x="420" y="89" text-anchor="middle" font-size="10" font-family="monospace" fill="var(--fg)" font-weight="bold">W</text>

          <circle cx="370" cy="140" r="12" fill="var(--code-bg)" stroke="var(--fg)" stroke-width="2"></circle>
          <text x="370" y="144" text-anchor="middle" font-size="10" font-family="monospace" fill="var(--fg)" font-weight="bold">M</text>

          <circle cx="430" cy="145" r="12" fill="var(--code-bg)" stroke="var(--fg)" stroke-width="2"></circle>
          <text x="430" y="149" text-anchor="middle" font-size="10" font-family="monospace" fill="var(--fg)" font-weight="bold">U</text>

          <line x1="380" y1="87" x2="370" y2="128" stroke="var(--border)" stroke-width="1.5"></line>
          <line x1="420" y1="97" x2="430" y2="133" stroke="var(--border)" stroke-width="1.5"></line>
          <line x1="392" y1="77" x2="408" y2="83" stroke="var(--border)" stroke-width="1.5"></line>
          <line x1="382" y1="140" x2="418" y2="145" stroke="var(--border)" stroke-width="1.5" stroke-dasharray="2 2"></line>
          <text x="400" y="195" text-anchor="middle" font-size="12" fill="var(--fg)" font-weight="600">Skeleton Graph</text>
        </g>

        <g class="svg-group svg-focus-group">
          <rect x="510" y="55" width="80" height="90" rx="6" fill="rgba(5, 150, 105, 0.08)" stroke="var(--primary)" stroke-width="1.5" stroke-dasharray="3 3"></rect>

          <circle cx="535" cy="75" r="12" fill="var(--code-bg)" stroke="var(--primary)" stroke-width="2.5"></circle>
          <text x="535" y="79" text-anchor="middle" font-size="10" font-family="monospace" fill="var(--primary)" font-weight="bold">P</text>

          <circle cx="570" cy="85" r="12" fill="var(--code-bg)" stroke="var(--primary)" stroke-width="2.5"></circle>
          <text x="570" y="89" text-anchor="middle" font-size="10" font-family="monospace" fill="var(--primary)" font-weight="bold">W</text>

          <circle cx="525" cy="140" r="12" fill="var(--code-bg)" stroke="var(--fg)" stroke-width="1.5"></circle>
          <text x="525" y="144" text-anchor="middle" font-size="10" font-family="monospace" fill="var(--fg)">M</text>

          <circle cx="580" cy="145" r="12" fill="var(--code-bg)" stroke="var(--fg)" stroke-width="1.5"></circle>
          <text x="580" y="149" text-anchor="middle" font-size="10" font-family="monospace" fill="var(--fg)">U</text>

          <line x1="535" y1="87" x2="525" y2="128" stroke="var(--border)" stroke-width="1.5"></line>
          <line x1="570" y1="97" x2="580" y2="133" stroke="var(--border)" stroke-width="1.5"></line>
          <line x1="547" y1="77" x2="558" y2="83" stroke="var(--primary)" stroke-width="2"></line>
          <text x="550" y="195" text-anchor="middle" font-size="12" fill="var(--fg)" font-weight="600">Focus Zone</text>

          <rect x="555" y="43" width="38" height="15" rx="3" fill="var(--primary)" stroke="none"></rect>
          <text x="574" y="54" text-anchor="middle" font-size="8" fill="white" font-weight="bold">git diff</text>
        </g>

        <g class="svg-group svg-result-group">
          <rect x="655" y="55" width="90" height="110" rx="6" fill="var(--code-bg)" stroke="var(--fg)" stroke-width="2"></rect>
          <circle cx="667" cy="65" r="3" fill="#ef4444"></circle>
          <circle cx="675" cy="65" r="3" fill="#eab308"></circle>
          <circle cx="683" cy="65" r="3" fill="#22c55e"></circle>

          <rect x="665" y="80" width="70" height="6" rx="1" fill="var(--primary)" opacity="0.8"></rect>
          <rect x="665" y="93" width="55" height="6" rx="1" fill="var(--text-muted)" opacity="0.7"></rect>
          <rect x="665" y="106" width="60" height="6" rx="1" fill="var(--text-muted)" opacity="0.7"></rect>
          <rect x="665" y="119" width="40" height="6" rx="1" fill="var(--primary)" opacity="0.8"></rect>
          <rect x="665" y="132" width="50" height="6" rx="1" fill="var(--text-muted)" opacity="0.7"></rect>

          <text x="700" y="195" text-anchor="middle" font-size="12" fill="var(--fg)" font-weight="600">MCP Result</text>
        </g>

        <circle id="svg-packet" cx="100" cy="125" r="6" fill="var(--primary)" filter="drop-shadow(0px 0px 4px var(--primary))" opacity="0"></circle>
      </svg>
    </div>
    <div id="timeline-scroll-cue" class="scroll-cue">↔ Scroll horizontally to view full diagram</div>

    <div class="playback-controls" role="group" aria-label="Playback controls">
      <button id="btn-play-pause" type="button" aria-label="Pause animation">
        <svg class="control-icon" viewBox="0 0 24 24" aria-hidden="true" width="18" height="18" fill="currentColor">
          <path id="play-pause-icon" d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"></path>
        </svg>
        <span id="txt-play-pause">Pause</span>
      </button>

      <button id="btn-replay" type="button" aria-label="Replay animation">
        <svg class="control-icon" viewBox="0 0 24 24" aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z" fill="currentColor" stroke="none"></path>
        </svg>
        <span>Replay</span>
      </button>

      <div class="timeline-seek-container">
        <label for="timeline-seek" class="sr-only">Seek time</label>
        <input id="timeline-seek" type="range" min="0" max="10000" step="10" value="0" aria-label="Timeline slider">
        <span id="time-display" class="time-display">0.00s / 10.00s</span>
      </div>
    </div>

    <div class="phase-selector-row" role="group" aria-label="Select animation phase">
      <button class="phase-btn" type="button" data-phase="source" data-seek-time="0" aria-label="Phase 1: Source Tree">Source Tree</button>
      <button class="phase-btn" type="button" data-phase="parse" data-seek-time="2000" aria-label="Phase 2: AST Parser">AST Parser</button>
      <button class="phase-btn" type="button" data-phase="skeleton" data-seek-time="4000" aria-label="Phase 3: Compact Skeleton">Compact Skeleton</button>
      <button class="phase-btn" type="button" data-phase="focus" data-seek-time="6000" aria-label="Phase 4: Focus Zone">Focus Zone</button>
      <button class="phase-btn" type="button" data-phase="result" data-seek-time="8000" aria-label="Phase 5: MCP Result">MCP Result</button>
    </div>
  </div>

  <div id="aria-live-status" class="sr-only" role="status" aria-live="polite"></div>

  <script type="module">
    ${timelineModelContent}
    ${animationClientContent}
    initializeAnimation();
  </script>
</section>

<section style="padding: 3rem 0; border-top: 1px solid var(--border);">
  <h2 style="text-align: center; margin-bottom: 2rem;">Core Capabilities</h2>
  <div class="features-grid">
    <div class="feature-box">
      <h3>AST Skeletons</h3>
      <p>Compact structural maps provide file profiles and legends for exported symbols.</p>
    </div>
    <div class="feature-box">
      <h3>Compact Mode</h3>
      <p>Keep source-level names while delivering compact structural context and reversible edits.</p>
    </div>
    <div class="feature-box">
      <h3>Multi-Language Support</h3>
      <p>Parse JavaScript ASTs through Acorn and use custom adapters for TypeScript, Python, and Go.</p>
    </div>
    <div class="feature-box">
      <h3>Custom Rules Analysis</h3>
      <p>Run project-specific style and pattern checks selected from package dependencies.</p>
    </div>
  </div>
</section>
`;

export default renderPage({
  title: 'Maximize AI Context with Compact Code Analysis',
  description: 'An MCP server that gives AI agents compact structural context for reading, navigating, and editing codebases.',
  content,
  activeNav: 'home',
  route: '/'
});
