// Advertising blocks are marked explicitly in trusted static HTML templates.
export function configureAds(html, enabled) {
  const blocks = /<!-- ADS:START -->[\s\S]*?<!-- ADS:END -->/g;
  return html.replace(blocks, block => enabled
    ? block.replace('<!-- ADS:START -->', '').replace('<!-- ADS:END -->', '')
    : '');
}
