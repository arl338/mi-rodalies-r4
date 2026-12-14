'use strict';
const assert=require('node:assert/strict');
const E=require('../engine');
const epoch=(day,hhmm)=>Date.parse('2026-12-'+day+'T'+hhmm+':00+01:00')/1000;
const day='15';
const leg=(line,from,to,depart,arrive,src='cer')=>({
 from,to,depart,arrive,t:{l:line,src,s:[[from,depart,depart],[to,arrive,arrive]]}
});
const dep=epoch(day,'05:59'), arr=epoch(day,'06:27');
const V='71700', G='71706', S='71801', C='71705', T='71500', K='71600';
for(const source of ['cer','trenalia','official-regional-pdf']){
 for(const [a,b] of [[V,G],[G,V],[V,C],[C,G],[T,S]]){
  assert(E.crossesCastelldefelsClosure(leg(source==='official-regional-pdf'?'R15':'R2',a,b,dep,arr,source)));
 }
}
for(const [l,a,b] of [['R2',G,S],['R2S',K,V],['R15',T,K],['R4',K,S]]){
 assert(!E.crossesCastelldefelsClosure(leg(l,a,b,dep,arr)));
}
assert(!E.crossesCastelldefelsClosure(leg('R2',V,G,epoch('14','05:59'),epoch('14','06:27'))));
assert(E.crossesCastelldefelsClosure(leg('R2',V,G,epoch('21','19:00'),epoch('21','19:30'))));
assert(!E.crossesCastelldefelsClosure(leg('R2',V,G,epoch('22','05:59'),epoch('22','06:27'))));
assert(E.crossesCastelldefelsClosure(leg('R2',G,V,epoch('14','23:55'),epoch('15','00:20'))));
assert(E.castelldefelsNotice('ALL',V,G,dep,arr));
assert(!E.castelldefelsNotice('R4',K,S,dep,arr));
// A valid same-side leg is retained even if the old train continues across the closed segment.
const sameSide=leg('R2',G,S,dep,arr);
sameSide.t.s.unshift([V,dep-1800,dep-1800]);
assert(!E.crossesCastelldefelsClosure(sameSide));
// A direct option and a transfer can both contain an invalid leg.
const blockedLeg=leg('R2',V,G,dep,arr);
const onward=leg('R2',G,S,arr+600,arr+1800);
const valid=leg('R4',K,S,dep,arr);
const keep=journey=>!journey.legs.some(E.crossesCastelldefelsClosure);
assert(!keep({kind:'direct',legs:[blockedLeg]}));
assert(!keep({kind:'transfer',legs:[blockedLeg,onward]}));
assert(keep({kind:'direct',legs:[valid]}));
console.log('Castelldefels: dates, both directions, transfers, sources and unaffected legs verified');
