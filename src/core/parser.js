import { readFileSync as e, readdirSync as s, statSync as t, existsSync as n } from "fs";

import { join as r, relative as o, resolve as i, dirname as q } from "path";

import { parse as a } from "../../vendor/acorn.mjs";

import * as c from "../../vendor/walk.mjs";

import { shouldExcludeDir as l, shouldExcludeFile as p, parseGitignore as u } from "./filters.js";

import { parseTypeScript as f } from "../lang/lang-typescript.js";

import { parsePython as d } from "../lang/lang-python.js";

import { parseGo as m } from "../lang/lang-go.js";

import { parseSQL as h, extractSQLFromString as y, isSQLString as g } from "../lang/lang-sql.js";

const x = [ ".js", ".ts", ".tsx", ".py", ".go", ".sql" ];

export async function parseFile(e, s) {
  const t = {
    file: s,
    classes: [],
    functions: [],
    imports: [],
    exports: [],
    importSources: [],
    web: {
      registrations: [],
      eventListeners: [],
      dispatches: [],
      subscriptions: []
    }
  }, n = [];
  let r;
  try {
    r = a(e, {
      ecmaVersion: "latest",
      sourceType: "module",
      locations: !0,
      onComment: n
    });
  } catch (e) {
    return t;
  }
  const o = function(e, s) {
    const t = new Map;
    for (const n of e) {
      if ("Block" !== n.type || !n.value.startsWith("*")) continue;
      const e = "/*" + n.value + "*/", r = s.slice(0, n.end).split("\n").length, o = [], i = /@param\s+\{/g;
      let a;
      for (;null !== (a = i.exec(e)); ) {
        let s = 1, t = a.index + a[0].length;
        for (;t < e.length && s > 0; ) "{" === e[t] ? s++ : "}" === e[t] && s--, t++;
        if (0 !== s) continue;
        const n = e.slice(a.index + a[0].length, t - 1), r = e.slice(t).match(/^\s+(\[?\w+(?:\.\w+)*\]?)/);
        if (!r) continue;
        let i = r[1];
        i.startsWith("[") && (i = i.slice(1)), i.endsWith("]") && (i = i.slice(0, -1)),
        i.includes(".") || o.push({
          name: i,
          type: n
        });
      }
      let c = null;
      const l = e.match(/@returns?\s+\{([^}]+)\}/);
      l && (c = l[1]), (o.length > 0 || c) && t.set(r, {
        params: o,
        returns: c
      });
    }
    return t;
  }(n, e), i = new Set;
  c.simple(r, {
    ImportDeclaration(e) {
      const _names = [];
      for (const s of e.specifiers) "ImportDefaultSpecifier" === s.type ? (t.imports.push(s.local.name),
      _names.push(s.local.name)) : "ImportSpecifier" === s.type && (t.imports.push(s.imported.name),
      _names.push(s.imported.name));
      if (e.source && e.source.value) {
        t.importSources.push({
          s: e.source.value,
          n: _names
        });
      }
    },
    ExportNamedDeclaration(e) {
      if (e.declaration) if (e.declaration.id) i.add(e.declaration.id.name); else if (e.declaration.declarations) for (const s of e.declaration.declarations) i.add(s.id.name);
      if (e.specifiers) for (const s of e.specifiers) i.add(s.exported.name);
    },
    ExportDefaultDeclaration(e) {
      e.declaration && e.declaration.id && i.add(e.declaration.id.name);
    },
    CallExpression(e) {
      const s = C(e);
      s?.tag && t.web.registrations.push(s);
      const n = P(e);
      n && N(n.name, t.web[n.type]);
      N(H(e), t.web.subscriptions);
    },
    ClassDeclaration(e) {
      const n = {
        name: e.id?.name || 'default',
        extends: e.superClass ? e.superClass.name : null,
        methods: [],
        properties: [],
        calls: [],
        dbReads: [],
        dbWrites: [],
        file: s,
        line: e.loc.start.line,
        start: e.start
      };
      for (let member of e.body.body) {
        if (member.type === 'MethodDefinition' && member.key.name !== 'constructor') {
          n.methods.push(member.key.name);
          extractDbAccess(member.value.body, n.dbReads, n.dbWrites);
        } else if (member.type === 'PropertyDefinition' && member.key.name === 'init$'
          && member.value?.type === 'ObjectExpression') {
          for (let property of member.value.properties) {
            if (property.key?.name) n.properties.push(property.key.name);
          }
        }
      }
      t.classes.push(n);
    },
    FunctionDeclaration(e) {
      if (e.id) {
        const n = e.params.map(e => "Identifier" === e.type ? e.name : "AssignmentPattern" === e.type && "Identifier" === e.left.type ? e.left.name + "=" : "RestElement" === e.type && "Identifier" === e.argument.type ? "..." + e.argument.name : "ObjectPattern" === e.type ? "options" : "?"), r = function(e, s) {
          for (let t = 1; t <= 3; t++) {
            const n = e.get(s - t);
            if (n) return n;
          }
          return null;
        }(o, e.loc.start.line), i = function(e, s) {
          if (!s || 0 === s.params.length) return e;
          const t = new Map;
          for (const e of s.params) t.set(e.name, e.type);
          return e.map(e => {
            const s = e.startsWith("..."), n = e.endsWith("=");
            let r = e;
            s && (r = r.slice(3)), n && (r = r.slice(0, -1));
            let o = t.get(r);
            return o ? (o.startsWith("...") && (o = o.slice(3)), `${s ? "..." : ""}${r}:${o}${n ? "=" : ""}`) : e;
          });
        }(n, r), a = {
          name: e.id.name,
          exported: !1,
          params: i,
          async: e.async || !1,
          returns: r?.returns || null,
          calls: [],
          dbReads: [],
          dbWrites: [],
          file: s,
          line: e.loc.start.line,
          start: e.start
        };
        extractDbAccess(e.body, a.dbReads, a.dbWrites);
        t.functions.push(a);
      }
    }
  });
  for (const e of t.functions) e.exported = i.has(e.name);
  t.exports = [ ...i ];
  let evidence = collectCallEvidence(r);
  t.callables = evidence.callables;
  t.bindings = evidence.exports;
  let definitions = new Map(t.callables.map(item => [item.key, item]));
  for (let item of t.functions) {
    let definition = definitions.get(item.start);
    if (definition) item.calls = definition.calls.map(call => call.name);
  }
  let classes = new Map(t.classes.map(item => [item.start, item]));
  for (let definition of t.callables) {
    let owner = classes.get(definition.owner);
    if (!owner) continue;
    for (let { name } of definition.calls) {
      let displayName = name.startsWith('this.') ? name.slice(5) : name;
      if (!owner.calls.includes(displayName)) owner.calls.push(displayName);
    }
  }
  return t;
}

const CALLABLE_TYPES = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);

function propertyName(node) {
  if (!node) return null;
  if (node.type === 'Identifier' || node.type === 'PrivateIdentifier') return node.name;
  return node.type === 'Literal' && typeof node.value === 'string' ? node.value : null;
}

function newScope(parent, caller = null, receiver = null, functionBoundary = false) {
  return { parent, caller, receiver, functionBoundary, bindings: new Map() };
}

function lookupBinding(scope, name) {
  for (let current = scope; current; current = current.parent) {
    if (current.bindings.has(name)) return current.bindings.get(name);
  }
  return null;
}

class CallEvidenceCollector {
  constructor() {
    this.root = newScope(null, null, null, true);
    this.callables = [];
    this.definitions = new Map();
    this.pending = [];
    this.writes = [];
    this.exports = [];
  }

  define(node, name, kind, owner = null) {
    let item = {
      key: node.start, name, kind, owner: owner?.key ?? null,
      line: node.loc.start.line, start: node.start, end: node.end, calls: [], exported: false,
    };
    this.callables.push(item);
    this.definitions.set(item.key, item);
    if (owner && !owner.accessor) {
      let slot = owner.slot ? `${owner.slot}:${name}` : name;
      owner.members.set(slot, { key: item.key });
    }
    return item;
  }

  bindPattern(pattern, scope, binding = null) {
    if (!pattern) return;
    if (pattern.type === 'Identifier') scope.bindings.set(pattern.name, binding);
    else if (pattern.type === 'AssignmentPattern') this.bindPattern(pattern.left, scope);
    else if (pattern.type === 'RestElement') this.bindPattern(pattern.argument, scope);
    else if (pattern.type === 'ArrayPattern') {
      for (let item of pattern.elements) this.bindPattern(item, scope);
    } else if (pattern.type === 'ObjectPattern') {
      for (let item of pattern.properties) this.bindPattern(item.value || item.argument, scope);
    }
  }

  visitChildren(node, scope) {
    for (let value of Object.values(node)) {
      if (Array.isArray(value)) {
        for (let child of value) if (child?.type) this.visit(child, scope);
      } else if (value?.type) {
        this.visit(value, scope);
      }
    }
  }

  visitFunction(node, scope, name, owner = null) {
    let item = name ? this.define(node, name, 'function', owner) : null;
    if (node.type === 'FunctionDeclaration' && node.id && item) {
      scope.bindings.set(node.id.name, { key: item.key });
    }
    let receiver = owner || (node.type === 'ArrowFunctionExpression' ? scope.receiver : null);
    let inner = newScope(scope, item || scope.caller, receiver, true);
    if (node.id && item) inner.bindings.set(node.id.name, { key: item.key });
    for (let param of node.params) this.bindPattern(param, inner);
    for (let param of node.params) this.visit(param, inner);
    this.visit(node.body, inner);
    return item;
  }

  visitClass(node, scope, name) {
    let className = name || node.id?.name;
    let item = className && this.define(node, className, 'class');
    let container = { key: item?.key, members: new Map() };
    if (item) item.members = container.members;
    let inner = newScope(scope);
    if (node.id && item) inner.bindings.set(node.id.name, { key: item.key });
    if (node.superClass) this.visit(node.superClass, scope);
    for (let member of node.body.body) this.visitClassMember(member, inner, container, item);
    return item && { key: item.key };
  }

  visitClassMember(member, scope, container, item) {
    if (member.computed) this.visit(member.key, scope);
    let key = !member.computed && propertyName(member.key);
    let owner = {
      ...container, slot: member.static ? 'static' : 'instance',
      accessor: member.kind === 'get' || member.kind === 'set',
    };
    let inner = newScope(scope, null, owner);
    if (key && item && (member.type === 'MethodDefinition'
      || (member.type === 'PropertyDefinition' && CALLABLE_TYPES.has(member.value?.type)))) {
      let value = this.visitValue(member.value, inner, key, owner);
      if (value) {
        let method = this.definitions.get(value.key);
        method.start = member.start;
        method.static = member.static;
        method.accessor = owner.accessor;
      }
    } else if (member.type === 'StaticBlock') {
      this.visitChildren(member, inner);
    } else if (member.value) {
      this.visit(member.value, inner);
    }
  }

  visitObject(node, scope, name) {
    let container = { name, members: new Map() };
    for (let prop of node.properties) {
      let key = !prop.computed && propertyName(prop.key);
      if (prop.computed) this.visit(prop.key, scope);
      if (prop.type === 'Property' && key && CALLABLE_TYPES.has(prop.value.type)) {
        let accessor = prop.kind === 'get' || prop.kind === 'set';
        let owner = { ...container, accessor };
        let value = this.visitValue(prop.value, scope, key, prop.method ? owner : null);
        if (value && prop.method) this.definitions.get(value.key).start = prop.start;
        if (value && !prop.method && !accessor) container.members.set(key, value);
      } else if (prop.type === 'Property' && key
        && (prop.value.type === 'Identifier' || prop.value.type === 'MemberExpression')) {
        this.visit(prop.value, scope);
        container.members.set(key, { alias: prop.value, scope });
      } else {
        this.visit(prop.value || prop.argument, scope);
      }
    }
    return { object: container };
  }

  visitValue(node, scope, name = null, owner = null) {
    if (!node) return null;
    if (CALLABLE_TYPES.has(node.type)) {
      let item = this.visitFunction(node, scope, name || node.id?.name, owner);
      return item && { key: item.key };
    }
    if (node.type === 'ClassExpression' || node.type === 'ClassDeclaration') {
      return this.visitClass(node, scope, name);
    }
    if (node.type === 'ObjectExpression') return this.visitObject(node, scope, name);
    if (node.type === 'NewExpression') {
      this.visit(node, scope);
      return { instance: node.callee, scope };
    }
    if (node.type === 'Identifier' || node.type === 'MemberExpression') {
      this.visit(node, scope);
      return { alias: node, scope };
    }
    this.visit(node, scope);
    return null;
  }

  visitExport(node, scope) {
    let declaration = node.declaration;
    if (declaration) {
      if (node.type === 'ExportDefaultDeclaration') {
        if (declaration.id) this.exports.push(['default', declaration.id.name]);
        else {
          let value = this.visitValue(declaration, scope, 'default');
          if (value) this.exports.push(['default', value]);
          return;
        }
      } else if (declaration.id) {
        this.exports.push([declaration.id.name, declaration.id.name]);
      } else if (declaration.type === 'VariableDeclaration') {
        for (let entry of declaration.declarations) {
          if (entry.id.type === 'Identifier') this.exports.push([entry.id.name, entry.id.name]);
        }
      }
      this.visit(declaration, scope);
    }
    if (!node.source) {
      for (let spec of node.specifiers || []) {
        this.exports.push([propertyName(spec.exported), spec.local.name]);
      }
    }
  }

  visitVariables(node, scope) {
    let destination = scope;
    if (node.kind === 'var') {
      while (!destination.functionBoundary) destination = destination.parent;
    }
    for (let entry of node.declarations) {
      let name = entry.id.type === 'Identifier' ? entry.id.name : null;
      let value = this.visitValue(entry.init, scope, name);
      this.bindPattern(entry.id, destination, value);
    }
  }

  visit(node, scope) {
    if (!node) return;
    switch (node.type) {
      case 'ImportDeclaration':
        for (let spec of node.specifiers) {
          let name = spec.type === 'ImportDefaultSpecifier' ? 'default'
            : spec.type === 'ImportNamespaceSpecifier' ? '*' : propertyName(spec.imported);
          scope.bindings.set(spec.local.name, { source: node.source.value, name });
        }
        break;
      case 'ExportNamedDeclaration':
      case 'ExportDefaultDeclaration':
        this.visitExport(node, scope);
        break;
      case 'VariableDeclaration':
        this.visitVariables(node, scope);
        break;
      case 'FunctionDeclaration':
        this.visitFunction(node, scope, node.id?.name);
        break;
      case 'ClassDeclaration': {
        let value = this.visitClass(node, scope, node.id?.name);
        if (node.id) scope.bindings.set(node.id.name, value);
        break;
      }
      case 'ObjectExpression':
      case 'ClassExpression':
        this.visitValue(node, scope);
        break;
      case 'BlockStatement':
      case 'CatchClause':
      case 'ForStatement':
      case 'ForInStatement':
      case 'ForOfStatement': {
        let inner = newScope(scope, scope.caller, scope.receiver);
        if (node.type === 'CatchClause') this.bindPattern(node.param, inner);
        if ((node.type === 'ForInStatement' || node.type === 'ForOfStatement')
          && node.left.type !== 'VariableDeclaration') {
          this.writes.push({ target: node.left, scope: inner });
        }
        this.visitChildren(node, inner);
        break;
      }
      case 'SwitchStatement': {
        this.visit(node.discriminant, scope);
        let inner = newScope(scope, scope.caller, scope.receiver);
        for (let entry of node.cases) this.visit(entry, inner);
        break;
      }
      case 'CallExpression':
      case 'NewExpression':
        if (scope.caller) this.pending.push({ caller: scope.caller, callee: node.callee, scope });
        this.visitChildren(node, scope);
        break;
      case 'AssignmentExpression':
      case 'UpdateExpression': {
        let target = node.left || node.argument;
        this.writes.push({ target, scope });
        this.visitChildren(node, scope);
        break;
      }
      default:
        if (CALLABLE_TYPES.has(node.type)) this.visitFunction(node, scope, node.id?.name);
        else this.visitChildren(node, scope);
    }
  }

  resolve(expression, scope, seen = new Set()) {
    if (!expression) return null;
    if (expression.type === 'ChainExpression') return this.resolve(expression.expression, scope, seen);
    if (expression.type === 'Identifier') {
      return this.dereference(lookupBinding(scope, expression.name), seen);
    }
    if (expression.type !== 'MemberExpression' || expression.computed) return null;
    let member = propertyName(expression.property);
    if (!member) return null;
    let access = expression.object.type === 'NewExpression' ? 'instance' : null;
    let object = expression.object.type === 'ThisExpression' ? scope.receiver
      : expression.object.type === 'NewExpression' ? this.resolve(expression.object.callee, scope, seen)
      : this.resolve(expression.object, scope, seen);
    if (object?.instance) {
      access = 'instance';
      object = this.resolve(object.instance, object.scope, seen);
    }
    if (!object) return null;
    if (object.source && object.name === '*') return { source: object.source, name: member };
    if (object.source) return { ...object, member, access: access || 'static' };
    let container = object.object || object;
    let members = container.members || this.definitions.get(container.key)?.members;
    let slot = access || container.slot
      || (this.definitions.get(container.key)?.kind === 'class' ? 'static' : null);
    return this.dereference(members?.get(slot ? `${slot}:${member}` : member), seen);
  }

  dereference(binding, seen = new Set()) {
    if (!binding || seen.has(binding)) return null;
    seen.add(binding);
    if (binding.alias) return this.resolve(binding.alias, binding.scope, seen);
    return binding;
  }

  invalidateWrite(target, scope) {
    if (!target) return;
    if (target.type === 'Identifier') {
      for (let current = scope; current; current = current.parent) {
        if (current.bindings.has(target.name)) {
          current.bindings.set(target.name, null);
          break;
        }
      }
    } else if (target.type === 'MemberExpression') {
      let object = target.object.type === 'ThisExpression' ? scope.receiver
        : this.resolve(target.object, scope);
      let container = object?.object || object;
      let members = container?.members || this.definitions.get(container?.key)?.members;
      if (!members) return;
      let member = !target.computed && propertyName(target.property);
      if (!member) members.clear();
      else {
        let slot = container.slot
          || (this.definitions.get(container.key)?.kind === 'class' ? 'static' : null);
        members.delete(slot ? `${slot}:${member}` : member);
      }
    } else if (target.type === 'ObjectPattern' || target.type === 'ArrayPattern') {
      for (let item of target.properties || target.elements) {
        this.invalidateWrite(item?.value || item?.argument || item, scope);
      }
    } else if (target.type === 'AssignmentPattern' || target.type === 'RestElement') {
      this.invalidateWrite(target.left || target.argument, scope);
    }
  }

  finish() {
    for (let { target, scope } of this.writes) this.invalidateWrite(target, scope);
    for (let { caller, callee, scope } of this.pending) {
      let name = callText(callee);
      if (!name) continue;
      let target = this.resolve(callee, scope);
      if (target && (target.key !== undefined || target.source)) caller.calls.push({ name, target });
      else caller.calls.push({ name });
    }
    let exported = Object.create(null);
    for (let [name, binding] of this.exports) {
      let value = typeof binding === 'string' ? this.root.bindings.get(binding) : binding;
      value = this.dereference(value);
      if (value?.key !== undefined) {
        exported[name] = value.key;
        this.definitions.get(value.key).exported = true;
      } else if (value?.object) {
        let members = Object.create(null);
        for (let [member, item] of value.object.members) {
          let target = this.dereference(item);
          if (target?.key !== undefined) members[member] = target.key;
        }
        exported[name] = { members };
      }
    }
    for (let item of this.callables) delete item.members;
    return { callables: this.callables, exports: exported };
  }
}

function callText(node) {
  if (node.type === 'ChainExpression') return callText(node.expression);
  if (node.type === 'Identifier') return node.name;
  if (node.type === 'ThisExpression') return 'this';
  if (node.type === 'NewExpression') {
    let callee = callText(node.callee);
    return callee && `new ${callee}()`;
  }
  if (node.type === 'MemberExpression' && !node.computed) {
    let object = callText(node.object);
    return object && `${object}.${propertyName(node.property)}`;
  }
  return null;
}

function collectCallEvidence(ast) {
  let collector = new CallEvidenceCollector();
  collector.visit(ast, collector.root);
  return collector.finish();
}

const b = new Set([ "query", "execute", "raw", "exec", "queryFile", "none", "one", "many", "any", "oneOrNone", "manyOrNone", "result" ]);

function extractDbAccess(e, t, n) {
  e && c.simple(e, {
    CallExpression(e) {
      if (t && n) {
        const s = function(e) {
          const s = e.callee;
          return "MemberExpression" === s.type && "Identifier" === s.property.type ? s.property.name : null;
        }(e);
        if (s && b.has(s) && e.arguments.length > 0) {
          const s = function(e) {
            return e ? "Literal" === e.type && "string" == typeof e.value ? e.value : "TemplateLiteral" === e.type ? S(e) : null : null;
          }(e.arguments[0]);
          if (s && g(s)) {
            const e = y(s);
            e.reads.forEach(e => {
              t.includes(e) || t.push(e);
            }), e.writes.forEach(e => {
              n.includes(e) || n.push(e);
            });
          }
        }
      }
    },
    TaggedTemplateExpression(e) {
      if (!t || !n) return;
      const s = function(e) {
        return "Identifier" === e.type ? e.name : "MemberExpression" === e.type && "Identifier" === e.property.type ? e.property.name : null;
      }(e.tag);
      if (s && /sql/i.test(s)) {
        const s = S(e.quasi);
        if (s) {
          const e = y(s);
          e.reads.forEach(e => {
            t.includes(e) || t.push(e);
          }), e.writes.forEach(e => {
            n.includes(e) || n.push(e);
          });
        }
      }
    },
    TemplateLiteral(e) {
      if (!t || !n) return;
      const s = S(e);
      if (s && g(s)) {
        const e = y(s);
        e.reads.forEach(e => {
          t.includes(e) || t.push(e);
        }), e.writes.forEach(e => {
          n.includes(e) || n.push(e);
        });
      }
    },
    Literal(e) {
      if (t && n && "string" == typeof e.value && g(e.value)) {
        const s = y(e.value);
        s.reads.forEach(e => {
          t.includes(e) || t.push(e);
        }), s.writes.forEach(e => {
          n.includes(e) || n.push(e);
        });
      }
    }
  });
}

function S(e) {
  if (!e || !e.quasis) return "";
  let s = "";
  for (let t = 0; t < e.quasis.length; t++) s += e.quasis[t].value.cooked || e.quasis[t].value.raw || "",
  t < e.expressions?.length && (s += "$" + (t + 1));
  return s;
}

function A(e) {
  return "Literal" === e?.type && "string" == typeof e.value ? e.value : "TemplateLiteral" === e?.type && 0 === e.expressions?.length ? S(e) : null;
}

function M(e) {
  return "Identifier" === e?.type ? e.name : "Literal" === e?.type && "string" == typeof e.value ? e.value : null;
}

function C(e) {
  const s = e?.callee;
  if ("MemberExpression" !== s?.type) return null;
  const t = M(s.property), n = s.object;
  if ("reg" === t) return {
    tag: A(e.arguments?.[0]),
    className: "Identifier" === n?.type ? n.name : null
  };
  if ("define" === t && "Identifier" === n?.type && "customElements" === n.name) return {
    tag: A(e.arguments?.[0]),
    className: "Identifier" === e.arguments?.[1]?.type ? e.arguments[1].name : null
  };
  return null;
}

function P(e) {
  const s = e?.callee;
  if ("MemberExpression" !== s?.type) return null;
  const t = M(s.property);
  if ("addEventListener" === t) return {
    type: "eventListeners",
    name: A(e.arguments?.[0])
  };
  if ("dispatchEvent" === t) {
    const s = e.arguments?.[0], t = "NewExpression" === s?.type && ("Identifier" === s.callee?.type && ("CustomEvent" === s.callee.name || "Event" === s.callee.name)) ? A(s.arguments?.[0]) : null;
    return t ? {
      type: "dispatches",
      name: t
    } : null;
  }
  return null;
}

function H(e) {
  const s = e?.callee;
  if ("MemberExpression" !== s?.type) return null;
  const t = M(s.property);
  return "sub" === t || "pub" === t || "multiPub" === t ? A(e.arguments?.[0]) : null;
}

function N(e, s) {
  e && Array.isArray(s) && !s.includes(e) && s.push(e);
}

export function discoverSubProjects(a) {
  const c = i(a), l = [], p = [ "packages", "apps", "services", "modules", "libs", "plugins" ];
  for (const i of p) {
    const a = r(c, i);
    if (n(a)) try {
      for (const i of s(a)) {
        const s = r(a, i), p = r(s, "package.json");
        if (t(s).isDirectory() && n(p)) try {
          const t = JSON.parse(e(p, "utf-8"));
          l.push({
            name: t.name || i,
            path: o(c, s),
            absolutePath: s
          });
        } catch {
          l.push({
            name: i,
            path: o(c, s),
            absolutePath: s
          });
        }
      }
    } catch {}
  }
  return l;
}

/**
 * Parse the filtered inventory, optionally using the exact inputs captured for cache validation.
 * @param {string} root
 * @param {{ recursive?: boolean, sources?: Map<string, Buffer> }} [options]
 * @returns {Promise<object>}
 */
export async function parseProject(root, options = {}) {
  let sources = options.sources;
  let inputs = sources ?? new Set(findJSFiles(root, root, true).map(file => i(file)));
  let read = file => sources ? sources.get(i(file)).toString('utf8') : e(file, 'utf8');
  const n = {
    files: [],
    classes: [],
    functions: [],
    imports: [],
    exports: [],
    tables: [],
    fileImports: {},
    callables: {},
    bindings: {},
    web: []
  };
  let a = i(root);
  let l = {};
  for (let s of inputs.keys()) try {
    if (!isSource(s)) continue;
    let t = read(s), r = o(a, s), i = await v(t, r);
    n.files.push(r), n.classes.push(...i.classes), n.functions.push(...i.functions),
    n.imports.push(...i.imports), n.exports.push(...i.exports), i.tables?.length && n.tables.push(...i.tables);
    if (i.importSources?.length) n.fileImports[r] = i.importSources;
    if (i.callables) {
      n.callables[r] = i.callables;
      n.bindings[r] = i.bindings;
    }
    i.web && (l[r] = i.web);
  } catch (e) {}
  if (options.recursive) {
    let e = discoverSubProjects(root);
    n.subProjects = [];
    for (const s of e) try {
      const e = await parseProject(s.absolutePath);
      for (const t of e.files) n.files.push(r(s.path, t));
      for (const t of e.classes) t.file = r(s.path, t.file), n.classes.push(t);
      for (const t of e.functions) t.file = r(s.path, t.file), n.functions.push(t);
      for (let [file, entries] of Object.entries(e.callables)) {
        let path = r(s.path, file);
        n.callables[path] = entries;
        n.bindings[path] = e.bindings[file];
      }
      for (let [file, imports] of Object.entries(e.fileImports)) n.fileImports[r(s.path, file)] = imports;
      n.imports.push(...e.imports), n.exports.push(...e.exports), e.tables?.length && n.tables.push(...e.tables),
      e.web?.length && n.web.push(...e.web.map(e => ({
        ...e,
        file: e.file ? r(s.path, e.file) : e.file,
        template: e.template ? r(s.path, e.template) : e.template,
        style: e.style ? r(s.path, e.style) : e.style
      }))),
      n.subProjects.push({
        name: s.name,
        path: s.path,
        files: e.files.length
      });
    } catch {}
  }
  n.web.push(...buildWebComponents(n, l, a, read, inputs));
  n.imports = [...new Set(n.imports)];
  n.exports = [...new Set(n.exports)];
  return n;
}

function buildWebComponents(e, s, t, read, inputs) {
  const n = [];
  for (const r of e.classes || []) {
    const o = s[r.file];
    if (!o) continue;
    let imports = e.fileImports?.[r.file] || [];
    let template = imports.find(item => item.s?.endsWith('.tpl.js'))?.s;
    let style = imports.find(item => item.s?.endsWith('.css.js'))?.s;
    let l = resolveImportFile(t, r.file, template, inputs);
    let p = resolveImportFile(t, r.file, style, inputs);
    let u = o.registrations.find(item => item.className === r.name)
      || (o.registrations.length === 1 ? o.registrations[0] : null);
    if (!l && !p && !u?.tag && r.extends !== 'Symbiote') continue;
    let f = l ? readTemplateMetadata(t, l, u?.tag, read) : {};
    let d = p ? readStyleMetadata(t, p, read) : {};
    n.push({
      className: r.name,
      tag: u?.tag || null,
      file: r.file,
      template: l,
      style: p,
      children: f.children || [],
      refs: f.refs || [],
      bindings: f.bindings || [],
      templateEvents: f.events || [],
      itemTags: f.itemTags || [],
      eventListeners: o.eventListeners || [],
      dispatches: o.dispatches || [],
      subscriptions: o.subscriptions || [],
      cssTokens: d.tokens || []
    });
  }
  return n;
}

// Only read metadata from files selected for this scan. An import does not grant access.
function resolveImportFile(root, owner, source, inputs) {
  if (!source?.startsWith('.')) return null;
  let file = i(root, q(owner), source);
  return inputs.has(file) ? o(root, file).replaceAll('\\', '/') : null;
}

function readTemplateMetadata(s, t, n, read) {
  try {
    let o = read(r(s, t)), i = extractBindings(o);
    return {
      children: U([ ...o.matchAll(/<([a-z][\w.-]*-[\w.-]*)\b/g) ].map(e => e[1]).filter(e => e !== n)),
      refs: U([ ...o.matchAll(/\bref=["']([^"']+)["']/g) ].map(e => e[1])),
      bindings: i.bindings,
      events: i.events,
      itemTags: U([ ...o.matchAll(/["']item-tag["']\s*:\s*["']([^"']+)["']/g) ].map(e => e[1]))
    };
  } catch {
    return {};
  }
}

function extractBindings(e) {
  const s = [], t = [];
  for (const n of e.matchAll(/\$\{\{([\s\S]*?)\}\}/g)) {
    const e = n[1] || "";
    for (const n of e.matchAll(/["']?([@:\w.-]+)["']?\s*:\s*["']([^"']+)["']/g)) s.push(`${n[1]}:${n[2]}`),
    n[1].startsWith("on") && t.push(n[1].slice(2).toLowerCase());
  }
  return {
    bindings: U(s),
    events: U(t)
  };
}

function readStyleMetadata(s, t, read) {
  try {
    let n = read(r(s, t));
    return {
      tokens: U([ ...n.matchAll(/--[a-zA-Z0-9_-]+/g) ].map(e => e[0]))
    };
  } catch {
    return {};
  }
}

function U(e) {
  return [ ...new Set((e || []).map(e => String(e || "").trim()).filter(Boolean)) ];
}

async function v(e, s) {
  return s.endsWith(".sql") ? h(e, s) : s.endsWith(".py") ? d(e, s) : s.endsWith(".go") ? m(e, s) : s.endsWith(".ts") || s.endsWith(".tsx") ? f(e, s) : parseFile(e, s);
}

function isSource(file) {
  return !file.endsWith('.css.js') && !file.endsWith('.tpl.js');
}

// Keep graph inputs and the file list within the same filtered directory tree.
// Dirents exclude symlinks and special files without following their targets.
function scanFiles(dir, root, accept) {
  if (dir === root) u(root);
  let files = [];
  let parent = o(root, dir);
  for (let entry of s(dir, { withFileTypes: true })) {
    let name = entry.name;
    let file = r(dir, name);
    if (entry.isDirectory()) {
      if (!l(name, parent)) files.push(...scanFiles(file, root, accept));
    } else if (entry.isFile() && accept(name) && !p(name, parent)) {
      files.push(file);
    }
  }
  return files;
}

/**
 * Templates and styles are graph inputs but are never parsed as regular source files.
 * @param {string} dir
 * @param {string} [root]
 * @param {boolean} [includeComponents]
 * @returns {string[]}
 */
export function findJSFiles(dir, root = dir, includeComponents = false) {
  return scanFiles(dir, root, name =>
    (includeComponents || isSource(name)) && x.some(ext => name.endsWith(ext)));
}

/**
 * @param {string} dir
 * @param {string} [root]
 * @returns {string[]}
 */
export function findAllProjectFiles(dir, root = dir) {
  return scanFiles(dir, root, () => true).map(file => o(root, file));
}
