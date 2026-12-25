'use strict';
const assert=require('node:assert/strict'),E=require('../engine.js');
const dep=Date.parse('2026-12-25T05:30:00+01:00')/1000;
const t={id:'R3bus',l:'R3',n:'87528',mode:'bus',src:'cer',day:'2026-12-25',
s:[['78802',dep,dep],['77105',dep+3360,dep+3360]]};
const rail={...t,id:'R3rail',mode:'rail'};
const unknown={...t,id:'R3unknown',mode:'unknown'};
const journeys=E.direct([t,rail,unknown],'78802','77105',dep-60,dep+60);
assert.equal(journeys.length,3,'Retain bus, rail and unknown schedules separately');
for(const j of journeys.filter(j=>E.journeyMode(j)!=='rail')){
 const leg=j.legs[0];
 const obs={trip:leg.t.id,number:leg.t.n,line:'R3',day:leg.t.day,planned:dep,station:'78802',estimated:dep+120,age:10,stale:false};
 const live={...obs,delaySeconds:120,reported:dep-60};
 const cancel={trip:leg.t.id,day:leg.t.day,line:'R3',updated:dep-60};
 const enriched=E.enrichJourney(j,[obs],[live],[cancel],dep-60);
 assert.equal(enriched.estimated,null);
 assert.equal(enriched.cancelled,false);
 assert.equal(enriched.live,false);
}
assert.equal(E.serviceMode({src:'cer'}),'unknown','Old cached GTFS lacking mode does not masquerade as railway');
assert.equal(E.serviceMode({src:'official-r1-pdf'}),'rail');
assert.equal(E.journeyMode({legs:[{t},{t:rail}]}),'mixed');
const r7bus={t:{...t,l:'R7'},depart:dep,arrive:dep+3600};
assert.equal(E.suspendedR7Leg(r7bus),true,'No R7 replacement bus on Christmas dates');
assert.equal(E.cancelledChristmasLeg({t:{...t,l:'R4'},from:'78710',to:'78805',depart:dep,arrive:dep+1200}),false);
console.log('OK: rail, bus and unknown transport distinguished; no railway ETA/cancellation attached to bus/unknown');
