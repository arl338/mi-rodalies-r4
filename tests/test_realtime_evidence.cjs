'use strict';
const assert=require('node:assert/strict');
const E=require('../engine.js');
const now=Date.parse('2026-12-25T18:00:00Z')/1000;
const day='2026-12-25',trip='5158V77558R4',dep=now+300,source='Renfe Data GTFS-Realtime';
const t={id:trip,n:'77558',l:'R4',src:'cer',mode:'rail',route_id:'51T0042R4',day,
 s:[['78600',now-2000,now-2000],['78710',dep-60,dep],['78805',dep+1800,dep+1800]]};
const leg=E.direct([t],'78710','78805',dep-60,dep+60)[0].legs[0];
function desc(extra={}){return {tripId:trip,...extra};}
function snapshot({positions=[],updates=[],alerts=[],stamp=now-5,status='ok'}={}){
 const feed=(entity)=>({status,observed_at:now-2,upstream_timestamp:stamp,payload:{
  header:{gtfsRealtimeVersion:'2.0',timestamp:stamp},entity}});
 return {schema:1,source,fixture:false,feeds:{positions:feed(positions),updates:feed(updates),alerts:feed(alerts)}};
}
function pos(extra={}){return {id:'p',vehicle:{trip:desc(),stopId:'78600',timestamp:now-5,position:{latitude:41.5,longitude:2},vehicle:{id:'77558'},...extra}};}
function up(extra={}){return {id:'u',tripUpdate:{trip:desc({scheduleRelationship:'SCHEDULED'}),
 stopTimeUpdate:[{stopId:'78710',arrival:{time:dep+180},departure:{time:dep+240}}],...extra}};}
function cancel(extra={}){return {id:'cancel',tripUpdate:{trip:desc({scheduleRelationship:'CANCELED',...extra})}};}
const normalize=(payload,trips=[t],at=now)=>E.normalizeRenfeRealtime(payload,trips,at);
let r=normalize(snapshot({positions:[pos()],updates:[up()]}));
assert.equal(r.positions.length,1);assert.equal(r.board.length,1);assert.equal(r.quality.matched_arrival_updates,1);
assert.equal(r.positions[0].day,day);assert.equal(r.board[0].estimated,dep+240);
assert.equal(E.enrichLeg(leg,r.board,r.positions,r.cancellations,now).estimated,dep+240);
assert.deepEqual(E.enrichLeg(leg,r.board,r.positions,[],now).operational.types,['station_eta','position']);
const arrivalOnly=normalize(snapshot({updates:[up({stopTimeUpdate:[{stopId:'78710',arrival:{time:dep+180}}]})]}));
assert.equal(arrivalOnly.board.length,0,'arrival-only update is never a departure ETA');
assert.equal(arrivalOnly.quality.matched_arrival_updates,1);
assert.equal(E.enrichLeg(leg,arrivalOnly.board,[],[],now).estimated,null);
assert.equal(normalize(snapshot({positions:[pos({trip:desc({startDate:'20261224'})})]})).positions.length,0);
assert.equal(normalize(snapshot({positions:[pos({trip:desc({routeId:'wrong'})})]})).positions.length,0);
assert.equal(normalize(snapshot({positions:[pos({vehicle:{id:'77559'}})]})).positions.length,0);
assert.equal(normalize(snapshot({positions:[pos({stopId:'99999'})]})).positions.length,0);
assert.equal(normalize(snapshot({positions:[pos({timestamp:now+60})]})).positions.length,0);
assert.equal(normalize(snapshot({positions:[pos({timestamp:now-95})]})).positions.length,0);
assert.equal(normalize(snapshot({positions:[pos({timestamp:null})]})).positions.length,0);
assert.equal(normalize(snapshot({positions:[pos()]}),[{...t,mode:'bus'}]).positions.length,0);
assert.equal(normalize(snapshot({positions:[pos()]}),[t,{...t,id:'other',alternative_trip_ids:[trip]}]).positions.length,0,'ambiguous exact IDs rejected');
assert.equal(normalize(snapshot({positions:[pos()]}),[{...t,day:'2026-12-26',s:t.s.map(x=>[x[0],x[1]+86400,x[2]+86400])}]).positions.length,0,'wrong civil day cannot be rescued by trip ID');
assert.equal(normalize(snapshot({updates:[up({stopTimeUpdate:[{stopId:'78710',departure:{time:dep+86400}}]})]})).board.length,0);
assert.equal(normalize(snapshot({positions:[pos()],stamp:now-91})).positions.length,0,'old header and fresh row cannot revive snapshot');
assert.equal(normalize(snapshot({positions:[pos()]}),[t],now+900).positions.length,0,'daily snapshot expires');
const fixture=snapshot({positions:[pos()]});fixture.fixture=true;assert.equal(normalize(fixture).positions.length,0);
let c=normalize(snapshot({updates:[cancel()]}));
assert.equal(c.cancellations.length,1,'fresh full upstream snapshot and uniquely matched exact trip ID resolve relevant day');
assert.equal(c.cancellations[0].day,day);
assert.equal(E.enrichLeg(leg,[],[],c.cancellations,now).state,'cancelled');
assert.equal(E.enrichLeg(leg,[],[],c.cancellations,now+181).state,'scheduled','cancellation even with exact service day expires');
assert.equal(normalize(snapshot({updates:[cancel({startDate:'20261224'})]})).cancellations.length,0);
assert.equal(normalize(snapshot({updates:[cancel()]}),[t,{...t,id:'alias',alternative_trip_ids:[trip]}]).cancellations.length,0);
assert.equal(E.enrichLeg(leg,r.board,r.positions,c.cancellations,now).state,'conflict');
assert.equal(E.enrichLeg(leg,r.board,[],c.cancellations,now).estimated,null,'cancellation vs fresh station ETA is conflict');
const status={feeds:[{id:'renfe_cer_updates',ok:true,stale:false,source_timestamp:now-90}]};
const valPayload={generated_ts:now,trains:[{trip_id:trip,train_number:t.n,product:'R4',category:'cercanias',nucleo:'Catalunya'}]};
assert.equal(E.normalizeCancels(valPayload,now,status,[t]).length,1);
assert.equal(E.normalizeCancels(valPayload,now,null,[t]).length,0,'wrapper fetch time alone cannot establish cancellation');
assert.equal(E.normalizeCancels({...valPayload,generated_ts:now-900},now,status,[t]).length,0);
const explicitOld=E.normalizeCancels({generated_ts:now,trains:[{...valPayload.trains[0],service_day:day,updated_at:now-181}]},now,status,[t]);
assert.equal(explicitOld.length,0);
const uncertain=E.normalizePositions({generated_ts:now,trains:[{tripId:trip,trainCode:t.n,line:t.l,timestamp:'garbage',age_s:5}]},'Radar',now);
assert.equal(uncertain[0].age,null);
assert.equal(E.enrichLeg(leg,[],uncertain,[],now).state,'scheduled');
const replay=E.normalizePositions({generated_ts:now-70,trains:[{tripId:trip,trainCode:t.n,line:t.l,age_s:40}]},'Radar',now);
assert.equal(replay[0].age,110,'age_s must include time since cached payload generation');
assert.equal(E.enrichLeg(leg,[],replay,[],now).state,'scheduled');
const wrongDay=E.normalizePositions({trains:[{tripId:trip,trainCode:t.n,line:t.l,day:'2026-12-24',timestamp:now} ]},'Radar',now);
assert.equal(E.enrichLeg(leg,[],wrongDay,[],now).state,'scheduled');
const crossDay=E.normalizePositions({trains:[{tripId:trip,trainCode:t.n,line:t.l,timestamp:now}]},'Radar',now);
assert.equal(E.enrichLeg({...leg,t:{...t,s:t.s.map(x=>[x[0],x[1]-86400,x[2]-86400])}},[],crossDay,[],now).state,'scheduled');
assert.equal(E.scopeOperationalEvidence([],crossDay,[],[t,{...t,id:'alias',alternative_trip_ids:[trip]}],now).positions.length,0);
const delays=[{...r.positions[0],source:'A',delaySeconds:0,delayAtStop:''},{...r.positions[0],source:'B',delaySeconds:600,delayAtStop:''}];
assert.equal(E.enrichLeg(leg,[],delays,[],now).conflict,true);
assert.equal(E.enrichLeg(leg,[],delays,[],now).estimated,null);
assert.equal(E.enrichLeg(leg,[],[{...r.positions[0],currentStop:'78805',delaySeconds:300,delayAtStop:'78805'}],[],now).estimated,null,'downstream observed position cannot fabricate boarding station ETA');
const badDestination={tripId:trip,trainCode:t.n,line:t.l,stationCode:'78710',plannedTime:dep*1000,estimatedTime:(dep+100)*1000,destinationCode:'78600',timestamp:now*1000,timeType:'ESTIMATED'};
const board=E.normalizeBoard({updatedAt:now*1000,departures:[badDestination]},'Radar',now,'78710');
assert.equal(E.enrichLeg(leg,board,[],[],now).estimated,null,'opposite destination rejects identified board association');
const nboard=E.normalizeBoard({updatedAt:now*1000,departures:[{...badDestination,tripId:'',destinationCode:'78805'}]},'Radar',now,'78710');
const ambiguity=E.correlateTimetableBoards([E.direct([t],'78710','78805',dep-60,dep+60)[0]],nboard,[t,{...t,id:'different'}]);
assert.equal(E.enrichLeg(leg,ambiguity,[],[],now).estimated,null,'number-only duplicate candidates fail closed');
const alert=(end,route='51T0042R4')=>({id:'a',alert:{activePeriod:[{start:now-100,end}],informedEntity:[{routeId:route}],descriptionText:{translation:[{language:'es',text:'Incidencia R4'}]}}});
assert.equal(normalize(snapshot({alerts:[alert(now+100)]})).alerts.length,1);
assert.equal(normalize(snapshot({alerts:[alert(now-1)]})).alerts.length,0);
assert.equal(normalize(snapshot({alerts:[alert(now+100,'foreign')]})).alerts.length,0);
console.log('OK: direct Renfe snapshot freshness/identity/date/direction/arrival-vs-departure/cancellation scope/ambiguity; 35+ assertions');
