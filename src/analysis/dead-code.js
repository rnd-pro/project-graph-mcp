import { readFileSync as e, readdirSync as t, statSync as n, existsSync as s } from "fs";

import { join as o, relative as a, resolve as i, dirname as r } from "path";

import { parse as c } from "../../vendor/acorn.mjs";

import * as l from "../../vendor/walk.mjs";

import { shouldExcludeDir as d, shouldExcludeFile as f, parseGitignore as p } from "../core/filters.js";

import { findConsumerFiles, parseJS } from "../core/consumer-files.js";

function m(e, s = e) {
  e === s && p(s);
  const i = [];
  try {
    for (const r of t(e)) {
      const t = o(e, r), c = a(s, t);
      n(t).isDirectory() ? d(r, c) || i.push(...m(t, s)) : !r.endsWith(".js") || r.endsWith(".css.js") || r.endsWith(".tpl.js") ? (r.endsWith(".css.js") || r.endsWith(".tpl.js")) && (f(r, c) || i.push(t)) : f(r, c) || i.push(t);
    }
  } catch (e) {}
  return i;
}

function u(e) {
  let t = i(e);
  for (;t !== r(t); ) {
    if (s(o(t, "package.json"))) return t;
    t = r(t);
  }
  return i(e);
}

// Imports beyond named and default specifiers: namespace imports, re-exports and dynamic
// imports of a literal path. The name "*" marks a module whose exports are all consumed.
function extraImports(ast) {
  const found = [], dynamic = [], destructured = new Set;
  l.simple(ast, {
    ImportDeclaration(node) {
      for (const spec of node.specifiers) "ImportNamespaceSpecifier" === spec.type && found.push({
        name: "*",
        source: node.source.value
      });
    },
    ExportNamedDeclaration(node) {
      if (node.source) for (const spec of node.specifiers) found.push({
        name: spec.local.name ?? spec.local.value,
        source: node.source.value
      });
    },
    ExportAllDeclaration(node) {
      found.push({
        name: "*",
        source: node.source.value
      });
    },
    ImportExpression(node) {
      "Literal" === node.source.type && "string" == typeof node.source.value && dynamic.push(node);
    },
    VariableDeclarator(node) {
      const init = "AwaitExpression" === node.init?.type ? node.init.argument : node.init;
      if ("ImportExpression" !== init?.type || "ObjectPattern" !== node.id.type || "Literal" !== init.source.type) return;
      destructured.add(init);
      for (const prop of node.id.properties) found.push({
        name: "Property" === prop.type && !prop.computed ? prop.key.name ?? prop.key.value : "*",
        source: init.source.value
      });
    }
  });
  for (const node of dynamic) destructured.has(node) || found.push({
    name: "*",
    source: node.source.value
  });
  return found;
}

function h(e) {
  const t = new Set, n = new Set, s = new Set, o = [], a = [], i = parseJS(e);
  if (!i) {
    return {
      definitions: t,
      calls: n,
      exports: s,
      imports: o,
      namedExports: a
    };
  }
  return o.push(...extraImports(i)), l.simple(i, {
    FunctionDeclaration(e) {
      e.id && t.add(e.id.name);
    },
    ClassDeclaration(e) {
      e.id && t.add(e.id.name);
    },
    CallExpression(e) {
      "Identifier" === e.callee.type ? n.add(e.callee.name) : "MemberExpression" === e.callee.type && "Identifier" === e.callee.object.type && n.add(e.callee.object.name);
      for (const t of e.arguments) "Identifier" === t.type && n.add(t.name);
    },
    NewExpression(e) {
      "Identifier" === e.callee.type && n.add(e.callee.name);
    },
    ImportDeclaration(e) {
      const t = e.source.value;
      for (const n of e.specifiers) "ImportSpecifier" === n.type ? o.push({
        name: n.imported.name,
        source: t
      }) : "ImportDefaultSpecifier" === n.type && o.push({
        name: "default",
        source: t
      });
    },
    ExportNamedDeclaration(e) {
      if (e.declaration) if (e.declaration.id) {
        const t = e.declaration.id.name;
        s.add(t), a.push({
          name: t,
          line: e.loc.start.line
        });
      } else if (e.declaration.declarations) for (const t of e.declaration.declarations) if ("Identifier" === t.id.type) {
        const n = t.id.name;
        s.add(n), a.push({
          name: n,
          line: e.loc.start.line
        });
      }
      if (e.specifiers) for (const t of e.specifiers) {
        const n = t.exported.name;
        s.add(n), a.push({
          name: n,
          line: e.loc.start.line
        });
      }
    },
    ExportDefaultDeclaration(e) {
      e.declaration?.id && s.add(e.declaration.id.name);
    }
  }), {
    definitions: t,
    calls: n,
    exports: s,
    imports: o,
    namedExports: a
  };
}

function y(e) {
  const t = [], n = [];
  let s;
  try {
    s = c(e, {
      ecmaVersion: "latest",
      sourceType: "module",
      locations: !0
    });
  } catch (e) {
    return {
      unusedVars: t,
      unusedImports: n
    };
  }
  const o = new Set, a = [], i = [], r = new Set;
  l.simple(s, {
    VariableDeclaration(e) {
      const t = "ExportNamedDeclaration" === e.parent?.type;
      for (const n of e.declarations) "Identifier" === n.id.type && (a.push({
        name: n.id.name,
        line: n.loc.start.line,
        isExported: t
      }), r.add(n.id));
    },
    ImportDeclaration(e) {
      for (const t of e.specifiers) {
        const n = t.local.name, s = "ImportSpecifier" === t.type ? t.imported.name : "ImportDefaultSpecifier" === t.type ? "default" : "*";
        i.push({
          name: s,
          local: n,
          source: e.source.value,
          line: e.loc.start.line
        }), r.add(t.local);
      }
    }
  });
  const d = new Set;
  for (const e of s.body) {
    if ("ExportNamedDeclaration" === e.type && e.declaration) {
      if (e.declaration.declarations) for (const t of e.declaration.declarations) "Identifier" === t.id.type && d.add(t.id.name);
      e.declaration.id && d.add(e.declaration.id.name);
    }
    if ("ExportNamedDeclaration" === e.type && e.specifiers) for (const t of e.specifiers) d.add(t.local.name);
  }
  l.simple(s, {
    Identifier(e) {
      o.add(e.name);
    }
  });
  for (const n of a) {
    if (d.has(n.name)) continue;
    if (n.name.startsWith("_")) continue;
    const s = new RegExp(`\\b${n.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "g"), o = e.match(s);
    o && o.length <= 1 && t.push({
      name: n.name,
      line: n.line
    });
  }
  for (const t of i) {
    if ("*" === t.name) continue;
    const s = new RegExp(`\\b${t.local.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "g"), o = e.match(s);
    o && o.length <= 1 && n.push(t);
  }
  return {
    unusedVars: t,
    unusedImports: n
  };
}

export async function getDeadCode(t) {
  const n = i(t), s = m(t), o = [], d = new Set, f = new Set, p = [], x = new Map, g = findConsumerFiles(u(t));
  for (const t of g) {
    let s;
    try {
      s = e(t, "utf-8");
    } catch {
      continue;
    }
    const o = a(n, t), {imports: c} = h(s);
    for (const e of c) {
      if ("string" != typeof e.source || !e.source.startsWith(".")) continue;
      const s = r(t);
      let c = i(s, e.source);
      /\.[cm]?js$/.test(c) || (c += ".js");
      const l = a(n, c), d = `${e.name}@${l}`;
      x.has(d) || x.set(d, new Set), x.get(d).add(o);
    }
  }
  for (const t of s) {
    const s = e(t, "utf-8"), o = a(n, t), {definitions: i, calls: r, exports: c, namedExports: l} = h(s);
    for (const e of r) d.add(e);
    for (const e of c) f.add(e);
    p.push({
      file: o,
      code: s,
      definitions: i,
      calls: r,
      exports: c,
      namedExports: l
    });
  }
  for (const {file: e, code: t, definitions: n, exports: s} of p) {
    if (e.includes(".test.") || e.includes("/tests/")) continue;
    if (e.endsWith(".css.js") || e.endsWith(".tpl.js")) continue;
    let n;
    try {
      n = c(t, {
        ecmaVersion: "latest",
        sourceType: "module",
        locations: !0
      });
    } catch (e) {
      continue;
    }
    l.simple(n, {
      FunctionDeclaration(t) {
        if (!t.id) return;
        const n = t.id.name;
        s.has(n) || f.has(n) || d.has(n) || n.startsWith("_") || o.push({
          name: n,
          type: "function",
          file: e,
          line: t.loc.start.line,
          reason: "Never called"
        });
      },
      ClassDeclaration(t) {
        if (!t.id) return;
        const n = t.id.name;
        s.has(n) || f.has(n) || d.has(n) || o.push({
          name: n,
          type: "class",
          file: e,
          line: t.loc.start.line,
          reason: "Never instantiated"
        });
      }
    });
  }
  for (const {file: e, calls: t, namedExports: n} of p) if (!e.includes(".test.") && !e.includes("/tests/")) for (const s of n) {
    if (t.has(s.name)) continue;
    const n = `${s.name}@${e}`, a = x.get(n), all = x.get(`*@${e}`);
    a && 0 !== a.size || all && 0 !== all.size || o.push({
      name: s.name,
      type: "export",
      file: e,
      line: s.line,
      reason: "Exported but never imported"
    });
  }
  for (const {file: e, code: t} of p) {
    if (e.includes(".test.") || e.includes("/tests/")) continue;
    if (e.endsWith(".css.js") || e.endsWith(".tpl.js")) continue;
    const {unusedVars: n, unusedImports: s} = y(t);
    for (const t of n) o.push({
      name: t.name,
      type: "variable",
      file: e,
      line: t.line,
      reason: "Declared but never used"
    });
    for (const t of s) o.push({
      name: t.local,
      type: "import",
      file: e,
      line: t.line,
      reason: `Imported from '${t.source}' but never used`
    });
  }
  const D = {
    function: o.filter(e => "function" === e.type).length,
    class: o.filter(e => "class" === e.type).length,
    export: o.filter(e => "export" === e.type).length,
    variable: o.filter(e => "variable" === e.type).length,
    import: o.filter(e => "import" === e.type).length
  };
  return {
    total: o.length,
    byType: D,
    items: o.slice(0, 50)
  };
}
