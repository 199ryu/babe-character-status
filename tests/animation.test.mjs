import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseStatus} from '../src/status/parse.ts';
import {MODES,SCENARIOS,PHASES} from '../src/status/schema.ts';
import {renderStatus} from '../src/status/svg.ts';

function snapshot(scenario,mode,stage,phase='normal'){
  const url=new URL('https://example.test/v1/red-r1/status.svg');
  url.search=new URLSearchParams({scenario,mode,phase,...(stage===undefined?{}:{stage})}).toString();
  const result=parseStatus(url);
  assert.ok(result.ok);
  return result.state;
}
test('explicit stage controls both animations across scenarios, modes and phases',()=>{
  for(const scenario of [...SCENARIOS,'unknown'])
    for(const mode of MODES)
      for(const phase of PHASES)
        for(const stage of [0,1,2,3,4]){
          const state=snapshot(scenario,mode,String(stage),phase);
          assert.equal(state.stage,stage,[scenario,mode,phase,stage].join('/'));
          const svg=renderStatus(state);
          const theme=['red','red','pink','pink','purple'][stage];
          assert.ok(svg.includes(`data-character="${theme}" data-motion="stage-${stage}"`));
          assert.ok(svg.includes(`data-aura-motion="stage-${stage}"`));
          assert.equal(svg.split('data-gauge="stage"').length-1,stage);
        }
});
test('only unambiguous stage labels are normalized',()=>{
  for(const raw of ['02',' 2 ','2단계',' 02 단계 ','２단계'])
    assert.equal(snapshot('corruption','hero',raw).stage,2);
  for(const raw of ['-2','2.5','2/3','5','12','0x2','2abc','unknown','',undefined]){
    const state=snapshot('corruption','hero',raw);
    assert.equal(state.stage,null);
    assert.ok(!renderStatus(state).includes('data-motion='));
  }
});
test('stage-free scenarios use the mode theme without inventing a gauge',()=>{
  for(const scenario of ['ally','reversal'])
    for(const mode of MODES){
      const theme=mode==='dark'?'purple':mode==='fallen'?'pink':'red';
      const svg=renderStatus(snapshot(scenario,mode,'na'));
      assert.ok(svg.includes(`data-character="${theme}" data-motion=`));
      assert.ok(svg.includes(`data-aura-theme="${theme}"`));
      assert.ok(svg.includes(scenario==='ally'?'없음 (동료)':'없음 (역전)'));
      assert.ok(!svg.includes('data-gauge="stage"'));
    }
});
test('stage zero keeps its label and empty gauge',()=>{
  for(const scenario of ['daily','corruption']){
    const svg=renderStatus(snapshot(scenario,'hero','0'));
    assert.ok(svg.includes(scenario==='daily'?'0단계 (일상)':'0단계'));
    assert.ok(!svg.includes('data-gauge="stage"'));
    assert.ok(!svg.includes('id="character-sprite"'));
  }
});
