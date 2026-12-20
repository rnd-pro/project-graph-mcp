import { lstatSync, readFileSync } from 'node:fs';

import { dirname, relative } from 'node:path';

import * as walk from '../../vendor/walk.mjs';

import { findConsumerFiles, parseJS } from './consumer-files.js';

const FUNCTION_TYPES = new Set([
  'FunctionDeclaration',
  'FunctionExpression',
  'ArrowFunctionExpression',
]);

/**
 * Every use of a name in the JavaScript files under root (a folder or one file): calls,
 * `new`, member and method calls (`obj.name()`, `this.name()`) and other references such as
 * callbacks and default values, from functions, methods and module level, in tests and
 * .mjs/.cjs files too. Results are name-based candidates, including imported aliases.
 * A shadowed alias can appear here. Use deps to inspect definite bindings.
 * @param {string} root
 * @param {string} name
 * @returns {{file: string, line: number, context: string}[]} file relative to root, line of the use
 */
export function findUsageSites(root, name) {
  let sites = [];
  if (!name) return sites;
  let seen = new Set;
  let single = isFile(root);
  let base = single ? dirname(root) : root;
  for (let path of single ? [root] : findConsumerFiles(root)) {
    let code;
    try {
      code = readFileSync(path, 'utf-8');
    } catch {
      continue;
    }
    if (!code.includes(name)) continue;
    let ast = parseJS(code);
    if (!ast) continue;
    let names = new Set([name]);
    for (let statement of ast.body) {
      if (statement.type !== 'ImportDeclaration') continue;
      for (let spec of statement.specifiers) {
        if (spec.type === 'ImportSpecifier' && keyName(spec.imported) === name) {
          names.add(spec.local.name);
        }
      }
    }
    let file = relative(base, path);
    let add = (node, target, ancestors) => {
      let alias = target !== name && names.has(target) ? ` (candidate for ${name})` : '';
      let site = {
        file,
        line: node.loc.start.line,
        context: `${callerName(ancestors)} ${useVerb(ancestors)} ${target}${alias}`,
      };
      let key = `${file}:${site.line}:${site.context}`;
      if (!seen.has(key)) {
        seen.add(key);
        sites.push(site);
      }
    };
    walk.ancestor(ast, {
      Identifier: (node, state, ancestors) => {
        if (names.has(node.name)) add(node, node.name, ancestors);
      },
      MemberExpression: (node, state, ancestors) => {
        if (!node.computed && node.property.name === name) {
          add(node.property, `${objectText(node.object)}.${name}`, ancestors);
        }
      },
    });
  }
  return sites.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
}

function useVerb(ancestors) {
  let node = ancestors[ancestors.length - 1];
  let parent = ancestors[ancestors.length - 2];
  if (parent?.callee !== node) return 'references';
  return parent.type === 'NewExpression' ? 'creates' : 'calls';
}

function isFile(path) {
  try {
    return lstatSync(path).isFile();
  } catch {
    return false;
  }
}

function objectText(node) {
  if (node.type === 'Identifier') return node.name;
  if (node.type === 'ThisExpression') return 'this';
  if (node.type === 'Super') return 'super';
  if (node.type === 'MemberExpression' && !node.computed) {
    return `${objectText(node.object)}.${node.property.name}`;
  }
  if (node.type === 'CallExpression') return `${objectText(node.callee)}()`;
  if (node.type === 'NewExpression') return `new ${objectText(node.callee)}()`;
  return '(expr)';
}

function keyName(key) {
  if (!key) return null;
  if (key.type === 'Identifier' || key.type === 'PrivateIdentifier') return key.name;
  return typeof key.value === 'string' ? key.value : null;
}

function className(ancestors, index) {
  for (let i = index; i >= 0; i--) {
    let node = ancestors[i];
    if (node.type === 'ClassDeclaration' || node.type === 'ClassExpression') {
      return node.id?.name || '(class)';
    }
  }
  return '(class)';
}

function functionName(fn, parent, ancestors, index) {
  if (fn.id?.name) return fn.id.name;
  if (!parent) return null;
  if (parent.type === 'VariableDeclarator' && parent.id.type === 'Identifier') return parent.id.name;
  if (parent.type === 'MethodDefinition' || parent.type === 'PropertyDefinition') {
    return `${className(ancestors, index)}.${keyName(parent.key)}`;
  }
  if (parent.type === 'Property') return keyName(parent.key);
  if (parent.type === 'AssignmentExpression') {
    if (parent.left.type === 'Identifier') return parent.left.name;
    if (parent.left.type === 'MemberExpression') return objectText(parent.left);
  }
  return null;
}

function callerName(ancestors) {
  for (let i = ancestors.length - 2; i >= 0; i--) {
    let node = ancestors[i];
    if (!FUNCTION_TYPES.has(node.type)) continue;
    let named = functionName(node, ancestors[i - 1], ancestors, i - 1);
    if (named) return named;
  }
  return '(module)';
}
