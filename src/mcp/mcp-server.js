import e from "fs";

import t from "path";

import { fileURLToPath as s } from "url";

import { TOOLS as o } from "./tool-defs.js";

import { emitToolCall as a, emitToolResult as r } from "../core/event-bus.js";

import { getSkeleton as n, getFocusZone as i, expand as c, deps as d, usages as l, invalidateCache as p, getCallChain as u } from "./tools.js";

import { getPendingTests as m, markTestPassed as _, markTestFailed as g, getTestSummary as h, resetTestState as f } from "../analysis/test-annotations.js";

import { getFilters as y, setFilters as x, addExcludes as j, removeExcludes as w, resetFilters as v } from "../core/filters.js";

import { getInstructions as b } from "../compact/instructions.js";

import { getUndocumentedSummary as k } from "../analysis/undocumented.js";

import { getDeadCode as S } from "../analysis/dead-code.js";

import { generateJSDoc as $, generateJSDocFor as R } from "../analysis/jsdoc-generator.js";

import { getSimilarFunctions as F } from "../analysis/similar-functions.js";

import { getComplexity as E } from "../analysis/complexity.js";

import { getLargeFiles as C } from "../analysis/large-files.js";

import { getOutdatedPatterns as T } from "../analysis/outdated-patterns.js";

import { getFullAnalysis as U, getAnalysisSummaryOnly as D } from "../analysis/full-analysis.js";

import { getCustomRules as P, setCustomRule as O, checkCustomRules as I } from "../analysis/custom-rules.js";

import { getFrameworkReference as J } from "../compact/framework-references.js";

import graphMetadata from './graph-metadata.js';

import { setRoots as q, resolvePath as A } from "../core/workspace.js";

import { assertSingleProject } from "../core/project-container.js";

import { getDBSchema as N, getTableUsage as L, getDBDeadTables as M } from "../analysis/db-analysis.js";

import { compressFile as B, editCompressed as z } from "../compact/compress.js";

import { getProjectDocs as G, generateContextFiles as V, checkStaleness as W } from "../compact/doc-dialect.js";

import { getGraph as Q } from "./tools.js";

function guardFolder(requested) {
  let folder = A(requested);
  assertSingleProject(folder);
  return folder;
}

import { parseProject as Y, discoverSubProjects as H } from "../core/parser.js";

import { getAiContext as Z } from "../compact/ai-context.js";

import { checkJSDocConsistency as K } from "../analysis/jsdoc-checker.js";

import { checkTypes as X } from "../analysis/type-checker.js";

import { compactProject as ee, expandProject as te } from "../compact/compact.js";

import { expandFile as se, expandProject as oe } from "../compact/expand.js";

import { validatePipeline as ae } from "../compact/validate-pipeline.js";

import { validateCtxContracts as re } from "../compact/ctx-to-jsdoc.js";

import { getConfig as ne, setConfig as ie, getModeDescription as ce, getModeWorkflow as de } from "../compact/mode-config.js";

import { readFileSync as le, existsSync as pe } from "fs";

const ue = t.dirname(s(import.meta.url));

let _pkgVer = "0.0.0";

try {
  _pkgVer = JSON.parse(le(t.join(ue, "..", "..", "package.json"), "utf8")).version;
} catch {}

const me = {
  get_skeleton: e => n(A(e.path), e.include),
  get_focus_zone: e => i({
    ...e,
    path: A(e.path)
  }),
  expand: e => c(e.symbol, e.path ? A(e.path) : void 0),
  deps: e => d(e.symbol, e.path ? A(e.path) : void 0),
  usages: e => l(e.symbol, e.path ? A(e.path) : void 0),
  get_call_chain: e => u({
    from: e.from,
    to: e.to,
    path: e.path ? A(e.path) : void 0
  }),
  invalidate_cache: () => (p(), {
    success: !0
  }),
  get_pending_tests: e => m(guardFolder(e.path)),
  mark_test_passed: e => _(e.testId),
  mark_test_failed: e => g(e.testId, e.reason),
  get_test_summary: e => h(guardFolder(e.path)),
  reset_test_state: () => f(),
  get_filters: () => y(),
  set_filters: e => x(e),
  add_excludes: e => j(e.dirs),
  remove_excludes: e => w(e.dirs),
  reset_filters: () => v(),
  get_usage_guide: s => {
    try {
      const o = t.join(ue, "..", "..", "GUIDE.md"), a = e.readFileSync(o, "utf8");
      if (!s.topic) return a;
      const r = new RegExp(`## ${s.topic}`, "i"), n = a.match(r);
      if (!n) return `Topic '${s.topic}' not found in guide.`;
      const i = n.index;
      let c = a.indexOf("\n## ", i + 1);
      return -1 === c && (c = a.length), a.substring(i, c).trim();
    } catch (e) {
      return `Failed to read usage guide: ${e.message}`;
    }
  },
  get_agent_instructions: () => b(),
  get_undocumented: e => k(guardFolder(e.path), e.level || "tests"),
  get_dead_code: e => S(guardFolder(e.path)),
  generate_jsdoc: e => e.name ? R(guardFolder(e.path), e.name) : $(A(e.path)),
  get_similar_functions: e => F(guardFolder(e.path), {
    threshold: e.threshold
  }),
  get_complexity: e => E(guardFolder(e.path), {
    minComplexity: e.minComplexity,
    onlyProblematic: e.onlyProblematic
  }),
  get_large_files: e => C(guardFolder(e.path), {
    onlyProblematic: e.onlyProblematic
  }),
  get_outdated_patterns: e => T(guardFolder(e.path), {
    codeOnly: e.codeOnly,
    depsOnly: e.depsOnly
  }),
  get_full_analysis: e => U(guardFolder(e.path), {
    includeItems: e.includeItems
  }),
  get_custom_rules: () => P(),
  set_custom_rule: e => O(e.ruleSet, e.rule),
  check_custom_rules: e => I(guardFolder(e.path), {
    ruleSet: e.ruleSet,
    severity: e.severity
  }),
  get_framework_reference: e => J({
    framework: e.framework,
    path: e.path ? guardFolder(e.path) : void 0
  }),
  graph_metadata: e => graphMetadata({
    ...e,
    path: e.path ? guardFolder(e.path) : e.path
  }),
  get_db_schema: e => N(guardFolder(e.path)),
  get_table_usage: e => L(guardFolder(e.path), e.table),
  get_db_dead_tables: e => M(guardFolder(e.path)),
  get_compressed_file: e => B(A(e.path), {
    beautify: e.beautify,
    legend: e.legend
  }),
  get_project_docs: async e => {
    const t = guardFolder(e.path), s = await Q(t), o = G(s, t, {
      file: e.file
    });
    try {
      const e = await Y(t), s = W(t, e);
      return {
        docs: o,
        staleFiles: s.stale,
        freshCount: s.fresh
      };
    } catch {
      return {
        docs: o
      };
    }
  },
  generate_context_docs: async e => {
    const t = guardFolder(e.path), s = await Q(t), o = await Y(t);
    return V(s, t, o, {
      overwrite: e.overwrite,
      scope: e.scope
    });
  },
  check_stale_docs: async e => {
    const t = guardFolder(e.path), s = await Y(t);
    return W(t, s);
  },
  get_ai_context: async e => {
    const t = guardFolder(e.path), s = await Z(t, {
      includeFiles: e.includeFiles,
      includeDocs: e.includeDocs,
      includeSkeleton: e.includeSkeleton
    });
    try {
      const e = await Y(t), o = W(t, e);
      s.staleFiles = o.stale;
    } catch {}
    return s;
  },
  check_jsdoc_consistency: e => K(guardFolder(e.path)),
  check_types: async e => X(guardFolder(e.path), {
    files: e.files,
    maxDiagnostics: e.maxDiagnostics
  }),
  discover_sub_projects: e => H(A(e.path)),
  get_analysis_summary: e => D(guardFolder(e.path)),
  compact_project: e => ee(guardFolder(e.path), {
    dryRun: e.dryRun || !1
  }),
  beautify_project: e => te(guardFolder(e.path), {
    dryRun: e.dryRun || !1
  }),
  validate_ctx_contracts: e => re(guardFolder(e.path), {
    strict: e.strict || !1
  }),
  edit_compressed: e => z(A(e.path), e.symbol, e.code, {
    beautify: !1 !== e.beautify,
    dryRun: e.dryRun || !1
  }),
  get_mode: e => {
    const t = A(e.path), s = ne(t);
    return {
      ...s,
      description: ce(s.mode),
      workflow: de(s.mode)
    };
  },
  set_mode: e => {
    const t = A(e.path), s = {
      mode: e.mode
    };
    return void 0 !== e.beautify && (s.beautify = e.beautify), void 0 !== e.autoValidate && (s.autoValidate = e.autoValidate), 
    void 0 !== e.stripJSDoc && (s.stripJSDoc = e.stripJSDoc), ie(t, s);
  },
  expand_file: async e => {
    const s = A(e.path), o = t.dirname(t.dirname(s)), a = t.relative(o, s), r = t.basename(a, t.extname(a)) + ".ctx", n = t.dirname(a);
    let i = null;
    const c = t.join(o, n, r), d = t.join(o, ".context", n, r);
    return pe(c) ? i = le(c, "utf-8") : pe(d) && (i = le(d, "utf-8")), se(s, i);
  },
  expand_project: e => oe(guardFolder(e.path), {
    dryRun: e.dryRun || !1
  }),
  validate_pipeline: e => ae(guardFolder(e.path), {
    strict: e.strict || !1,
    fix: e.fix || !1
  })
}, _e = {
  get_skeleton: () => [ '💡 Use expand("SYMBOL") to see code for a specific class.', '💡 Use deps("SYMBOL") to see architecture dependencies.', "💡 After code changes, run invalidate_cache() to refresh the graph.", "🌐 Web explorer: run `npx project-graph-mcp serve .` to browse code visually." ],
  expand: e => {
    const t = [];
    return e.methods?.length > 10 && t.push("💡 Large class detected. Run get_complexity() to find refactoring targets."), 
    t.push("💡 Use deps() to see what depends on this symbol."), e.file && t.push(`📝 No .ctx for ${e.file}? Run generate_context_docs({ scope: ["${e.file}"] }) to create documentation.`), 
    t;
  },
  deps: () => [ "💡 Use usages() for cross-project reference search." ],
  get_call_chain: e => e.error ? [] : [ "💡 Use expand() on intermediate steps to understand how data is passed along the chain." ],
  invalidate_cache: () => [ "✅ Cache cleared. Run get_skeleton() to rebuild the project graph." ],
  get_dead_code: e => {
    const t = [ "💡 Review each item before removing — some may be used dynamically." ];
    return e.unusedExports?.length > 20 && t.push('💡 Consider routing cleanup through Agent Portal orchestration with resume_chat and a scoped prompt.'),
    t;
  },
  get_full_analysis: () => [ '💡 Focus on items with "critical" severity first.', "💡 Run individual tools (get_complexity, get_dead_code) for detailed breakdowns." ],
  get_complexity: () => [ "💡 Functions with complexity >10 are candidates for refactoring.", "💡 Use expand() to read the function code before refactoring." ],
  get_undocumented: () => [ "💡 Use generate_jsdoc() to auto-generate documentation templates." ],
  get_similar_functions: () => [ "💡 Consider extracting duplicated logic into a shared utility." ],
  get_pending_tests: () => [ "💡 Use mark_test_passed(testId) or mark_test_failed(testId, reason) to track progress." ],
  get_db_schema: e => {
    const t = [];
    return e.totalTables > 0 ? t.push(`💡 Found ${e.totalTables} tables. Use get_table_usage() to see which code reads/writes them.`) : t.push("💡 No .sql schema files found. Add schema.sql or migrations/*.sql to your project."), 
    t;
  },
  get_table_usage: e => {
    const t = [ "💡 Use get_db_dead_tables() to find tables defined in schema but never queried." ];
    return 0 === e.totalTables && t.push("💡 No SQL queries detected. This tool finds SQL in .query(), .execute(), sql`...` patterns."), 
    t;
  },
  get_db_dead_tables: () => [ "💡 Dead columns detection is best-effort — verify before removing." ],
  get_compressed_file: e => {
    const t = [ `💡 Saved ${e.savings} tokens (${e.original} → ${e.compressed}).` ];
    return t.push("💡 Use get_ai_context() for full project boot: skeleton + docs + compressed files."), 
    e.file && t.push(`📝 Working on ${e.file}? Run generate_context_docs({ scope: ["${e.file}"] }) to document it.`), 
    t;
  },
  get_project_docs: e => {
    const t = [ "💡 Enrich docs by editing .context/*.ctx files — they are git-tracked.", "💡 Use generate_context_docs() to create initial .ctx stubs." ];
    return e.staleFiles?.length > 0 && t.push(`⚠️ ${e.staleFiles.length} .ctx files are STALE: ${e.staleFiles.slice(0, 5).join(", ")}. Run generate_context_docs({ scope: ${JSON.stringify(e.staleFiles)}, overwrite: true }) to update (descriptions will be preserved).`), 
    t;
  },
  check_stale_docs: e => {
    const t = [];
    return e.stale?.length > 0 ? (t.push(`⚠️ ${e.stale.length} stale: ${e.stale.join(", ")}`), 
    t.push(`💡 Run generate_context_docs({ scope: ${JSON.stringify(e.stale)}, overwrite: true }) — existing descriptions will be preserved.`)) : t.push("✅ All .ctx docs are up to date."), 
    e.unknown > 0 && t.push(`ℹ️ ${e.unknown} .ctx files without @sig header (pre-staleness format).`), 
    t;
  },
  generate_context_docs: e => {
    const t = [];
    return e.created?.length > 0 && t.push(`✅ Created ${e.created.length} .ctx files with @sig hashes.`), 
    e.skipped?.length > 0 && t.push(`ℹ️ Skipped ${e.skipped.length} existing files. Use overwrite=true to regenerate (descriptions are preserved via merge).`), 
    e.templates && Object.keys(e.templates).length > 0 && (t.push("📝 .ctx files have {DESCRIBE} markers. To enrich automatically:"), 
    t.push('   In Agent Portal, use resume_chat with a scoped prompt: "Enrich .context/*.ctx files — replace {DESCRIBE} with compact descriptions".'),
    t.push("   Or enrich manually: read source files and replace {DESCRIBE} markers with pipe-separated descriptions (max 80 chars).")), 
    t;
  },
  get_ai_context: e => {
    const t = [ `💡 Context loaded: ${e.totalTokens} tokens (${e.savings} savings vs ${e.vsOriginal} original).` ];
    return t.push("💡 Use expand() to drill into specific symbols. Use get_compressed_file() for additional files."), 
    t.push("📋 Read .context/*.ctx files for typed signatures and documentation. Check repository-level agent instructions for project-specific rules."),
    e.staleFiles?.length > 0 && t.push(`⚠️ ${e.staleFiles.length} .ctx docs are stale. Run generate_context_docs({ scope: ${JSON.stringify(e.staleFiles)}, overwrite: true }) then route doc enrichment through Agent Portal orchestration.`),
    t;
  },
  validate_ctx_contracts: e => {
    const t = [];
    return e.summary?.errors > 0 ? t.push(`⚠️ ${e.summary.errors} contract violations found. Run generate_context_docs({ overwrite: true }) to regenerate .ctx files.`) : t.push("✅ All .ctx contracts valid — documentation matches source."), 
    t;
  },
  edit_compressed: e => {
    const t = [];
    return e.success && (t.push(`✅ Symbol "${e.symbol}" replaced in ${e.file}.`), t.push("💡 Run invalidate_cache() to refresh the graph after editing."), 
    t.push("💡 Run validate_ctx_contracts() to check if .ctx docs need updating.")), 
    t;
  },
  get_mode: e => {
    const t = [ `📋 Current mode: ${e.mode} — ${e.description}` ];
    return 1 === e.mode && (t.push("💡 Compact mode: read/write .js directly. Run expand_project to update .expanded/ for human review."), 
    t.push("🌐 Web explorer: `npx project-graph-mcp serve .` for visual code browsing with compression stats.")), 
    2 === e.mode && (t.push("💡 Full mode: get_compressed_file() → read → edit_compressed() → write."), 
    t.push("🌐 Web explorer: `npx project-graph-mcp serve .` for visual code browsing with compression stats.")), 
    t;
  },
  set_mode: e => e.saved ? [ `✅ Mode set to ${e.config.mode}. Saved to ${e.path}.` ] : [],
  validate_pipeline: e => {
    const t = [ `${"PASS" === e.status ? "✅" : "❌"} Pipeline ${e.status} (${e.duration}): ${e.summary.contractErrors} contract, ${e.summary.astErrors} AST, ${e.summary.styleErrors} style errors.` ];
    return "PASS" === e.status && t.push(`💡 ${e.summary.jsdocInjected} JSDoc blocks injected. Token savings: ${e.summary.tokenSavings}.`), 
    e.summary.styleErrors > 0 && t.push("💡 Run compact({ action: 'validate_pipeline', path: '.', fix: true }) to auto-fix style issues."), 
    e.fix && t.push(`🔧 Auto-fixed ${e.fix.fixed}/${e.fix.total} files.`), e.summary.contractErrors > 0 && t.push("⚠️ Fix .ctx contract errors first, then re-run validate_pipeline."), 
    t;
  },
  expand_project: e => [ `✅ Expanded ${e.files} files → ${e.outputDir}. ${e.totalJSDocInjected} JSDoc blocks injected.` ]
}, ge = {
  navigate: e => {
    const t = {
      expand: "expand",
      deps: "deps",
      usages: "usages",
      call_chain: "get_call_chain",
      sub_projects: "discover_sub_projects"
    }[e.action];
    if (!t) throw new Error(`Unknown navigate action: ${e.action}`);
    return me[t](e);
  },
  analyze: e => {
    const t = {
      dead_code: "get_dead_code",
      similar_functions: "get_similar_functions",
      complexity: "get_complexity",
      large_files: "get_large_files",
      outdated_patterns: "get_outdated_patterns",
      full_analysis: "get_full_analysis",
      analysis_summary: "get_analysis_summary",
      undocumented: "get_undocumented"
    }[e.action];
    if (!t) throw new Error(`Unknown analyze action: ${e.action}`);
    return me[t](e);
  },
  testing: e => {
    const t = {
      pending: "get_pending_tests",
      pass: "mark_test_passed",
      fail: "mark_test_failed",
      summary: "get_test_summary",
      reset: "reset_test_state"
    }[e.action];
    if (!t) throw new Error(`Unknown testing action: ${e.action}`);
    return me[t](e);
  },
  filters: e => {
    const t = {
      get: "get_filters",
      set: "set_filters",
      add_excludes: "add_excludes",
      remove_excludes: "remove_excludes",
      reset: "reset_filters"
    }[e.action];
    if (!t) throw new Error(`Unknown filters action: ${e.action}`);
    return me[t](e);
  },
  jsdoc: e => {
    const t = {
      check_consistency: "check_jsdoc_consistency",
      check_types: "check_types",
      generate: "generate_jsdoc"
    }[e.action];
    if (!t) throw new Error(`Unknown jsdoc action: ${e.action}`);
    return me[t](e);
  },
  docs: e => {
    const t = {
      get: "get_project_docs",
      generate: "generate_context_docs",
      check_stale: "check_stale_docs",
      validate_contracts: "validate_ctx_contracts"
    }[e.action];
    if (!t) throw new Error(`Unknown docs action: ${e.action}`);
    return me[t](e);
  },
  compact: e => {
    const t = {
      compact_file: "get_compressed_file",
      edit: "edit_compressed",
      compact_all: "compact_project",
      beautify: "beautify_project",
      expand_file: "expand_file",
      expand_project: "expand_project",
      validate_pipeline: "validate_pipeline",
      get_mode: "get_mode",
      set_mode: "set_mode"
    }[e.action];
    if (!t) throw new Error(`Unknown compact action: ${e.action}`);
    return me[t](e);
  },
  db: e => {
    const t = {
      schema: "get_db_schema",
      table_usage: "get_table_usage",
      dead_tables: "get_db_dead_tables"
    }[e.action];
    if (!t) throw new Error(`Unknown db action: ${e.action}`);
    return me[t](e);
  }
}, he = {
  navigate: (e, t) => {
    const s = _e[{
      expand: "expand",
      deps: "deps",
      call_chain: "get_call_chain"
    }[t.action]];
    return s ? s(e) : [];
  },
  analyze: (e, t) => {
    const s = _e[{
      dead_code: "get_dead_code",
      full_analysis: "get_full_analysis",
      complexity: "get_complexity",
      undocumented: "get_undocumented",
      similar_functions: "get_similar_functions"
    }[t.action]];
    return s ? s(e) : [];
  },
  testing: (e, t) => "pending" === t.action && _e.get_pending_tests?.(e) || [],
  docs: (e, t) => {
    const s = _e[{
      get: "get_project_docs",
      check_stale: "check_stale_docs",
      generate: "generate_context_docs",
      validate_contracts: "validate_ctx_contracts"
    }[t.action]];
    return s ? s(e) : [];
  },
  compact: (e, t) => {
    const s = _e[{
      compact_file: "get_compressed_file",
      edit: "edit_compressed",
      get_mode: "get_mode",
      set_mode: "set_mode",
      validate_pipeline: "validate_pipeline",
      expand_project: "expand_project"
    }[t.action]];
    return s ? s(e) : [];
  },
  db: (e, t) => {
    const s = _e[{
      schema: "get_db_schema",
      table_usage: "get_table_usage",
      dead_tables: "get_db_dead_tables"
    }[t.action]];
    return s ? s(e) : [];
  }
};

export function createServer(s) {
  let n = 1;
  const i = new Map;
  let c = !1;
  return {
    pendingRequests: i,
    async handleMessage(s) {
      if (void 0 !== s.result || void 0 !== s.error) {
        const e = i.get(s.id);
        return e && (i.delete(s.id), s.error ? e.reject(new Error(s.error.message)) : e.resolve(s.result)), 
        null;
      }
      const {method: a, params: r, id: n} = s;
      if (void 0 === n) return await this.handleNotification(a, r), null;
      try {
        switch (a) {
         case "initialize":
          return r?.capabilities?.roots && (c = !0), r?.roots && q(r.roots), {
            jsonrpc: "2.0",
            id: n,
            result: {
              protocolVersion: "2024-11-05",
              capabilities: {
                tools: {},
                resources: {}
              },
              serverInfo: {
                name: "project-graph",
                version: _pkgVer
              }
            }
          };

         case "resources/list":
          return {
            jsonrpc: "2.0",
            id: n,
            result: {
              resources: [ {
                uri: "project-graph://guide",
                name: "Project Graph Usage Guide",
                description: "Comprehensive guide with workflows and examples",
                mimeType: "text/markdown"
              } ]
            }
          };

         case "resources/read":
          return "project-graph://guide" !== r.uri ? {
            jsonrpc: "2.0",
            id: n,
            error: {
              code: -32602,
              message: `Resource not found: ${r.uri}`
            }
          } : {
            jsonrpc: "2.0",
            id: n,
            result: {
              contents: [ {
                uri: "project-graph://guide",
                mimeType: "text/markdown",
                text: e.readFileSync(t.join(ue, "..", "..", "GUIDE.md"), "utf8")
              } ]
            }
          };

         case "tools/list":
          return {
            jsonrpc: "2.0",
            id: n,
            result: {
              tools: o
            }
          };

         case "tools/call":
          {
            const e = await this.executeTool(r.name, r.arguments), t = [ {
              type: "text",
              text: JSON.stringify(e, null, 2)
            } ];
            let s = [];
            const o = he[r.name];
            if (o && r.arguments?.action) s = o(e, r.arguments); else {
              const t = _e[r.name];
              t && (s = t(e));
            }
            return s.length > 0 && t.push({
              type: "text",
              text: "\n" + s.join("\n")
            }), {
              jsonrpc: "2.0",
              id: n,
              result: {
                content: t
              }
            };
          }

         default:
          return {
            jsonrpc: "2.0",
            id: n,
            error: {
              code: -32601,
              message: `Method not found: ${a}`
            }
          };
        }
      } catch (e) {
        return {
          jsonrpc: "2.0",
          id: n,
          error: {
            code: -32e3,
            message: e.message
          }
        };
      }
    },
    async handleNotification(e, t) {
      switch (e) {
       case "notifications/initialized":
        if (c) try {
          const e = await this.requestRoots();
          e && e.length > 0 && q(e);
        } catch (e) {
          console.error(`[project-graph] Failed to get roots: ${e.message}`);
        }
        break;

       case "notifications/roots/list_changed":
        if (c) try {
          const e = await this.requestRoots();
          e && e.length > 0 && (q(e), p());
        } catch (e) {
          console.error(`[project-graph] Failed to refresh roots: ${e.message}`);
        }
      }
    },
    requestRoots: () => new Promise((e, t) => {
      const o = n++, a = setTimeout(() => {
        i.delete(o), t(new Error("roots/list request timed out"));
      }, 5e3);
      i.set(o, {
        resolve: t => {
          clearTimeout(a), e(t.roots || []);
        },
        reject: e => {
          clearTimeout(a), t(e);
        }
      }), s({
        jsonrpc: "2.0",
        id: o,
        method: "roots/list"
      });
    }),
    async executeTool(e, t) {
      a(e, t);
      const s = Date.now();
      try {
        const o = ge[e];
        let a;
        if (o) a = await o(t); else {
          const s = me[e];
          if (!s) throw new Error(`Unknown tool: ${e}`);
          a = await s(t);
        }
        return r(e, t, a, Date.now() - s, !0), a;
      } catch (o) {
        throw r(e, t, null, Date.now() - s, !1), o;
      }
    }
  };
}

export async function startStdioServer(e = []) {
  const sendToClient = e => {
    console.log(JSON.stringify(e));
  }, t = createServer(sendToClient), s = await import("readline"), processLine = async e => {
    try {
      const s = JSON.parse(e), o = await t.handleMessage(s);
      null !== o && sendToClient(o);
    } catch (e) {
      sendToClient({
        jsonrpc: "2.0",
        error: {
          code: -32700,
          message: "Parse error"
        }
      });
    }
  };
  for (const t of e) await processLine(t);
  s.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: !1
  }).on("line", processLine);
}
