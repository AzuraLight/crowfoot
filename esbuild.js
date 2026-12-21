const esbuild = require('esbuild');

const production = process.argv.includes('--production');
const common = { bundle: true, minify: production, sourcemap: !production, logLevel: 'warning' };

Promise.all([
  esbuild.build({
    ...common,
    entryPoints: ['src/extension.ts'],
    format: 'cjs',
    platform: 'node',
    outfile: 'dist/extension.js',
    external: ['vscode'],
  }),
  esbuild.build({
    ...common,
    entryPoints: ['webview/main.ts'],
    format: 'iife',
    platform: 'browser',
    outfile: 'media/webview.js',
  }),
]).catch(() => process.exit(1));
