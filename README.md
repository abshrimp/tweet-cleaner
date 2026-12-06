<h1 align="center">Tweet Cleaner</h1>

<p align="center">
  <strong>English</strong> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.zh.md">简体中文</a> · <a href="https://tweet-cleaner.pages.dev/">Website</a>
</p>

<p align="center">
  <a href="https://github.com/abshrimp/tweet-cleaner/blob/main/package.json"><img src="https://img.shields.io/github/package-json/v/abshrimp/tweet-cleaner" alt="Version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/abshrimp/tweet-cleaner" alt="License"></a>
  <a href="https://github.com/abshrimp/tweet-cleaner/actions/workflows/test.yml"><img src="https://github.com/abshrimp/tweet-cleaner/actions/workflows/test.yml/badge.svg?branch=main" alt="Test"></a>
  <img src="https://img.shields.io/badge/Languages-4-0078D4" alt="Languages">
</p>

An unofficial browser tool for filtering, reviewing and bulk-deleting your own X (formerly Twitter) posts and undoing reposts. The primary interface is a bookmarklet; no account linking or password entry is required.

<p align="center">
  <img src="assets/img/screenshot.webp" alt="Tweet Cleaner screenshot" width="600">
</p>

## Features

- Filter and exclude posts by date, text, type, engagement, media and more
- Review posts with image previews and expanded links; select individually or in bulk
- Optional public timeline retrieval through FxTwitter
- Local post storage and instant filtering of saved results
- Discover API definitions from the currently loaded X JavaScript and cache them by build. Missing boolean features declared by an operation default to `false`; live values take precedence. Known field toggle defaults take precedence; unknown field toggles default to `false` and are logged. Conflicting or malformed definitions remain unsupported. Deletion/repost mutation safety checks are unchanged.
- Four request intervals, destructive-action confirmation and stop-on-error behavior
- Japanese, English, Korean and Simplified Chinese interfaces

## Getting started

1. Open the [website](https://tweet-cleaner.pages.dev/) and register the bookmarklet for your device.
2. Sign in to X in your browser and run the saved bookmark.
3. Review the disclaimer and fetch your posts.
4. Set filters, select the posts to remove and confirm the deletion.

Change the interface language in the website header or in the tool's Settings & data menu. The initial language follows your browser preferences.

## Limitations

This project is not affiliated with X. Changes to unofficial APIs, browser behavior or upstream retrieval limits may affect availability. Results may not include your entire history. Deletion cannot be undone, and the tool cannot guarantee that account restrictions will be avoided.

For reposts fetched through FxTwitter, the original post's date is used when the repost date is unavailable. FxTwitter reads pause on HTTP 429 and resume after Retry-After, or exponential backoff starting at 10 seconds if unspecified. Other network errors and X API rate limits stop the operation without automatic retries.

Authentication data remains on X. If public retrieval is selected, your public account ID and handle are sent to the distribution site and FxTwitter. See [Privacy](PRIVACY.en.md) for details.

## Development

Requires Node.js 22 or later. No external npm packages are needed to build. OGP images and icons are stored in `assets/` and copied locally at build time.

```sh
npm test
npm run build
```

The build produces the static website in `bookmarklet/` and a Chromium-compatible extension in `extension/`. Source files are in `src/`, build scripts in `scripts/` and tests in `tests/`.

Browser tests use mock data rather than a real X account.

```sh
python -m pip install playwright==1.51.0
python -m playwright install chromium
python tests/browser_test.py
python tests/landing_test.py
python tests/bridge_browser_test.py
python tests/i18n_browser_test.py
python tests/image_loader_browser_test.py
```

## Deployment

The site supports Cloudflare Pages Git integration. Set shortcut and source archive URLs with `SHORTCUT_URL` and `PAYLOAD_IMAGE_URL`. Disable ads with `ADS_ENABLED=false` (enabled by default). See [Deployment](DEPLOYMENT.en.md) for build settings.

## Reporting issues

Open a [GitHub issue](https://github.com/abshrimp/tweet-cleaner/issues) with your browser, steps to reproduce and error message. Do not attach cookies, authorization headers or private post data.

### Source image archive

`npm run build` also generates `artifacts/cleanup.png` and publishes a copy as `cleanup.png` with a `payload.json` manifest. It stores gzip-compressed UTF-8 source in a lossless RGB PNG with a length header and SHA-256 integrity check. Restore locally with:

```sh
node scripts/image-archive.mjs decode artifacts/cleanup.png recovered.js
```

All bookmarklet registration methods use the compact image-based loader. It restores the source, verifies the SHA-256 pinned at registration, and launches as a classic script. A usable page script nonce is required. Re-register after payload updates. If X blocks loading via CSP or CORS, use the extension. Do not resize or re-encode the image.

## License

The source code of this project is released under the [MIT License](LICENSE). Third-party trademarks and assets remain subject to their respective rights.
