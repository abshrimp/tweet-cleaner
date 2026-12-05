"""Offline Chromium tests with synthetic Webpack definitions and responses, no requests to actual X."""
import os, re, json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
(ROOT/"test-results").mkdir(exist_ok=True)
ID='abcdefghijklmnopqrstuv'
URL='https://abs.twimg.com/responsive-web/client-web/main.123abc.js'
HTML='<html><meta charset="utf-8"><script>window.__INITIAL_STATE__={"featureSwitch":{"defaultConfig":{"test_flag":{"value":"true"}}}}</script><script src="'+URL+'" type="application/json"></script><body>Mock X</body></html>'
MOCK=r'''()=>{window.calls=[];window.definitionCalls=0;const t=(id,owner='10',text='投稿本文',likes=1)=>({rest_id:id,core:{user_results:{result:{rest_id:owner,core:{screen_name:owner==='10'?'alice':'bob'}}}},details:{full_text:text,created_at_ms:1735689600000},counts:{favorite_count:likes,retweet_count:0},media_entities2:[],reply_to_results:null});const defs=['Viewer','UserOriginalsTimeline','DeleteTweet','DeleteRetweet'].map(op=>'a.exports='+JSON.stringify({queryId:'abcdefghijklmnopqrstuv',operationName:op,operationType:op.startsWith('Delete')?'mutation':'query',metadata:{featureSwitches:op==='Viewer'||op.startsWith('Delete')?[]:['test_flag','responsive_web_made_on_x_label_enabled'],fieldToggles:op.startsWith('Delete')?[]:op==='Viewer'?['isDelegate','withPayments','withDmBlocks','withAuxiliaryUserLabels']:['withPayments','withDmBlocks','withAuxiliaryUserLabels','withArticleRichContentState','withArticlePlainText','withArticleSummaryText','withArticleVoiceOver','withGrokAnalyze','withDisallowedReplyControls']}})).join(';');window.fetch=async(path,opts)=>{let data;const u=new URL(path,"https://x.com");if(u.hostname==='abs.twimg.com'){definitionCalls++;return {ok:true,status:200,text:async()=>defs};}calls.push({path:u.pathname,at:performance.now(),body:opts?.body});if(path.includes('/Viewer?'))data={data:{viewer:{user_results:{result:{rest_id:'10',core:{screen_name:'alice'},privacy:{protected:!window.mockPublic}}}}}};else if(path.includes('UserOriginalsTimeline')){const v=JSON.parse(u.searchParams.get('variables'));if(v.userId!=='10'||JSON.parse(u.searchParams.get('features')).test_flag!==true)throw Error('missing dynamic flags');const ts=v.cursor?[t('103','10','追加の投稿',2)]:[t('101','10','alpha beta',20),t('102','10','保護対象の本文',0),t('999','20','他人の投稿')];const entries=ts.map(t=>({content:{content:{tweet_results:{result:t}}}}));entries.push({content:{cursorType:'Bottom',value:v.cursor?'UNUSED':'NEXT'}});data={data:{user:{result:{timeline:{timeline:{instructions:[{type:'TimelineAddEntries',entries},...(v.cursor?[{type:'TimelineTerminateTimeline',direction:'Bottom'}]:[])]}}}}}};}else if(path.endsWith('/DeleteTweet')){const v=JSON.parse(opts.body);if(opts.method!=='POST'||!v.variables.tweet_id)throw Error('bad delete');data={data:{delete_tweet:{tweet_results:{}}}};}else throw Error('unexpected mock path '+path);return {ok:true,status:200,json:async()=>data};};}'''
def code_for(mode):
    # UI tests run the decoded payload directly; image startup has its own browser test.
    return (ROOT/'extension/cleanup.js').read_text()
def open_mock(ctx,mode,stored=None,public=False,lang="ja"):
    tab=ctx.new_page();errors=[]
    tab.route('https://pbs.twimg.com/**',lambda route:route.fulfill(status=200,content_type='image/svg+xml',body='<svg xmlns="http://www.w3.org/2000/svg" width="160" height="120"><rect width="160" height="120" fill="#dce9f2"/><path d="M0 100L60 36L105 86L130 57L160 100V120H0Z" fill="#7299b2"/><circle cx="125" cy="25" r="12" fill="#fff"/></svg>'))
    tab.on('pageerror',lambda e:errors.append(str(e)))
    tab.set_content(HTML);tab.evaluate("v=>window.mockPublic=v",public);tab.evaluate(MOCK);tab.evaluate('(stored)=>{window.mockStored=stored}',stored)
    code=code_for(mode).replace("location.origin!=='https://x.com'","false")
    code=re.sub(r'cookie\s*:\s*\(\s*\)\s*=>\s*document\.cookie', "cookie:()=> 'ct0=testcsrf123; twid=u%3D10'", code)
    code=re.sub(r'localIdentity\(document\.cookie,\s*links,\s*texts\)', "null", code)
    # Test-only substitute: browser policy blocks navigation to non-opaque origins and IndexedDB.
    code=re.sub(r'store\s*=\s*await\s+openCache\(me\.id\)', 'store={load:async()=>structuredClone(window.mockStored??emptyCache()),save:async s=>{window.mockStored=structuredClone(s)},clear:async()=>{window.mockStored=null},close:()=>{}}', code)
    tab.evaluate(code);tab.locator('#consent').wait_for(state='visible');assert tab.evaluate('calls.length===0 && definitionCalls===0');assert tab.locator('#consentText').inner_text();assert tab.locator('#x-cleanup-local-v3').get_attribute('lang')==lang;
    if lang=='ja':assert '非公式ツールです' in tab.locator('#consentText').inner_text();
    if os.getenv('SCREENSHOTS'):tab.screenshot(path=str(ROOT/'test-results'/f'consent-{tab.viewport_size["width"]}.png'))
    tab.locator('#acceptConsent').click();tab.get_by_text('@alice',exact=True).wait_for(timeout=10000);return tab,errors
def settings(tab,open=True):
    if open!=tab.locator('#settings').is_visible():tab.locator('#settingsBtn').click() if open else tab.keyboard.press('Escape')
def add_cond(tab,side,key,value=None,op=None):
    tab.locator('#addIn' if side=='in' else '#addEx').click();tab.locator(f'#pop .opt[data-key="{key}"]').click()
    if value is not None:
        v=tab.locator('#pop .line .inp').first
        if v.evaluate('e=>e.tagName')=='SELECT':v.select_option(value)
        else:v.fill(value)
    if op is not None:tab.locator('#pop .op').select_option(op)
    tab.locator('#pop button[type=submit]').click();tab.locator('#pop').wait_for(state='hidden')
def summary(tab):return tab.locator('#summary').inner_text()
def test_run(browser,mode,viewport):
    ctx=browser.new_context(locale="ja-JP",viewport=viewport,has_touch=viewport["width"]<=640);tab,errors=open_mock(ctx,mode)
    settings(tab);assert tab.locator('#settings [data-close]').evaluate('e=>e.getRootNode().activeElement===e');assert tab.locator('#speedHelp').inner_text()=='ゆっくりなほどBOT検知される確率が下がります。';assert '削除2秒' in tab.locator('#speed option[value=normal]').inner_text();assert not tab.locator('.range-hint').count();assert not tab.get_by_text('レート制限・通信エラー時は停止します。自動再送は行いません。',exact=True).count();assert '0.5秒' in tab.locator('#speed option[value=fast]').inner_text();assert not tab.locator('#mode').count();tab.locator('#speed').select_option('fast');settings(tab,False);tab.locator('#settings').wait_for(state='hidden')
    # Model the iOS keyboard shrinking the visual viewport without resizing the layout viewport.
    if viewport['width']<=640:
        tab.locator('#addIn').click();tab.locator('#pop .opt[data-key="text"]').click()
        tab.evaluate("""()=>{const v=window.visualViewport;Object.defineProperties(v,{height:{configurable:true,value:300},offsetTop:{configurable:true,value:40}});v.dispatchEvent(new Event('resize'));}""")
        tab.wait_for_function("""()=>{const p=document.querySelector('#x-cleanup-local-v3').shadowRoot.querySelector('#pop'),r=p.getBoundingClientRect(),f=p.querySelector('input').getBoundingClientRect();const h=p.getRootNode().host.getBoundingClientRect(),b=p.querySelector('button[type=submit]').getBoundingClientRect();return Math.abs(h.top-40)<1&&Math.abs(h.height-300)<1&&r.top>=40&&r.top<=50&&r.bottom<=340&&f.top>=40&&f.bottom<=340&&b.bottom<=340;}""")
        assert tab.locator('#pop input').evaluate("e=>parseFloat(getComputedStyle(e).fontSize)>=16")
        tab.evaluate("""()=>{const v=window.visualViewport;Object.defineProperties(v,{height:{configurable:true,value:280},offsetTop:{configurable:true,value:120}});v.dispatchEvent(new Event('scroll'));}""")
        tab.wait_for_function("""()=>{const p=document.querySelector('#x-cleanup-local-v3').shadowRoot.querySelector('#pop'),r=p.getBoundingClientRect(),f=p.querySelector('input').getBoundingClientRect();return r.top>=120&&r.top<=130&&r.bottom<=400&&f.top>=120&&f.bottom<=400;}""")
        tab.locator('#pop input').fill('keyboard test')
        tab.locator('#pop button[type=submit]').click();tab.locator('#pop').wait_for(state='hidden')
        tab.evaluate("""()=>{const v=window.visualViewport;delete v.height;delete v.offsetTop;v.dispatchEvent(new Event('resize'));}""")
        tab.locator('.chip[data-key="text"] .x').click()
    # validation keeps the editor open and explains the problem
    tab.locator('#addIn').click();tab.locator('#pop .opt[data-key="text"]').click();tab.locator('#pop button[type=submit]').click();assert 'キーワード' in tab.locator('#pop .err').inner_text();tab.keyboard.press('Escape');tab.locator('#pop').wait_for(state='hidden')
    add_cond(tab,'in','kind','posts');add_cond(tab,'in','text','alpha')
    tab.locator('#addIn').click();assert tab.locator('#pop .opt[data-key="kind"]').is_disabled();tab.keyboard.press('Escape')
    tab.locator('#scan').click();tab.get_by_text('取得完了。',exact=False).wait_for(timeout=15000);assert summary(tab).startswith('1件');assert not tab.get_by_text('他人の投稿',exact=True).count()
    settings(tab);assert '3件保存中' in tab.locator('#cacheInfo').inner_text();settings(tab,False);assert tab.locator('#delete').is_disabled()
    n=tab.evaluate('calls.length')
    tab.locator('.chip[data-key="text"] .x').click();assert summary(tab).startswith('3件');assert tab.evaluate('calls.length')==n
    add_cond(tab,'ex','likes','10','ge');assert summary(tab).startswith('2件'),summary(tab);assert tab.locator('.chip.ex').count()==1
    tab.locator('.chip.ex .x').click();add_cond(tab,'ex','kind','replies');assert summary(tab).startswith('3件')
    tab.locator('#addIn').click();tab.locator('#pop details summary').click();tab.locator('#pop .opt[data-key="author"]').scroll_into_view_if_needed();tab.wait_for_timeout(220);assert tab.locator('#pop').evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight+1');tab.locator('#pop .opt[data-key="author"]').click();assert tab.locator('#pop input').get_attribute('placeholder');tab.keyboard.press('Escape');tab.locator('#pop').wait_for(state='hidden')
    for op,value in [('eq','alpha beta'),('prefix','alpha'),('suffix','beta')]:
        add_cond(tab,'in','text',value,op);assert summary(tab).startswith('1件');tab.locator('.chip[data-key="text"] .x').click()
    assert tab.evaluate('calls.length')==n
    tab.locator('#addIn').click();tab.locator('#pop details summary').click();tab.locator('#pop .opt[data-key="lang"]').click();assert tab.locator('#pop select[aria-label="言語"] option[value="ja"]').inner_text()=='日本語';tab.keyboard.press('Escape');tab.locator('#pop').wait_for(state='hidden')
    # Unit suffixes are visible in the editor and the active condition chip.
    for key,unit in [('length','文字'),('lines','行'),('age','日')]:
        tab.locator('#addIn').click();tab.locator('#pop details summary').click();tab.locator(f'#pop .opt[data-key="{key}"]').click();assert tab.locator('#pop .unit-suffix').inner_text()==unit;tab.locator('#pop input').fill('0');tab.locator('#pop .op').select_option('ge');tab.locator('#pop button[type=submit]').click();tab.locator('#pop').wait_for(state='hidden');assert '0'+unit+'以上' in tab.locator(f'.chip[data-key="{key}"]').inner_text();tab.locator(f'.chip[data-key="{key}"] .x').click()
    settings(tab);assert not tab.locator('#settings details').count();assert tab.locator('#cacheInfo').is_visible();settings(tab,False);tab.locator('#settings').wait_for(state='hidden')
    checkboxes=tab.locator('#list input[type=checkbox]');body=tab.locator('#list .row .txt').first
    if viewport['width']<=640:
        body.tap();assert checkboxes.first.is_checked();checkboxes.first.tap();assert not checkboxes.first.is_checked()
        checkboxes.first.tap();assert checkboxes.first.is_checked();body.tap();assert not checkboxes.first.is_checked()
    else:
        body.click();assert checkboxes.first.is_checked();body.click();assert not checkboxes.first.is_checked()
    tab.locator('#list .row a.ib').first.evaluate("e=>{e.addEventListener('click',ev=>ev.preventDefault(),{once:true});e.click()}")
    assert checkboxes.evaluate_all('els=>els.every(e=>!e.checked)')
    if viewport['width']>640:
        checkboxes=tab.locator('#list input[type=checkbox]');checkboxes.first.click();checkboxes.last.click(modifiers=['Shift']);assert checkboxes.evaluate_all('els=>els.every(e=>e.checked)');assert '3件を削除' in tab.locator('#delete').inner_text()
        checkboxes.last.click(modifiers=['Shift']);assert checkboxes.evaluate_all('els=>els.every(e=>!e.checked)');assert tab.locator('#delete').is_disabled()
        checkboxes.first.click();tab.locator('#list .row .txt').last.click(modifiers=['Shift']);assert checkboxes.evaluate_all('els=>els.every(e=>e.checked)');tab.locator('#all').uncheck();assert checkboxes.evaluate_all('els=>els.every(e=>!e.checked)')
    tab.locator('#all').check();assert tab.locator('#delete').is_enabled();assert '3件を削除' in tab.locator('#delete').inner_text();assert not errors,errors
    if os.getenv('SCREENSHOTS'):tab.screenshot(path=str(ROOT/'test-results'/f'workspace-{viewport["width"]}.png'))
    times=tab.evaluate('calls.map(c=>c.at)');assert all(b-a>=950 for a,b in zip(times,times[1:])),times
    stored=tab.evaluate("mockStored");
    for r in stored['rows'].values():r['observedAt']=0
    tab.close();tab,errors=open_mock(ctx,mode,stored);assert summary(tab).startswith('3件');assert tab.locator('#speed').input_value()=='fast';assert tab.evaluate('calls.length')==1
    add_cond(tab,'in','kind','posts');assert tab.locator('#list .tag').filter(has_text='古い').count()==0;assert tab.evaluate('calls.length')==1
    tab.locator('#list input[type=checkbox]').first.check();tab.locator('#delete').click();assert tab.locator('#commit').is_enabled();assert tab.locator('#phrase').count()==0;assert tab.locator('#cancel').evaluate('(e)=>e.getRootNode().activeElement===e');assert '投稿の削除 1件' in tab.locator('#confirmCounts').inner_text();n0=tab.evaluate('calls.length');tab.locator('#cancel').click();assert tab.evaluate('calls.length')==n0;tab.locator('#delete').click();tab.keyboard.press('Escape');tab.locator('#confirm').wait_for(state='hidden');assert tab.evaluate('calls.length')==n0;tab.locator('#delete').click();tab.wait_for_timeout(200);tab.screenshot(path=str(ROOT/'test-results'/f'confirm-{viewport["width"]}.png'));tab.locator('#commit').click();tab.get_by_text('1件の成功を確認しました。',exact=False).wait_for(timeout=10000);assert summary(tab).startswith('2件');assert tab.evaluate('calls.filter(c=>c.path.endsWith("/DeleteTweet")).length')==1;assert tab.evaluate('Object.values(mockStored.rows).filter(r=>r.done).length')==1
    settings(tab);tab.on('dialog',lambda d:d.accept());tab.locator('#clear').click();tab.get_by_text('保存済みデータを消去しました。').wait_for();assert summary(tab).startswith('0件');assert not errors,errors;ctx.close();print(mode,viewport,'PASS: conditions UI, collection, persistent cache, live refilter, no duplicate requests, pacing, confirmed mock deletion, clear')
def test_fx(browser,mode,viewport):
    ctx=browser.new_context(locale="ja-JP",viewport=viewport)
    missing={'id':'988','wrapperId':'988','ownerId':'10','authorId':'10','author':'alice','action':'delete','date':'2025-01-02T00:00:00.000Z','text':'以前Xから取得した削除済み投稿','reply':False,'pinned':False,'observedAt':0}
    tab,errors=open_mock(ctx,mode,stored={'rows':{'988':missing},'jobs':{},'settings':{'speed':'fast'},'savedAt':0},public=True)
    tab.on('dialog',lambda d:d.accept())
    # Mock window messaging; no network and no actual popup.
    tab.evaluate("""()=>{window.fxMessages=[];if(!crypto.randomUUID)crypto.randomUUID=()=> '00000000-0000-4000-8000-000000000001';const dispatch=data=>setTimeout(()=>window.dispatchEvent(new MessageEvent('message',{origin:'https://tweet-cleaner.pages.dev',source:window,data})),0);window.open=()=>{const proxy=window;proxy.postMessage=(data,origin)=>{if(origin!=='https://tweet-cleaner.pages.dev')throw Error('wrong origin');fxMessages.push(data.type);if(data.type==='XC_FX_PING')dispatch({type:'XC_FX_READY'});if(data.type==='XC_FX_START'){if(data.handle!=='alice')throw Error('wrong account');window.fxNonce=data.nonce;dispatch({type:'XC_FX_PAGE',nonce:data.nonce,page:{code:200,results:[{type:'status',provider:'twitter',id:'987',author:{id:'10',screen_name:'alice',protected:false},text:'公開投稿のテスト https://example.com/article',raw_text:{text:'公開投稿のテスト https://t.co/abc',facets:[{type:'url',original:'https://t.co/abc',replacement:'https://example.com/article'}]},created_timestamp:1735689600,reposted_by:null,replying_to:null,media:{all:[{type:'photo',url:'https://pbs.twimg.com/media/example.jpg'}]},likes:3}],cursor:{bottom:null}}});}if(data.type==='XC_FX_ACK')dispatch({type:'XC_FX_DONE',nonce:window.fxNonce,reason:'end'});};proxy.close=()=>{};return proxy;};}""")
    assert tab.locator('#scan').is_visible();assert not tab.locator('#fx').count();n=tab.evaluate('calls.length');assert n==1
    tab.locator('#scan').click();tab.locator('#chooseFx').click();tab.get_by_text('1件取得しました。',exact=False).wait_for(timeout=8000)
    assert tab.evaluate('calls.length')==n;assert tab.locator('#summary').inner_text().startswith('1件');assert tab.evaluate('!mockStored.rows["988"]');assert tab.get_by_text('再取得で見つからなかった1件を除外しました。',exact=False).count();assert tab.locator('#coverage').is_hidden();assert '可能性' not in tab.locator('#message').inner_text();assert tab.evaluate('fxMessages.includes("XC_FX_ACK")');assert tab.locator('#list .txt a').get_attribute('href')=='https://example.com/article';assert tab.locator('#list .thumb').count()==1;tab.wait_for_function("()=>document.querySelector('#x-cleanup-local-v3').shadowRoot.querySelector('.thumb img')?.naturalWidth>0");assert tab.locator('#list .txt').inner_text().endswith('https://example.com/article')
    tab.locator('#scan').click();tab.locator('#chooseFx').click();tab.wait_for_function('fxMessages.filter(x=>x==="XC_FX_START").length===2');tab.wait_for_function("()=>!document.querySelector('#x-cleanup-local-v3').shadowRoot.querySelector('#scan').disabled");tab.get_by_text('1件取得しました。',exact=False).wait_for(timeout=8000)
    assert tab.locator('#coverage').is_hidden();assert tab.locator('#message').inner_text()=='1件取得しました。'
    tab.locator('#all').check();assert tab.locator('#delete').is_enabled()
    if os.getenv('SCREENSHOTS'):tab.screenshot(path=str(ROOT/'test-results'/f'fx-workspace-{viewport["width"]}.png'))
    tab.locator('#delete').click();tab.locator('#confirm details summary').click();assert tab.locator('#review .txt a').get_attribute('href')=='https://example.com/article';assert tab.locator('#review .thumb').count()==1;tab.locator('#confirm details summary').click();tab.locator('#commit').click();tab.get_by_text('1件の成功を確認しました。',exact=False).wait_for(timeout=10000)
    assert tab.evaluate('calls.length')==n+1;assert tab.evaluate('calls.at(-1).path.endsWith("/DeleteTweet")');assert not errors,errors;ctx.close();print(mode,viewport,'PASS: public bridge protocol, explicit refresh, no additional X reads, one deletion')
def test_rate(browser):
    ctx=browser.new_context(locale="ja-JP",viewport={'width':390,'height':844});tab,errors=open_mock(ctx,'bookmarklet');add_cond(tab,'in','kind','posts');tab.evaluate("()=>{window.fetch=async(path,opts)=>{calls.push({path});return {ok:false,status:429,headers:new Headers({'retry-after':'60'})}}}");tab.locator('#scan').click();tab.locator('#rateLimit').wait_for(state='visible',timeout=10000);assert '取得済みの投稿は保持' in tab.locator('#rateMessage').inner_text();assert '日本時間' in tab.locator('#rateMessage').inner_text();assert tab.evaluate('calls.length')==2;tab.screenshot(path=str(ROOT/'test-results/rate-limit-390.png'));tab.locator('#rateClose').click();assert not errors,errors;ctx.close();print('rate limit read notice PASS')
    ctx=browser.new_context(locale="ja-JP",viewport={'width':1440,'height':900});tab,errors=open_mock(ctx,'extension');add_cond(tab,'in','kind','posts');tab.locator('#scan').click();tab.get_by_text('取得完了。',exact=False).wait_for(timeout=15000);tab.locator('#all').check();n=tab.evaluate('calls.length');tab.evaluate("()=>{window.fetch=async(path,opts)=>{calls.push({path});return {ok:false,status:429,headers:new Headers()}}}");tab.locator('#delete').click();tab.locator('#commit').click();tab.locator('#rateLimit').wait_for(state='visible',timeout=10000);assert '0件の成功' in tab.locator('#rateMessage').inner_text();assert '解除時刻は取得できませんでした' in tab.locator('#rateMessage').inner_text();assert tab.evaluate('calls.length')==n+1;assert tab.evaluate('Object.values(mockStored.rows).filter(r=>r.uncertain).length')==1;tab.screenshot(path=str(ROOT/'test-results/rate-limit-1440.png'));assert not errors,errors;ctx.close();print('rate limit write notice PASS')
def test_landing(browser,width):
    tab=browser.new_page(viewport={'width':width,'height':900});tab.set_content((ROOT/'bookmarklet/index.html').read_text());assert tab.locator('#install').get_attribute('href').startswith('javascript:void(');assert tab.locator('body').evaluate('(el)=>el.scrollWidth<=window.innerWidth');assert tab.locator('#manual').is_visible()==(width>700);assert tab.locator('#extension-help').is_visible()==(width>700);assert tab.locator('#code').input_value().startswith('javascript:void(')
    if width>700:
        tab.locator('#manual summary').click();assert tab.locator('#code').is_visible();tab.locator('#manual summary').click()
    if os.getenv('SCREENSHOTS'):tab.screenshot(path=str(ROOT/'test-results'/f'landing-{width}.png'),full_page=True)
    tab.close();print('landing',width,'PASS')
def test_repost_dates(browser,mode,width):
    ctx=browser.new_context(locale="ja-JP",viewport={'width':width,'height':844});tab,errors=open_mock(ctx,mode,stored={'rows':{'fx-repost:202':{'id':'202','wrapperId':'fx-repost:202','ownerId':'10','authorId':'20','author':'bob','action':'unrepost','external':True,'date':'2025-01-01T00:00:00.000Z','dateBasis':'original','text':'リポストのテスト','observedAt':0,'likes':3,'reposts':0}},'jobs':{},'settings':{'speed':'fast'},'savedAt':0},public=True)
    assert tab.locator('#title').inner_text()=='ツイ消しツール'
    assert tab.locator('#repostDateNotice').is_hidden();assert '元投稿' in tab.locator('#list .meta').inner_text();assert tab.locator('#coverage').inner_text()=='未取得の投稿がある可能性があります。'
    n=tab.evaluate('calls.length');add_cond(tab,'in','date','2025-02-01T00:00','ge');assert summary(tab).startswith('0件');assert tab.locator('#repostDateNotice').is_visible();assert '元投稿の日時' in tab.locator('#repostDateNotice').inner_text();assert tab.evaluate('calls.length')==n
    tab.screenshot(path=str(ROOT/'test-results'/f'repost-date-{width}.png'));tab.locator('.chip[data-key="date"] .x').click();assert tab.locator('#repostDateNotice').is_hidden();assert summary(tab).startswith('1件')
    tab.locator('#scan').click();assert '公開アカウントのため、取得方法を選べます。' not in tab.locator('#acquire').inner_text();assert 'X の非公式 API を使用して取得します。' in tab.locator('#chooseX').inner_text();tab.locator('#chooseCancel').click()
    settings(tab);link=tab.locator('#settings .github-footer a');assert link.get_attribute('href')=='https://github.com/abshrimp/tweet-cleaner';link.scroll_into_view_if_needed();assert link.is_visible();tab.screenshot(path=str(ROOT/'test-results'/f'github-settings-{width}.png'));assert not errors,errors;ctx.close();print(mode,width,'PASS: date warning, no additional X reads, labels and GitHub link')
def test_reconcile(browser,stop=False,resume=False):
    ctx=browser.new_context(locale="ja-JP",viewport={'width':390,'height':844})
    row=lambda id,date,text='alpha':{'id':id,'wrapperId':id,'ownerId':'10','authorId':'10','author':'alice','action':'delete','date':date,'text':text,'reply':False,'pinned':False,'observedAt':0}
    stored={'rows':{r['id']:r for r in [row('100','2025-01-02T00:00:00Z'),row('99','2024-01-01T00:00:00Z'),row('98','2025-01-02T00:00:00Z','other')]},'jobs':{},'settings':{'speed':'fast'},'savedAt':0}
    tab,errors=open_mock(ctx,'bookmarklet',stored)
    if stop:
        tab.evaluate("""()=>{const f=window.fetch;window.fetch=async(path,opts)=>{const res=await f(path,opts);if(path.includes('UserOriginalsTimeline'))document.querySelector('#x-cleanup-local-v3').shadowRoot.querySelector('#stop').click();return res;};}""")
    tab.evaluate("""()=>{const fetch0=window.fetch;window.fetch=async(path,opts)=>{const res=await fetch0(path,opts);if(!path.includes('UserOriginalsTimeline'))return res;const d=await res.json();d.data.user.result.timeline.timeline.instructions[0].entries=d.data.user.result.timeline.timeline.instructions[0].entries.filter(x=>x.content?.content?.tweet_results?.result?.rest_id!=='999');return {...res,json:async()=>d};};}""")
    add_cond(tab,'in','kind','posts');add_cond(tab,'in','text','alpha');tab.locator('#scan').click();tab.get_by_text('再取得で見つからなかった1件を除外しました。',exact=False).wait_for(timeout=15000);assert summary(tab).startswith('2件');assert tab.evaluate('!mockStored.rows[100] && !!mockStored.rows[99] && !!mockStored.rows[98]');
    if stop:
        assert tab.evaluate('calls.filter(c=>c.path.includes("UserOriginalsTimeline")).length===1')
        tab.locator('#scan').click();tab.locator('#resumeCollection').wait_for(state='visible');tab.locator('#resumeCancel').click()
        assert tab.evaluate('calls.filter(c=>c.path.includes("UserOriginalsTimeline")).length===1')
        tab.locator('#scan').click();tab.locator('#resumeContinue' if resume else '#resumeRestart').click()
        tab.wait_for_function('calls.filter(c=>c.path.includes("UserOriginalsTimeline")).length===2')
        tab.wait_for_function("()=>!document.querySelector('#x-cleanup-local-v3').shadowRoot.querySelector('#scan').disabled")
        assert tab.evaluate("resume=>{const jobs=Object.entries(mockStored.jobs);return jobs.some(([k,v])=>k.includes('UserOriginalsTimeline')&&(resume?v.complete===true:v.cursor==='NEXT'));}",resume)
    assert tab.evaluate('calls.every(c=>!c.path.endsWith("/DeleteTweet"))');assert not errors,errors;ctx.close();print('cache reconciliation PASS')
def test_sort(browser, mode, width):
    ctx = browser.new_context(locale='ja-JP', viewport={'width': width, 'height': 844})
    rows = {
        str(i): {'id': str(i), 'wrapperId': str(i), 'ownerId': '10', 'authorId': '10',
                 'author': 'alice', 'action': 'delete', 'text': '投稿' + str(i),
                 'date': f'2025-01-{(i-1)//24+1:02d}T{(i-1)%24:02d}:00:00Z',
                 'likes': None if i == 55 else i, 'reply': False, 'observedAt': 0}
        for i in range(1, 56)
    }
    tab, errors = open_mock(ctx, mode, stored={
        'rows': rows, 'jobs': {}, 'settings': {'speed': 'fast'}, 'savedAt': 0
    })
    n = tab.evaluate('calls.length')
    first = tab.locator('#list input[type=checkbox]').first
    assert first.get_attribute('data-post-id') == '55'
    first.check()
    height = tab.locator('.lh').evaluate('e => e.getBoundingClientRect().height')
    assert tab.locator('.lh').evaluate('e => e.scrollWidth <= e.clientWidth + 1')
    assert height <= 45
    tab.locator('#next').click()
    assert first.get_attribute('data-post-id') == '5'
    tab.locator('#sortBtn').click()
    tab.locator('#sortField').select_option('likes')
    tab.locator('#sortDirection').select_option('asc')
    tab.locator('#pop button[type=submit]').click()
    tab.locator('#pop').wait_for(state='hidden')
    assert first.get_attribute('data-post-id') == '1'
    assert tab.locator('#pageLabel').inner_text() == '1–50'
    assert tab.locator('.lh').evaluate('e => e.getBoundingClientRect().height') == height
    assert '1件を削除' in tab.locator('#delete').inner_text()
    tab.locator('#next').click()
    last = tab.locator('#list input[type=checkbox]').last
    assert last.get_attribute('data-post-id') == '55'
    assert last.is_checked()
    add_cond(tab, 'in', 'text', '投稿')
    assert first.get_attribute('data-post-id') == '1'
    assert tab.evaluate('calls.length') == n
    assert not errors, errors
    ctx.close()
    print(mode, width, 'PASS: compact local sorting, pagination and selection')

def test_empty_text(browser, mode, width):
    ctx = browser.new_context(locale='ja-JP', viewport={'width': width, 'height': 844})
    rows = {
        str(i): {'id': str(i), 'wrapperId': str(i), 'ownerId': '10', 'authorId': '10',
                 'author': 'alice', 'action': 'delete', 'text': text, 'media': i == 101,
                 'date': '2025-01-01T00:00:00Z', 'reply': False, 'observedAt': 0}
        for i, text in [(101, ''), (102, ' '), (103, '本文あり'), (104, 'https://t.co/rnWEjiTCfr')]
    }
    rows['104'].update(displayText='', external=True, media=True, quote=True,
                       previews=[{'type': 'photo', 'src': 'https://pbs.twimg.com/media/example.jpg'}])
    tab, errors = open_mock(ctx, mode, stored={
        'rows': rows, 'jobs': {}, 'settings': {'speed': 'fast'}, 'savedAt': 0
    })
    n = tab.evaluate('calls.length')
    add_cond(tab, 'in', 'text', '', 'eq')
    assert summary(tab) == '2件'
    assert tab.locator('.chip[data-key="text"] .cbtn').inner_text() == '本文なし'
    assert tab.locator('#list .txt').count() == 0
    assert tab.locator('#list .thumb').count() == 1
    assert set(tab.locator('#list input[data-post-id]').evaluate_all('els => els.map(e => e.dataset.postId)')) == {'101', '104'}
    tab.locator('#list input[data-post-id="101"]').check()
    tab.locator('#delete').click()
    tab.locator('#confirm details summary').click()
    assert tab.locator('#review .txt').count() == 0
    tab.locator('#cancel').click()
    tab.locator('.chip[data-key="text"] .cbtn').click()
    assert tab.locator('#pop input').input_value() == ''
    assert tab.locator('#pop .op').input_value() == 'eq'
    assert tab.locator('#pop input').get_attribute('placeholder') == '空欄で本文なし'
    tab.locator('#pop .op').select_option('prefix')
    tab.locator('#pop button[type=submit]').click()
    assert 'キーワード' in tab.locator('#pop .err').inner_text()
    tab.locator('#pop .op').select_option('eq')
    tab.locator('#pop button[type=submit]').click()
    tab.locator('#pop').wait_for(state='hidden')
    assert summary(tab) == '2件'
    tab.locator('.chip[data-key="text"] .x').click()
    add_cond(tab, 'ex', 'text', '', 'eq')
    assert summary(tab) == '2件'
    assert tab.evaluate('calls.length') == n
    assert not errors, errors
    ctx.close()
    print(mode, width, 'PASS: blank exact text inclusion, exclusion, editing and validation')

if __name__=="__main__":
 with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or ('/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None),headless=True,args=['--no-sandbox']);test_run(browser,'extension',{'width':1440,'height':900});test_run(browser,'bookmarklet',{'width':390,'height':844});test_fx(browser,'extension',{"width":1440,"height":900});test_fx(browser,'bookmarklet',{"width":390,"height":844});test_rate(browser);test_reconcile(browser);test_reconcile(browser,stop=True);test_reconcile(browser,stop=True,resume=True);test_repost_dates(browser,'extension',1440);test_repost_dates(browser,'bookmarklet',390);test_landing(browser,1440);test_landing(browser,390);test_landing(browser,320);test_sort(browser,'extension',1440);test_sort(browser,'bookmarklet',320);test_empty_text(browser,'extension',1440);test_empty_text(browser,'bookmarklet',390);browser.close()
