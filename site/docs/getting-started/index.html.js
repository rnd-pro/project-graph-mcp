import { md } from 'jsda-kit/node/md.js';
import { renderDocsPage } from '../layout.js';

const configHtml = await md('./CONFIGURATION.md');

export default renderDocsPage({
  title: 'Getting Started & Configuration',
  description: 'How to install and set up project-graph-mcp across different IDEs and configurations.',
  content: configHtml,
  activeSubNav: 'getting-started',
  route: '/docs/getting-started/'
});
