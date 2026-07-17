import { md } from 'jsda-kit/node/md.js';
import { renderDocsPage } from './layout.js';
import { getRelativePath } from '../utils.js';

let readmeHtml = await md('./README.md');

const linkMap = {
  'CONFIGURATION.md': '/docs/getting-started/',
  'GUIDE.md': '/docs/guide/',
  'ARCHITECTURE.md': '/docs/architecture/',
  'docs/examples/AGENT_ROLE.md': 'https://github.com/rnd-pro/project-graph-mcp/blob/main/docs/examples/AGENT_ROLE.md'
};

for (const [mdPath, siteRoute] of Object.entries(linkMap)) {
  const resolvedHref = siteRoute.startsWith('http') ? siteRoute : getRelativePath(siteRoute);
  readmeHtml = readmeHtml.replace(new RegExp(`href=["']${mdPath}["']`, 'g'), `href="${resolvedHref}"`);
}

export default renderDocsPage({
  title: 'Overview',
  description: 'Project Graph MCP - Compact navigable project graph server for AI agents.',
  content: readmeHtml,
  activeSubNav: 'overview',
  route: '/docs/'
});
