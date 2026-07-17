/** @type { import('jsda-kit/cfg').JSDA_CFG } */
export default {
  static: {
    sourceDir: './site',
    outputDir: './_site',
    port: 3000,
    entryPatterns: [
      'index.js',
      'index.*.js',
      'llms.txt.js',
      'robots.txt.js',
      '*.html.js',
      '*.xml.js'
    ],
  },
  importmap: {
    packageList: [],
  },
  minify: { js: true, css: true, html: true, svg: true, exclude: [] },
  ssr: { enabled: false },
  sitemap: { enabled: false },
  log: true,
};
