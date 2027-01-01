import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {intent,Turns} from '../explore/joey/tour.mjs';
import {tourShot,portraitShot} from '../explore/joey/shots.mjs';

test('music can interrupt the arcade in either language',()=>{
 for(const text of ['等等，我想先听首你写的歌。','放音乐','唱片机','Wait. Play something you wrote.']){
  assert.equal(intent(text,'games'),'music');
 }
 assert.equal(intent('别放音乐','games'),null);
 assert.equal(intent('暂停','music'),'pause');
 assert.equal(intent('带我回到刚才那台阶机。','music'),'games');
 assert.equal(intent('带我去接机那边。','music'),'games');
 assert.equal(intent('机场接机','music'),null);
 assert.equal(intent('Back to Joey','music'),'joey');
});

test('interruption invalidates previous transcripts and audio until the next reply',()=>{
 const queue=new Turns();
 queue.interrupt('arcade');queue.response('old');
 queue.interrupt('record');
 assert(!queue.accepts('arcade'));
 assert(queue.accepts('record'));
 assert(!queue.response('old'));
 queue.response('current');
 assert(!queue.acceptsResponse('old'));
 assert(queue.acceptsResponse('current'));
 queue.interrupt();
 assert(!queue.accepts('record'));
 assert(!queue.acceptsResponse('current'));
});

test('tour views exist for desktop and phone without adding top-level routes',()=>{
 for(const aspect of [390/844,1280/720]){
  for(const shot of [portraitShot(aspect),tourShot('games',aspect),tourShot('music',aspect)]){
   assert.equal(shot.look.length,3);
   assert.equal(shot.eye.length,3);
   assert([...shot.eye,...shot.look].every(Number.isFinite));
  }
  assert.equal(tourShot('unknown',aspect),undefined);
 }
});

test('voice assets remain lazy and the original profile and game still ship',async()=>{
 const source=name=>readFile(new URL('../explore/'+name,import.meta.url),'utf8');
 const [html,ui]=await Promise.all(['index.html','ui.mjs'].map(source));
 assert(!/welcome\.mp4|silk\.mp3|trtc-|api\.vivix\.ai|joey\/call\.mjs/.test(html));
 assert.match(ui,/import\('\.\/joey\/call\.mjs/);
 for(const token of ['appendContacts()','appendDiscovery()','appendGame()','appendAquarium()','resumePath(language)'])assert(ui.includes(token));
 // The room no longer keeps a private note, and language follows the device or the masthead switch.
 assert(!/guestbook|localNote/i.test(ui));
 const call=await source('joey/call.mjs');
 assert(!/callLang/.test(call));
 assert(!/[↗→]/.test(call),'links use drawn icons instead of arrow glyphs');
 const reef=await source('reef.mjs');
 assert(!/reef-language|toggle-language/.test(reef+ui+call),'only the masthead switches language');
});

import {gameChoice,gallery,inquiry} from '../explore/joey/business.mjs';
import {resolveLanguage} from '../explore/state.mjs';
test('device locale, explicit overrides, stored preferences and timezone fallback',()=>{
 assert.equal(resolveLanguage(null,null,['zh-TW','en-US']),'zh');
 assert.equal(resolveLanguage(null,null,['en-CA','zh-Hans'],'Asia/Shanghai'),'en');
 assert.equal(resolveLanguage(null,null,['fr-CA','zh-Hant-HK']),'zh');
 assert.equal(resolveLanguage(null,null,[],'Asia/Shanghai'),'zh');
 assert.equal(resolveLanguage(null,null,['fr-FR'],'Europe/Paris'),'en');
 assert.equal(resolveLanguage('en','zh',['zh-TW']),'en');
 assert.equal(resolveLanguage(null,'zh',['en-US']),'zh');
});
test('tour keeps the physical cabinet unchanged and resolves explicit choices',async()=>{
 const runtime=await readFile(new URL('../explore/runtime.mjs',import.meta.url),'utf8');
 assert.match(runtime,/sword\/art\/cabinet\.webp/);
 assert.doesNotMatch(runtime,/modu-life|cabinet\(\)/);
 assert.equal(gameChoice('带我去街机'),'sword');
 assert.equal(gameChoice('这个游戏','cat'),'cat');
 assert.equal(gameChoice('告诉我魔都人生怎么玩'),'modu');
 assert.equal(gameChoice('仗剑天涯','modu'),'sword');
});
test('business intent can distinguish a commission from a listening request',()=>{
 const a=inquiry();
 assert.equal(a.hear('帮我开发一个音乐 app').key,'studio');
 assert.equal(a.hear('Wait, play something you wrote.'),null);
 assert.equal(a.hear('等等，我想听歌。'),null);
 assert.equal(a.hear('想做一个 AI 客服').key,'ai');
 assert.equal(a.hear('你为什么要保留实验的关系图和表格').key,'work');
 assert.equal(a.hear('设计系统你怎么推广？').key,'system');
 assert.equal(a.hear('智能眼镜的体验设计').key,'glasses');
 assert.equal(a.hear('酒店的转化怎么提高？').key,'growth');
});
test('voice estimates, secrets and personal data stay out of editable briefs',()=>{
 const a=inquiry();
 a.hear('我们想做一个音乐产品',true);
 a.hear('我们想做一个企业后台，怎么减少查找时间？',true);
 a.hear('你接工作吗？',true);
 a.hear('预算三万元，下个月上线',true);
 a.hear('我的项目要保密，电话是12345678901');
 a.hear('我们要招聘一位高级产品设计师');
 const d=a.draft(true);
 assert.equal(d.subject,'设计岗位邀请');
 assert.match(d.body,/高级产品设计师/);
 assert.match(d.body,/企业后台/);
 assert.doesNotMatch(d.body,/音乐产品|三万元|下个月|123456|接工作/);
 assert.doesNotMatch(inquiry().draft(true).body,/企业后台/);
});
test('English lead preserves a typed deadline, fixed routes only',async()=>{
 const a=inquiry();
 a.hear('We want to build a chatbot');
 a.hear('Our budget is $5000. Launch next month.');
 assert.match(a.draft(false).body,/\$5000/);
 assert.equal(a.hear('Can you join our team?').key,'ai');
 assert.equal(a.draft(false).subject,'Design opportunity');
 for(const [,,name,path,image] of gallery){
  assert.match(path,/^\/[a-z-]+\/?/);
  assert((await readFile(new URL('..'+image,import.meta.url))).length>0,name);
 }
});
