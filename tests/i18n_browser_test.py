"""Verify locale defaults, language switching, and unmodified post text using offline fixtures."""
from browser_test import ROOT, open_mock, settings, add_cond
from playwright.sync_api import sync_playwright
from pathlib import Path
import os

LANGS=[('ja-JP','ja','ツイ消しツール','投稿を取得'),('en-US','en','Tweet Cleaner','Fetch posts'),('ko-KR','ko','트윗 삭제 도구','게시물 가져오기'),('zh-CN','zh','推文清理工具','获取帖子')]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or ('/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None),headless=True,args=['--no-sandbox'])
    for locale,lang,title,fetch in LANGS:
        ctx=browser.new_context(locale=locale,viewport={'width':390,'height':844})
        ctx.route('**/*',lambda route: route.abort())
        tab=ctx.new_page();errors=[];tab.on('pageerror',lambda e:errors.append(str(e)))
        tab.set_content((ROOT/'bookmarklet/index.html').read_text());assert tab.locator('html').get_attribute('lang')==('zh-Hans' if lang=='zh' else lang);assert tab.title() and tab.locator('.brand').inner_text()==title;assert tab.locator('#siteLanguage').input_value()==lang
        tab.locator('#siteLanguage').select_option('ja');assert tab.locator('.brand').inner_text()=='ツイ消しツール'
        tab.locator('#siteLanguage').select_option('en');assert tab.locator('.brand').inner_text()=='Tweet Cleaner';assert tab.locator('body').evaluate('e=>e.scrollWidth<=innerWidth');assert not errors,errors
        tab.close()
        row={'id':'100','wrapperId':'100','ownerId':'10','authorId':'10','author':'alice','action':'delete','date':'2025-01-02T00:00:00Z','text':'投稿を取得','reply':False,'pinned':False,'observedAt':0}
        saved={'rows':{'100':row},'jobs':{},'settings':{'speed':'fast'},'savedAt':0}
        tab,errors=open_mock(ctx,'extension',saved,lang=lang)
        assert fetch in tab.locator('#scan').inner_text(),(lang,tab.locator('#scan').inner_text())
        assert tab.locator('#list .txt').inner_text()=='投稿を取得'
        tab.locator('#list input[type=checkbox]').first.check()
        settings(tab);tab.locator('#uiLanguage').select_option('ja');assert '投稿を取得' in tab.locator('#scan').inner_text();tab.locator('#uiLanguage').select_option('en');assert 'Fetch posts' in tab.locator('#scan').inner_text();assert tab.locator('#list .txt').inner_text()=='投稿を取得';assert tab.locator('#list input[type=checkbox]').first.is_checked();assert not errors,errors
        ctx.close();print('Locale:',locale,'PASS',flush=True)
    browser.close()
