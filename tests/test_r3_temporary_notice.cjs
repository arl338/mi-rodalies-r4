'use strict';
const assert=require('node:assert/strict'),E=require('../engine.js');
const t=(day,hour)=>Date.parse(day+'T'+hour+':00+01:00')/1000;
const leg=(day,dep,arr,from='77102',to='77109',mode='bus',line='R3')=>({t:{l:line,mode},from,to,depart:t(day,dep),arrive:t(day,arr)});
for(const day of ['2027-01-01','2027-01-02','2027-01-03']){
 assert.ok(E.r3TemporaryBusConflict(leg(day,'07:45','08:39')));
 assert.ok(E.r3TemporaryBusConflict(leg(day,'07:45','08:39','77109','77102')));
 assert.ok(E.r3TemporaryBusConflict(leg(day,'06:00','06:36','77200','77309')));
 assert.ok(E.r3TemporaryBusConflict(leg(day,'20:00','20:59')));
 assert.equal(E.r3TemporaryBusConflict(leg(day,'20:20','21:00')),false);
 assert.equal(E.r3TemporaryBusConflict(leg(day,'21:00','21:54')),false);
 assert.equal(E.r3TemporaryBusConflict(leg(day,'05:59','06:30')),false);
 assert.equal(E.r3TemporaryBusConflict(leg(day,'07:45','08:39','78802','77109')),false);
 assert.equal(E.r3TemporaryBusConflict(leg(day,'07:45','08:39','77109','78802')),false);
 assert.equal(E.r3TemporaryBusConflict(leg(day,'07:45','08:39','77102','77310')),false);
 assert.equal(E.r3TemporaryBusConflict(leg(day,'07:46','08:22','77102','77109','rail')),false);
 assert.equal(E.r3TemporaryBusConflict(leg(day,'07:45','08:39','77102','77109','unknown')),false);
 assert.equal(E.r3TemporaryBusConflict(leg(day,'07:45','08:39','77102','77109','bus','R4')),false);
}
for(const day of ['2026-12-31','2027-01-04','2027-01-05'])assert.equal(E.r3TemporaryBusConflict(leg(day,'07:45','08:39')),false);
assert.equal(E.r3TemporaryBusConflict({}),false);
// Reproducible snapshot of the two published legs on 2 Jan, not a
// dependency on the moving daily catalog (which eventually expires).
const trips=[
 {id:'fixture-bus-85379',n:'85379',l:'R3',mode:'bus',s:[['77102',t('2027-01-02','07:45'),t('2027-01-02','07:45')],['77109',t('2027-01-02','08:39'),t('2027-01-02','08:39')]]},
 {id:'fixture-rail-35525',n:'35525',l:'R3',mode:'rail',s:[['77102',t('2027-01-02','07:46'),t('2027-01-02','07:46')],['77109',t('2027-01-02','08:22'),t('2027-01-02','08:22')]]}
];
const found=E.direct(trips,'77102','77109',t('2027-01-02','07:30'),t('2027-01-02','08:00'));
assert.ok(found.some(j=>j.legs[0].t.n==='85379'&&E.r3TemporaryBusConflict(j.legs[0])));
assert.ok(found.some(j=>j.legs[0].t.n==='35525'&&!E.r3TemporaryBusConflict(j.legs[0])));
console.log('OK: R3 warning only on affected bus legs in both directions and date/time scope; original trips intact');
