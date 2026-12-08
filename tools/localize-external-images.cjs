// よそのサイト（nijin.co.jp・放課後PJ・ニジ高・ともだちじゃぱん など）の WordPress から直接読んでいる画像を、
// このサイトの中（site/images/ext/<ホスト>/…）に写して、そこを読む形にする（2026-12-08）。
// よそのサイトも WordPress から移したので、古い住所の画像が消えると NGA の記事の画像が切れるため。
// 使い方: node tools/localize-external-images.cjs [予備のフォルダ …（そのサイトの画像がもう消えていたときに読む。いくつでも）]
const fs = require('fs'), path = require('path');
const SITE = path.join(__dirname, '..', 'site');
const SPARES = process.argv.slice(2);
const HOSTS = /https:\/\/(?:nijin\.co\.jp|project\.nijin\.co\.jp|highschool\.nijin\.co\.jp|tomodachi-japan\.nijin\.co\.jp|ranius\.nijin\.co\.jp|kigyojuku\.nijin\.co\.jp|allhappy\.nijin\.co\.jp|media\.nijin\.co\.jp|jugyoterrace\.nijin\.co\.jp|msterrace\.nijin\.co\.jp|senseicoach\.nijin\.co\.jp)\/wp-content\/uploads\/[^"'\s)<>,]+/g;
function walk(d, o = []) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); f.isDirectory() ? walk(p, o) : o.push(p); } return o; }
(async () => {
  const pages = walk(SITE).filter(f => f.endsWith('.html'));
  const urls = new Set();
  for (const f of pages) for (const m of fs.readFileSync(f, 'utf8').matchAll(HOSTS)) urls.add(m[0]);
  const map = [];
  for (const u of urls) {
    const x = new URL(u); let p = x.pathname; try { p = decodeURIComponent(p); } catch { }
    const rel = 'images/ext/' + x.hostname + p.replace(/^\/wp-content\/uploads/, '');
    const out = path.join(SITE, rel);
    let buf = fs.existsSync(out) ? fs.readFileSync(out) : null;
    if (!buf) { try { const r = await fetch(u); if (r.ok) buf = Buffer.from(await r.arrayBuffer()); } catch { } }
    for (const sp of SPARES) { if (buf) break; const s = path.join(sp, x.hostname, p); if (fs.existsSync(s)) buf = fs.readFileSync(s); }
    if (!buf) { console.log('NG（写せなかった）', u); continue; }
    fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, buf);
    map.push([u, '/' + encodeURI(rel)]);
  }
  let files = 0, n = 0;
  for (const f of pages) { let t = fs.readFileSync(f, 'utf8'), t0 = t; for (const [a, b] of map) { const k = t.split(a).length - 1; if (k) { n += k; t = t.split(a).join(b); } } if (t !== t0) { fs.writeFileSync(f, t); files++; } }
  console.log('画像', map.length, '・ページ', files, '・置きかえ', n);
})();
