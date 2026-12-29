'use strict';
const A=require('node:assert/strict');
const E=require('../engine.js'),R=require('../reliability.js');
const day='2026-12-28',base=Date.parse(day+'T05:00:00+01:00')/1000;
const ctx={day,from:'72400',to:'71801',line:'R2N',start:base,end:base+24*3600};
const service=(n,l='R2N',d=0,a=1200,extra={})=>({id:'gtfs-'+n+'-'+d,n,l,src:'cer',mode:'rail',s:[[ctx.from,base+d,base+d],[ctx.to,base+a,base+a]],...extra});
const o=(...ts)=>E.direct(ts,ctx.from,ctx.to,ctx.start,ctx.end);
const raw=(num,dep,arr,line='R2')=>({feed:'cercanias',operator:'Renfe Cercanías',product:'Cercanías '+line,train:null,cercNum:num,depMs:(base+dep)*1000,arrMs:(base+arr)*1000,stops:0});
const payload=(rows,meta={})=>({date:day,from:{code:72400},to:{code:71801},total:rows.length,trains:rows,...meta});
function comp(official,rows,meta={}){const normalized=R.normalizeCandidates(payload(rows,meta),ctx,E.normalizeTrenaliaTimetable,E.direct);return R.contrastJourneys(o(...official),normalized.candidates,{[day]:normalized});}
const branch={r2_branch_source:{row:'proof',valid_on:day,sha256:'a'.repeat(64),source_url:'https://rodalies.gencat.cat/test.pdf'}};
let v=comp([service('25404','R2N',0,1200,branch)],[raw('25404',0,1200)]);
A.equal(v.journeys.length,1);A.equal(v.journeys[0].scheduleContrast.status,'matched_number');A.equal(R.scheduleEvidence(v.journeys[0]).officialProof,true);
v=comp([service('25404','R2N',0,1200,branch)],[raw('25404',180,1380)]);
A.equal(v.journeys.length,1);A.equal(v.journeys[0].depart,base);A.equal(v.journeys[0].scheduleContrast.status,'discrepant_times');A.equal(v.journeys[0].scheduleContrast.delta_depart_s,180);
v=comp([service('25404','R2N',0,1200,branch)],[raw('25405',0,1200,'R2N')]);
A.equal(v.journeys.length,1);A.equal(v.journeys[0].scheduleContrast.status,'identity_conflict');A.equal(v.summary.unresolved_candidates,1);
v=comp([service('','R2N',0,1200)],[raw('25405',0,1200,'R2N')]);
A.equal(v.journeys.length,1);A.equal(v.journeys[0].scheduleContrast.status,'matched_clock');
v=comp([service('25404','R2N',0,1200,branch)],[raw('25404',0,1200),raw('25404',60,1260)]);
A.equal(v.journeys.length,1);A.equal(v.summary.unresolved_candidates,2);A.equal(v.journeys[0].scheduleContrast.status,'ambiguous');
v=comp([service('25404','R2N',0,1200,branch)],[raw('25405',240,1440,'R2N')]);
A.equal(v.journeys.length,2);A.equal(v.journeys[1].scheduleContrast.status,'alternative_only');A.equal(v.journeys[1].legs[0].t.mode,'unknown');
v=comp([service('25404','R2N',0,1200,branch)],[raw('25404',0,1200)],{to:{code:79009}});
A.equal(v.journeys.length,1);A.equal(v.journeys[0].scheduleContrast.status,'unavailable');
v=comp([service('25404','R2N',0,1200,branch)],[],{total:5});A.equal(v.journeys[0].scheduleContrast.status,'partial_sample');
v=comp([service('25404','R2N',0,1200,branch)],[]);A.equal(v.journeys[0].scheduleContrast.status,'no_matching_sample');
v=comp([service('25404','R2N',0,1200)], [raw('25404',0,1200)]);A.equal(v.journeys.length,2,'generic service may not acquire unproved branch');
const two=R.normalizeCandidates(payload([raw('25404',0,1200),raw('25405',0,1200)]),ctx,E.normalizeTrenaliaTimetable,E.direct);
A.equal(two.candidates.length,2,'overlap retained for explicit ambiguity assessment');
const q={schema:1,batch_id:'expected',checked_at:'2026-12-28T07:25:00Z',lines:{}};A.equal(R.validQuality(q,{batch_id:'old'}),null);A.equal(R.validQuality(q,{batch_id:'expected'}),q);
A.equal(R.civilDay(Date.parse('2026-12-31T23:06:00Z')/1000),'2027-01-01');
console.log('OK: schedule evidence: identity, ordered endpoints, dates, clocks, ambiguity, discrepancies, exact candidate duplicates, source absence, midnight, batch integrity; no operational claims');

const hist=service('100','R2N',0,1200,{official_pdf_matches:[{printed_number:'101'}],historical_pdf_matches:[{printed_number:'101'}],rl4_fragment_proof:{source:'historical'}});
A.equal(R.scheduleEvidence(o(hist)[0]).officialProof,false,'historical PDF or RL4 structural splice is not dated proof');
A.equal(R.scheduleEvidence(o(service('100','R2N',0,1200,{...branch,r2_branch_source:{...branch.r2_branch_source,valid_on:'2026-12-27'}}))[0]).officialProof,false,'R2 proof on wrong date');

A.equal(R.scheduleEvidence(o(service('100','R2N',0,1200,{r2_branch_source:{row:'old',valid_on:day}}))[0]).officialProof,false,'cached proof without fingerprint not accepted');
