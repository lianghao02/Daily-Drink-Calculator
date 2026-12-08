import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const stylesCss = fs.readFileSync(path.join(rootDir, 'styles.css'), 'utf8');
const recipesJs = fs.readFileSync(path.join(rootDir, 'js', 'recipes.js'), 'utf8');
const appJs = fs.readFileSync(path.join(rootDir, 'js', 'app.js'), 'utf8');
const iconSvg = fs.readFileSync(path.join(rootDir, 'icons', 'icon.svg'), 'utf8');

const svgDataUri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(iconSvg.replace(/\r?\n\s*/g, ' ').trim());

let standalone = indexHtml
  .replace(/<html([^>]*)>/, '<html$1 data-standalone="true">')
  // 移除單檔不適用的外部 manifest 與 apple-touch-icon 參照，改用內嵌 SVG icon
  .replace(/^\s*<link rel="manifest"[^>]*>\r?\n/m, '')
  .replace(/^\s*<link rel="apple-touch-icon"[^>]*>\r?\n/m, '')
  .replace(
    /<link rel="icon"[^>]*>/,
    `<link rel="icon" type="image/svg+xml" href="${svgDataUri}" />`
  )
  .replace(
    /<link rel="stylesheet" href="styles\.css" \/>/,
    `<style>\n${stylesCss.trim()}\n  </style>`
  )
  .replace(
    /<script src="js\/recipes\.js"><\/script>\s*<script src="js\/app\.js"><\/script>/,
    `<script>\n${recipesJs.trim()}\n  </script>\n  <script>\n${appJs.trim()}\n  </script>`
  );

const outDir = path.join(rootDir, 'standalone');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'daily-drink-calculator.html');
fs.writeFileSync(outPath, standalone, 'utf8');

console.log(`已產出單檔離線版：${outPath}（${Buffer.byteLength(standalone, 'utf8')} bytes）`);
