// 브라우저에서 오프라인으로 쓰는 pdf.js 리소스를 public/vendor 로 복사한다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const nm = (...p) => path.join(root, 'node_modules', ...p);
const dst = (...p) => path.join(root, 'public', 'vendor', ...p);

function copy(src, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.cpSync(src, to, { recursive: true });
}

for (const d of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) copy(nm('pdfjs-dist', d), dst('pdfjs', d));

console.log('vendor assets ready: public/vendor');
