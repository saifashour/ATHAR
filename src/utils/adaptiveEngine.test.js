import test from 'node:test';
import assert from 'node:assert/strict';
import {validatePlan,selectUnits,prioritize,scoreUnits} from './adaptiveEngine.js';

function fixture(domain, count=5) {
  const q=(stage)=>({prompt:domain+' '+stage,options:['A','B','C'],correct:1});
  const units=Array.from({length:count},(_,i)=>({id:'u'+i,sourceIndex:i,title:domain+' '+i,goal:'goal',cards:[{title:'tip',text:'lesson'}],before:q('before'),decision:q('decision'),after:q('after'),feedback:['A','B','C'],remedy:'review',action:'apply'}));
  const profile=[0,1].map(i=>({prompt:'Question '+i,options:[{label:'first',units:units.slice(0,Math.min(3,count-1)).map(u=>u.id)},{label:'second',units:units.slice(-Math.min(3,count-1)).map(u=>u.id)}]}));
  return {title:domain,intro:'learn',units,profile};
}
for(const domain of ['energy','cybersecurity','entrepreneurship']) {
  for(const count of [3,4,5]) test(domain+' / '+count+' units: personalized routes',()=>{
    const plan=fixture(domain,count);
    assert.equal(validatePlan(plan,count),plan);
    assert.notDeepEqual(selectUnits(plan,[0,0]).sort(),selectUnits(plan,[1,1]).sort());
    assert.equal(selectUnits(plan,[0,0]).length,Math.min(3,count-1));
    const [a,b]=plan.units;
    assert.equal(prioritize([a,b],{[a.id]:1,[b.id]:0})[0].id,b.id);
    assert.equal(scoreUnits([a,b],{[a.id]:1,[b.id]:0},'before'),50);
    assert.equal(scoreUnits([a,b],{[a.id]:1},'after'),null);
  });
}
test('rejects identical routes, invalid citations, unsafe IDs and duplicate questions',()=>{
  const p=fixture('generic');
  assert.throws(()=>validatePlan({...p,profile:p.profile.map(q=>({...q,options:q.options.map(o=>({...o,units:['u0']}))}))},5));
  assert.throws(()=>validatePlan({...p,units:[{...p.units[0],sourceIndex:9},...p.units.slice(1)]},5));
  assert.throws(()=>validatePlan({...p,units:[{...p.units[0],id:'__proto__'},...p.units.slice(1)]},5));
  assert.throws(()=>validatePlan({...p,units:[{...p.units[0],after:p.units[0].before},...p.units.slice(1)]},5));
});
