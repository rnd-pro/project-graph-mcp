import { TOOLS } from '../../../src/mcp/tool-defs.js';
import { renderDocsPage } from '../layout.js';

let content = `
<h1>MCP Tools Catalog</h1>
<p>Below is the complete list of <strong>${TOOLS.length} MCP tools</strong> generated dynamically from the live tool definitions in the codebase at build time.</p>
`;

for (const tool of TOOLS) {
  const schema = tool.inputSchema || {};
  const props = schema.properties || {};
  const required = schema.required || [];

  content += `
  <section class="tool-definition-card" style="border: 1px solid var(--border); border-radius: 6px; padding: 1.5rem; margin-top: 1.5rem; background-color: var(--card-bg);" aria-labelledby="tool-${tool.name}">
    <h2 id="tool-${tool.name}" style="margin-top: 0; font-size: 1.4rem; color: var(--primary); display: flex; align-items: center; justify-content: space-between;">
      <code>${tool.name}</code>
    </h2>
    <p style="white-space: pre-wrap; font-size: 0.95rem; margin-bottom: 1rem; color: var(--fg);">${tool.description}</p>

    <h3 style="font-size: 1rem; margin-bottom: 0.5rem; color: var(--heading-color);">Input Parameters</h3>
  `;

  if (Object.keys(props).length === 0) {
    content += `<p style="font-style: italic; color: var(--text-muted); font-size: 0.9rem;">No parameters required.</p>`;
  } else {
    content += `
    <div style="overflow-x: auto;">
      <table style="width: 100%; border-collapse: collapse; margin-top: 0.5rem; font-size: 0.9rem;">
        <thead>
          <tr style="background-color: var(--bg);">
            <th style="border: 1px solid var(--border); padding: 0.5rem;">Parameter</th>
            <th style="border: 1px solid var(--border); padding: 0.5rem;">Type</th>
            <th style="border: 1px solid var(--border); padding: 0.5rem;">Required</th>
            <th style="border: 1px solid var(--border); padding: 0.5rem;">Description</th>
          </tr>
        </thead>
        <tbody>
    `;

    for (const [propName, propDetails] of Object.entries(props)) {
      const isReq = required.includes(propName) ? '<strong>Yes</strong>' : 'No';
      const typeStr = propDetails.type || 'any';
      const descStr = propDetails.description || '';

      content += `
        <tr>
          <td style="border: 1px solid var(--border); padding: 0.5rem;"><code>${propName}</code></td>
          <td style="border: 1px solid var(--border); padding: 0.5rem;"><code>${typeStr}</code></td>
          <td style="border: 1px solid var(--border); padding: 0.5rem;">${isReq}</td>
          <td style="border: 1px solid var(--border); padding: 0.5rem;">${descStr}</td>
        </tr>
      `;
    }

    content += `
        </tbody>
      </table>
    </div>
    `;
  }

  content += `</section>`;
}

export default renderDocsPage({
  title: 'MCP Tools Catalog',
  description: `Complete reference catalog of the ${TOOLS.length} MCP tools exposed by project-graph-mcp.`,
  content,
  activeSubNav: 'tools',
  route: '/docs/tools/'
});
