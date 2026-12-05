# Deployment

[日本語](DEPLOYMENT.md)

## Cloudflare Pages

Create a Pages project under Workers & Pages and connect the GitHub repository `abshrimp/tweet-cleaner`.

| Setting | Value |
| --- | --- |
| Project name | `tweet-cleaner` |
| Production branch | `main` |
| Framework preset | None |
| Root directory | Repository root |
| Build command | `npm run build` |
| Build output directory | `bookmarklet` |
| `NODE_VERSION` | `22` |
| `SITE_URL` | `https://tweet-cleaner.pages.dev` |
| `SHORTCUT_URL` | Optional: HTTPS URL of the shared shortcut |
| `PAYLOAD_IMAGE_URL` | Optional: HTTPS URL of the source archive PNG |
| `ADS_ENABLED` | `true` (default) or `false` |

Set `SITE_URL` to the actual production HTTPS origin without a path. The default is in `site.json`. If the assigned production URL differs, update `site.json` and the public links in all four language versions of the README. Preview builds use the production bridge.

Pushes to `main` trigger Cloudflare builds and deployments. GitHub Actions runs tests only; generated files do not need to be committed.

The FxTwitter bridge URL and trusted message origin are generated from `SITE_URL`. The build also generates canonical URLs, a sitemap and bridge headers, including `Cross-Origin-Opener-Policy: unsafe-none`. Verify popup communication after deployment.

## Build variables

Set `SHORTCUT_URL` and `PAYLOAD_IMAGE_URL` as build environment variables in the Cloudflare Pages project settings and redeploy after changing them. For local builds:

```sh
SHORTCUT_URL=https://www.icloud.com/shortcuts/EXAMPLE \
PAYLOAD_IMAGE_URL=https://example.com/cleanup.png npm run build
```

`SHORTCUT_URL` sets the shortcut installation link in all locales; when unset, installation is unavailable. `PAYLOAD_IMAGE_URL` sets the `url` in `payload.json` and defaults to `${SITE_URL}/cleanup.png`. The build writes `artifacts/cleanup.png` and the public `bookmarklet/cleanup.png`. When using external hosting, upload the generated PNG without changes. The build does not fetch or verify the external image; the SHA-256 in `payload.json` describes the generated PNG. All bookmarklet registration methods use the configured image URL and a pinned source SHA-256; use the image and registration code from the same build. Launching on X depends on CSP and CORS.

Precedence: environment variables, `shortcutUrl` / `payloadImageUrl` in `site.json`, legacy `shortcut-url.txt` (shortcut only), defaults. These URLs are public; do not include secrets.

Use `ADS_ENABLED=false npm run build` to disable ads. `true` (also the default) enables them; `0` / `off` and `1` / `on` are accepted aliases. Disabled builds omit AdSense scripts and ad slots from all localized landing pages and legal pages, and remove any generated `ads.txt`. Google Analytics is unaffected. Redeploy after changing the Cloudflare Pages build variable.

## SEO and static assets

Open Graph images and icons are included in `assets/`. The build verifies file integrity and copies the assets to `bookmarklet/`. No external image requests are required during builds.

Static landing pages are generated at `/` (browser-language default), `/ja/`, `/en/`, `/ko/`, and `/zh/`, with localized titles, descriptions, self-referencing canonical links, reciprocal hreflang links, Open Graph and X cards, structured data, and a sitemap. The default route can adapt to the browser language; explicit locale URLs remain selectable. The terms and privacy pages are in Japanese.

After deployment, verify indexing and canonical URLs in Search Console, submit the sitemap, and confirm the site in AdSense if applicable.
