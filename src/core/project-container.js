import { existsSync, readdirSync, realpathSync } from 'node:fs';
import path from 'node:path';

export const CONTAINER_SEARCH_DEPTH = 2;
export const CONTAINER_PROJECT_LIMIT = 2;

export class ProjectContainerError extends Error {
  /**
   * @param {string} message
   */
  constructor(message) {
    super(message);
    this.name = 'ProjectContainerError';
  }
}

const MANIFESTS = ['package.json', 'pyproject.toml', 'go.mod', 'Cargo.toml'];
const SKIPPED = new Set(['node_modules', '.git', '.context', 'dist', 'build', 'coverage', 'vendor', 'tmp']);

function isGitCheckout(dir) {
  return existsSync(path.join(dir, '.git'));
}

function hasManifest(dir) {
  return MANIFESTS.some(name => existsSync(path.join(dir, name)));
}

function insideCheckout(dir) {
  let current = path.resolve(dir);
  while (true) {
    if (isGitCheckout(current)) return true;
    let parent = path.dirname(current);
    if (parent === current) return false;
    current = parent;
  }
}

function subfolders(dir) {
  try {
    return readdirSync(dir, { withFileTypes: true })
      .filter(entry => entry.isDirectory() && !entry.name.startsWith('.') && !SKIPPED.has(entry.name))
      .map(entry => path.join(dir, entry.name))
      .sort();
  } catch {
    return [];
  }
}

/**
 * Finds the projects below a folder, stopping at CONTAINER_PROJECT_LIMIT hits.
 * @param {string} dir - a folder that is not itself a project
 * @returns {string[]} relative paths of the projects found
 */
function findProjectsBelow(dir) {
  let found = [];
  let queue = [{ folder: dir, depth: 0 }];
  for (let index = 0; index < queue.length && found.length < CONTAINER_PROJECT_LIMIT; index++) {
    let { folder, depth } = queue[index];
    for (let child of subfolders(folder)) {
      if (found.length >= CONTAINER_PROJECT_LIMIT) break;
      if (isGitCheckout(child) || hasManifest(child)) {
        found.push(path.relative(dir, child));
        continue;
      }
      if (depth + 1 < CONTAINER_SEARCH_DEPTH) queue.push({ folder: child, depth: depth + 1 });
    }
  }
  return found;
}

/**
 * Returns the projects inside a folder that holds several of them, or null when the folder is one project.
 * A folder inside a git checkout, or one with its own manifest, is a single project.
 * @param {string} folder - absolute or relative folder the helper would scan
 * @returns {string[] | null}
 */
export function containerProjects(folder) {
  let resolved = path.resolve(folder);
  if (!existsSync(resolved)) return null;
  let dir = realpathSync(resolved);
  if (insideCheckout(dir) || hasManifest(dir)) return null;
  let projects = findProjectsBelow(dir);
  return projects.length < CONTAINER_PROJECT_LIMIT ? null : projects;
}

/**
 * Throws when a folder holds several projects. The refusal names the folder, the reason and a project to ask for.
 * @param {string} folder - absolute or relative folder the helper is about to scan
 * @returns {void}
 */
export function assertSingleProject(folder) {
  let projects = containerProjects(folder);
  if (!projects) return;
  let dir = realpathSync(path.resolve(folder));
  throw new ProjectContainerError(
    `Refused: "${dir}" is a folder with several projects (for example ${projects.join(', ')}). `
    + 'The project graph covers one project at a time. Pass the path of one project as "path", '
    + `for example "${path.join(dir, projects[0])}".`,
  );
}
