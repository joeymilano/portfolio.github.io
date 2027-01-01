import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseLocation,buildLocation} from '../explore/state.mjs';
import {validPrint,drawCells,colours,storePrint,readPrint} from '../explore/pixel-print.mjs';

test('the computer can open directly, close and preserve the language and other URL state',()=>{
 const path=buildLocation('https://example.org/explore/?from=desk#studio','computer','zh');
 assert.deepEqual(parseLocation(path),{id:'computer',language:'zh',invalidItem:false});
 assert.equal(buildLocation(new URL(path,'https://example.org'),'','zh'),'/explore/?from=desk&lang=zh#studio');
});

test('the computer offers only Finfold and Pixel art, and the night-flight game no longer ships',async()=>{
 const source=name=>readFile(new URL('../explore/'+name,import.meta.url),'utf8');
 const computer=await source('computer.mjs');
 assert.deepEqual([...computer.matchAll(/\['(agent|paint|flight)'/g)].map(m=>m[1]),['agent','paint']);
 assert(!/desk-game|onPlay|flight/.test(computer));
 await assert.rejects(source('desk-game.mjs'));
});

test('a shelf print only accepts one palette index per cell, with no user markup',()=>{
 for(const value of [null,{},[],0,'0'.repeat(255),'0'.repeat(257),'c'.repeat(256),'<script>','💬'.repeat(128)]){
  assert.equal(validPrint(value),false);
 }
 const art='a'+'0'.repeat(254)+'b',calls=[];
 const ctx={fillRect(...args){calls.push([this.fillStyle,...args])}};
 assert.ok(validPrint(art));drawCells(ctx,art,24,24,16);
 assert.equal(calls.length,256);
 assert.deepEqual(calls[0],[colours[10],24,24,16,16]);
 assert.deepEqual(calls[255],[colours[11],264,264,16,16]);
});

test('a private print can be restored and taken down without clearing other preferences',()=>{
 const db=new Map([['lang','zh']]);
 globalThis.localStorage={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};
 try{
  const art='4'.repeat(256);
  assert.equal(storePrint(art),true);
  assert.equal(storePrint('5'.repeat(257)),false);
  assert.equal(readPrint(),art);
  assert.equal(storePrint(null),true);
  assert.equal(readPrint(),null);assert.deepEqual([...db],[['lang','zh']]);
 }finally{delete globalThis.localStorage;}
 assert.equal(readPrint(),null);
 assert.equal(storePrint('1'.repeat(256)),false);
});
