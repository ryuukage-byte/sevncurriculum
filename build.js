// Membuat versi statis di dist/ untuk hosting tanpa server.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const at = (path) => new URL(path, import.meta.url);
await rm(at('dist/'), { recursive: true, force: true });
await cp(at('public/'), at('dist/'), { recursive: true });
await mkdir(at('dist/vendor/'));
await cp(at('node_modules/docx/dist/index.mjs'), at('dist/vendor/docx.mjs'));
await cp(at('lib/templates.js'), at('dist/vendor/templates.js'));
const config = JSON.parse(await readFile(at('public/config.json'), 'utf8'));
await writeFile(at('dist/config.json'), JSON.stringify({ ...config, tanpaServer: true }));
console.log('dist/ siap');
