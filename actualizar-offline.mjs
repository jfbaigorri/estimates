import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';

const worker = new URL('sw.js', import.meta.url);
const source = await readFile(worker, 'utf8');
const versionLine = /const version = '[^']+';/;
const versionless = source.replace(versionLine, "const version = 'PENDING';");
const declarations = source.match(/const files = \[([\s\S]*?)\];/);
if (!declarations || !versionLine.test(source)) throw new Error('No se encontró la configuración de la caché.');
const hash = createHash('sha256').update(versionless);
for (const [, file] of declarations[1].matchAll(/'([^']+)'/g)) {
  const contents = await readFile(new URL(file, import.meta.url));
  hash.update(file).update(String(contents.length)).update(contents);
}
await writeFile(worker, source.replace(versionLine, "const version = '" + hash.digest('hex').slice(0, 20) + "';"));
