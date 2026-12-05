"""Offline bridge UI animation and state checks; no external requests."""
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
(ROOT/"test-results").mkdir(exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None,args=['--no-sandbox'])
    page=browser.new_page(locale='ja-JP',viewport={'width':390,'height':844})
    page.set_content((ROOT/'bookmarklet/fx-bridge.html').read_text().split('<script src=')[0]+'</html>')
    page.evaluate('''()=>{Object.defineProperty(window,'opener',{value:window,configurable:true});window.postMessage=(d)=>{if(d.type==='XC_FX_PAGE')window.ackPage=()=>dispatchEvent(new MessageEvent('message',{source:window,origin:'https://x.com',data:{type:'XC_FX_ACK',nonce:d.nonce}}));};window.fetch=()=>new Promise(resolve=>window.complete=()=>resolve({ok:true,status:200,json:async()=>({code:200,results:[{}],cursor:{bottom:null}})}));}''')
    page.evaluate((ROOT/'src/fx-bridge.js').read_text())
    page.evaluate("dispatchEvent(new MessageEvent('message',{source:window,origin:'https://x.com',data:{type:'XC_FX_START',handle:'alice',userId:'10',nonce:'00000000-0000-4000-8000-000000000001',speed:'fast'}}))")
    assert page.locator('#progress').get_attribute('data-state')=='running'
    bar=page.locator('#progress span')
    assert bar.evaluate('e=>getComputedStyle(e).animationName')=='travel'
    a=bar.evaluate('e=>getComputedStyle(e).transform');page.wait_for_timeout(280);assert bar.evaluate('e=>getComputedStyle(e).transform')!=a
    page.screenshot(path=str(ROOT/'test-results/bridge-progress-390.png'))
    # A delayed save ACK must not change the label or move the progress bar.
    label = page.locator('#status').inner_text()
    top = bar.evaluate('e => e.getBoundingClientRect().top')
    page.evaluate('complete()')
    page.wait_for_function("typeof window.ackPage === 'function'")
    assert page.locator('#status').inner_text() == label
    assert page.locator('#progress').get_attribute('data-state') == 'running'
    assert bar.evaluate('e => e.getBoundingClientRect().top') == top
    page.evaluate('ackPage()')
    page.wait_for_function("document.getElementById('progress').dataset.state==='done'")
    assert bar.evaluate('e=>getComputedStyle(e).animationName')=='none'
    assert '1件受信' in page.locator('#status').inner_text()
    print('bridge progress: animation moves during pending request and ends after ACK')

    # Fast mock responses: pacing must not depend on the user's X speed setting.
    for speed in ('fast', 'verySlow'):
        tab = browser.new_page(locale='ja-JP')
        tab.set_content('<div id="status"></div><div id="progress"></div><button id="stop"></button>')
        tab.evaluate("""() => {
            Object.defineProperty(window, 'opener', {value: window, configurable: true});
            window.starts = [];
            window.postMessage = d => {
                if (d.type === 'XC_FX_PAGE') {
                    queueMicrotask(() => dispatchEvent(new MessageEvent('message', {
                        source: window, origin: 'https://x.com',
                        data: {type: 'XC_FX_ACK', nonce: d.nonce}
                    })));
                }
            };
            window.fetch = async () => {
                starts.push(performance.now());
                return {
                    ok: true, status: 200,
                    json: async () => ({
                        code: 200, results: [{}],
                        cursor: {bottom: starts.length < 3 ? String(starts.length) : null}
                    })
                };
            };
        }""")
        tab.evaluate((ROOT/'src/fx-bridge.js').read_text())
        tab.evaluate("""speed => dispatchEvent(new MessageEvent('message', {
            source: window, origin: 'https://x.com',
            data: {type: 'XC_FX_START', handle: 'alice', userId: '10',
                   nonce: '00000000-0000-4000-8000-000000000001', speed}
        }))""", speed)
        tab.wait_for_function("document.getElementById('progress').dataset.state === 'done'", timeout=1800)
        starts = tab.evaluate('starts')
        assert len(starts) == 3, starts
        assert all(b-a >= 64 for a, b in zip(starts, starts[1:])), starts
        tab.close()
    browser.close()
    print('bridge pacing: fixed interval independent of speed setting')
