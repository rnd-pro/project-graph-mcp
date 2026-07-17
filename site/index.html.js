import { renderPage } from './layout.js';
import { getRelativePath } from './utils.js';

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
    font-weight: 600;
    text-decoration: none;
    transition: all 0.2s ease;
  }

  .btn-primary {
    background-color: var(--primary);
    color: white;
  }
  .btn-primary:hover, .btn-primary:focus {
    background-color: var(--primary-hover);
    color: white;
    text-decoration: none;
  }

  .btn-secondary {
    border: 1px solid var(--border);
    color: var(--fg);
  }
  .btn-secondary:hover, .btn-secondary:focus {
    background-color: var(--card-bg);
    text-decoration: none;
  }

  /* Sequence Section */
  .sequence-section {
    padding: 4rem 0;
    border-top: 1px solid var(--border);
  }

  .sequence-section h2 {
    text-align: center;
    font-size: 2rem;
    margin-bottom: 3rem;
  }

  .sequence-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 2rem;
    margin-top: 2rem;
    list-style: none;
  }

  .sequence-card {
    background-color: var(--card-bg);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 1.5rem;
    position: relative;
    /* Default static state */
    opacity: 1;
    transform: none;
  }

  /* Bounded sequence animation only when JS adds motion-ready */
  @media (prefers-reduced-motion: no-preference) {
    .motion-ready .sequence-card {
      opacity: 0;
      transform: translateY(20px);
      animation: slide-up 0.6s ease-out forwards;
    }
    .motion-ready .sequence-card:nth-child(1) { animation-delay: 0.1s; }
    .motion-ready .sequence-card:nth-child(2) { animation-delay: 0.4s; }
    .motion-ready .sequence-card:nth-child(3) { animation-delay: 0.7s; }
    .motion-ready .sequence-card:nth-child(4) { animation-delay: 1.0s; }
    .motion-ready .sequence-card:nth-child(5) { animation-delay: 1.3s; }

    @keyframes slide-up {
      to { opacity: 1; transform: translateY(0); }
    }
  }

  .step-number {
    position: absolute;
    top: -15px;
    left: 20px;
    background-color: var(--primary);
    color: white;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: bold;
    font-size: 0.9rem;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  }

  .sequence-card h3 {
    margin-top: 0.5rem;
    font-size: 1.25rem;
    margin-bottom: 0.75rem;
  }

  .sequence-card p {
    font-size: 0.95rem;
    color: var(--text-muted);
    margin-bottom: 1rem;
  }

  .code-visual {
    background-color: var(--bg);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 0.75rem;
    font-family: var(--font-mono);
    font-size: 0.8rem;
    overflow-x: auto;
    max-height: 150px;
  }

  /* Features section */
  .features-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
    gap: 1.5rem;
    padding: 3rem 0;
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

<section class="sequence-section">
  <h2>From Source Tree to Compact MCP Results</h2>
  <p style="text-align: center; max-width: 600px; margin: -2rem auto 3rem auto; color: var(--text-muted);">
    Here is how <code>project-graph-mcp</code> digests your source files into a highly compressed, AI-navigable project graph.
  </p>

  <ol class="sequence-grid">
    <li class="sequence-card">
      <span class="step-number" aria-hidden="true">1</span>
      <h3>Source Tree</h3>
      <p>Your original workspace containing large, commented, and highly indented source code files.</p>
      <div class="code-visual">
        <span style="color: var(--text-muted);">// Original parser.js</span><br>
        <span style="color: #059669;">export function</span> parseFile(code) {<br>
        &nbsp;&nbsp;<span style="color: var(--text-muted);">// Parse AST using Acorn</span><br>
        &nbsp;&nbsp;<span style="color: #059669;">return</span> walkAST(code);<br>
        }
      </div>
    </li>

    <li class="sequence-card">
      <span class="step-number" aria-hidden="true">2</span>
      <h3>AST Parser</h3>
      <p>The parser (utilizing Acorn) runs language-specific routes to map code structures, classes, and calls.</p>
      <div class="code-visual">
        <span style="color: #6366f1;">{</span><br>
        &nbsp;&nbsp;type: <span style="color: #d97706;">"FunctionDeclaration"</span>,<br>
        &nbsp;&nbsp;id: { name: <span style="color: #d97706;">"parseFile"</span> },<br>
        &nbsp;&nbsp;params: [<span style="color: #d97706;">"code"</span>]<br>
        <span style="color: #6366f1;">}</span>
      </div>
    </li>

    <li class="sequence-card">
      <span class="step-number" aria-hidden="true">3</span>
      <h3>Compact Skeleton</h3>
      <p>Creates a compact structural project graph containing file lists, legends, and symbol aliases.</p>
      <div class="code-visual">
        <span style="color: #6366f1;">{</span><br>
        &nbsp;&nbsp;legend: { <span style="color: #d97706;">"P"</span>: <span style="color: #d97706;">"parseFile"</span> },<br>
        &nbsp;&nbsp;nodes: { <span style="color: #d97706;">"P"</span>: { file: <span style="color: #d97706;">"parser.js"</span> } }<br>
        <span style="color: #6366f1;">}</span>
      </div>
    </li>

    <li class="sequence-card">
      <span class="step-number" aria-hidden="true">4</span>
      <h3>Focus Zone</h3>
      <p>Auto-detects recent workspace changes (using git diff) or accepts explicit targets to expand the context on-demand.</p>
      <div class="code-visual">
        <span style="color: var(--text-muted);">// Focus Area expanded</span><br>
        <span style="color: #059669;">import</span> { walkAST } <span style="color: #059669;">from</span> <span style="color: #d97706;">"./walk.js"</span>;<br>
        <span style="color: #059669;">export function</span> parseFile(c) { ... }
      </div>
    </li>

    <li class="sequence-card">
      <span class="step-number" aria-hidden="true">5</span>
      <h3>MCP Analysis Result</h3>
      <p>Delivers precise, structured context, dead code, complexity, or navigation replies directly to the AI agent.</p>
      <div class="code-visual">
        <span style="color: #6366f1;">[</span><br>
        &nbsp;&nbsp;{<br>
        &nbsp;&nbsp;&nbsp;&nbsp;tool: <span style="color: #d97706;">"get_focus_zone"</span>,<br>
        &nbsp;&nbsp;&nbsp;&nbsp;status: <span style="color: #d97706;">"success"</span><br>
        &nbsp;&nbsp;}<br>
        <span style="color: #6366f1;">]</span>
      </div>
    </li>
  </ol>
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
      <p>Enforce flat, minified script transfers while keeping all original naming context. Restores back bidirectional edits cleanly.</p>
    </div>
    <div class="feature-box">
      <h3>Multi-Language Support</h3>
      <p>Parses JS AST natively via Acorn, plus custom regex-based parser adapters for TypeScript, Python, and Go.</p>
    </div>
    <div class="feature-box">
      <h3>Custom Rules Analysis</h3>
      <p>Perform custom style and pattern analysis validations using rules sets that load according to package dependencies.</p>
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
