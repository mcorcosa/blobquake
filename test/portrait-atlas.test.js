import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {portraitAtlasCell,portraitEvolutionBlend} from '../src/blobs.js';

test('all eleven body and sticker atlas cells are distinct and in bounds',()=>{
  const cells=new Set();
  for(let tier=1;tier<=11;tier++)for(const sticker of [false,true]){
    const {x,y,size}=portraitAtlasCell(2**tier,sticker);
    assert.equal(size,256);
    assert.ok(x>=0&&x+size<=1536&&y>=0&&y+size<=1024);
    assert.equal(y>=512,sticker);
    cells.add(`${x},${y}`);
  }
  assert.equal(cells.size,22);
});
test('evolution portrait blending is monotonic and capped',()=>{
  assert.equal(portraitEvolutionBlend(0),0);
  assert.equal(portraitEvolutionBlend(6),1);
  assert.equal(portraitEvolutionBlend(99),1);
  for(let stage=1;stage<=6;stage++)assert.ok(portraitEvolutionBlend(stage)>portraitEvolutionBlend(stage-1));
});
test('both offline portrait atlases are compact WebP assets',()=>{
  for(const name of ['blob-portraits.webp','blob-portraits-evolved.webp']){
    const asset=readFileSync(new URL('../src/'+name,import.meta.url));
    assert.equal(asset.toString('ascii',0,4),'RIFF');
    assert.equal(asset.toString('ascii',8,12),'WEBP');
    assert.ok(asset.length<1_000_000);
  }
});
