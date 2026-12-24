const e = {
  get_skeleton: {
    name: "get_skeleton",
    description: "Get compact project overview (10-50x smaller than source). Returns legend, stats, node summaries and file tree. File imports (I) and web component data (W) are returned only when requested with include: [\"imports\"] and/or [\"web\"].",
    inputSchema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: 'Path to scan (e.g., "src/components")'
        },
        include: {
          type: "array",
          items: { type: "string", enum: ["imports", "web"] },
          description: "Optional detail: \"imports\" adds file imports (I), \"web\" adds web component data (W). Unknown values are refused."
        }
      },
      required: [ "path" ]
    }
  },
  get_focus_zone: {
    name: "get_focus_zone",
    description: "Get enriched context for recently modified files. Auto-detects from git or accepts explicit file list.",
    inputSchema: {
      type: "object",
      properties: {
        path: {
          type: "string"
        },
        useGitDiff: {
          type: "boolean",
          description: "Auto-detect from git diff"
        },
        recentFiles: {
          type: "array",
          items: {
            type: "string"
          },
          description: "Explicit list of files to expand"
        }
      }
    }
  },
  get_ai_context: {
    name: "get_ai_context",
    description: "Boot AI agent context. Two modes:\n1. Default: returns compact skeleton + docs (2-3k tokens) for structure overview. File imports and web data are not included; call get_skeleton with include: ['imports'] or ['web'] for them.\n2. includeFiles: ['*']: returns ALL compressed source code without skeleton/docs (pure code dump). Filters vendored files via .contextignore (auto-created on first call).\nCall FIRST when starting work. Use ['*'] for small/medium projects that fit in context.",
    inputSchema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "Project root path"
        },
        includeFiles: {
          type: "array",
          items: {
            type: "string"
          },
          description: 'Files to include. Use ["*"] for ALL source files (filtered by .contextignore). Or specific files: ["parser.js", "tools.js"]'
        },
        includeDocs: {
          type: "boolean",
          description: "Include doc-dialect documentation (default: true, auto-disabled with '*')"
        },
        includeSkeleton: {
          type: "boolean",
          description: "Include project skeleton (default: true, auto-disabled with '*')"
        }
      },
      required: [ "path" ]
    }
  },
  invalidate_cache: {
    name: "invalidate_cache",
    description: "Invalidate the cached graph. Use after making code changes.",
    inputSchema: {
      type: "object",
      properties: {}
    }
  },
  get_usage_guide: {
    name: "get_usage_guide",
    description: "Get the comprehensive usage guide for project-graph with examples and best practices.\nCall this FIRST when planning how to analyze, navigate, or audit a codebase.\nReturns practical examples and recommended workflow for each feature area.\n\nAvailable topics: navigation, analysis, testing, documentation, rules, workflow.\nOmit topic to get the full guide.",
    inputSchema: {
      type: "object",
      properties: {
        topic: {
          type: "string",
          description: "Optional topic filter: navigation, analysis, testing, documentation, rules, workflow"
        }
      }
    }
  },
  get_agent_instructions: {
    name: "get_agent_instructions",
    description: "Get coding guidelines, architectural standards, and JSDoc rules for this project.",
    inputSchema: {
      type: "object",
      properties: {}
    }
  },
  get_custom_rules: {
    name: "get_custom_rules",
    description: "List all custom code analysis rules. Rules are stored in JSON files in rules/ directory.",
    inputSchema: {
      type: "object",
      properties: {}
    }
  },
  set_custom_rule: {
    name: "set_custom_rule",
    description: "Add or update a custom code analysis rule. Creates ruleset if it does not exist.",
    inputSchema: {
      type: "object",
      properties: {
        ruleSet: {
          type: "string",
          description: 'Name of ruleset (e.g., "symbiote", "react", "custom")'
        },
        rule: {
          type: "object",
          description: "Rule definition with id, name, description, pattern, patternType, replacement, severity, filePattern"
        }
      },
      required: [ "ruleSet", "rule" ]
    }
  },
  check_custom_rules: {
    name: "check_custom_rules",
    description: "Run custom rules analysis on a directory. Returns violations found.",
    inputSchema: {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: "Path to scan"
        },
        ruleSet: {
          type: "string",
          description: "Optional: specific ruleset to use"
        },
        severity: {
          type: "string",
          description: "Optional: filter by severity (error/warning/info)"
        }
      },
      required: [ "path" ]
    }
  },
  get_framework_reference: {
    name: "get_framework_reference",
    description: "Get framework-specific AI reference documentation. Auto-detects framework from project or accepts explicit name. Returns full API reference, patterns, and common mistakes as agent context.",
    inputSchema: {
      type: "object",
      properties: {
        framework: {
          type: "string",
          description: 'Framework reference name (e.g., "symbiote-3x"). If omitted, auto-detects from path.'
        },
        path: {
          type: "string",
          description: 'Project path for auto-detection (e.g., "src/")'
        }
      }
    }
  },
  graph_metadata: {
    name: 'graph_metadata',
    description: 'Read and validate project-local graph metadata sidecar. Actions: get|validate',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['get', 'validate'],
          description: 'Metadata action to perform',
        },
        path: {
          type: 'string',
          description: 'Project root path',
        },
        metadata: {
          type: 'object',
          description: 'For validate: metadata object to validate instead of reading the sidecar',
        },
      },
      required: ['action', 'path'],
    },
  }
};

export const TOOLS = [ e.get_skeleton, e.get_focus_zone, e.get_ai_context, e.invalidate_cache, e.get_usage_guide, e.get_agent_instructions, e.get_custom_rules, e.set_custom_rule, e.check_custom_rules, e.get_framework_reference, e.graph_metadata, {
  name: "navigate",
  description: "Navigate the project graph. Actions: expand|deps|usages|call_chain|sub_projects. deps returns code calls plus web template/style/component links when present.",
  inputSchema: {
    type: "object",
    properties: {
      action: {
        type: "string",
        enum: [ "expand", "deps", "usages", "call_chain", "sub_projects" ],
        description: "Navigation action to perform"
      },
      symbol: {
        type: "string",
        description: "Legend symbol or full name (for expand, deps, usages)"
      },
      from: {
        type: "string",
        description: "Starting symbol (for call_chain)"
      },
      to: {
        type: "string",
        description: "Target symbol (for call_chain)"
      },
      path: {
        type: "string",
        description: "Path to scan: the skeleton path whose legend symbols expand/deps resolve, the search scope of usages, the root for call_chain and sub_projects. Default: the last skeleton path, else the workspace root. A folder that holds several projects is refused with the path of one project to pass instead."
      }
    },
    required: [ "action" ]
  }
}, {
  name: "analyze",
  description: "Code quality analysis. Actions: dead_code|similar_functions|complexity|large_files|outdated_patterns|full_analysis|analysis_summary|undocumented",
  inputSchema: {
    type: "object",
    properties: {
      action: {
        type: "string",
        enum: [ "dead_code", "similar_functions", "complexity", "large_files", "outdated_patterns", "full_analysis", "analysis_summary", "undocumented" ],
        description: "Analysis type to run"
      },
      path: {
        type: "string",
        description: "Path to scan"
      },
      minComplexity: {
        type: "number",
        description: "For complexity: minimum threshold (default: 1)"
      },
      onlyProblematic: {
        type: "boolean",
        description: "For complexity/large_files: only show issues"
      },
      threshold: {
        type: "number",
        description: "For similar_functions: min similarity % (default: 60)"
      },
      includeItems: {
        type: "boolean",
        description: "For full_analysis: include individual items"
      },
      level: {
        type: "string",
        enum: [ "tests", "params", "all" ],
        description: "For undocumented: strictness level"
      },
      codeOnly: {
        type: "boolean",
        description: "For outdated_patterns: only check code"
      },
      depsOnly: {
        type: "boolean",
        description: "For outdated_patterns: only check deps"
      }
    },
    required: [ "action", "path" ]
  }
}, {
  name: "testing",
  description: "Test checklist management. Actions: pending|pass|fail|summary|reset",
  inputSchema: {
    type: "object",
    properties: {
      action: {
        type: "string",
        enum: [ "pending", "pass", "fail", "summary", "reset" ],
        description: "Test action to perform"
      },
      path: {
        type: "string",
        description: "Path to scan (for pending, summary)"
      },
      testId: {
        type: "string",
        description: "Test ID (for pass, fail)"
      },
      reason: {
        type: "string",
        description: "Failure reason (for fail)"
      }
    },
    required: [ "action" ]
  }
}, {
  name: "filters",
  description: "Filter configuration. Actions: get|set|add_excludes|remove_excludes|reset",
  inputSchema: {
    type: "object",
    properties: {
      action: {
        type: "string",
        enum: [ "get", "set", "add_excludes", "remove_excludes", "reset" ],
        description: "Filter action to perform"
      },
      excludeDirs: {
        type: "array",
        items: {
          type: "string"
        },
        description: "For set: directories to exclude"
      },
      excludePatterns: {
        type: "array",
        items: {
          type: "string"
        },
        description: "For set: file patterns to exclude"
      },
      useGitignore: {
        type: "boolean",
        description: "For set: use .gitignore patterns"
      },
      includeHidden: {
        type: "boolean",
        description: "For set: include hidden directories"
      },
      dirs: {
        type: "array",
        items: {
          type: "string"
        },
        description: "For add_excludes/remove_excludes"
      }
    },
    required: [ "action" ]
  }
}, {
  name: "jsdoc",
  description: "JSDoc operations. Actions: check_consistency|check_types|generate",
  inputSchema: {
    type: "object",
    properties: {
      action: {
        type: "string",
        enum: [ "check_consistency", "check_types", "generate" ],
        description: "JSDoc action to perform"
      },
      path: {
        type: "string",
        description: "Path to scan"
      },
      name: {
        type: "string",
        description: "For generate: specific function name"
      },
      files: {
        type: "array",
        items: {
          type: "string"
        },
        description: "For check_types: specific files"
      },
      maxDiagnostics: {
        type: "number",
        description: "For check_types: max diagnostics (default: 50)"
      }
    },
    required: [ "action", "path" ]
  }
}, {
  name: "docs",
  description: "Documentation (.ctx) management. Actions: get|generate|check_stale|validate_contracts",
  inputSchema: {
    type: "object",
    properties: {
      action: {
        type: "string",
        enum: [ "get", "generate", "check_stale", "validate_contracts" ],
        description: "Documentation action to perform"
      },
      path: {
        type: "string",
        description: "Project root path"
      },
      file: {
        type: "string",
        description: "For get: specific file docs"
      },
      overwrite: {
        type: "boolean",
        description: "For generate: overwrite existing (merge preserves descriptions)"
      },
      scope: {
        description: 'For generate: "all", "focus" (git diff), or array of file paths'
      },
      strict: {
        type: "boolean",
        description: "For validate_contracts: report functions missing from .ctx"
      }
    },
    required: [ "action", "path" ]
  }
}, {
  name: "compact",
  description: "Compact code operations. Actions: compact_file|edit|compact_all|beautify|expand_file|expand_project|validate_pipeline|get_mode|set_mode",
  inputSchema: {
    type: "object",
    properties: {
      action: {
        type: "string",
        enum: [ "compact_file", "edit", "compact_all", "beautify", "expand_file", "expand_project", "validate_pipeline", "get_mode", "set_mode" ],
        description: "Compact action to perform"
      },
      path: {
        type: "string",
        description: "Path to file or directory"
      },
      symbol: {
        type: "string",
        description: "For edit: function/class name to replace"
      },
      code: {
        type: "string",
        description: "For edit: new code for the symbol"
      },
      beautify: {
        type: "boolean",
        description: "Beautify output (default: true)"
      },
      legend: {
        type: "boolean",
        description: "For compact_file: include export legend"
      },
      dryRun: {
        type: "boolean",
        description: "Preview without modifying"
      },
      mode: {
        type: "number",
        description: "For set_mode: 1 (compact, recommended) or 2 (full)"
      },
      autoValidate: {
        type: "boolean",
        description: "For set_mode: auto-validate after edits"
      },
      stripJSDoc: {
        type: "boolean",
        description: "For set_mode: strip JSDoc when compacting"
      },
      strict: {
        type: "boolean",
        description: "For validate_pipeline: report fns missing from .ctx"
      },
      fix: {
        type: "boolean",
        description: "For validate_pipeline: auto-fix all style issues — generates .ctx documentation from readable code, then minifies (headers, imports, indentation, long names). Bidirectional: expand restores from .ctx."
      }
    },
    required: [ "action" ]
  }
}, {
  name: "db",
  description: "Database analysis. Actions: schema|table_usage|dead_tables",
  inputSchema: {
    type: "object",
    properties: {
      action: {
        type: "string",
        enum: [ "schema", "table_usage", "dead_tables" ],
        description: "Database analysis action"
      },
      path: {
        type: "string",
        description: "Path to scan"
      },
      table: {
        type: "string",
        description: "For table_usage: filter to specific table"
      }
    },
    required: [ "action", "path" ]
  }
} ];
