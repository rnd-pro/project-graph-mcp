import { getSkeleton as r, expand as e, deps as s, usages as a } from "../mcp/tools.js";

import { getPendingTests as t, getTestSummary as n } from "../analysis/test-annotations.js";

import { getFilters as o } from "../core/filters.js";

import { getInstructions as c } from "../compact/instructions.js";

import { getUndocumentedSummary as i } from "../analysis/undocumented.js";

import { getDeadCode as d } from "../analysis/dead-code.js";

import { generateJSDoc as l } from "../analysis/jsdoc-generator.js";

import { getSimilarFunctions as m } from "../analysis/similar-functions.js";

import { getComplexity as u } from "../analysis/complexity.js";

import { getLargeFiles as p } from "../analysis/large-files.js";

import { getOutdatedPatterns as g } from "../analysis/outdated-patterns.js";

import { getFullAnalysis as y } from "../analysis/full-analysis.js";

import { compressFile as h } from "../compact/compress.js";

import { getProjectDocs as f, generateContextFiles as j } from "../compact/doc-dialect.js";

import { getGraph as b } from "../mcp/tools.js";

import { parseProject as x } from "../core/parser.js";

import { resolvePath as q } from "../core/workspace.js";

import { checkJSDocConsistency as A } from "../analysis/jsdoc-checker.js";

import { checkTypes as w } from "../analysis/type-checker.js";

import { compactProject as E, expandProject as S } from "../compact/compact.js";

import { injectJSDoc as U, stripJSDoc as P, validateCtxContracts as k } from "../compact/ctx-to-jsdoc.js";

import { getConfig as v, setConfig as C, getModeDescription as D, getModeWorkflow as I } from "../compact/mode-config.js";

import { compactMigrate as F } from "../compact/compact-migrate.js";

function O(r, e) {
  const s = r.find(r => r.startsWith(`--${e}=`));
  return s ? s.split("=")[1] : void 0;
}

function R(r) {
  const e = r.find(r => !r.startsWith("--")) || ".";
  return q(e);
}

function T(r) {
  const e = r.indexOf("--root"), s = e >= 0 ? r[e + 1] : r[1] && !r[1].startsWith("--") ? r[1] : void 0;
  return s ? q(s) : void 0;
}

export const CLI_HANDLERS = {
  config: {
    rawOutput: !0,
    handler: async () => {
      const {execSync: r} = await import("child_process"), {dirname: e} = await import("path");
      let s, a;
      try {
        s = r("which npx", {
          encoding: "utf-8"
        }).trim();
      } catch {
        s = "npx";
      }
      try {
        a = r("which node", {
          encoding: "utf-8"
        }).trim();
      } catch {
        a = "";
      }
      const t = {
        mcpServers: {
          "project-graph": {
            command: s,
            args: [ "-y", "project-graph-mcp" ],
            env: a ? {
              PATH: `${e(a)}:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin`
            } : {}
          }
        }
      };
      return console.log("Add this to your MCP config:\n"), JSON.stringify(t, null, 2);
    }
  },
  skeleton: {
    requiresArg: !0,
    argError: "Path required: skeleton <path>",
    handler: async e => r(q(e[0]), (e.find(x => x.startsWith("--include=")) || "").split("=")[1]?.split(",").filter(Boolean)),
  },
  expand: {
    requiresArg: !0,
    argError: "Symbol required: expand <symbol>",
    handler: async r => e(r[0], T(r))
  },
  deps: {
    requiresArg: !0,
    argError: "Symbol required: deps <symbol>",
    handler: async r => s(r[0], T(r))
  },
  usages: {
    requiresArg: !0,
    argError: "Name required: usages <name> [path]",
    handler: async r => a(r[0], T(r) || q("."))
  },
  pending: {
    handler: async r => t(R(r))
  },
  summary: {
    handler: async r => n(R(r))
  },
  filters: {
    handler: async () => o()
  },
  instructions: {
    rawOutput: !0,
    handler: async () => c()
  },
  undocumented: {
    handler: async r => {
      const e = O(r, "level") || "tests";
      return i(R(r), e);
    }
  },
  deadcode: {
    handler: async r => d(R(r))
  },
  jsdoc: {
    requiresArg: !0,
    argError: "Usage: jsdoc <file>",
    handler: async r => l(q(r[0]))
  },
  similar: {
    handler: async r => {
      const e = parseInt(O(r, "threshold")) || 60;
      return m(R(r), {
        threshold: e
      });
    }
  },
  complexity: {
    handler: async r => {
      const e = parseInt(O(r, "min")) || 1, s = r.includes("--problematic");
      return u(R(r), {
        minComplexity: e,
        onlyProblematic: s
      });
    }
  },
  largefiles: {
    handler: async r => {
      const e = r.includes("--problematic");
      return p(R(r), {
        onlyProblematic: e
      });
    }
  },
  outdated: {
    handler: async r => {
      const e = r.includes("--code"), s = r.includes("--deps");
      return g(R(r), {
        codeOnly: e,
        depsOnly: s
      });
    }
  },
  analyze: {
    handler: async r => {
      const e = r.includes("--items");
      return y(R(r), {
        includeItems: e
      });
    }
  },
  "jsdoc-check": {
    handler: async r => A(R(r))
  },
  types: {
    handler: async r => {
      const e = parseInt(O(r, "max")) || 50;
      return w(R(r), {
        maxDiagnostics: e
      });
    }
  },
  compress: {
    requiresArg: !0,
    argError: "Usage: compress <file> [--no-beautify] [--no-legend]",
    handler: async r => {
      const e = !r.includes("--no-beautify"), s = !r.includes("--no-legend");
      return h(q(r[0]), {
        beautify: e,
        legend: s
      });
    }
  },
  docs: {
    requiresArg: !0,
    argError: "Usage: docs <path> [--file=<filename>]",
    handler: async r => {
      const e = q(r[0]), s = await b(e), a = r.find(r => r.startsWith("--file="))?.split("=")[1];
      return f(s, e, {
        file: a
      });
    }
  },
  "generate-ctx": {
    requiresArg: !0,
    argError: "Usage: generate-ctx <path> [--overwrite] [--scope=focus|all]",
    handler: async r => {
      const e = q(r[0]), s = await b(e), a = await x(e), t = r.includes("--overwrite"), n = r.find(r => r.startsWith("--scope="))?.split("=")[1] || "all";
      return j(s, e, a, {
        overwrite: t,
        scope: n
      });
    }
  },
  compact: {
    requiresArg: !0,
    argError: "Usage: compact <path> [--dry-run]",
    handler: async r => {
      const e = q(r[0]), s = r.includes("--dry-run");
      return E(e, {
        dryRun: s
      });
    }
  },
  beautify: {
    requiresArg: !0,
    argError: "Usage: beautify <path> [--dry-run]",
    handler: async r => {
      const e = q(r[0]), s = r.includes("--dry-run");
      return S(e, {
        dryRun: s
      });
    }
  },
  "inject-jsdoc": {
    requiresArg: !0,
    argError: "Usage: inject-jsdoc <path> [--dry-run]",
    handler: async r => {
      const e = q(r[0]), s = r.includes("--dry-run");
      return U(e, {
        dryRun: s
      });
    }
  },
  "strip-jsdoc": {
    requiresArg: !0,
    argError: "Usage: strip-jsdoc <path> [--dry-run]",
    handler: async r => {
      const e = q(r[0]), s = r.includes("--dry-run");
      return P(e, {
        dryRun: s
      });
    }
  },
  "validate-ctx": {
    requiresArg: !0,
    argError: "Usage: validate-ctx <path> [--strict]",
    handler: async r => {
      const e = q(r[0]), s = r.includes("--strict");
      return k(e, {
        strict: s
      });
    }
  },
  mode: {
    requiresArg: !0,
    argError: "Usage: mode <path>",
    handler: async r => {
      const e = q(r[0]), s = v(e);
      return {
        ...s,
        description: D(s.mode),
        workflow: I(s.mode)
      };
    }
  },
  "compact-migrate": {
    requiresArg: !0,
    argError: "Usage: compact-migrate <path>",
    handler: async r => {
      const e = q(r[0]), s = r.includes("--dry-run");
      return F(e, {
        dryRun: s
      });
    }
  },
  "set-mode": {
    requiresArg: !0,
    argError: "Usage: set-mode <path> <1|2>",
    handler: async r => {
      const e = q(r[0]), s = parseInt(r[1], 10);
      if (!s || ![ 1, 2 ].includes(s)) throw new Error("Mode must be 1 (compact) or 2 (full)");
      return C(e, {
        mode: s
      });
    }
  }
};
