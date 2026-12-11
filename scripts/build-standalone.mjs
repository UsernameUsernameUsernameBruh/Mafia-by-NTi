import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { build } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const tmpOutDir = path.resolve(rootDir, '.standalone-tmp');
const outDir = path.resolve(rootDir, 'standalone');
const outFile = path.resolve(outDir, 'midnight-dossier.html');

async function buildStandalone() {
  fs.rmSync(tmpOutDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  try {
    await build({
      root: rootDir,
      base: './',
      logLevel: 'silent',
      build: {
        outDir: tmpOutDir,
        emptyOutDir: true,
        cssCodeSplit: false,
        assetsInlineLimit: 100 * 1024 * 1024,
        minify: 'esbuild',
        rollupOptions: {
          output: {
            format: 'iife',
            name: 'MidnightDossierApp',
            inlineDynamicImports: true,
            entryFileNames: 'bundle.js',
            assetFileNames: 'asset-[name][extname]',
          },
        },
      },
    });

    const files = fs.readdirSync(tmpOutDir);
    const jsFile = files.find((f) => f.endsWith('.js'));
    const cssFile = files.find((f) => f.endsWith('.css'));

    if (!jsFile) {
      throw new Error('Standalone build did not emit a JS bundle.');
    }

    const jsContent = fs
      .readFileSync(path.join(tmpOutDir, jsFile), 'utf8')
      .replace(/<\/script/gi, '<\\/script');
    const cssContent = cssFile
      ? fs.readFileSync(path.join(tmpOutDir, cssFile), 'utf8').replace(/<\/style/gi, '<\\/style')
      : '';

    const templateHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');

    let standaloneHtml = templateHtml
      // Strip external font stylesheet links so the standalone file has zero external asset dependencies
      .replace(/<link[^>]+fonts\.g(?:oogleapis|static)\.com[^>]*>\s*/gi, '')
      // Replace dev module entrypoint with inline bundled script
      .replace(/<script\s+type="module"\s+src="\/src\/main\.tsx"\s*><\/script>/i, '')
      // Ensure dark html background class matches self-contained build
      .replace(/<html\s+lang="en">/i, '<html lang="en" class="bg-[#12100E]">');

    if (cssContent) {
      standaloneHtml = standaloneHtml.replace(
        '</head>',
        `    <style>${cssContent}</style>\n  </head>`,
      );
    }

    standaloneHtml = standaloneHtml.replace(
      '</body>',
      () => `    <script>${jsContent}</script>\n  </body>`,
    );

    fs.writeFileSync(outFile, standaloneHtml, 'utf8');
    const bytes = fs.statSync(outFile).size;
    console.log(
      `Built standalone single-file HTML: ${path.relative(rootDir, outFile)} (${(bytes / 1024).toFixed(1)} KB)`,
    );
  } finally {
    fs.rmSync(tmpOutDir, { recursive: true, force: true });
  }
}

buildStandalone().catch((err) => {
  console.error(err);
  process.exit(1);
});
