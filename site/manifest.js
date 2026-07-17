export const ROUTES = [
  { path: '/', title: 'Home', type: 'page', primaryNav: { key: 'home', label: 'Home' } },
  {
    path: '/docs/',
    title: 'Overview',
    type: 'doc',
    primaryNav: { key: 'docs', label: 'Docs' },
    docsNav: { key: 'overview', label: 'Overview' }
  },
  {
    path: '/docs/getting-started/',
    title: 'Getting Started',
    type: 'doc',
    docsNav: { key: 'getting-started', label: 'Getting Started' }
  },
  {
    path: '/docs/guide/',
    title: 'Usage Guide',
    type: 'doc',
    docsNav: { key: 'guide', label: 'Usage Guide' }
  },
  {
    path: '/docs/tools/',
    title: 'MCP Tools Catalog',
    type: 'doc',
    docsNav: { key: 'tools', label: 'MCP Tools Catalog' }
  },
  {
    path: '/docs/architecture/',
    title: 'Architecture',
    type: 'doc',
    docsNav: { key: 'architecture', label: 'Architecture' }
  },
  {
    path: '/demo/',
    title: 'Concept Demo',
    type: 'page',
    primaryNav: { key: 'demo', label: 'Demo' }
  }
];

export const PRIMARY_NAV_ROUTES = ROUTES.filter(({ primaryNav }) => primaryNav);
export const DOCS_NAV_ROUTES = ROUTES.filter(({ docsNav }) => docsNav);
