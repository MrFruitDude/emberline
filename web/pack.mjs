// After the build: a Brotli copy beside every text file, and the licences of what is inside.
// Emberline sends the small copy to browsers that take it.
import { readdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { brotliCompressSync, constants } from 'node:zlib';
import { buildStyles } from 'number-flow/csp';

// NumberFlow writes these styles into the page itself, which the server's policy allows by hash.
const policy = readFileSync(new URL('../server/page.blood', import.meta.url), 'utf8');
for (const style of buildStyles('-react')) {
  const hash = `sha256-${createHash('sha256').update(style).digest('base64')}`;
  if (!policy.includes(hash)) throw new Error(`Add '${hash}' to style-src in server/page.blood`);
}

const page = new URL('../page/', import.meta.url);
copyFileSync(new URL('NOTICE.txt', import.meta.url), new URL('NOTICE.txt', page));
let sum = 0;
for (const name of readdirSync(page).filter((n) => /\.(html|js|css)$/.test(n))) {
  const body = readFileSync(new URL(name, page));
  const small = brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: body.length } });
  writeFileSync(new URL(`${name}.br`, page), small);
  sum += small.length;
  console.log(`${name.padEnd(24)} ${(body.length / 1000).toFixed(1).padStart(7)} kB ${(small.length / 1000).toFixed(1).padStart(7)} kB br`);
}
console.log(`${'together'.padEnd(35)} ${(sum / 1000).toFixed(1).padStart(7)} kB br`);
