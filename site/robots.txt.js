const canonicalBase = process.env.BASE_URL || 'https://rnd-pro.github.io/project-graph-mcp';
const cleanBase = canonicalBase.replace(/\/$/, '');

export default `User-agent: *
Allow: /

Sitemap: ${cleanBase}/sitemap.xml
`;
