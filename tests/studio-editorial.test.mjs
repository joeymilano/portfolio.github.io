import {musicArtwork} from '../explore/music-artwork.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {parseLocation,buildLocation} from '../explore/state.mjs';
import {writing,writingPath,featuredWork,tracks,gameProjects} from '../explore/content.mjs';
import {photography} from '../explore/photography.mjs';

const root=new URL('../',import.meta.url);
test('photography deep links round trip in both languages',()=>{
 for(const lang of ['en','zh']){
  const path=buildLocation('https://site.test/explore/?campaign=studio','photography',lang);
  assert.deepEqual(parseLocation(`https://site.test${path}`),{id:'photography',language:lang,invalidItem:false});
 }
});
test('featured work points to published cases and available images',()=>{
 assert.deepEqual(featuredWork.map(item=>item.title),['TESSERAX','Elf Robot','Signals Notebook','Finfold','ID.AURA']);
 for(const item of featuredWork){assert.ok(existsSync(new URL(item.image.slice(1),root)),item.image);assert.ok(existsSync(new URL(item.path.slice(1)+(item.path.endsWith('/')?'index.html':'.html'),root)),item.path)}
});
test('the notebook fallback matches the latest five articles in both archives',()=>{
 for(const lang of ['en','zh']){
  const archive=readFileSync(new URL((lang==='zh'?'':'en/')+'writing/index.html',root),'utf8');
  const slugs=Array.from(archive.matchAll(/<a class="story-row" href="([^"]+)"/g),m=>m[1]).slice(0,5);
  assert.equal(slugs.length,5);
  assert.deepEqual(writing.map(a=>a.slug),slugs);
  for(const article of writing){
   const path=writingPath(article.slug,lang);
   const html=readFileSync(new URL(path.slice(1)+'.html',root),'utf8');
   const metadata=Array.from(html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),m=>JSON.parse(m[1]));
   const post=metadata.find(item=>item['@type']==='BlogPosting');
   assert.equal(post?.datePublished,article.date,path);
   assert.equal(post?.headline,article[lang],path);
  }
 }
 const dates=writing.map(a=>a.date);
 assert.deepEqual(dates,[...dates].sort().reverse());
});
test('the arcade links to the playable Modu Life and keeps the other game entries',()=>{
 const [modu]=gameProjects;
 assert.deepEqual(gameProjects.map(g=>g.path),['https://modulife.pages.dev/','/delivery-chaos','/pleasurecontract']);
 assert.equal(modu.title.zh,'魔都人生');
 for(const game of gameProjects){
  assert.ok(game.title.en&&game.title.zh&&game.description.en&&game.description.zh);
  assert.ok(existsSync(new URL(game.image.slice(1),root)));
 }
 for(const name of ['crossing','vertical','cabinet','title','jiangnan','jiangnan-tall','zhuhai','zhuhai-tall','xuefeng','xuefeng-tall']){
  const plate=readFileSync(new URL('explore/sword/art/'+name+'.webp',root));
  assert.equal(plate.toString('ascii',8,12),'WEBP');
  assert.ok(plate.length<350000);
 }
});
test('curated authorized photographs have separate local display and cover files',()=>{
 assert.deepEqual(photography.map(photo=>photo.id),['p05_img1','p11_img1','p07_img1','p12_img1','p13_img1','usa_ride2','p13_img2','p18_img1']);
 // usa_ride2 comes from the personal archive, the rest from the public photography site.
 const personal=new Set(['usa_ride2']);
 for(const photo of photography){
  if(personal.has(photo.id))assert.match(photo.source,/^local:/);
  else assert.equal(photo.source,`https://photography-portfolio-rd5.pages.dev/images/${photo.id}.jpeg`);
  assert.ok(photo.width>0&&photo.height>0);
  assert.ok(photo.en&&photo.zh&&photo.altEn&&photo.altZh);
  for(const path of [photo.display,photo.cover]){
   const bytes=readFileSync(new URL(path.slice(1),root));
   assert.equal(bytes.subarray(0,4).toString(),'RIFF',path);
   assert.equal(bytes.subarray(8,12).toString(),'WEBP',path);
  }
 }
});

test('every personal recording has its published album artwork available locally',()=>{
 assert.equal(Object.keys(musicArtwork).length,tracks.length);
 for(const [id] of tracks){
  const art=musicArtwork[id];assert.ok(art.album);
  assert.match(art.source,/^https:\/\/p1\.music\.126\.net\//);
  const bytes=readFileSync(new URL(art.cover.slice(1),root));
  assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
 }
 assert.equal(musicArtwork['1873346292'].cover,musicArtwork['1969608391'].cover);
});
