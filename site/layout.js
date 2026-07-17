import { getRelativePath } from './utils.js';
import { PRIMARY_NAV_ROUTES } from './manifest.js';

const themeInitScript = `
  (function() {
    const theme = localStorage.getItem('theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', theme);
  })();
`;

const themeToggleScript = `
  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.querySelector('.theme-toggle');
    if (toggle) {
      const updateButton = (theme) => {
        toggle.innerHTML = theme === 'dark' ? '☀️ Light' : '🌙 Dark';
      };
      const currentTheme = document.documentElement.getAttribute('data-theme');
      updateButton(currentTheme);
      toggle.addEventListener('click', () => {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        updateButton(newTheme);
      });
    }
  });
`;

export function renderPage({ title, description, content, activeNav = '', route = '/' }) {
  const relativePath = (p) => getRelativePath(p);
  const canonicalBase = process.env.BASE_URL || 'https://rnd-pro.github.io/project-graph-mcp';
  const cleanBase = canonicalBase.replace(/\/$/, '');
  const canonicalUrl = cleanBase + (route === '/' ? '/' : route);
  const primaryNavigation = PRIMARY_NAV_ROUTES.map(({ path, primaryNav }) => {
    const active = primaryNav.key === activeNav;
    return `<li><a href="${relativePath(path)}" class="${active ? 'active' : ''}" ${active ? 'aria-current="page"' : ''}>${primaryNav.label}</a></li>`;
  }).join('');

  return `<!doctype html>
<html lang="en" data-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} | Project Graph MCP</title>
  <meta name="description" content="${description || 'Project Graph MCP - Compact navigable project graph server for AI agents.'}">

  <!-- Canonical & Open Graph -->
  <link rel="canonical" href="${canonicalUrl}">
  <meta property="og:url" content="${canonicalUrl}">
  <meta property="og:title" content="${title} | Project Graph MCP">
  <meta property="og:description" content="${description || 'Project Graph MCP - Compact navigable project graph server for AI agents.'}">
  <meta property="og:type" content="website">

  <script>${themeInitScript}</script>

  <style>
    /* Reset & CSS Variables */
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    :root {
      --font-sans: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;

      --bg: #ffffff;
      --fg: #1f2937;
      --primary: #059669; /* Emerald/Green */
      --primary-hover: #047857;
      --card-bg: #f9fafb;
      --border: #e5e7eb;
      --text-muted: #6b7280;
      --code-bg: #f3f4f6;
      --header-bg: rgba(255, 255, 255, 0.85);
      --nav-active: #059669;
      --heading-color: #111827;
      --shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06);
    }

    [data-theme="dark"] {
      --bg: #0f172a; /* Slate 900 */
      --fg: #cbd5e1; /* Slate 300 */
      --card-bg: #1e293b; /* Slate 800 */
      --border: #334155; /* Slate 700 */
      --text-muted: #94a3b8; /* Slate 400 */
      --code-bg: #1e293b;
      --header-bg: rgba(15, 23, 42, 0.85);
      --heading-color: #f8fafc;
    }

    body {
      font-family: var(--font-sans);
      background-color: var(--bg);
      color: var(--fg);
      line-height: 1.6;
      display: flex;
      flex-direction: column;
      min-height: 100vh;
      overflow-x: hidden;
    }

    /* Skip to content */
    .skip-link {
      position: absolute;
      top: -100px;
      left: 0;
      background: var(--primary);
      color: white;
      padding: 0.75rem 1.5rem;
      z-index: 100;
      text-decoration: none;
      font-weight: bold;
      border-radius: 0 0 0.375rem 0;
      transition: top 0.2s ease;
    }
    .skip-link:focus {
      top: 0;
    }

    /* Header & Navigation */
    header {
      position: sticky;
      top: 0;
      background-color: var(--header-bg);
      backdrop-filter: blur(8px);
      border-bottom: 1px solid var(--border);
      z-index: 50;
    }

    .header-container {
      max-width: 1200px;
      margin: 0 auto;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 1rem;
      width: 100%;
    }

    .logo {
      font-size: 1.25rem;
      font-weight: bold;
      color: var(--heading-color);
      text-decoration: none;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .logo-dot {
      width: 10px;
      height: 10px;
      background-color: var(--primary);
      border-radius: 50%;
    }

    nav ul {
      display: flex;
      list-style: none;
      gap: 1.25rem;
      align-items: center;
    }

    nav a {
      color: var(--fg);
      text-decoration: none;
      font-weight: 500;
      font-size: 0.95rem;
      padding: 0.25rem 0.5rem;
      border-radius: 0.25rem;
      transition: color 0.2s, background-color 0.2s;
    }

    nav a:hover, nav a:focus {
      color: var(--primary);
      background-color: var(--card-bg);
    }

    nav a.active {
      color: var(--primary);
      font-weight: 600;
    }

    .theme-toggle {
      background: none;
      border: 1px solid var(--border);
      color: var(--fg);
      padding: 0.4rem 0.8rem;
      border-radius: 0.375rem;
      cursor: pointer;
      font-size: 0.85rem;
      font-weight: 500;
      transition: background-color 0.2s, border-color 0.2s;
    }

    .theme-toggle:hover, .theme-toggle:focus {
      background-color: var(--card-bg);
      border-color: var(--primary);
    }

    /* Layout Main */
    main {
      flex: 1;
      width: 100%;
      max-width: 1200px;
      margin: 0 auto;
      padding: 2rem 1rem;
    }

    /* Document elements */
    h1, h2, h3, h4, h5, h6 {
      color: var(--heading-color);
      margin-top: 1.5rem;
      margin-bottom: 1rem;
      font-weight: 700;
      line-height: 1.25;
    }

    p {
      margin-bottom: 1rem;
    }

    a {
      color: var(--primary);
      text-decoration: none;
      transition: color 0.2s;
    }
    a:hover {
      color: var(--primary-hover);
      text-decoration: underline;
    }

    /* Code styling */
    code {
      font-family: var(--font-mono);
      font-size: 0.9em;
      background-color: var(--code-bg);
      padding: 0.2em 0.4em;
      border-radius: 3px;
      color: var(--heading-color);
    }

    pre {
      background-color: var(--code-bg);
      padding: 1.25rem;
      border-radius: 6px;
      overflow-x: auto;
      margin: 1.5rem 0;
      border: 1px solid var(--border);
    }

    pre code {
      background: none;
      padding: 0;
      color: inherit;
    }

    /* Keyboard Focus Ring */
    *:focus-visible {
      outline: 2px solid var(--primary);
      outline-offset: 2px;
    }

    /* Footer */
    footer {
      background-color: var(--card-bg);
      border-top: 1px solid var(--border);
      padding: 2rem 1rem;
      width: 100%;
    }

    .footer-container {
      max-width: 1200px;
      margin: 0 auto;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 1rem;
      font-size: 0.875rem;
      color: var(--text-muted);
      width: 100%;
    }

    .footer-links {
      display: flex;
      gap: 1rem;
    }

    .footer-links a {
      color: var(--text-muted);
      text-decoration: none;
    }

    .footer-links a:hover {
      color: var(--primary);
      text-decoration: underline;
    }

    /* Reduced Motion */
    @media (prefers-reduced-motion: reduce) {
      * {
        animation: none !important;
        transition: none !important;
        scroll-behavior: auto !important;
      }
    }

    /* Responsive details */
    @media (max-width: 640px) {
      .header-container {
        flex-direction: column;
        gap: 1rem;
        align-items: stretch;
      }
      nav ul {
        justify-content: space-between;
        width: 100%;
      }
      .footer-container {
        flex-direction: column;
        align-items: center;
        text-align: center;
      }
    }
  </style>
</head>
<body>
  <a href="#main-content" class="skip-link">Skip to main content</a>

  <header>
    <div class="header-container">
      <a href="${relativePath('/')}" class="logo" aria-label="project-graph-mcp home">
        <span class="logo-dot"></span>
        project-graph-mcp
      </a>
      <nav aria-label="Main Navigation">
        <ul>
          ${primaryNavigation}
          <li>
            <button class="theme-toggle" aria-label="Toggle light/dark theme">
              🌙 Dark
            </button>
          </li>
        </ul>
      </nav>
    </div>
  </header>

  <main id="main-content">
    ${content}
  </main>

  <footer>
    <div class="footer-container">
      <div>
        &copy; 2026 RND-PRO. Open source MIT License.
      </div>
      <div class="footer-links">
        <a href="https://github.com/rnd-pro/project-graph-mcp" target="_blank" rel="noopener noreferrer">GitHub</a>
        <a href="${relativePath('/sitemap.xml')}">Sitemap</a>
        <a href="${relativePath('/robots.txt')}">Robots</a>
        <a href="${relativePath('/llms.txt')}">LLMs</a>
      </div>
    </div>
  </footer>

  <script>
    ${themeToggleScript}
    document.addEventListener('DOMContentLoaded', () => {
      document.body.classList.add('motion-ready');
    });
  </script>
</body>
</html>`;
}
