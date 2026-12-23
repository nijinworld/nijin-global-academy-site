# NIJIN GLOBAL ACADEMY のサイト（nijinglobal.academy）

NIJIN GLOBAL ACADEMY（NGA）のサイトです。2026年12月に WordPress（Xserver）から、この GitHub の置き場に移しました。住所（nijinglobal.academy）は変わりません。日本語と英語（`/en/…`）の両方があります。

- **速い**：ページを前もって作っておき、そのまま返します。
- **安全**：WordPress の管理画面・プラグイン・ログイン画面がありません。
- **AI で直せる**：Claude に「学費のページの文を直して」「記事を1本足して」と頼むと、AI が直して確認用のページを出します。

## 直し方
1. Claude（デスクトップアプリ）で、このリポジトリを開く
2. 直したいことを、ふだんの言葉で頼む
3. AI が出した「確認用のページ」を見る
4. よければ PR をマージする → 自動で本番（nijinglobal.academy）に出ます（5〜10分）

決まりは [CLAUDE.md](CLAUDE.md) にあります（AI はこれを読んでから直します）。

## マージと公開のしかた
1. PR のページをひらき、内容と確認用のページを見る
2. 緑の「Merge pull request」→「Confirm merge」の順におす
3. 5〜10分で、自動で nijinglobal.academy に出る
4. 上の「Actions」で緑のチェックが付いていれば、公開ずみ。赤い印なら AI に「Actions が赤です。直して」と頼む
5. 元に戻したいときは、AI に「さっきの PR を元に戻して」と頼む

## 中身
| 場所 | 中身 |
|---|---|
| `site/` | サイトのページ・画像（このまま公開されます） |
| `nginx/` | サーバーの設定・古い住所からの転送（`?p=番号` の短縮URL も） |
| `tools/check-site.cjs` | 公開前のチェック（リンク切れ・WordPress の残り・canonical） |
| `tools/gen-sitemap.cjs` | サイトマップ（sitemap.xml・robots.txt）を作り直す |
| `tools/preview-server.cjs` | 自分のパソコンで見る（http://localhost:8790/） |
| `tools/migrate-*.cjs` | WordPress から移したときの道具（1回だけ使ったもの） |
| `cloudbuild.yaml` | 本番（Cloud Run：nijin-global-academy-site）に出す手順 |

## フォーム
- お問い合わせ（`/contact/`・`/en/contact-us/`）と、開校情報のメール登録（`/updates/`・`/en/opening-updates/`・記事の下など）は、Studio の受け口 `https://studio.nijin.app/api/public/company-contact`（`form=nga-contact`・`form=nga-updates`）に送ります。
- 送り先のメールアドレスは Studio 側（`lib/company-contact.ts`）で決めています。この HTML には置きません。

## 引っ越しのあいだ（WordPress がまだ残っているあいだ）
WordPress に新しい記事が出たら、もう一度まるごと写せます（ドメインを Cloud Run に向けたあとは使えません）：
```
node tools/migrate-crawl-wordpress.cjs nijinglobal.academy <一時フォルダ>
node tools/migrate-build-from-wordpress.cjs nijinglobal.academy <一時フォルダ> .
node tools/gen-sitemap.cjs && node tools/check-site.cjs
```
