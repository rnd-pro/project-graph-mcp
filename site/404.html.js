import { renderPage } from './layout.js';
import { getRelativePath } from './utils.js';

const content = `
<div style="text-align: center; padding: 4rem 1rem;">
  <h1 style="font-size: 4rem; color: var(--primary); margin-bottom: 1rem;">404</h1>
  <p style="font-size: 1.5rem; margin-bottom: 2rem;">Page Not Found</p>
  <p style="color: var(--text-muted); margin-bottom: 2rem;">The page you are looking for might have been removed, had its name changed, or is temporarily unavailable.</p>
  <a href="${getRelativePath('/')}" class="btn btn-primary" style="display: inline-block; padding: 0.75rem 1.5rem; border-radius: 0.375rem; font-weight: 600; text-decoration: none; background-color: var(--primary); color: white;">Back to Home</a>
</div>
`;

export default renderPage({
  title: 'Page Not Found',
  description: 'The requested page was not found.',
  content,
  activeNav: '',
  route: '/404.html'
});
