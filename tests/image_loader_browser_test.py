"""Offline Chromium tests: real canvas/gzip/classic script, mock HTTP and WebCrypto bridge.
The runner blocks navigation to even intercepted origins; use about:blank, with
only the origin guards substituted in the test payload. No live account access.
"""
import hashlib, json, os, subprocess, tempfile
from pathlib import Path
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
WEB=ROOT/'bookmarklet'
META=json.loads((WEB/'payload.json').read_text())
CODE=unquote((WEB/'bookmarklet.txt').read_text().strip()[len('javascript:'):])
with tempfile.TemporaryDirectory() as tmp:
    js=Path(tmp)/'cleanup.js';png=Path(tmp)/'cleanup.png'
    js.write_text((ROOT/'extension/cleanup.js').read_text().replace("location.origin!=='https://x.com'","location.origin!=='null'"))
    subprocess.run(['node',str(ROOT/'scripts/image-archive.mjs'),'encode',str(js),str(png)],check=True,capture_output=True)
    PNG=png.read_bytes();HASH=hashlib.sha256(js.read_bytes()).hexdigest()
TEST_CODE=CODE.replace("location.origin!=='https://x.com'","location.origin!=='null'").replace(META['sourceSha256'],HASH)

def run(browser,mode):
    ctx=browser.new_context(locale='ja-JP');ctx.route('**/*',lambda r:r.abort())
    alerts=[];logs=[];tab=ctx.new_page()
    tab.on('dialog',lambda d:(alerts.append(d.message),d.accept()))
    tab.on('console',lambda m:logs.append(m.text))
    policy="script-src 'none'" if mode=='script-block' else "script-src 'nonce-test-fixture'"
    csp='<meta http-equiv="Content-Security-Policy" content="'+policy+'">'
    fixture='' if mode=='no-nonce' else '<script type="application/json" nonce="test-fixture">{}</script>'
    tab.set_content('<html><head>'+csp+fixture+'</head><body>Mock X</body></html>')
    tab.expose_function('testDigest',lambda arr:list(hashlib.sha256(bytes(arr)).digest()))
    tab.evaluate('''({png,mode})=>{
        if(!crypto.subtle)Object.defineProperty(crypto,'subtle',{value:{digest:async(_,raw)=>Uint8Array.from(await testDigest(Array.from(raw))).buffer}});
        window.requests=[];
        window.fetch=async (u,opts)=>{requests.push({u,opts:{credentials:opts?.credentials,referrerPolicy:opts?.referrerPolicy,redirect:opts?.redirect}});if(mode==='fetch-block')throw new TypeError('Mock fetch blocked');return new Response(Uint8Array.from(png),{status:200,headers:{'Content-Type':'image/png'}})};
    }''',{'png':list(PNG if mode!='corrupt' else b'not a png'),'mode':mode})
    tab.evaluate(TEST_CODE.replace(HASH,'0'*64) if mode=='hash-mismatch' else TEST_CODE)
    if mode=='ok':
        tab.locator('#consent').wait_for(state='visible',timeout=10000);assert not alerts,alerts
    else:
        for _ in range(100):
            if alerts:break
            tab.wait_for_timeout(100)
        assert alerts,logs
        stage={'hash-mismatch':'verify','corrupt':'decode','script-block':'execute','no-nonce':'execute','fetch-block':'fetch'}[mode]
        assert '('+stage+')' in alerts[0],(mode,alerts,logs)
        assert not tab.locator('#consent').count()
    assert tab.evaluate('requests')==[{'u':META['url'],'opts':{'credentials':'omit','referrerPolicy':'no-referrer','redirect':'error'}}]
    print(mode,'PASS',flush=True);ctx.close()

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or ('/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None),headless=True,args=['--no-sandbox'])
    for mode in ('ok','hash-mismatch','corrupt','script-block','no-nonce','fetch-block'):run(browser,mode)
    ctx=browser.new_context(locale='ja-JP');ctx.route('**/*',lambda r:r.abort())
    for lang in ('ja','en','ko','zh'):
        tab=ctx.new_page();tab.set_content((WEB/lang/'index.html').read_text())
        assert not tab.locator('#image-manual, #install-image, #image-code').count()
        assert tab.locator('#install').get_attribute('href')==(WEB/'bookmarklet.txt').read_text().strip()
        assert tab.locator('#code').input_value()==(WEB/'bookmarklet.txt').read_text().strip()
        assert tab.locator('.browser-note').count()==4
        assert all(text.strip() for text in tab.locator('.browser-note').all_text_contents())
        tab.close()
    print('four landing locales PASS');ctx.close();browser.close()
