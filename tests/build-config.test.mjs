import test from 'node:test';
import assert from 'node:assert/strict';
import {buildConfig} from '../scripts/build-config.mjs';
const defaults={url:'https://tweet-cleaner.pages.dev'};
test('default URLs require no optional settings',()=>assert.deepEqual(buildConfig({},defaults),{origin:defaults.url,adsEnabled:true,shortcutUrl:null,payloadImageUrl:defaults.url+'/cleanup.png'}));
test('environment variables override configuration and legacy shortcut file',()=>assert.deepEqual(buildConfig({SITE_URL:'https://example.org',SHORTCUT_URL:'https://www.icloud.com/shortcuts/example',PAYLOAD_IMAGE_URL:'https://images.example.org/archive.png?original=1'}, {...defaults,shortcutUrl:'https://example.org/old',payloadImageUrl:'https://example.org/old.png'},'https://example.org/older'),{origin:'https://example.org',adsEnabled:true,shortcutUrl:'https://www.icloud.com/shortcuts/example',payloadImageUrl:'https://images.example.org/archive.png?original=1'}));
test('site.json and legacy shortcut fallback, explicit blank disables shortcut',()=>{assert.equal(buildConfig({},defaults,'https://example.org/shortcut').shortcutUrl,'https://example.org/shortcut');assert.equal(buildConfig({}, {...defaults,payloadImageUrl:'https://example.org/image.png'}).payloadImageUrl,'https://example.org/image.png');assert.equal(buildConfig({SHORTCUT_URL:''},defaults,'https://example.org/shortcut').shortcutUrl,null);});
test('reject unsafe or malformed deployment URLs',()=>{for(const value of ['javascript:alert(1)','http://example.org','/path','https://user:pass@example.org','https://example.org/a b'])for(const key of ['SHORTCUT_URL','PAYLOAD_IMAGE_URL'])assert.throws(()=>buildConfig({[key]:value},defaults),new RegExp(key));assert.throws(()=>buildConfig({SITE_URL:'https://example.org/path'},defaults),/SITE_URL/);});

test('ADS_ENABLED defaults to on and accepts explicit boolean settings', () => {
  assert.equal(buildConfig({}, defaults).adsEnabled, true);
  for (const value of ['true', '1', 'ON']) assert.equal(buildConfig({ADS_ENABLED: value}, defaults).adsEnabled, true);
  for (const value of ['false', '0', 'OFF']) assert.equal(buildConfig({ADS_ENABLED: value}, defaults).adsEnabled, false);
  assert.throws(() => buildConfig({ADS_ENABLED: 'invalid'}, defaults), /ADS_ENABLED/);
});
