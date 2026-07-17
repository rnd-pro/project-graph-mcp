import { md } from 'jsda-kit/node/md.js';
import { renderDocsPage } from '../layout.js';

const archHtml = await md('./ARCHITECTURE.md');

export default renderDocsPage({
  title: 'Architecture & Directory Structure',
  description: 'Understand the internal architecture and codebase layout of project-graph-mcp.',
  content: archHtml,
  activeSubNav: 'architecture',
  route: '/docs/architecture/'
});
