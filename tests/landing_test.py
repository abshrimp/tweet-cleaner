from pathlib import Path
from playwright.sync_api import sync_playwright
import os
ROOT=Path(__file__).resolve().parents[1]
(ROOT/"test-results").mkdir(exist_ok=True)
HTML=(ROOT/'bookmarklet/index.html').read_text()
CODE=(ROOT/'bookmarklet/bookmarklet.txt').read_text().strip()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or ('/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None),headless=True,args=['--no-sandbox'])
    for w in (320,390,768,1440):
        ctx=browser.new_context(locale="ja-JP",viewport={'width':w,'height':900});ctx.route('**/*',lambda route: route.abort())
        tab=ctx.new_page();errors=[];tab.on('pageerror',lambda e: errors.append(str(e)));tab.set_content(HTML)
        assert tab.locator('#install').get_attribute('href')==CODE
        assert tab.locator('#code').input_value()==CODE
        assert not tab.locator('#image-manual').count()
        assert tab.locator('.browser-note').count()==4
        environments = tab.locator('#tested-environments')
        assert environments.is_visible()
        assert not environments.evaluate('e => e.open')
        environments.locator('summary').click()
        assert environments.locator('li').all_text_contents() == [
            'Google Chrome (macOS) 158.0.8127.37',
            'Firefox (macOS) 161.0.1',
            'Google Chrome (Android) 158.0.8127.92',
            'Safari (iOS 27.0.1)',
            'Google Chrome (iOS) 158.0.8127.35',
        ]
        assert environments.locator('.panel').is_visible()
        assert tab.locator('body').evaluate('e => e.scrollWidth <= innerWidth'), w
        environments.locator('summary').click()
        assert not environments.locator('.panel').is_visible()
        developer = tab.locator('#developer-comment')
        assert developer.is_visible()
        assert not developer.evaluate('e => e.open')
        developer.locator('summary').click()
        assert developer.locator('.panel').is_visible()
        assert developer.locator('.panel p').count() == 4
        assert 'ツイ消しツール v1.0.0' in developer.locator('.panel').inner_text()
        assert '誰かの「消したい」という願い' in developer.locator('.panel').inner_text()
        assert tab.locator('body').evaluate('e => e.scrollWidth <= innerWidth'), w
        developer.locator('summary').click()
        assert not developer.locator('.panel').is_visible()
        assert tab.locator('body').evaluate('e=>e.scrollWidth<=innerWidth'),w
        assert tab.locator('#shortcut').get_attribute('aria-disabled')=='true'
        assert tab.locator('#p-ios .fallback').evaluate('e=>e.open')
        desktop = tab.locator('#desktop-steps')
        mobile = tab.locator('#mobile-steps')
        show_mobile = tab.locator('#show-mobile-steps')
        show_desktop = tab.locator('#show-desktop-steps')

        manual = tab.locator('#manual')
        extension = tab.locator('#extension-help')
        assert manual.is_visible() == (w > 700)
        assert extension.is_visible() == (w > 700)
        assert desktop.is_visible() == (w > 700)
        assert mobile.is_visible() == (w <= 700)
        if w > 700:
            show_mobile.click()
            assert mobile.is_visible() and not desktop.is_visible()
            assert not manual.is_visible() and not extension.is_visible()
            assert show_desktop.is_visible() and not show_mobile.is_visible()
            show_desktop.click()
            assert desktop.is_visible() and not mobile.is_visible()
            assert manual.is_visible() and extension.is_visible()
        else:
            show_desktop.click()
            assert desktop.is_visible() and not mobile.is_visible()
            assert manual.is_visible() and extension.is_visible()
            assert show_mobile.is_visible() and not show_desktop.is_visible()
            show_mobile.click()
            assert mobile.is_visible() and not desktop.is_visible()
            assert not manual.is_visible() and not extension.is_visible()
        assert tab.locator('body').evaluate('e=>e.scrollWidth<=innerWidth'), w

        if tab.locator('#tab-and').is_visible():
            tab.locator('#tab-and').click();assert tab.locator('#p-and').is_visible();assert not tab.locator('#p-ios').is_visible();tab.locator('#tab-ios').click();assert tab.locator('#p-ios').is_visible()
        if w > 700:
            manual.locator('summary').click()
            assert tab.locator('#code').is_visible()
            manual.locator('summary').click()
        else:
            # Keep a manual fallback available only if the mobile copy button fails.
            tab.evaluate("""() => {
                Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {
                    writeText: async () => { throw new Error('clipboard denied'); }
                }});
                document.execCommand = () => false;
            }""")
            tab.locator('#p-ios [data-copy]').click()
            assert manual.is_visible() and tab.locator('#code').is_visible()
            assert not extension.is_visible()
            assert tab.locator('#code').input_value() == CODE
            show_desktop.click()
            show_mobile.click()
            assert not manual.is_visible() and not extension.is_visible()
        assert not errors,errors
        tab.screenshot(path=str(ROOT/'test-results'/f'landing-{w}.png'),full_page=True)
        for name in ('privacy','terms'):
            tab.set_content((ROOT/'bookmarklet'/f'{name}.html').read_text());assert tab.locator('body').evaluate('e=>e.scrollWidth<=innerWidth'),(w,name)
        ctx.close();print(f'landing {w}px: PASS')
    browser.close()
