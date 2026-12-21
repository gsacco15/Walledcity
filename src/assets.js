// Asset access. In the repository every file is fetched directly. A site built with tools/build_site.mjs carries them in a few JSON packs instead.
const BASE = new URL('..', import.meta.url).href, cache = {};
const pack = n => cache[n] ||= fetch(BASE + n).then(r => { if (!r.ok) throw new Error('could not load ' + n); return r.json(); });
const TYPE = { webp: 'image/webp', mp3: 'audio/mpeg' };
export async function bytes(path) {
  const n = globalThis.PACKS?.[path]; if (!n) { const r = await fetch(BASE + path); if (!r.ok) throw new Error('could not load ' + path); return r.arrayBuffer(); }
  const p = await pack(n), s = p[path]; if (!s) throw new Error('missing from pack: ' + path); const b = Uint8Array.fromBase64 ? Uint8Array.fromBase64(s) : Uint8Array.from(atob(s), c => c.charCodeAt(0)); return b.buffer;
}
export async function image(path) { const n = globalThis.PACKS?.[path], im = new Image(); im.src = n ? URL.createObjectURL(new Blob([await bytes(path)], { type: TYPE.webp })) : BASE + path; try { await im.decode(); } catch { throw new Error('could not load ' + path); } if (n) URL.revokeObjectURL(im.src); return im; }
export const release = () => { for (const k in cache) if (!k.includes('audio')) delete cache[k]; };
