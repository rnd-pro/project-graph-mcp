import { ROUTES } from './manifest.js';

const canonicalBase = process.env.BASE_URL || 'https://rnd-pro.github.io/project-graph-mcp';
const cleanBase = canonicalBase.replace(/\/$/, '');

const urlTags = ROUTES.map(({ path: route }) => {
  const url = cleanBase + (route === '/' ? '/' : route);
  return `  <url>
    <loc>${url}</loc>
    <lastmod>${new Date().toISOString().split('T')[0]}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${route === '/' ? '1.0' : '0.8'}</priority>
  </url>`;
}).join('\n');

export default `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlTags}
</urlset>
`;
