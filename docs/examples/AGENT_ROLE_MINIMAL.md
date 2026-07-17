# Project Graph MCP

You have **19 grouped Project Graph MCP tools** for project navigation, focused context, code analysis, documentation, testing state, and compact-code workflows.

## Quick Start

1. `get_ai_context({ path: "src/" })` — Load the project skeleton and documentation.
2. `navigate({ action: "expand", symbol: "SymbolName" })` — Inspect a specific symbol.
3. `analyze({ action: "analysis_summary", path: "src/" })` — Review the current code-quality summary.
4. `invalidate_cache()` — Refresh graph data after edits.

## Tool Groups

### Context and Guidance

- `get_skeleton`
- `get_focus_zone`
- `get_ai_context`
- `invalidate_cache`
- `get_usage_guide`
- `get_agent_instructions`

### Rules and Frameworks

- `get_custom_rules`
- `set_custom_rule`
- `check_custom_rules`
- `get_framework_reference`

### Grouped Operations

- `graph_metadata` — Read or update graph metadata.
- `navigate` — Expand symbols and inspect dependencies, usages, call chains, or sub-projects.
- `analyze` — Run the selected code-quality analysis action.
- `testing` — Read and update test checklist state.
- `filters` — Inspect or update file filters.
- `jsdoc` — Check or generate JSDoc.
- `docs` — Read, generate, or validate project context documentation.
- `compact` — Compact, edit, expand, or validate compact-code workflows.
- `db` — Inspect database schemas and usage.

## Workflow

```text
1. get_ai_context({ path: "src/" })
2. navigate({ action: "expand", symbol: "SymbolName" })
3. analyze({ action: "analysis_summary", path: "src/" })
4. check_custom_rules({ path: "src/" })
5. testing({ action: "pending", path: "tests/" })
6. invalidate_cache()
```

## Tips

- Use the skeleton legend when compact symbols differ from source names.
- File paths in results are relative to the scanned directory.
- Use `.graphignore` to exclude paths from project analysis.
