import { CLI_HANDLERS as e } from "./cli-handlers.js";

export function printHelp() {
  console.log("\nproject-graph-mcp - MCP server for AI agents\n\nUsage:\n  npx project-graph-mcp                  Start MCP stdio server\n  npx project-graph-mcp <command> [args] Run CLI command\n\nCommands:\n  config                 Generate MCP config with correct paths\n  skeleton <path>        Get compact project overview (--include=imports,web adds file imports and web component data)\n  expand <symbol> [path] Expand a legend symbol or full name (e.g., SN, SN.togglePin)\n  deps <symbol> [path]   Get dependency tree of a legend symbol or full name\n  usages <name> [path]   Find call sites in path (default: workspace root), tests and .mjs included\n                         [path] or --root <dir>; expand/deps default to the last skeleton path\n  pending <path>         List pending .ctx.md test checklists\n  summary <path>         Get test progress summary\n  undocumented <path>    Find missing JSDoc (--level=tests|params|all)\n  deadcode <path>        Find unused functions/classes\n  jsdoc <file>           Generate JSDoc for file\n  similar <path>         Find similar functions (--threshold=60)\n  complexity <path>      Analyze cyclomatic complexity (--min=1)\n  largefiles <path>      Find files needing split (--problematic)\n  outdated <path>        Find legacy patterns & redundant deps\n  analyze <path>         Run ALL checks with Health Score\n  jsdoc-check <path>     Validate JSDoc vs function signatures\n  types <path>           Run tsc type checking (--max=50)\n  compress <file>        Compress JS file for AI (--no-beautify, --no-legend)\n  compact <path>         Compact all JS files (--dry-run)\n  beautify <path>        Beautify/expand all JS files (--dry-run)\n  inject-jsdoc <path>    Generate JSDoc from .ctx files and inject into source\n  strip-jsdoc <path>     Strip all JSDoc blocks from source files\n  docs <path>            Get project docs in doc-dialect format (--file=<name>)\n  generate-ctx <path>    Generate .context/ docs (--overwrite --scope=focus)\n  validate-ctx <path>    Validate .ctx contracts against source AST (--strict)\n  mode <path>            Show current compact code mode and workflow\n  compact-migrate <path> Migrate formatted source to compact mode (git must be clean)\n  set-mode <path> <1|2>  Set mode (1=compact*, 2=full)\n  serve <path>           Show Agent Portal dashboard redirect\n  filters                Show current filter configuration\n  instructions           Show agent guidelines (JSDoc, Arch)\n  help                   Show this help\n\nQuick Start:\n  npx project-graph-mcp config            # Get MCP config for your IDE\n\nWeb Dashboard:\n  npx mcp-agent-portal                   # Visual dashboard and MCP aggregator\n  npx project-graph-mcp serve .          # Print Agent Portal migration hint\n\nExamples:\n  npx project-graph-mcp skeleton src/components\n  npx project-graph-mcp expand SN\n  npx project-graph-mcp compact src/ --dry-run\n");
}

export async function runCLI(n, t) {
  if (!n || "help" === n || "--help" === n || "-h" === n) return void printHelp();
  const o = e[n];
  o || (console.error(`Unknown command: ${n}`), console.error('Run with "help" for usage information'), 
  process.exit(1)), o.requiresArg && !t[0] && (console.error(o.argError || `Argument required for: ${n}`), 
  process.exit(1));
  try {
    const e = await o.handler(t);
    o.rawOutput ? console.log(e) : console.log(JSON.stringify(e, null, 2));
  } catch (e) {
    console.error("Error:", e.message), process.exit(1);
  }
}
