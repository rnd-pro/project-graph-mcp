export function getRelativePath(path) {
  const basePath = process.env.BASE_PATH || '';
  if (path === '/') {
    return basePath ? basePath + '/' : '/';
  }
  const cleanPath = path.startsWith('/') ? path : '/' + path;
  if (basePath) {
    return basePath.replace(/\/$/, '') + cleanPath;
  }
  return cleanPath;
}
