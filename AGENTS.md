# Source code conventions

- Keep maintained source code readable: two-space indentation for JavaScript, HTML and CSS; four spaces for Python. Prefer clear identifiers, separate statements and logical blocks over single-line functions.
- Compact only generated distribution artifacts where reducing download size or bookmarklet URL length is useful. Keep build scripts and tests readable as well.
- `src/image-loader.mjs` is an exception: its function source is directly embedded into a length-constrained bookmarklet. Preserve its compact form until a proper build-time minifier is introduced.
- When changing formatting, preserve semantics and verify the generated bookmarklet, image hash, locale pages and browser tests with `npm test`, `npm run build` and the Playwright CI suite. Never manually reformat a generated bookmarklet or encoded PNG.
