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
 for(const token of ['appendGuestbook(content)','appendContacts()','appendGame()','appendAquarium()','resumePath(language)'])assert(ui.includes(token));
});
