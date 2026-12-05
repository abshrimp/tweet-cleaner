<h1 align="center">ツイ消しツール</h1>

<p align="center">
  <a href="README.md">English</a> · <strong>日本語</strong> · <a href="README.ko.md">한국어</a> · <a href="README.zh.md">简体中文</a> · <a href="https://tweet-cleaner.pages.dev/">公開サイト</a>
</p>

<p align="center">
  <a href="https://github.com/abshrimp/tweet-cleaner/blob/main/package.json"><img src="https://img.shields.io/github/package-json/v/abshrimp/tweet-cleaner" alt="Version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/abshrimp/tweet-cleaner" alt="License"></a>
  <a href="https://github.com/abshrimp/tweet-cleaner/actions/workflows/test.yml"><img src="https://github.com/abshrimp/tweet-cleaner/actions/workflows/test.yml/badge.svg?branch=main" alt="Test"></a>
  <img src="https://img.shields.io/badge/Languages-4-0078D4" alt="Languages">
</p>

X（旧Twitter）の投稿を条件で絞り込み、選択した投稿の削除やリポスト解除をまとめて行える非公式のブラウザツールです。ブックマークレットを利用するため、アカウント連携やアカウント情報の入力は必要ありません。

<p align="center">
  <img src="assets/img/screenshot.webp" alt="ツイ消しツールのスクリーンショット" width="600">
</p>

## 機能

- 投稿日時、本文、投稿種類、反応数、メディアなどによる絞り込み・除外
- 投稿一覧、画像プレビュー、展開済みリンク、個別選択・一括選択
- 公開アカウントでは FxTwitter を使った取得も選択可能
- ブラウザ内の投稿データ保存と再絞り込み
- X の API 定義を配信中の JavaScript から取得し、ビルド単位でキャッシュ
- X APIの4段階の通信間隔、実行前の確認、FxTwitterのレート制限時の待機・再開
- 日本語、英語、韓国語、中国語（簡体字）に対応

## 使い方

1. [公開サイト](https://tweet-cleaner.pages.dev/) を開き、端末に合わせてブックマークレットを登録します。
2. ブラウザで X にログインし、登録したブックマークを実行します。
3. 利用前の確認を読み、投稿を取得します。
4. 条件を設定して削除対象を選択し、最終確認後に削除します。

配布ページのヘッダーとツールの「設定とデータ」から表示言語を変更できます。初期言語はブラウザの設定に従います。

## 注意事項

X の公式サービスではありません。非公式 API の変更、取得範囲の制限、ブラウザの仕様などにより利用できなくなる場合があります。取得結果が全履歴を含む保証はありません。削除操作は取り消せません。利用制限を回避できる保証もありません。

FxTwitter で取得したリポストは、リポスト日時が不明な場合に元投稿の日時を使用します。FxTwitterでHTTP 429が発生した場合はRetry-Afterに従い、指定がなければ10秒から段階的に待機時間を延ばして取得を再開します。その他の通信エラーやX APIのレート制限時は停止し、自動再送しません。

認証情報は X 上でのみ扱います。公開投稿の取得を選んだ場合、公開ユーザー ID とユーザー名が配布サイトおよび FxTwitter に渡ります。詳細は [プライバシー](PRIVACY.md) を参照してください。

## 開発

Node.js 22 以上が必要です。外部 npm パッケージは不要です。OGP・favicon などの画像は `assets/` に保存し、ビルドではローカルからコピーします。

```sh
npm test
npm run build
```

ビルド後の `bookmarklet/` が公開用ファイル、`extension/` が Chromium 系ブラウザ向けの拡張機能です。`src/` がソース、`scripts/` がビルド処理、`tests/` がテストです。

ブラウザテストは実際のアカウントに接続せず、模擬データで動作を確認します。

```sh
python -m pip install playwright==1.51.0
python -m playwright install chromium
python tests/browser_test.py
python tests/landing_test.py
python tests/bridge_browser_test.py
python tests/i18n_browser_test.py
python tests/image_loader_browser_test.py
```

## デプロイ

Cloudflare Pages の Git 連携で公開できます。ショートカットとコード格納画像の URL はビルド変数 `SHORTCUT_URL`、`PAYLOAD_IMAGE_URL` で指定できます。広告は `ADS_ENABLED=false` で無効にできます（既定は有効）。設定方法は [DEPLOYMENT.md](DEPLOYMENT.md) を参照してください。

## 不具合報告

[GitHub Issues](https://github.com/abshrimp/tweet-cleaner/issues) に、ブラウザ名、再現手順、エラーメッセージを記載してください。Cookie、認証ヘッダー、非公開の投稿データは添付しないでください。

### ソースの画像アーカイブ

`npm run build` は、`artifacts/cleanup.png` を生成し、配信用の `cleanup.png` と `payload.json` も出力します。UTF-8ソースをgzip圧縮し、長さ・SHA-256付きのヘッダーとともに可逆RGB PNGへ格納します。復元はローカルで行えます。

```sh
node scripts/image-archive.mjs decode artifacts/cleanup.png recovered.js
```

ブックマークレットは画像からソースを復元する短縮方式に統一しています。画像を復元し、登録時に固定した SHA-256 を確認してからクラシックスクリプトとして起動します。ページに適用可能なスクリプト用 nonce がない場合は起動できません。画像を変更する更新では再登録が必要です。X の CSP や CORS によって起動できない場合は拡張機能を使用してください。画像の再圧縮・リサイズは破損の原因になります。

## ライセンス

本プロジェクトのソースコードは [MIT License](LICENSE) のもとで公開されています。第三者の商標・素材に関する権利は各権利者に帰属します。
