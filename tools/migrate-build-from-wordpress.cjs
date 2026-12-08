// 写した WordPress の HTML を、同じドメインの静的サイト（site/）に作り変える（1回だけ使う移しかえの道具）。
// 使い方: node build.cjs <ホスト名> <crawl の出力フォルダ> <リポジトリのフォルダ>
// 住所（ドメイン）は変わらないので、canonical・OGP・構造化データはそのまま。同じサイトの中のリンク・画像だけ「/」から始まる形にする（確認用の住所でも動くように）。
const fs = require('fs'), path = require('path');
const [HOSTNAME, RAW, REPO] = process.argv.slice(2);
const HOST = 'https://' + HOSTNAME;
const SITE = path.join(REPO, 'site');
const meta = JSON.parse(fs.readFileSync(path.join(RAW, 'meta.json'), 'utf8'));
const report = { pages: 0, patched: {}, leftovers: {} };
const count = (k, n = 1) => { report.patched[k] = (report.patched[k] || 0) + n; };
function walk(d, o = []) { if (!fs.existsSync(d)) return o; for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); f.isDirectory() ? walk(p, o) : o.push(p); } return o; }
function reRep(s, re, to, key) { const n = (s.match(re) || []).length; if (!n) return s; count(key, n); return s.replace(re, to); }
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const H = esc(HOSTNAME);

// フォーム（Contact Form 7）を、Studio の受け口（/api/public/company-contact）に送る形に置きかえる（2026-12-08）。
// 26 = お問い合わせ（/contact/・/en/contact-us/）、157 = 開校情報のメール登録（/updates/・記事の下など 387 ページ）。
// 送り先のメールアドレスは Studio の lib/company-contact.ts で決める（HTML には置かない）。見た目のクラスは残す。
const CONTACT_API = 'https://studio.nijin.app/api/public/company-contact';
const FORMS = { '26': 'nga-contact', '157': 'nga-updates' };
const escHtml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FORM_SCRIPT = `<script id="nga-form-js">
(function(){
  var en=(document.documentElement.lang||'').indexOf('en')===0;
  var T=en?{need:'Please fill in the required fields.',sending:'Sending…',ok:'Thank you. Your message has been sent.',okUp:'Thank you for signing up. We will email you opening updates.',ng:'Sorry, the message could not be sent. Please try again later.'}
          :{need:'必須の項目を入力してください。',sending:'送信中…',ok:'ありがとうございます。メッセージは送信されました。',okUp:'ご登録ありがとうございます。開校の最新情報をメールでお届けします。',ng:'メッセージの送信に失敗しました。後でまたお試しください。'};
  [].forEach.call(document.querySelectorAll('form[data-nga-form]'),function(form){
    var out=form.querySelector('.wpcf7-response-output'), btn=form.querySelector('[type=submit]'), label=btn.value, kind=form.getAttribute('data-nga-form');
    // CF7 の CSS は form.init のあいだ結果の欄を隠すので、結果を出すときは init を外す
    function say(text, ok){ form.classList.remove('init','submitting'); out.hidden=false; out.textContent=text; out.style.cssText='display:block;margin-top:16px;padding:12px;border:2px solid '+(ok?'#1a7f37':'#c62828')+';border-radius:8px;'; }
    form.addEventListener('submit', function(e){
      e.preventDefault();
      if(!form.checkValidity()){ form.reportValidity(); say(T.need, false); return; }
      var d=new FormData(form), body={};
      new Set([].map.call(form.elements,function(el){return el.name;})).forEach(function(k){ if(k) body[k]=d.getAll(k).map(String).join('、'); });
      btn.disabled=true; btn.value=T.sending; form.classList.add('submitting');
      fetch(form.action,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})
        .then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ return {ok:r.ok, j:j}; }); })
        .then(function(x){ if(x.ok){ say(kind==='nga-updates'?T.okUp:T.ok, true); form.reset(); if(window.gtag){ gtag('event','generate_lead',{form:kind}); } } else { say((!en&&x.j&&x.j.message)||T.ng, false); } })
        .catch(function(){ say(T.ng, false); })
        .then(function(){ btn.disabled=false; btn.value=label; form.classList.remove('submitting'); });
    });
  });
})();
</script>`;
function replaceForms(h) {
  let n = 0;
  const pageTitle = ((/<title>([^<]*)<\/title>/.exec(h) || [])[1] || '').trim();
  h = h.replace(/<div class="wpcf7 no-js"[^>]*data-wpcf7-id="(\d+)">[\s\S]*?<\/form>\s*<\/div>/g, (form, id) => {
    const kind = FORMS[id];
    if (!kind) throw new Error('知らないフォーム番号: ' + id);
    n++;
    form = form.replace(/<div class="wpcf7 no-js"([^>]*)>/, '<div class="wpcf7"$1>');
    form = form.replace(/<div class="screen-reader-response">[\s\S]*?<\/div>\s*/, '');
    form = form.replace(/<form action="[^"]*" method="post" class="wpcf7-form init"[^>]*>/, m => m.replace(/action="[^"]*"/, `data-nga-form="${kind}" action="${CONTACT_API}"`).replace(/ novalidate="novalidate"/, '').replace(/ data-status="init"/, ''));
    form = form.replace(/<fieldset class="hidden-fields-container">[\s\S]*?<\/fieldset>\s*/,
      `<input type="hidden" name="form" value="${kind}"><input type="hidden" name="page" value="${escHtml(pageTitle)}">\n` +
      '<p style="position:absolute;left:-9999px;top:-9999px" aria-hidden="true"><label>Website<input type="text" name="website" tabindex="-1" autocomplete="off"></label></p>\n');
    // Akismet の隠し項目（WordPress の迷惑メール判定）は使わない
    form = form.replace(/<p style="display: none !important;" class="akismet-fields-container"[\s\S]*?<\/script>\s*<\/p>/, '</p>');
    form = form.replace(/aria-required="true"/g, 'aria-required="true" required');
    // ボタンは元の CF7 の input のまま（見た目をそろえる）。spinner が無ければ足す
    if (!/wpcf7-spinner/.test(form)) form = form.replace(/(<input class="wpcf7-form-control wpcf7-submit[^>]*\/>)/, '$1<span class="wpcf7-spinner"></span>');
    form = form.replace(/<div class="wpcf7-response-output" aria-hidden="true"><\/div>/, '<div class="wpcf7-response-output" role="status" aria-live="polite" hidden></div>');
    return form;
  });
  if (n) { h = h.replace(/<\/body>/, FORM_SCRIPT + '\n</body>'); count('forms', n); }
  return h;
}

function transform(h) {
  h = replaceForms(h);
  // 1) WordPress だけのもの（API・フィード・短縮URL・編集用）を外す
  h = reRep(h, /<link rel=["']https:\/\/api\.w\.org\/["'][^>]*>\s*/g, '', 'rm-api-link');
  h = reRep(h, /<link rel=["']alternate["'][^>]*type=["'](application\/(json|rss\+xml|json\+oembed)|text\/xml\+oembed)["'][^>]*>\s*/g, '', 'rm-alt-feed');
  h = reRep(h, /<link rel=["'](EditURI|shortlink|pingback|wlwmanifest)["'][^>]*>\s*/g, '', 'rm-wp-link');
  h = reRep(h, /<meta name=["']generator["'][^>]*>\s*/g, '', 'rm-generator');
  h = reRep(h, /<script[^>]+id=['"](contact-form-7|swv)[^'"]*['"][^>]*>[\s\S]*?<\/script>\s*/g, '', 'rm-cf7-js');
  h = reRep(h, /<script[^>]+id=['"]wp-emoji-settings['"][^>]*>[\s\S]*?<\/script>\s*/g, '', 'rm-emoji');
  // 人気記事（WordPress Popular Posts）の「見た数を数える」だけの JS（WordPress の API に送る）を外す。一覧は HTML に入っているので見た目は同じ
  h = reRep(h, /<script[^>]+id=['"]wpp-js['"][^>]*>[\s\S]*?<\/script>\s*/g, '', 'rm-wpp-js');
  // 2) テーマ（SWELL）の設定：API・ajax を使わない
  h = reRep(h, /"restUrl":"[^"]*"/g, '"restUrl":""', 'swell-rest');
  h = reRep(h, /"ajaxUrl":"[^"]*"/g, '"ajaxUrl":""', 'swell-ajax');
  h = reRep(h, /"usePvCount":"1"/g, '"usePvCount":""', 'swell-pv');
  h = reRep(h, /"ajaxNonce":"[^"]*"/g, '"ajaxNonce":""', 'swell-nonce');
  // 3) サイト内検索：Google のサイト内検索へ
  h = h.replace(/<form\b[^>]*>[\s\S]*?<\/form>/g, f => {
    if (!/name=["']s["']/.test(f)) return f;
    count('search-form');
    f = f.replace(/action=["'][^"']*["']/, 'action="https://www.google.com/search"');
    f = f.replace(/name=["']s["']/, 'name="q"');
    return f.replace(/(<form\b[^>]*>)/, `$1<input type="hidden" name="as_sitesearch" value="${HOSTNAME}">`);
  });
  // 4) 同じサイトの中のリンク・画像は「/」から始まる形に。canonical・hreflang・OGP・構造化データは絶対の住所のまま
  h = h.replace(/<(a|img|script|source|iframe|video|audio|form|link)\b[^>]*>/g, tag => {
    if (/^<link\b/.test(tag) && /rel=["'](canonical|alternate)["']/.test(tag)) return tag;
    return tag.replace(/\b(href|src|srcset|data-src|data-srcset|poster|action)=(["'])([^"']*)\2/g, (m, attr, q, val) => {
      if (!new RegExp('https?://' + H + '/').test(val)) return m;
      count('relative');
      return attr + '=' + q + val.replace(new RegExp('https?://' + H + '/', 'g'), '/') + q;
    });
  });
  h = reRep(h, new RegExp('url\\(([\'"]?)https?://' + H + '/', 'g'), 'url($1/', 'relative-css');
  return h;
}

// ページ
for (const f of walk(path.join(RAW, 'html')).filter(f => f.endsWith('.html'))) {
  let rel = path.relative(path.join(RAW, 'html'), f).split(path.sep).join('/');
  if (rel === 'index/index.html') rel = 'index.html';
  const out = path.join(SITE, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const h = transform(fs.readFileSync(f, 'utf8'));
  fs.writeFileSync(out, h);
  report.pages++;
  for (const [k, re] of Object.entries({ 'wp-json': /wp-json/g, 'admin-ajax': /admin-ajax/g, 'wp-login': /wp-login/g, 'cf7': /name="_wpcf7|akismet/g })) {
    const n = (h.match(re) || []).length; if (n) { report.leftovers[k] = report.leftovers[k] || { n: 0, files: [] }; report.leftovers[k].n += n; if (report.leftovers[k].files.length < 5) report.leftovers[k].files.push(rel); }
  }
}
// 見つからないページ（WordPress の 404 のページをそのまま使う）
const nf = path.join(RAW, '404.html');
if (fs.existsSync(nf)) fs.writeFileSync(path.join(SITE, '404.html'), transform(fs.readFileSync(nf, 'utf8')).replace(/<link rel=["']canonical["'][^>]*>s*/g, '').replace(/<head>/, '<head><meta name="robots" content="noindex">'));
// 画像・CSS・JS（CSS の中の住所も「/」から始まる形に）
// uploads（記事の画像）は、ページ・CSS・JS のどこかで使っているものだけ入れる（全部だと 2GB を超えて GitHub に入らない）。
// 使っていない大きさ違いは WordPress の控え（ドライブ）に残る。テーマ・プラグインの CSS・JS・フォントは全部入れる。
const used = new Set();
const grab = t => { t = t.replace(/\\\//g, '/'); for (const m of t.matchAll(/wp-content\/uploads\/[^"'\s)<>,\\]+/g)) { let u = m[0].replace(/[?#].*$/, ''); try { u = decodeURI(u); } catch { } used.add(u); } };
for (const f of walk(SITE).filter(f => f.endsWith('.html'))) grab(fs.readFileSync(f, 'utf8'));
for (const f of walk(path.join(RAW, 'assets')).filter(f => /\.(css|js|json)$/i.test(f))) grab(fs.readFileSync(f, 'utf8'));
let copied = 0, skipped = 0;
for (const f of walk(path.join(RAW, 'assets'))) {
  const rel = path.relative(path.join(RAW, 'assets'), f);
  const relU = rel.split(path.sep).join('/');
  if (relU.startsWith('wp-content/uploads/') && !/\.(css|js|json)$/i.test(relU) && !used.has(relU)) { skipped++; continue; }
  const out = path.join(SITE, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  if (/\.(css|js)$/i.test(f)) { let t = fs.readFileSync(f, 'utf8'); t = t.split(HOST + '/').join('/'); fs.writeFileSync(out, t); }
  else fs.copyFileSync(f, out);
  copied++;
}
report.assets = copied; report.unusedUploadsLeftInBackup = skipped;

// 転送の一覧（nginx）：WordPress が返していた転送・?p=番号・?page_id=番号
const lines = [];
lines.push(`# 古い住所からの転送（WordPress からの移しかえ・2026-12-08 に tools/ で作りました）。`);
lines.push('# 1) 古い住所 → 新しい住所（301）。「"/古い/" "/新しい/";」の形で足していけます。');
lines.push('map $uri $redirect_to {');
lines.push('    default "";');
const seenFrom = new Set();
const addExact = (a, b) => {
  for (const v of [a, a.replace(/\/$/, ''), encodeURI(a), encodeURI(a.replace(/\/$/, ''))]) {
    if (!v || v === '/' || seenFrom.has(v)) continue;
    if (fs.existsSync(path.join(SITE, decodeURI(v), 'index.html')) || (fs.existsSync(path.join(SITE, decodeURI(v))) && fs.statSync(path.join(SITE, decodeURI(v))).isFile())) continue; // 実在するページは転送しない
    seenFrom.add(v); lines.push(`    "${v.replace(/"/g, '\\"')}" "${b.replace(/"/g, '\\"')}";`);
  }
};
for (const [a, b] of Object.entries(meta.redirects)) { if (a === b) continue; addExact(a, /^https?:/.test(b) ? b : encodeURI(b)); }
// WordPress のときから無かった住所で、記事からリンクされているもの（2026-12-08：広島の記事の「NIJIN GLOBAL ACADEMY」→ /about/ は 404 だった）
for (const [a, b] of Object.entries({ '/about/': '/why-nga/' })) addExact(a, b);
lines.push('}');
lines.push('# 2) WordPress の短縮URL（?p=番号・?page_id=番号）→ その記事・ページ');
for (const v of ['p', 'page_id']) {
  lines.push(`map $arg_${v} $redirect_${v} {`);
  lines.push('    default "";');
  for (const [id, p] of Object.entries(meta.ids)) lines.push(`    "${id}" "${encodeURI(p)}";`);
  lines.push('}');
}
fs.mkdirSync(path.join(REPO, 'nginx'), { recursive: true });
fs.writeFileSync(path.join(REPO, 'nginx', 'redirects.conf'), lines.join('\n') + '\n');
report.redirects = seenFrom.size; report.ids = Object.keys(meta.ids).length;
console.log(JSON.stringify(report, null, 1));
