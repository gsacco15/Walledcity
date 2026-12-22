// usage: node tools/build_site.mjs <out dir>   Copies the game with its assets gathered into JSON packs, for hosts that restrict file types or counts.
import fs from 'fs'; import path from 'path'; import { buildCity } from '../src/city.js';
const R = path.resolve(import.meta.dirname, '..'), O = path.resolve(process.argv[2]), MAX = 5.5e6, idx = {}; fs.mkdirSync(O + '/pack', { recursive: true });
const need = new Set(buildCity().models.map(m => m.name.split('#')[0] + '.glb')), ls = d => fs.readdirSync(`${R}/assets/${d}`).map(f => `assets/${d}/${f}`);
const put = (tag, files) => { let k = 0, cur = {}, n = 0; const flush = () => { if (!n) return; fs.writeFileSync(`${O}/pack/${tag}${k++}.json`, JSON.stringify(cur)); cur = {}; n = 0; }; for (const f of files) { const b = fs.readFileSync(`${R}/${f}`).toString('base64'); if (n + b.length > MAX) flush(); cur[f] = b; n += b.length; idx[f] = `pack/${tag}${k}.json`; } flush(); };
put('world', [...ls('bake'), ...ls('img'), ...ls('tex'), ...ls('models').filter(f => need.has(path.basename(f)))]); put('people', ls('people')); put('audio', ls('audio'));
for (const d of ['src', 'css', 'vendor']) fs.cpSync(`${R}/${d}`, `${O}/${d}`, { recursive: true }); fs.renameSync(O + '/vendor/THREE_LICENSE', O + '/vendor/THREE_LICENSE.txt');
fs.writeFileSync(O + '/index.html', fs.readFileSync(R + '/index.html', 'utf8').replace('<script type="importmap">', () => `<script>window.PACKS=${JSON.stringify(idx)}</script>\n<script type="importmap">`));
