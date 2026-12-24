# Changelog

All notable changes to this project will be documented in this file.

## Unreleased

### Fixed
- `usages` reports every call and reference with the line of the use: calls from functions, methods and module level, member and method calls (`obj.method()`), callbacks and default values, in tests and `.mjs`/`.cjs` files. Legend symbols and full names are both accepted.
- `expand` and `deps` accept full names; in a new CLI process without a path they resolve legend symbols against the last `skeleton` path of the workspace instead of the project root. `deps` returns `fullName`, lists calls between functions and matches callers by exact symbol.
- `navigate` passes `path` to `expand`, `deps` and `usages`.
- `deadcode` counts imports from tests, `.mjs`/`.cjs` files, namespace imports, re-exports and dynamic imports of a literal path.

### Changed
- **Changed default: compact skeleton.** `get_skeleton`, the `skeleton` CLI command and the skeleton in `get_ai_context` no longer return file imports (`I`) and web component data (`W`). For the previous output call `get_skeleton({ path, include: ["imports", "web"] })` or `skeleton <path> --include=imports,web`; name only one of them to get only that field. Any other `include` value is refused. `get_ai_context` has no `include` argument: call `get_skeleton` for these fields.
- **Changed default: one project per graph.** A folder that holds several projects and is neither inside a git checkout nor has its own manifest (`package.json`, `pyproject.toml`, `go.mod` or `Cargo.toml`) is refused by the tools that scan a folder. Pass the path of one project instead; the refusal suggests one.
- **New limit: 32 MiB of source per graph.** A larger folder is refused before it is parsed. Pass a subfolder, for example `src` or one package.
- Graph cache limits: an entry over 16 MiB is not written and its graph stays in memory only; when the cache folder exceeds 64 MiB, the oldest graph entries are removed. Object answers report both in `cacheNote`. Entries of older versions are rebuilt.
- A graph is released from memory after two minutes without a query; the next query reloads it from the cache or builds it again.
- Public Agent Portal integration docs now describe `mcp-agent-portal` as the unified orchestration gateway and `agent-pool-mcp` as Agent Portal's internal execution runtime.
- MCP hints that previously recommended raw `delegate_task` now direct users to route delegated work through Agent Portal orchestration.

## [2.2.8] — 2026-04-24

### Fixed
- **Skeleton exports regression**: `createSkeleton()` was pushing `{id, l}` objects instead of plain string IDs into the `X` (exports) field. This broke `ctx-panel`, `dep-graph`, and integration tests. Exports now consistently contain string legend keys.
- **Expand pipeline crash**: `expandFile()` would crash with `Unexpected token` when scope-aware variable renaming produced invalid JS (e.g., callback parameter shadowing). Now falls back to beautified code without rename when re-parse fails.
- **Console.log pollution**: Removed debug `console.log` and `console.time` calls from `dep-graph.js` and `ActionBoard.js` that leaked into the browser console.

### Added
- **`.npmignore`**: Excludes debug artifacts (`web/debug-*`, `web/test-*`, `web/tune-*`), unused vendor directories (`engine/`, `demo/`, `tests/`), `.context/`, and internal tooling from the published npm package. Reduces package from 301 to ~237 files.
- **`.gitignore` patterns**: Added patterns for debug/test files to prevent re-committing.

### Removed
- 9 debug/temp files removed from repository: `patch.js`, `temp_output.txt`, `temp_output_rects.txt`, `test-graph.js`, `web/debug-patch.js`, `web/debug-sleep.js`, `web/test-force-sim.html`, `web/test-graph-data.json`, `web/tune-physics.js`.
- `"files"` whitelist from `package.json` (replaced by `.npmignore` for granular exclusion control).

## [2.2.7] — 2026-04-22

### Added
- Force-directed graph layout with ForceWorker (continuous mode, live tick feedback)
- Hierarchical directory nesting with universal URL routing (`#graph/path/to/dir`)
- Focus-driven graph exploration mode (radial layout with imports/dependents hemispheres)
- File tree sidebar with bidirectional sync to graph view
- Path style toggle (PCB/orthogonal, straight, bezier)
- Mode toggle URL routing (`?mode=flat|tree`)
- Code viewer two-way linking with file tree and graph
- Depth-of-field effect during node drag interaction

### Fixed
- Graph navigation routing stability (URL path corruption, deep-linking)
- Force layout convergence and phantom position sync
- Node overlap inside subgraphs on page refresh
- LOD phantom promotion and text clipping
- PCB obstacle avoidance threshold at >200 nodes
- Severe lag when toggling TREE/FLAT inside subgraph

### Changed
- Migrated from d3-force to pure force layout engine (zero external dependencies)
- Centralized fitView, flyToNode, LOD, and PinExpansion logic in symbiote-node
- `symbiote-node` updated to v0.3.0 with 41/41 force layout tests passing

## [2.2.5] — 2026-04-08

### Added
- Expand pipeline with JSDoc injection from `.ctx` documentation
- Scope-aware identifier deduplication in expand renaming
- Validate pipeline for compact ↔ expand round-trip integrity

## [2.2.4] — 2026-03-28

### Added
- Web explorer with interactive dependency graph visualization
- SubgraphRouter for hierarchical graph navigation
- Canvas-based graph rendering with LOD system
