// Public deployment URLs, evaluated once at build time.
export function publicHttpsUrl(value, name) {
  const raw = String(value).trim();
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw Error(`${name} must be an absolute HTTPS URL`);
  }
  if (url.protocol !== 'https:' || !url.hostname || url.username || url.password ||
    /[\x00-\x20\x7f\\]/.test(raw)) throw Error(
    `${name} must be an absolute HTTPS URL without credentials`);
  return url.href;
}
export function adsEnabled(value = 'true') {
  const setting = String(value).trim().toLowerCase();
  if (['true', '1', 'on'].includes(setting)) return true;
  if (['false', '0', 'off'].includes(setting)) return false;
  throw Error('ADS_ENABLED must be true, false, 1, 0, on, or off');
}

export function buildConfig(env, defaults, legacyShortcut = '') {
  const siteUrl = publicHttpsUrl(env.SITE_URL || defaults.url, 'SITE_URL');
  const site = new URL(siteUrl);
  if (site.pathname !== '/' || site.search || site.hash) throw Error(
    'SITE_URL must be an HTTPS origin without a path');
  const origin = site.origin;
  const shortcut = String(env.SHORTCUT_URL ?? defaults.shortcutUrl ?? legacyShortcut).trim();
  const payload = String(env.PAYLOAD_IMAGE_URL ?? defaults.payloadImageUrl ?? '').trim();
  return {
    origin,
    adsEnabled: adsEnabled(env.ADS_ENABLED),
    shortcutUrl: shortcut && shortcut !== '#' ? publicHttpsUrl(shortcut, 'SHORTCUT_URL') : null,
    payloadImageUrl: payload ? publicHttpsUrl(payload, 'PAYLOAD_IMAGE_URL') : origin +
      '/cleanup.png'
  };
}
