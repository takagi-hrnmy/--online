// サーバーなしで動く体験版(相手はCPU)を dist/trial に作る。
import { cp, readFile, rm, writeFile } from 'node:fs/promises';

import { TITLE } from '../public/shared/title.js';

const root = new URL('../', import.meta.url);
const out = new URL('dist/trial/', root);
await rm(out, { recursive: true, force: true });
await cp(new URL('public/', root), out, { recursive: true, filter: (p) => !/(webmanifest|[\\/]img)$/.test(p) });
await writeFile(new URL('js/config.js', out), 'export const ONLINE = false;\n');
const html = (await readFile(new URL('index.html', out), 'utf8'))
  .replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>\n/g, '')
  .replaceAll('{{TITLE}}', `${TITLE} 体験版`)
  .replace('</title>', '</title>\n<meta name="claude:search" content="スマホで遊ぶカラフルな人生すごろくの体験版。1〜10のルーレットをまわし、アイコンのコマを進め、CPU3人と最後の資産を競う。マップを自分で作って遊ぶこともできる。ボードゲーム、双六。">');
await writeFile(new URL('index.html', out), html);
console.log('dist/trial を作りました');
