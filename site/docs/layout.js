import { renderPage } from '../layout.js';
import { getRelativePath } from '../utils.js';
import { DOCS_NAV_ROUTES } from '../manifest.js';

export function renderDocsPage({ title, description, content, activeSubNav = '', route = '/docs/' }) {
  const relativePath = (p) => getRelativePath(p);
  const docsNavigation = DOCS_NAV_ROUTES.map(({ path, docsNav }) => {
    const active = docsNav.key === activeSubNav;
    return `<li><a href="${relativePath(path)}" class="${active ? 'active' : ''}" ${active ? 'aria-current="page"' : ''}>${docsNav.label}</a></li>`;
  }).join('');

  const sidebar = `
    <aside class="docs-sidebar" aria-label="Documentation Navigation">
      <nav>
        <ul>
          ${docsNavigation}
        </ul>
      </nav>
    </aside>
  `;

  const pageContent = `
    <style>
      .docs-layout {
        display: flex;
        gap: 2rem;
      }

      .docs-sidebar {
        width: 250px;
        flex-shrink: 0;
        border-right: 1px solid var(--border);
        padding-right: 1.5rem;
      }

      .docs-sidebar ul {
        list-style: none;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
      }

      .docs-sidebar a {
        display: block;
        padding: 0.5rem 0.75rem;
        color: var(--fg);
        text-decoration: none;
        border-radius: 0.375rem;
        font-weight: 500;
        transition: all 0.2s ease;
      }

      .docs-sidebar a:hover, .docs-sidebar a:focus {
        background-color: var(--card-bg);
        color: var(--primary);
      }

      .docs-sidebar a.active {
        background-color: var(--card-bg);
        color: var(--primary);
        font-weight: bold;
      }

      .docs-content {
        flex: 1;
        min-width: 0;
      }

      /* Doc formatting */
      .docs-content h1 {
        margin-top: 0;
        font-size: 2.25rem;
        border-bottom: 1px solid var(--border);
        padding-bottom: 0.5rem;
      }

      .docs-content h2 {
        font-size: 1.5rem;
        border-bottom: 1px solid var(--border);
        padding-bottom: 0.3rem;
        margin-top: 2rem;
      }

      .docs-content h3 {
        font-size: 1.2rem;
        margin-top: 1.5rem;
      }

      .docs-content ul, .docs-content ol {
        margin-bottom: 1rem;
        padding-left: 1.5rem;
      }

      .docs-content li {
        margin-bottom: 0.25rem;
      }

      .docs-content table {
        width: 100%;
        border-collapse: collapse;
        margin: 1.5rem 0;
        font-size: 0.95rem;
      }

      .docs-content th, .docs-content td {
        border: 1px solid var(--border);
        padding: 0.75rem;
        text-align: left;
      }

      .docs-content th {
        background-color: var(--card-bg);
        font-weight: 600;
      }

      @media (max-width: 768px) {
        .docs-layout {
          flex-direction: column;
        }

        .docs-sidebar {
          width: 100%;
          border-right: none;
          border-bottom: 1px solid var(--border);
          padding-right: 0;
          padding-bottom: 1rem;
        }

        .docs-sidebar ul {
          flex-direction: row;
          flex-wrap: wrap;
          gap: 0.5rem;
        }

        .docs-sidebar a {
          padding: 0.25rem 0.5rem;
        }
      }
    </style>

    <div class="docs-layout">
      ${sidebar}
      <article class="docs-content">
        ${content}
      </article>
    </div>
  `;

  return renderPage({
    title,
    description,
    content: pageContent,
    activeNav: 'docs',
    route
  });
}
