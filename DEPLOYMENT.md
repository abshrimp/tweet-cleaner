# デプロイ

[English](DEPLOYMENT.en.md)

## Cloudflare Pages

Cloudflare の Workers & Pages から Pages プロジェクトを作成し、GitHub の `abshrimp/tweet-cleaner` を接続します。

| 設定 | 値 |
| --- | --- |
| プロジェクト名 | `tweet-cleaner` |
| Production branch | `main` |
| Framework preset | None |
| Root directory | リポジトリ直下 |
| Build command | `npm run build` |
| Build output directory | `bookmarklet` |
| `NODE_VERSION` | `22` |
| `SITE_URL` | `https://tweet-cleaner.pages.dev` |
| `SHORTCUT_URL` | 任意：iCloud ショートカットの HTTPS URL |
| `PAYLOAD_IMAGE_URL` | 任意：コード格納 PNG の HTTPS URL |
| `ADS_ENABLED` | `true`（既定）または `false` |

`SITE_URL` には Cloudflare が発行した本番 URL（HTTPS のオリジン、パスなし）を設定します。既定値は `site.json` にあります。実際の本番 URL が異なる場合は `site.json` と 全4言語の README の公開リンクも更新してください。プレビューでも本番のブリッジを使用します。

`main` への push で Cloudflare が自動ビルド・デプロイします。GitHub Actions はテスト専用です。ビルド生成物はコミット不要です。

FxTwitter 取得ページの URL と `postMessage` の検証先は `SITE_URL` から生成します。配布ページには canonical URL とサイトマップを設定します。ブリッジには `Cross-Origin-Opener-Policy: unsafe-none` を設定し、別タブとの参照を維持します。公開後にポップアップ通信を実機で確認してください。

## ビルド変数

Cloudflare Pages のプロジェクト設定で、ビルド時の環境変数 `SHORTCUT_URL` と `PAYLOAD_IMAGE_URL` を設定できます。変更後は再デプロイしてください。ローカルでは次のように設定します。

```sh
SHORTCUT_URL=https://www.icloud.com/shortcuts/EXAMPLE \
PAYLOAD_IMAGE_URL=https://example.com/cleanup.png npm run build
```

`SHORTCUT_URL` は全言語のショートカット入手ボタンに反映します。未設定の場合は準備中と表示します。`PAYLOAD_IMAGE_URL` は `payload.json` の `url` に反映し、未設定時は `${SITE_URL}/cleanup.png` です。ビルドは `artifacts/cleanup.png` と配信用の `bookmarklet/cleanup.png` を生成します。外部に配置する場合は生成した PNG を変更せずにアップロードしてください。ビルド時に外部画像の取得・照合は行いません。`payload.json` の SHA-256 は生成された PNG に対応します。すべてのブックマークレットはこの URL を使用し、ソースの SHA-256 を検証します。コード更新時は画像と登録コードを同じビルドのものに揃えてください。X 上での起動は CSP・CORS に依存します。

設定の優先順位は環境変数、`site.json` の `shortcutUrl` / `payloadImageUrl`、既存の `shortcut-url.txt`（ショートカットのみ）、既定値です。これらは公開 URL であり、秘密情報を含めないでください。

`ADS_ENABLED=false npm run build` で広告を無効にできます。`true`（未設定時も同じ）で有効です。`0` / `off` と `1` / `on` も使用できます。無効時は全言語の配布ページ・利用規約・プライバシーポリシーから AdSense の読み込みタグと広告枠を除外し、出力済みの `ads.txt` も削除します。Google アナリティクスは変更しません。Cloudflare Pages の環境変数を変更した場合は再デプロイしてください。

## SEO と静的アセット

OGP 画像と各種アイコンは `assets/` に収録しています。ビルド時にファイルの整合性を確認し、`bookmarklet/` にコピーします。画像取得のための外部通信は不要です。

日本語は `/ja/`、英語は `/en/`、韓国語は `/ko/`、簡体字中国語は `/zh/` に静的 HTML を生成し、言語ごとの title、description、canonical、hreflang、OGP、X カード、構造化データと sitemap を設定します。ルート `/` は x-default としてブラウザの言語で表示を切り替えられ、言語別 URL は明示的に選択できます。利用規約とプライバシーポリシーは日本語です。

公開後は Search Console で canonical・インデックス・サイトマップを確認してください。AdSense を利用する場合はサイトの登録・審査も確認してください。
