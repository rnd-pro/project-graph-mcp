import { posix } from 'node:path';

/**
 * @param {string[]} s
 * @returns {Record<string, string>}
 */
export function minifyLegend(s) {
  const t = Object.create(null), o = new Set;
  for (const n of s) {
    let s = e(n), c = 1;
    for (;o.has(s); ) s = e(n) + c, c++;
    o.add(s), t[n] = s;
  }
  return t;
}

function e(e) {
  const s = e.replace(/[a-z]/g, "");
  if (s.length >= 2) return s.slice(0, 3);
  const t = e.match(/[A-Z]/g);
  return t && t.length > 0 ? e[0].toLowerCase() + t[0] : e.slice(0, 2);
}

const WEB_LIMIT = 16;

function compactList(e, s = WEB_LIMIT) {
  return [ ...new Set((e || []).map(e => String(e || "").trim()).filter(Boolean)) ].slice(0, s);
}

function compactWeb(e) {
  const s = {
    tag: e.tag || void 0,
    file: e.file || void 0,
    template: e.template || void 0,
    style: e.style || void 0,
    children: compactList(e.children),
    refs: compactList(e.refs),
    bindings: compactList(e.bindings),
    events: compactList([ ...(e.templateEvents || []), ...(e.eventListeners || []) ]),
    dispatches: compactList(e.dispatches),
    subscriptions: compactList(e.subscriptions),
    itemTags: compactList(e.itemTags),
    tokens: compactList(e.cssTokens)
  };
  for (const [e, t] of Object.entries(s)) (Array.isArray(t) && 0 === t.length || void 0 === t) && delete s[e];
  return s;
}

// Resolve imports only against the inventory admitted by the scanner.
function importedFile(file, source, files) {
  if (!source?.startsWith('./') && !source?.startsWith('../')) return null;
  let path = posix.normalize(posix.join(posix.dirname(file), source));
  return [path, path + '.js', posix.join(path, 'index.js')].find(item => files.has(item)) || null;
}

function graphDefinitions(project) {
  let definitions = [];
  let byKey = new Map();
  let add = item => {
    let key = definitionKey(item.file, item.key);
    if (byKey.has(key)) return;
    byKey.set(key, item);
    definitions.push(item);
  };
  let parsed = project.callables || {};
  let parsedByKey = new Map();
  for (let [file, entries] of Object.entries(parsed)) {
    for (let entry of entries) parsedByKey.set(definitionKey(file, entry.key), entry);
  }
  let find = item => parsedByKey.get(definitionKey(item.file, item.start));
  for (let item of project.classes || []) {
    let definition = find(item);
    let legacy = {
      ...item, key: `class:${item.line}:${item.name}`, kind: 'class', data: item,
    };
    add(definition ? { ...definition, file: item.file, data: item } : legacy);
    if (!definition) {
      for (let method of item.methods || []) {
        add({
          file: item.file, key: `${legacy.key}:${method}`, owner: legacy.key,
          name: method, kind: 'function', line: item.line, legacy: true,
        });
      }
    }
  }
  for (let item of project.functions || []) {
    let definition = find(item);
    add(definition ? { ...definition, file: item.file, data: item } : {
      ...item, key: `function:${item.line}:${item.name}`, kind: 'function', data: item,
    });
  }
  for (let [file, entries] of Object.entries(parsed)) {
    for (let entry of entries) add({ ...entry, file });
  }
  return { definitions, byKey };
}

function definitionKey(file, key) {
  return `${file}:${key}`;
}

function allocateSymbols(definitions, byKey, graph) {
  let symbols = new Map();
  let names = new Map();
  let bareNames = new Map();
  let used = new Set();
  for (let item of definitions) {
    let owner = byKey.get(definitionKey(item.file, item.owner));
    item.fullName = owner?.kind === 'class' ? `${owner.name}.${item.name}` : item.name;
    names.set(item.fullName, (names.get(item.fullName) || 0) + 1);
    bareNames.set(item.name, (bareNames.get(item.name) || 0) + 1);
  }
  let rank = item => item.kind === 'class' ? 0 : item.data ? 1 : 2;
  let ordered = [...definitions].sort((a, b) => rank(a) - rank(b)
    || (a.file < b.file ? -1 : a.file > b.file ? 1 : 0)
    || a.line - b.line || String(a.key).localeCompare(String(b.key)));
  for (let item of ordered) {
    let name = names.get(item.fullName) === 1 ? item.fullName
      : `${item.file}:${item.line}:${item.fullName}`;
    if (Object.hasOwn(graph.legend, name)) name += `:${item.key}`;
    let base = item.legacy
      ? `${symbols.get(definitionKey(item.file, item.owner))}.${e(item.name)}` : e(item.name);
    let symbol = base;
    for (let suffix = 1; used.has(symbol)
      || (bareNames.has(symbol) && (symbol !== item.name || bareNames.get(symbol) > 1)); suffix++) {
      symbol = base + suffix;
    }
    used.add(symbol);
    graph.legend[name] = symbol;
    graph.reverseLegend[symbol] = name;
    symbols.set(definitionKey(item.file, item.key), symbol);
  }
  return symbols;
}

function createDefinitionNode(item, project, graph, webByClass, symbol) {
  let data = item.data || {};
  let node = {
    t: item.kind === 'class' ? 'C' : 'F', n: item.name, q: item.fullName,
    f: item.file, l: item.line, e: item.exported,
  };
  if (item.kind !== 'class') {
    node.c = (item.calls || []).map(call => typeof call === 'string' ? call : call.name);
    node.b = item.start;
    node.z = item.end;
  } else {
    node.x = data.extends || undefined;
    node.$ = data.properties?.length ? data.properties : undefined;
    if (!project.callables?.[item.file]) node.c = data.calls || [];
    let web = webByClass.get(`${item.file}:${item.name}`);
    if (web) node.w = graph.web[symbol] = compactWeb(web);
  }
  let imports = data.imports || [];
  if (item.kind === 'class' && !imports.length) {
    imports = (graph.fileImports[item.file] || []).map(entry => entry.s).filter(Boolean);
  }
  if (imports.length) node.i = imports;
  return node;
}

function memberKey(file, owner, access, name) {
  return `${file}:${owner}:${access}:${name}`;
}

function indexCallTargets(definitions, symbols) {
  let members = new Map();
  let uniqueNames = new Map();
  for (let item of definitions) {
    let symbol = symbols.get(definitionKey(item.file, item.key));
    for (let name of new Set([item.name, item.fullName])) {
      uniqueNames.set(name, uniqueNames.has(name) ? null : symbol);
    }
    if (item.owner !== null && item.owner !== undefined && !item.accessor) {
      let slot = memberKey(item.file, item.owner, item.static ? 'static' : 'instance', item.name);
      members.set(slot, symbol);
    }
  }
  return { members, uniqueNames };
}

function resolveCallTarget(item, target, project, state) {
  let { symbols, files, members } = state;
  if (!target) return null;
  if (target.key !== undefined) return symbols.get(definitionKey(item.file, target.key));
  let file = importedFile(item.file, target.source, files);
  let bindings = file && Object.hasOwn(project.bindings || {}, file) ? project.bindings[file] : null;
  let key = bindings && Object.hasOwn(bindings, target.name) ? bindings[target.name] : null;
  if (key === undefined || key === null) return null;
  if (target.member) {
    if (typeof key === 'object') {
      let member = key.members && Object.hasOwn(key.members, target.member)
        ? key.members[target.member] : null;
      return member == null ? null : symbols.get(definitionKey(file, member));
    }
    return members.get(memberKey(file, key, target.access || 'static', target.member));
  }
  return typeof key === 'object' ? null : symbols.get(definitionKey(file, key));
}

function legacyCallTarget(name, uniqueNames, nodes) {
  if (uniqueNames.get(name)) return uniqueNames.get(name);
  let [owner, member] = name.split('.');
  let ownerSymbol = uniqueNames.get(owner);
  if (!member || nodes[ownerSymbol]?.t !== 'C') return null;
  return `${ownerSymbol}.${uniqueNames.get(member) || member}`;
}

function addDefinitionEdges(definitions, project, graph, state) {
  let { symbols, uniqueNames } = state;
  for (let item of definitions) {
    let symbol = symbols.get(definitionKey(item.file, item.key));
    if (item.owner !== null && item.owner !== undefined) {
      let owner = symbols.get(definitionKey(item.file, item.owner));
      if (owner) (graph.nodes[owner].m ||= []).push(symbol);
    }
    let targets = new Set();
    for (let call of item.calls || []) {
      // Legacy language parsers supply names only. JavaScript supplies explicit evidence.
      let target = typeof call === 'string' ? legacyCallTarget(call, uniqueNames, graph.nodes)
        : resolveCallTarget(item, call.target, project, state);
      if (target) targets.add(target);
    }
    for (let target of targets) graph.edges.push([symbol, '→', target]);
    for (let table of item.data?.dbReads || []) graph.edges.push([symbol, 'R→', table]);
    for (let table of item.data?.dbWrites || []) graph.edges.push([symbol, 'W→', table]);
  }
}

function addGraphMetadata(project, definitions, byKey, graph) {
  let { nodes } = graph;
  for (let table of project.tables || []) {
    nodes[table.name] = { t: 'T', cols: table.columns.map(column => column.name), f: table.file };
  }
  let tags = Object.create(null);
  for (let [symbol, web] of Object.entries(graph.web)) if (web.tag) tags[web.tag] = symbol;
  for (let [symbol, web] of Object.entries(graph.web)) {
    for (let file of [web.template, web.style].filter(Boolean)) graph.edges.push([symbol, 'F→', file]);
    for (let child of web.children || []) {
      if (tags[child] && tags[child] !== symbol) graph.edges.push([symbol, 'E→', tags[child]]);
    }
  }
  let incoming = new Set(graph.edges.filter(edge => edge[1] === '→').map(edge => edge[2]));
  for (let [symbol, node] of Object.entries(nodes)) {
    if (node.t === 'F' && !node.e && !incoming.has(symbol)) graph.orphans.push(graph.reverseLegend[symbol]);
  }
  let methods = Object.create(null);
  for (let item of definitions) {
    if (item.owner === null || item.owner === undefined) continue;
    let owner = byKey.get(definitionKey(item.file, item.owner));
    if (owner?.kind !== 'class') continue;
    (methods[item.name] ||= []).push(`${owner.name}:${owner.line}`);
  }
  for (let [name, entries] of Object.entries(methods)) {
    if (entries.length > 1) graph.duplicates[name] = entries;
  }
}

/**
 * @param {object} project Parsed project inventory and call evidence.
 * @returns {object} Graph with definition-specific symbols and edges.
 */
export function buildGraph(project) {
  let { definitions, byKey } = graphDefinitions(project);
  let files = new Set(project.files || []);
  let graph = {
    v: 2, legend: Object.create(null), reverseLegend: Object.create(null),
    nodes: Object.create(null), edges: [], orphans: [], duplicates: Object.create(null),
    stats: {
      files: files.size, classes: (project.classes || []).length,
      functions: (project.functions || []).length, tables: (project.tables || []).length,
    },
    files: project.files || [], fileImports: project.fileImports || {}, web: {},
  };
  let symbols = allocateSymbols(definitions, byKey, graph);
  let webByClass = new Map((project.web || []).map(item => [`${item.file}:${item.className}`, item]));
  for (let [key, symbol] of symbols) {
    let item = byKey.get(key);
    graph.nodes[symbol] = createDefinitionNode(item, project, graph, webByClass, symbol);
  }
  let targets = indexCallTargets(definitions, symbols);
  addDefinitionEdges(definitions, project, graph, { symbols, files, ...targets });
  addGraphMetadata(project, definitions, byKey, graph);
  return graph;
}

/**
 * @param {ReturnType<typeof buildGraph>} e
 * @param {string[] | null} [s]
 * @returns {object}
 */
export function createSkeleton(e, s = null, include = { imports: true, web: true }) {
  const t = {}, o = {};
  for (const [s, n] of Object.entries(e.legend)) {
    const c = e.nodes[n];
    if (c && "C" === c.t) {
      const e = c.m?.length || 0, f = c.$?.length || 0;
      if (0 === e && 0 === f) continue;
      t[n] = s;
      const l = {
        m: e
      };
      f > 0 && (l.$ = f), c.f && (l.f = c.f), c.l && (l.l = c.l), o[n] = l;
    }
  }
  const n = {};
  for (const [s, o] of Object.entries(e.legend)) {
    const c = e.nodes[o];
    if ("F" === c?.t && c.e) {
      t[o] = s;
      const f = c.f || "?";
      n[f] || (n[f] = []);
      n[f].push(o);
    }
  }
  const c = new Set;
  for (const e of Object.values(o)) e.f && c.add(e.f);
  for (const e of Object.keys(n)) c.add(e);
  const f = {};
  for (const s of e.files || []) {
    if (c.has(s)) continue;
    const e = s.lastIndexOf("/"), t = e >= 0 ? s.slice(0, e + 1) : "./", o = e >= 0 ? s.slice(e + 1) : s;
    f[t] || (f[t] = []), f[t].push(o);
  }
  const l = {
    v: e.v,
    L: t,
    s: e.stats,
    n: o,
    X: n,
    e: e.edges.length,
    o: e.orphans.length,
    d: Object.keys(e.duplicates).length
  };
  if (Object.keys(f).length > 0 && (l.f = f), s && s.length > 0) {
    const t = new Set(e.files || []), o = s.filter(e => !t.has(e));
    if (o.length > 0) {
      const e = {};
      for (const s of o) {
        const t = s.lastIndexOf("/"), o = t >= 0 ? s.slice(0, t + 1) : "./", n = t >= 0 ? s.slice(t + 1) : s;
        e[o] || (e[o] = []), e[o].push(n);
      }
      l.a = e;
    }
  }
  const _fi = include.imports ? e.fileImports || {} : {};
  if (Object.keys(_fi).length > 0) {
    const _I = {};
    for (const [_file, _sources] of Object.entries(_fi)) {
      const _compact = _sources.map(s => s.s);
      if (_compact.length > 0) _I[_file] = _compact;
    }
    if (Object.keys(_I).length > 0) l.I = _I;
  }
  if (include.web && Object.keys(e.web || {}).length > 0) l.W = e.web;
  return l;
}
