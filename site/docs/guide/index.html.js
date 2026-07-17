import { md } from 'jsda-kit/node/md.js';
import { renderDocsPage } from '../layout.js';

const guideHtml = await md('./GUIDE.md');

export default renderDocsPage({
  title: 'Usage Guide',
  description: 'Comprehensive usage guide with all tools.',
  content: guideHtml,
  activeSubNav: 'guide',
  route: '/docs/guide/'
});
