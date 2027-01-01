/* Pure itinerary and evidence engine. No network, DOM, or personal data. */
(function(root,factory){const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;root.RodaliesEngine=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
const LINES=new Set(['R1','R2','R2N','R2S','R3','R4','R7','R8','RG1','RT1','RT2','RL3','RL4','R11','R13','R14','R15','R16','R17']);
const DAY=86400000;
function norm(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
function line(s){s=norm(s).toUpperCase().replace(/\s/g,'');if(s==='R2NORD'||s==='R2NORTE')s='R2N';if(s==='R2SUD'||s==='R2SUR')s='R2S';return LINES.has(s)?s:'';}
// Legacy C labels only describe Catalunya when the nucleus is explicitly
// Catalunya/Barcelona OR a specific board was fetched for a Catalan station.
const CATALAN_LEGACY=Object.freeze({C1:'R1',C2:'R2',C3:'R3',C4:'R4',C7:'R7',C8:'R8'});
function catalanNucleus(value){return /^(catalunya|cataluna|catalonia|barcelona|rodalies de catalunya)$/i.test(norm(value));}
function foreignNucleus(value){return !!norm(value)&&!catalanNucleus(value);}
function scopedLine(value,nucleus,verifiedCatalanStation=false){
 const explicit=line(value);
 if(foreignNucleus(nucleus))return '';
 if(explicit)return explicit;
 const legacy=norm(value).toUpperCase().replace(/\s/g,'');
 return (catalanNucleus(nucleus)||verifiedCatalanStation)?(CATALAN_LEGACY[legacy]||''):'';
}
function n(v){if(typeof v!=='number'&&(typeof v!=='string'||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v.trim())))return null;const x=Number(v);return Number.isFinite(x)?x:null;}
function truth(v){return v===true||v==='true'||v===1;}
function rows(r){if(Array.isArray(r))return r;for(const v of [r?.trains,r?.alerts,r?.departures,r?.results,r?.data?.trains,r?.data?.departures,r?.board?.departures,r?.items,r?.features])if(Array.isArray(v))return v;return [];}
function ts(v){if(typeof v==='number')return Number.isFinite(v)&&v>=0?(v>=1e12?Math.floor(v/1000):v):null;if(typeof v==='string'){if(/^\d+$/.test(v))return ts(Number(v));if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})$/i.test(v)||!serviceDay(v.slice(0,10)))return null;const d=Date.parse(v);return Number.isFinite(d)?Math.floor(d/1000):null;}return null;}
// Explicit GTFS modes. Legacy CER/MD without mode is unverified;
 // verified official PDF rows describe railway-only calls by construction.
function serviceMode(t){
 if(t?.mode==='rail'||t?.mode==='bus'||t?.mode==='unknown')return t.mode;
 if(/^official-.*-pdf$/.test(String(t?.src||'')))return 'rail';
 return 'unknown';
}
function journeyMode(j){
 const modes=new Set(j.legs.map(l=>serviceMode(l.t)));
 return modes.size===1?[...modes][0]:'mixed';
}
function number(v){const s=String(v||'').trim();return /^\d{3,6}$/.test(s)?s:'';}
function ageSeconds(stamp,now){
 const seen=ts(stamp);
 if(seen===null)return null;
 const age=now-seen;
 // Clock skew beyond 30 seconds is not proof of a recent observation.
 return age>=-30?Math.max(0,age):null;
}
function sourceStamp(o){return o?.generated_ts??o?.generated_at??o?.generatedAt??o?.updatedAt??o?.updated_at??o?.reported_at??o?.last_updated;}
function sourceAge(o,now){return ageSeconds(sourceStamp(o),now);}
function serviceDay(value){
 const raw=String(value??'').trim();
 const d=/^\d{8}$/.test(raw)?raw.slice(0,4)+'-'+raw.slice(4,6)+'-'+raw.slice(6):raw;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return '';
 const ms=Date.parse(d+'T00:00:00Z');
 return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===d?d:'';
}
function observationAge(rowStamp,rawAge,obj,now,{allowHeaderOnly=false}={}){
 const header=sourceStamp(obj),headerAge=sourceAge(obj,now);
 // Malformed/future explicit timestamps cannot be replaced with a fresh wrapper.
 if(header!=null&&headerAge===null)return null;
 if(rowStamp!=null){
  const age=ageSeconds(rowStamp,now);
  return age===null?null:Math.max(age,headerAge??0);
 }
 // Embedded age is measured at payload generation, not at browser receipt.
 if(rawAge!==null&&rawAge>=0&&headerAge!==null)return rawAge+headerAge;
 return allowHeaderOnly?headerAge:null;
}
function directionFields(r){return {
 routeId:String(r.route_id??r.routeId??r.trip?.routeId??'').trim(),
 directionId:r.direction_id??r.directionId??r.trip?.directionId??null,
 originCode:String(r.origin_code??r.originCode??r.origin?.code??'').trim(),
 destinationCode:String(r.destination_code??r.destinationCode??r.destination?.code??'').trim()
};}
function sourceLineMatches(t,item){
 return !item.line||item.line===t.l||(r2Branch(t.l)&&t.gtfs_label==='R2'&&item.line==='R2'&&item.trip&&serviceIds(t).includes(String(item.trip)));
}
function routeCompatible(t,item){
 if(item.routeId&&t.route_id&&String(t.route_id)!==String(item.routeId))return false;
 if(item.directionId!=null&&t.direction_id!=null&&String(t.direction_id)!==String(item.directionId))return false;
 if(!Array.isArray(t.s)||!t.s.length)return false;
 const o=item.originCode?t.s.findIndex(s=>s[0]===item.originCode):-1;
 const d=item.destinationCode?t.s.findIndex(s=>s[0]===item.destinationCode):-1;
 if(item.originCode&&o<0||item.destinationCode&&d<0)return false;
 return !(o>=0&&d>=0&&o>=d);
}
function serviceTimeCompatible(t,stamp,{early=1800,late=7200}={}){
 const first=t.s?.[0]?.[2],last=t.s?.[t.s.length-1]?.[1];
 return Number.isFinite(stamp)&&Number.isFinite(first)&&Number.isFinite(last)&&stamp>=first-early&&stamp<=last+late;
}

function normalizeBoard(obj,source,now,requestedStation=''){const overallAge=sourceAge(obj,now),out=[];
 for(const original of rows(obj)){
  const r=original?.properties||original;
  if(!r||typeof r!=='object')continue;
  const planned=ts(r.planned_ts??r.plannedTime??r.scheduled_ts??r.departure_ts??r.scheduledDeparture??r.scheduled_departure??r.planned_at??r.departure?.scheduled);
  let estimated=ts(r.estimated_ts??r.estimatedTime??r.estimatedDeparture??r.estimated_departure??r.estimated_at??r.departure?.estimated);
  const tt=String(r.timeType??'').toUpperCase();
  const dm=n(r.delayMinutes??r.delay_minutes),ds=n(r.delay_s??r.delaySeconds);
  // Valfiguer publishes delay_s in seconds, RadarDeTrenes delayMinutes in minutes.
  if(estimated===null&&planned!==null&&ds!==null)estimated=planned+ds;
  else if(estimated===null&&planned!==null&&dm!==null&&tt!=='SCHEDULED')estimated=planned+dm*60;
  const trip=String(r.trip_id??r.tripId??r.trip?.tripId??'').trim();
  const num=number(r.train_number??r.trainNumber??r.trainCode??r.number);
  if(!trip&&!num)continue;
  const rowStamp=r.timestamp??r.reported_at??r.updatedAt;
  const rawAge=n(r.age_s);
  const age=observationAge(rowStamp,rawAge,obj,now,{allowHeaderOnly:true});
  const state=String(r.circulationState??r.state??r.status??'');
  // Some station APIs include estimated_ts even for trains that have only
  // a planned schedule. A scheduled-only record with no measured delay
  // is NOT an operational ETA, even when its estimated_ts is populated.
  const scheduledOnly=/^(scheduled|timetabled|planificado|programado)$/i.test(state.trim());
  const explicitDelay=(ds!==null||dm!==null);
  if(tt==='SCHEDULED'||scheduledOnly&&!explicitDelay||estimated===planned&&!explicitDelay&&tt!=='ESTIMATED')estimated=null;
  const station=String(r.stationCode??r.station_code??r.stop_id??obj?.station?.code??requestedStation??'').trim();
  if(requestedStation&&station&&station!==String(requestedStation))continue;
  const nucleus=r.nucleo??r.nucleus??r.core??obj?.station?.nucleo??'';
  if(foreignNucleus(nucleus))continue;
  const scoped=!!requestedStation&&station===String(requestedStation);
  const rawDay=r.service_day??r.day??r.startDate??r.trip?.startDate,day=serviceDay(rawDay);
  if(rawDay!=null&&!day)continue;
  out.push({source,number:num,trip,day,...directionFields(r),line:scopedLine(r.line,nucleus,scoped)||scopedLine(r.product,nucleus,scoped)||scopedLine(r.route,nucleus,scoped),planned,estimated,stale:truth(r.stale)||truth(obj?.stale),
   platform:String(r.platform??r.track??r.via??''),cancelled:rowStamp!=null&&(truth(r.cancelled)||/cancel|suprim|anula|supprim|suppress|suspend/i.test(state)),
   age,station,destinationCode:String(r.destinationCode??r.destination_code??''),
   destinationName:String(r.destinationName??r.destination??r.headsign??''),raw:r});
 }return out;
}
function normalizePositions(obj,source,now){const out=[],overallAge=sourceAge(obj,now);
 for(const original of rows(obj)){
  const p=original?.properties||original;
  if(!p||typeof p!=='object')continue;
  const runs=Array.isArray(p.runs)?p.runs:[p];
  for(const run of runs){
   const category=String(run.category??p.category??run.type??p.type??'').toLowerCase();
   const fixSource=run.fixSource??p.fixSource;if(fixSource!=null&&String(fixSource)!=='feed')continue;
   const product=String(run.product??p.product??run.productName??p.productName??'').toUpperCase();
   if(/^(ld|long_distance|high_speed)$/.test(category)||/^(AVE|AVANT|ALVIA|EUROMED|INTERCITY)$/.test(product))continue;
   const trip=String(run.trip_id??run.tripId??run.trip?.tripId??p.trip_id??p.tripId??'').trim();
   const num=number(run.train_number??run.trainNumber??run.trainCode??run.number??p.train_number??p.trainNumber??p.trainCode??p.number);
   if(!trip&&!num)continue;
   const stamp=run.reported_at??run.reported_ts??p.reported_at??p.reported_ts??run.fixTime??p.fixTime??run.timestamp??p.timestamp;
   const rawAge=n(run.age_s??p.age_s);
   const age=observationAge(stamp,rawAge,obj,now);
   const reported=stamp!=null?ts(stamp):age===null?null:now-age;
   const nucleus=run.nucleo??p.nucleo??run.core??p.core??'';
   if(foreignNucleus(nucleus))continue;
   const ln=scopedLine(run.line,nucleus)||scopedLine(p.line,nucleus)||scopedLine(run.product,nucleus)||scopedLine(p.product,nucleus)||scopedLine(run.route,nucleus);
   const seconds=n(run.delay_s??p.delay_s??run.delaySeconds??p.delaySeconds);
   const minutes=n(run.delayMinutes??p.delayMinutes??run.delay_minutes??p.delay_minutes);
   const delaySeconds=seconds!==null?seconds:minutes!==null?minutes*60:null;
   const rawDay=run.day??run.service_day??run.startDate??p.service_day,day=serviceDay(rawDay);
   if(rawDay!=null&&!day)continue;
   out.push({source,trip,number:num,line:ln,day,age,
    ...directionFields({...p,...run}),currentStop:String(run.stop_id??p.stop_id??run.currentStationCode??p.currentStationCode??'').trim(),
    stale:truth(run.stale)||truth(p.stale),cancelled:truth(run.cancelled),reported,category,
    delaySeconds:delaySeconds!==null&&delaySeconds>=-600&&delaySeconds<=7200?delaySeconds:null});
  }
 }return out;
}
function normalizeCancels(obj,now=NaN,status=null,knownServices=[]){
 const feeds=Array.isArray(status?.feeds)?status.feeds:[];
 const upstream=feeds.find(f=>f.id==='renfe_cer_updates'&&f.ok===true&&!f.stale);
 const upstreamAge=ageSeconds(upstream?.source_timestamp,now);
 const wrapperAge=sourceAge(obj,now);
 return rows(obj).flatMap(x=>{
  const r=x?.properties||x;if(!r||typeof r!=='object')return [];
  const nucleus=r.nucleo??r.core??'';if(foreignNucleus(nucleus))return [];
  if(truth(r.stale)||truth(obj?.stale)||/^(ld|long_distance|high_speed)$/i.test(String(r.category??'')))return [];
  const trip=String(r.trip_id??r.tripId??r.trip?.tripId??'').trim();
  if(!trip)return [];
  const rowStamp=r.updated_at??r.updatedAt??r.timestamp;
  let updated=ts(rowStamp);
  // Current wrapper generation alone is NOT a fresh upstream cancellation.
  // Valfiguer provides upstream observation timestamp in /status.
  if(rowStamp==null&&wrapperAge!==null&&wrapperAge<=180&&upstreamAge!==null&&upstreamAge<=180)
   updated=ts(upstream.source_timestamp);
  if(!Number.isFinite(now)||ageSeconds(updated,now)===null||ageSeconds(updated,now)>180||
    (sourceStamp(obj)!=null&&(wrapperAge===null||wrapperAge>180)))return [];
  const day=serviceDay(r.service_day??r.day??r.startDate??r.trip?.startDate);
  const item={source:'Renfe/Valfiguer',trip,number:number(r.train_number??r.trainNumber??r.trainCode??r.number),
   line:scopedLine(r.line,nucleus)||scopedLine(r.product,nucleus),day,updated,age:ageSeconds(updated,now),cancelled:true,...directionFields(r)};
  if(knownServices.length){
   const found=knownServices.filter(t=>serviceMode(t)==='rail'&&serviceIds(t).includes(trip)&&(!day||t.day===day)&&sourceLineMatches(t,item)&&routeCompatible(t,item)&&
    (day||serviceTimeCompatible(t,updated,{early:14400,late:7200})));
   if(found.length!==1)return [];
   item.day=found[0].day;
  }
  return item.day?[item]:[];
 });
}

/** Resolve only exact, unique dated railway trips from direct GTFS-RT.
 * The daily diagnostic snapshot is deliberately powerless once upstream
 * timestamps age. We never convert an arrival update to a departure ETA. */
function normalizeRenfeRealtime(snapshot,trips,now){
 const result={board:[],positions:[],cancellations:[],alerts:[],quality:{feeds:{},matched_positions:0,matched_departures:0,matched_arrival_updates:0,matched_cancellations:0,matched_alerts:0,rejected:0}};
 const byTrip=new Map(),byRoute=new Map();
 for(const t of Array.isArray(trips)?trips:[]){
  if(serviceMode(t)!=='rail'||!serviceDay(t.day)||anonymousSchedule(t))continue;
  for(const id of new Set(serviceIds(t))){
   if(!byTrip.has(id))byTrip.set(id,[]);
   byTrip.get(id).push(t);
  }
  if(t.route_id){
   if(!byRoute.has(t.route_id))byRoute.set(t.route_id,[]);
   byRoute.get(t.route_id).push(t);
  }
 }
 if(!snapshot||snapshot.schema!==1||snapshot.source!=='Renfe Data GTFS-Realtime'||snapshot.fixture===true)return result;
 function feed(kind,limit){
  const f=snapshot.feeds?.[kind],p=f?.payload;
  const stamp=ts(p?.header?.timestamp),age=ageSeconds(stamp,now), observedAge=ageSeconds(f?.observed_at,now);
  const structurallyValid=f?.status==='ok'&&p?.header&&['1.0','2.0'].includes(p.header.gtfsRealtimeVersion)&&
   (p.header.incrementality===undefined||p.header.incrementality==='FULL_DATASET')&&
   Array.isArray(p.entity)&&p.entity.length<=2500&&stamp===ts(f.upstream_timestamp);
  const fresh=!!(structurallyValid&&age!==null&&age<=limit&&observedAge!==null&&observedAge<=limit);
  result.quality.feeds[kind]={status:structurallyValid?'ok':'unavailable',fresh,age,observed_at:f?.observed_at??null,
   upstream_timestamp:stamp,count:structurallyValid?p.entity.length:0,rejected:0};
  return fresh?{entities:p.entity,stamp,age}:null;
 }
 function choose(desc,stamp,compatible,{early=1800,late=7200}={}){
  if(!desc||typeof desc!=='object')return null;
  const id=String(desc.tripId||'').trim(),day=serviceDay(desc.startDate),rel=String(desc.scheduleRelationship||'SCHEDULED');
  if(!id||desc.startDate!=null&&!day||!['SCHEDULED','CANCELED','CANCELLED'].includes(rel))return null;
  const candidates=(byTrip.get(id)||[]).filter(t=>(!day||t.day===day)&&routeCompatible(t,directionFields(desc))&&
   (day||serviceTimeCompatible(t,stamp,{early,late}))&&compatible(t));
  return candidates.length===1?candidates[0]:null;
 }
 const source='Renfe GTFS-RT directo';
 const arrivalDelays=new Map();
 const up=feed('updates',180);
 if(up)for(const e of up.entities){
  const u=e?.tripUpdate, desc=u?.trip;
  if(e?.isDeleted||!u||!desc){result.quality.rejected++;result.quality.feeds.updates.rejected++;continue;}
  const stamp=u.timestamp!=null?ts(u.timestamp):up.stamp;
  const age=Math.max(ageSeconds(stamp,now)??Infinity,up.age);
  if(!Number.isFinite(age)||age>180){result.quality.rejected++;result.quality.feeds.updates.rejected++;continue;}
  const cancelled=['CANCELED','CANCELLED'].includes(desc.scheduleRelationship);
  if(cancelled){
   const t=choose(desc,stamp,()=>true,{early:14400,late:7200});
   if(!t){result.quality.rejected++;result.quality.feeds.updates.rejected++;continue;}
   result.cancellations.push({source,trip:String(desc.tripId),number:String(t.n||''),line:t.l,day:t.day,
    updated:stamp,age,routeId:t.route_id||'',cancelled:true});
   continue;
  }
  const updates=Array.isArray(u.stopTimeUpdate)?u.stopTimeUpdate:[];
  let accepted=false;
  for(const st of updates){
   if(!st||typeof st!=='object'||['SKIPPED','NO_DATA','UNSCHEDULED'].includes(st.scheduleRelationship))continue;
   const code=String(st.stopId||'').trim();
   if(!/^\d{5}$/.test(code))continue;
   function callFor(t){
    const hits=t.s.filter(s=>s[0]===code);
    return hits.length===1?hits[0]:null;
   }
   function event(ev,planned){
    if(!ev||typeof ev!=='object'||planned===null||planned===undefined)return null;
    const time=ts(ev.time),delay=n(ev.delay);
    if(ev.time!=null&&time===null||ev.delay!=null&&delay===null)return null;
    if(time!==null&&delay!==null&&Math.abs(time-planned-delay)>60)return null;
    const actual=time??(delay===null?null:planned+delay);
    // Exact stop and absolute scheduled event are required. No wild/synthetic dates.
    if(!Number.isFinite(actual)||actual<planned-1200||actual>planned+14400||
      actual<now-300||actual>now+4*3600)return null;
    return actual;
   }
   const t=choose(desc,stamp,t=>{
    const stop=callFor(t);if(!stop)return false;
    return event(st.departure,stop[2])!==null||event(st.arrival,stop[1])!==null;
   });
   if(!t)continue;
   const call=callFor(t),departure=event(st.departure,call[2]),arrival=event(st.arrival,call[1]);
   if(departure!==null){
    result.board.push({source,number:String(t.n||''),trip:String(desc.tripId),day:t.day,line:t.l,station:code,
     boardStop:code,planned:call[2],estimated:departure,age,stale:false,cancelled:false,platform:'',routeId:t.route_id||''});
    accepted=true;
   }
   if(arrival!==null){
    const key=t.id+'|'+t.day;
    if(!arrivalDelays.has(key))arrivalDelays.set(key,[]);
    arrivalDelays.get(key).push({code,delay:arrival-call[1],age,stamp});
    result.quality.matched_arrival_updates++;
    accepted=true;
   }
  }
  if(!accepted){result.quality.rejected++;result.quality.feeds.updates.rejected++;}
 }
 const pos=feed('positions',90);
 if(pos)for(const e of pos.entities){
  const v=e?.vehicle,desc=v?.trip;
  if(e?.isDeleted||!v||!desc||['CANCELED','CANCELLED'].includes(desc.scheduleRelationship)){result.quality.rejected++;result.quality.feeds.positions.rejected++;continue;}
  const stamp=ts(v.timestamp), age=Math.max(ageSeconds(stamp,now)??Infinity,pos.age);
  if(!Number.isFinite(age)||age>90){result.quality.rejected++;result.quality.feeds.positions.rejected++;continue;}
  const code=String(v.stopId||'').trim(),latitude=n(v.position?.latitude),longitude=n(v.position?.longitude);
  if(!/^\d{5}$/.test(code)||latitude===null||longitude===null||latitude< -90||latitude>90||longitude< -180||longitude>180){result.quality.rejected++;result.quality.feeds.positions.rejected++;continue;}
  const t=choose(desc,stamp,t=>{
   const hits=t.s.filter(s=>s[0]===code);
   return hits.length===1&&stamp>=hits[0][1]-1800&&stamp<=hits[0][2]+7200;
  });
  const num=number(v.vehicle?.id);
  if(!t||num&&t.n&&String(Number(num))!==String(Number(t.n))){result.quality.rejected++;result.quality.feeds.positions.rejected++;continue;}
  // Use only an arrival update tied to the exact same dated trip and same/
  // following stop as the observed vehicle; this is a train-level delay,
  // never an estimate of departure at an unrelated station.
  const currentIndex=t.s.findIndex(s=>s[0]===code);
  const updates=(arrivalDelays.get(t.id+'|'+t.day)||[]).filter(d=>{
   const i=t.s.findIndex(s=>s[0]===d.code);
   return i>=currentIndex&&i<=currentIndex+1&&Math.abs(d.stamp-stamp)<=90&&d.delay>=-600&&d.delay<=7200;
  });
  const delays=new Set(updates.map(d=>d.delay)), linked=delays.size===1?updates[0]:null;
  result.positions.push({source,trip:String(desc.tripId),line:t.l,day:t.day,number:String(t.n||''),reported:stamp,age,
   category:'commuter',stale:false,cancelled:false,currentStop:code,routeId:t.route_id||'',
   delaySeconds:linked?linked.delay:null,delayAtStop:linked?linked.code:'',positionStatus:String(v.currentStatus||'')});
 }
 const af=feed('alerts',180), grouped=new Map();
 function translation(object){
  const ts=Array.isArray(object?.translation)?object.translation:[];
  const chosen=ts.find(x=>x.language==='es')||ts.find(x=>x.language==='ca')||ts[0];
  return typeof chosen?.text==='string'?chosen.text.trim().slice(0,5000):'';
 }
 if(af)for(const e of af.entities){
  const a=e?.alert;
  if(e?.isDeleted||!a||!Array.isArray(a.activePeriod)||!a.activePeriod.some(period=>{
   const start=period?.start!=null?ts(period.start):null,end=period?.end!=null?ts(period.end):null;
   return (period?.start==null||start!==null)&&(period?.end==null||end!==null)&&
    (start!==null||end!==null)&&(start===null||start<=now)&&(end===null||end>now);
  }))continue;
  const text=translation(a.descriptionText)||translation(a.headerText);
  if(!text)continue;
  const lines=new Set();
  for(const informed of Array.isArray(a.informedEntity)?a.informedEntity:[]){
   const matches=informed?.trip?.tripId?(byTrip.get(String(informed.trip.tripId))||[]):
    (byRoute.get(String(informed?.routeId||''))||[]);
   for(const t of matches){
    if(informed?.stopId&&!t.s.some(s=>s[0]===String(informed.stopId)))continue;
    if(informed?.routeId&&String(informed.routeId)!==String(t.route_id))continue;
    lines.add(t.l);
   }
  }
  if(!lines.size)continue;
  // Renfe can duplicate an alert's id against a broad all-route selector.
  // For identical text keep only mutually supported lines. If no intersection,
  // do not silently make it a network-wide event.
  const key=String(e.id||'')+'|'+norm(text),old=grouped.get(key);
  grouped.set(key,{text,lines:old?new Set([...old.lines].filter(l=>lines.has(l))):lines});
 }
 result.alerts=[...grouped.values()].filter(a=>a.lines.size).map(a=>({text:a.text,lines:[...a.lines],source})).slice(0,24);
 result.quality.matched_positions=result.positions.length;
 result.quality.matched_departures=result.board.length;
 result.quality.matched_cancellations=result.cancellations.length;
 result.quality.matched_alerts=result.alerts.length;
 return result;
}

function direct(trains,from,to,start,end){const found=[];
 for(const t of trains){if(!LINES.has(t.l)||!Array.isArray(t.s))continue;
  for(let i=0;i<t.s.length-1;i++){
    if(t.s[i][0]!==from)continue;const dep=n(t.s[i][2]);if(dep===null||dep<start||dep>=end)continue;
    const j=t.s.findIndex((s,k)=>k>i&&s[0]===to&&n(s[1])>dep);
    if(j<0)continue;
    found.push({kind:'direct',depart:dep,arrive:t.s[j][1],legs:[{t,from,to,depart:dep,arrive:t.s[j][1]}],key:`${t.id}|${from}|${to}|${dep}`});break;
  }
 }
 const unique=new Map();for(const r of found)if(!unique.has(r.key))unique.set(r.key,r);
 return [...unique.values()].sort((a,b)=>a.depart-b.depart||a.arrive-b.arrive);
}
/**
 * Fill timetable gaps without changing or duplicating the official GTFS.
 * Only direct services from explicitly named alternative lines are eligible.
 * Only identical scheduled departure minutes AND practically identical
 * programmed arrival can be treated as a duplicate. Nearby trains at +1 min
 * must stay visible: omission is worse than an occasional duplicate.
 */
function r2Family(line){return line==='R2'||line==='R2N'||line==='R2S';}
function r2Branch(line){return line==='R2N'||line==='R2S';}
// A generic R2 fallback may be relevant on a verified branch station pair,
// but is never silently relabelled as Nord/Sud.
function eligibleLine(serviceLine, selectedLine){
 return selectedLine==='ALL'||serviceLine===selectedLine||(r2Branch(selectedLine)&&serviceLine==='R2');
}
function mergeSupplementalJourneys(official,alternative){
 const merged=[...official];
 for(const journey of alternative){
  if(journey.kind!=='direct'||journey.legs.length!==1||
     journey.legs[0].t.src!=='trenalia-schedule-only')continue;
  const leg=journey.legs[0];
  const duplicate=merged.some(j=>j.kind==='direct'&&j.legs.length===1&&
   (j.legs[0].t.l===leg.t.l||(leg.t.l==='R2'&&r2Branch(j.legs[0].t.l)&&j.legs[0].t.r2_branch_source&&(!leg.t.candidate_number||!j.legs[0].t.n||String(Number(leg.t.candidate_number))===String(Number(j.legs[0].t.n)))))&&j.legs[0].from===leg.from&&j.legs[0].to===leg.to&&
   Math.abs(j.depart-journey.depart)<=30&&Math.abs(j.arrive-journey.arrive)<=60);
  if(!duplicate)merged.push(journey);
 }
 return merged.sort((a,b)=>a.depart-b.depart||a.arrive-b.arrive);
}
function transfers(trains,from,to,start,end,limit=32,excludeLeg=()=>false){
 const byStation=new Map();
 for(const t of trains){if(!LINES.has(t.l)||!Array.isArray(t.s))continue;
  const idx=t.s.findIndex(s=>s[0]===to);
  if(idx<=0)continue;
  for(let i=0;i<idx;i++){
   const s=t.s[i];if(!byStation.has(s[0]))byStation.set(s[0],[]);
   byStation.get(s[0]).push({t,at:i,dep:s[2],arr:t.s[idx][1]});
  }
 }
 for(const arr of byStation.values())arr.sort((a,b)=>a.dep-b.dep);
 const best=new Map();
 for(const t of trains){if(!LINES.has(t.l)||!Array.isArray(t.s))continue;
  for(let i=0;i<t.s.length-1;i++){
   const first=t.s[i];if(first[0]!==from||first[2]<start||first[2]>=end)continue;
   for(let j=i+1;j<t.s.length;j++){
    const interchange=t.s[j];const at=interchange[0];if(at===from||at===to)continue;
    const possible=byStation.get(at);if(!possible)continue;
    for(const next of possible){
     const wait=next.dep-interchange[1];if(wait<480)continue;if(wait>3600)break;
     if(next.t.id===t.id||next.arr<=next.dep||next.arr>first[2]+6*3600)continue;
     const key=`${t.id}|${first[2]}`;
     const candidate={kind:'transfer',depart:first[2],arrive:next.arr,transferAt:at,wait,legs:[{t,from,to:at,depart:first[2],arrive:interchange[1]},{t:next.t,from:at,to,depart:next.dep,arrive:next.arr}],key:`${t.id}|${next.t.id}|${at}|${first[2]}`};
     if(candidate.legs.some(excludeLeg))continue;
     const previous=best.get(key);
     if(!previous||candidate.arrive<previous.arrive||(candidate.arrive===previous.arrive&&candidate.wait>previous.wait))best.set(key,candidate);
    }
   }
   break;
  }
 }
 return [...best.values()].sort((a,b)=>a.depart-b.depart||a.arrive-b.arrive).slice(0,limit);
}


/**
 * Source-labelled schedule-only fallback. Trenalia reuses official Renfe data
 * but is an independent aggregator, NOT a separately verified train identity.
 * Its timetable endpoint supplies origin/destination times and commercial
 * line, but may omit the train number and intermediate stops.
 */
function normalizeTrenaliaTimetable(payload,from,to,day,requestedLine){
 if(!payload||payload.date!==day||!Array.isArray(payload.trains))return [];
 if(!/^[0-9]{5}$/.test(String(from))||!/^[0-9]{5}$/.test(String(to))||from===to)return [];
 // Verify returned station identifiers when the provider supplies them;
 // do not assign their times to a different requested station pair.
 const endpointMatches=(record,code)=>record===undefined||
  (record&&/^\d{1,5}$/.test(String(record.code))&&String(record.code).padStart(5,'0')===String(code));
 if(!endpointMatches(payload.from,from)||!endpointMatches(payload.to,to))return [];
 const total=payload.total;
 if(total!==undefined&&(!Number.isInteger(total)||total<payload.trains.length))return [];
 const chosen=String(requestedLine||'');
 const out=[],seen=new Set();
 for(const r of payload.trains){
  if(!r||typeof r!=='object')continue;
  if(r.feed!=='cercanias'||r.operator!=='Renfe Cercanías'||r.train!==null)continue;
  const label=String(r.product||'');
  const match=/^Cercan[ií]as\s+(R2N|R2S|RG1|RT1|RT2|RL3|RL4|R1[134567]|R[123478])$/i.exec(label);
  if(!match)continue;
  const lid=line(match[1]);if(!lid||!eligibleLine(lid,chosen))continue;
  const startMs=n(r.depMs),endMs=n(r.arrMs);
  if(startMs===null||endMs===null||!Number.isSafeInteger(startMs)||!Number.isSafeInteger(endMs))continue;
  const dep=Math.floor(startMs/1000),arr=Math.floor(endMs/1000);
  if(dep<=0||arr<=dep||arr-dep>6*3600)continue;
  if(typeof r.stops!=='number'||!Number.isInteger(r.stops)||r.stops<0)continue;
  // Reject a departure whose local service day differs from the requested day.
  const d=new Date(startMs);
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);
  const values=Object.fromEntries(parts.map(x=>[x.type,x.value]));
  if(values.year+'-'+values.month+'-'+values.day!==day)continue;
  const id='trenalia:'+lid+':'+from+':'+to+':'+day+':'+dep;
  if(seen.has(id))continue;seen.add(id);
  out.push({id,n:'',l:lid,day,src:'trenalia-schedule-only',
    dest:to,mode:'unknown',r2_branch_unconfirmed:r2Branch(chosen)&&lid==='R2',candidate_number:number(r.cercNum),s:[[from,dep,dep],[to,arr,arr]],intermediate_stop_count:r.stops});
 }
 return out.sort((a,b)=>a.s[0][2]-b.s[0][2]);
}

/**
 * Join live board ETA to a source-labelled *anonymous* timetable only when
 * station, explicit commercial line and schedule time identify exactly ONE leg.
 *
 * A unique board-to-schedule relationship is evidence for an ETA at the
 * selected station. It is NOT proof of the train's physical identity, and
 * must never be upgraded to a live-position match.
 *
 * Requires a clock-fresh, non-stale board and its own scheduled timestamp.
 * Reject collisions of multiple distinct train numbers/trips for one leg.
 */
function anonymousSchedule(t){return t.src==='trenalia-schedule-only'||t.src==='official-r4-pdf'||t.src==='official-r1-pdf'||t.src==='official-rl3-pdf'||t.src==='official-supplement-pdf'||t.src==='official-regional-pdf'||t.src==='official-r2-pdf';}
/** Board terminus is a verified ADIF stop, not free text interpreted as a direction. */
function boardTerminus(row,stationNames){
 const code=String(row.destinationCode||'').trim();
 if(/^\d{5}$/.test(code))return code;
 const name=norm(row.destinationName);
 return name&&stationNames.get(name)||'';
}
/** Prove the observed train travels from origin through the requested
 * destination toward its declared terminus. A timetable for an unrelated
 * line, the opposite direction or the other branch is not sufficient.
 */
function directionVerified(leg,row,knownServices,stationNames){
 const terminus=boardTerminus(row,stationNames);
 if(!terminus)return false;
 // The original official R4 PDF lists all observed intermediate stops.
 if(leg.t.src==='official-r4-pdf'||leg.t.src==='official-r1-pdf'||leg.t.src==='official-rl3-pdf'||leg.t.src==='official-supplement-pdf'||leg.t.src==='official-regional-pdf'||leg.t.src==='official-r2-pdf'){
  const o=leg.t.s.findIndex(s=>s[0]===leg.from);
  const d=leg.t.s.findIndex((s,i)=>i>o&&s[0]===leg.to);
  return o>=0&&d>o&&leg.t.s.findIndex((s,i)=>i>=d&&s[0]===terminus)>=d;
 }
 // Trenalia supplies only origin/destination and omits stop-level proof.
 // A declared terminus equal to the user's destination proves the direction.
 if(terminus===leg.to)return true;
 // A longer route can only be trusted when another verified full GTFS journey
 // of the same line and exact corridor contains these stops in this order.
 return knownServices.some(t=>{
  if(!t||t.l!==leg.t.l||anonymousSchedule(t)||!Array.isArray(t.s)||t.s.length<3)return false;
  const o=t.s.findIndex(s=>s[0]===leg.from);
  const d=t.s.findIndex((s,i)=>i>o&&s[0]===leg.to);
  return o>=0&&d>o&&t.s.findIndex((s,i)=>i>=d&&s[0]===terminus)>=d;
 });
}
function correlateTimetableBoards(journeys,boards,knownServices=[],stationNames=new Map()){
 const allLegs=journeys.flatMap(j=>j.legs);
 const legs=allLegs.filter(l=>anonymousSchedule(l.t)&&l.t.mode!=='bus'&&l.t.mode!=='unknown');
 // Refuse ambiguous identities across visible and other known scheduled
 // services, even when two trains depart simultaneously.
 boards=boards.map(row=>{
  const matches=new Set();
  for(const t of knownServices){
   if(!t||anonymousSchedule(t)||t.mode==='bus'||t.mode==='unknown'||!Array.isArray(t.s))continue;
   for(const stop of t.s){
    if(row.station&&stop[0]!==row.station)continue;
    if(row.planned===null||row.planned===undefined||Math.abs(row.planned-stop[2])>180)continue;
    if(matchExact({t,from:stop[0],depart:stop[2]},row))matches.add(t.id+'|'+t.day);
   }
  }
  for(const leg of allLegs)if(!anonymousSchedule(leg.t)&&matchExact(leg,row))matches.add(leg.t.id+'|'+leg.t.day);
  return matches.size>1?{...row,blockedAmbiguous:true}:row;
 });
 if(!legs.length)return boards;
 const candidates=new Map();
 const fresh=x=>!x.blockedAmbiguous&&!x.stale&&x.age!==null&&x.age>=0&&x.age<=180&&
  x.planned!==null&&x.estimated!==null&&x.number&&x.line&&x.station;
 for(let i=0;i<boards.length;i++){
  const row=boards[i];
  if(!fresh(row))continue;
  // When a GTFS train with a verified number/trip is departing this station,
  // its board record cannot be attributed to an anonymous PDF/Trenalia train
  // running in the opposite direction 1 minute later.
  const matchesIdentifiedService=knownServices.some(t=>{
   if(!t||!Array.isArray(t.s)||t.l!==row.line||anonymousSchedule(t)||t.mode==='bus'||t.mode==='unknown')return false;
   const stop=t.s.find(s=>s[0]===row.station&&Math.abs(s[2]-row.planned)<=180);
   if(!stop)return false;
   const n=t.n&&row.number&&String(Number(t.n))===String(Number(row.number));
   const trip=row.trip&&serviceIds(t).includes(String(row.trip));
   return !!(n||trip);
  });
  if(matchesIdentifiedService)continue;
  const applicable=legs.filter(l=>{
   if(l.from!==row.station||l.t.l!==row.line||Math.abs(l.depart-row.planned)>60)return false;
   // Any official PDF row carrying a commercial number must match that
   // number. Same station/line/minute is NOT sufficient to identify a train.
   // Anonymous PDF and Trenalia schedule-only rows remain subject to the
   // stricter unique-time/direction checks below.
   if(anonymousSchedule(l.t)&&/^[0-9]{3,6}$/.test(String(l.t.n||''))&&
      String(Number(l.t.n))!==String(Number(row.number)))return false;
   // Applies to every anonymous itinerary: R4 PDF and all 19 commercial
   // lines eligible for Trenalia. Without route proof retain the schedule.
   return directionVerified(l,row,knownServices,stationNames);
  });
  if(applicable.length!==1)continue;
  const leg=applicable[0], key=leg.t.id+'|'+leg.from+'|'+leg.depart;
  if(!candidates.has(key))candidates.set(key,[]);
  candidates.get(key).push({index:i,number:row.number,trip:row.trip,leg});
 }
 const selected=new Map();
 for(const [key,items] of candidates){
  const identities=new Set(items.map(x=>x.trip||('number:'+String(Number(x.number)))));
  const numbers=new Set(items.map(x=>String(Number(x.number))));
  // Different providers can disagree about trip_id but still describe the
  // same commercial number. Different train numbers are a hard conflict.
  if(numbers.size!==1||!items.length)continue;
  const legsForIdentity=legs.filter(l=>l.t.id+'|'+l.from+'|'+l.depart===key);
  if(legsForIdentity.length!==1)continue;
  for(const x of items)selected.set(x.index,key);
 }
 return boards.map((r,i)=>selected.has(i)?{...r,linkedScheduleKey:selected.get(i),
   linkedByScheduleOnly:true}:r);
}

function serviceIds(t){return [t.id,...(t.alternative_trip_ids||[])].filter(Boolean).map(String);}
function matchExact(leg,item){
 const t=leg.t;
 if(t.mode==='bus'||t.mode==='unknown'||item.blockedAmbiguous)return false;
 if(anonymousSchedule(t))return !!(item.linkedScheduleKey&&item.linkedScheduleKey===t.id+'|'+leg.from+'|'+leg.depart);
 if(!sourceLineMatches(t,item)||!routeCompatible(t,item))return false;
 if(item.day&&t.day&&item.day!==t.day)return false;
 if(item.station&&item.station!==leg.from)return false;
 if(item.destinationCode){
  const origin=t.s.findIndex(s=>s[0]===leg.from),destination=t.s.findIndex(s=>s[0]===item.destinationCode),
   requested=leg.to?t.s.findIndex(s=>s[0]===leg.to):-1;
  if(origin<0||destination<=origin||requested>=0&&destination<requested)return false;
 }
 if(item.number&&t.n&&String(Number(item.number))!==String(Number(t.n)))return false;
 if(item.planned!==null&&item.planned!==undefined&&Math.abs(item.planned-leg.depart)>180)return false;
 if(item.trip){return serviceIds(t).includes(String(item.trip));}
 // Without trip id, require all three independent matching dimensions.
 return !!(t.n&&item.number&&String(Number(t.n))===String(Number(item.number))&&item.line===t.l&&item.planned!==null&&item.planned!==undefined);
}
function matchPosition(leg,item){
 const t=leg.t;
 if(t.mode==='bus'||t.mode==='unknown'||item.blockedAmbiguous||anonymousSchedule(t))return false;
 if(item.stale||!Number.isFinite(item.age)||item.age<0||item.age>90)return false;
 if(item.category==='ld'||item.category==='long_distance')return false;
 if(item.day&&t.day&&item.day!==t.day)return false;
 if(!sourceLineMatches(t,item)||!routeCompatible(t,item)||!serviceTimeCompatible(t,item.reported))return false;
 if(item.number&&t.n&&String(Number(item.number))!==String(Number(t.n)))return false;
 if(!item.trip||!serviceIds(t).includes(String(item.trip)))return false;
 if(item.currentStop){
  const stops=t.s.filter(s=>s[0]===item.currentStop);
  if(stops.length!==1||item.reported<stops[0][1]-1800||item.reported>stops[0][2]+7200)return false;
 }
 return true;
}
function cancellationMatches(leg,item,now){
 const t=leg.t;
 return !!(item.cancelled&&item.trip&&!item.blockedAmbiguous&&!anonymousSchedule(t)&&
  serviceIds(t).includes(String(item.trip))&&item.day&&item.day===t.day&&
  ageSeconds(item.updated,now)!==null&&ageSeconds(item.updated,now)<=180&&
  !item.stale&&sourceLineMatches(t,item)&&routeCompatible(t,item)&&
  (!item.number||!t.n||String(Number(item.number))===String(Number(t.n))));
}
/** Reject an observation whose dated identity fits more than one candidate.
 * Use the canonical catalogue, not the user-selected result subset.
 */
function scopeOperationalEvidence(board,positions,cancellations,trips,now){
 const official=trips.filter(t=>serviceMode(t)==='rail'&&!anonymousSchedule(t));
 function scoped(items,matches){
  return items.filter(item=>{
   const hits=official.filter(t=>matches({t,from:t.s?.[0]?.[0]},item));
   return hits.length===1;
  });
 }
 return {board,positions:scoped(positions,(leg,item)=>matchPosition(leg,item)),
  cancellations:scoped(cancellations,(leg,item)=>cancellationMatches(leg,item,now))};
}
function enrichLeg(leg,board,positions,cancels,now){
 const current={...leg,state:'scheduled',estimated:null,delay:null,platform:'',proof:[],position:null,cancelled:false,conflict:false,
  operational:{board_sources:[],position_sources:[],cancellation_sources:[],types:[],relation:'shared_upstream_possible'}};
 const evidence=current.operational;
 const sources=items=>[...new Set(items.map(x=>x.source).filter(Boolean))].sort();
 const addType=t=>{if(!evidence.types.includes(t))evidence.types.push(t);};
 // Do not associate railway-only position, ETA or cancellation feeds
 // with known replacement buses or services with explicitly unknown mode.
 if(leg.t.mode==='bus'||leg.t.mode==='unknown'){
  current.proof.push(leg.t.mode==='bus'?'Autobús de sustitución según tipo de ruta GTFS; no se atribuyen posiciones ni estimaciones ferroviarias':'Modo de transporte no confirmado; no se atribuyen observaciones ferroviarias');
  return current;
 }
 const matched=board.filter(x=>(!x.boardStop||x.boardStop===leg.from)&&matchExact(leg,x));
 const freshBoard=matched.filter(x=>!x.stale&&Number.isFinite(x.age)&&x.age>=0&&x.age<=180&&x.planned!==null);
 const plausible=freshBoard.filter(x=>!x.cancelled&&x.estimated!==null&&Number.isFinite(x.estimated)&&x.estimated>=now-300&&x.estimated>=leg.depart-1200&&x.estimated<leg.depart+4*3600);
 plausible.sort((a,b)=>a.age-b.age);
 evidence.board_sources=sources(plausible);
 if(plausible.length){
  addType(plausible.every(x=>x.linkedByScheduleOnly)?'schedule_linked_eta':'station_eta');
  // Compare only like for like: predicted departures at this station.
  if(plausible.some(x=>Math.abs(x.estimated-plausible[0].estimated)>300)){
   current.conflict=true;
   current.proof.push('Estimaciones contradictorias (>5 min): '+plausible.slice(0,3).map(x=>x.source+' '+new Date(x.estimated*1000).toLocaleTimeString('es-ES',{timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit'})).join(' / '));
  }else{
   const candidate=plausible[0];current.estimated=candidate.estimated;
   current.delay=candidate.estimated-leg.depart;current.platform=candidate.platform;
   current.proof.push(candidate.linkedByScheduleOnly?`Estimación ${candidate.source} asociada por línea, estación y hora (${Math.round(candidate.age)} s); identidad del tren no confirmada`:`Estimación ${candidate.source} (${Math.round(candidate.age)} s)`);
   if(evidence.board_sources.length>1)current.proof.push('Estimaciones compatibles en '+evidence.board_sources.length+' canales (posible origen compartido)');
  }
 }
 const observed=positions.filter(p=>matchPosition(leg,p)).sort((a,b)=>a.age-b.age);
 const pos=observed[0];
 evidence.position_sources=sources(observed);
 if(pos){
  current.position=pos;current.state='live';addType('position');
  current.proof.push(`Posición identificada hace ${Math.round(pos.age)} s (${pos.source})`);
  if(evidence.position_sources.length>1)current.proof.push('Identidad observada en '+evidence.position_sources.length+' canales (posible origen compartido)');
  // Do not use a delay from downstream of the boarding station or infer
  // a station passage from a train-level delay.
  const originIndex=leg.t.s.findIndex(s=>s[0]===leg.from);
  const positionDelays=observed.filter(p=>{
   if(!Number.isFinite(p.delaySeconds))return false;
   if(p.currentStop&&leg.t.s.findIndex(s=>s[0]===p.currentStop)>originIndex)return false;
   if(p.delayAtStop&&leg.t.s.findIndex(s=>s[0]===p.delayAtStop)>originIndex)return false;
   return true;
  });
  if(!current.conflict&&current.estimated===null&&positionDelays.length){
   const delay=positionDelays[0].delaySeconds;
   // Conflicting train-level delays must not silently become an ETA.
   if(positionDelays.some(p=>Math.abs(p.delaySeconds-delay)>300)){
    current.conflict=true;current.proof.push('Retrasos de tren contradictorios (>5 min); se conserva el horario programado');
   }else{
    const eta=leg.depart+delay;
    if(eta>=now-300&&eta>=leg.depart-1200&&eta<leg.depart+4*3600){
     current.estimated=eta;current.delay=delay;addType('train_delay_estimate');
     current.proof.push(`Hora orientativa: horario + retraso del tren observado (${positionDelays[0].source}); sin paso confirmado en esta estación`);
    }
   }
  }
 }
 const exactCancels=cancels.filter(x=>cancellationMatches(leg,x,now));
 const boardCancels=freshBoard.filter(x=>x.cancelled);
 evidence.cancellation_sources=sources([...exactCancels,...boardCancels]);
 if(exactCancels.length||boardCancels.length){
  addType('cancellation');current.cancelled=true;
  current.conflict=!!current.position||plausible.length>0||current.conflict;
  current.proof.push('Cancelación atribuida al servicio'+(evidence.cancellation_sources.length?' ('+evidence.cancellation_sources.join(', ')+')':''));
  if(current.conflict)current.proof.push('Cancelación y señal operativa incompatibles; consulta el operador');
 }
 if(current.conflict){current.state='conflict';current.estimated=null;current.delay=null;current.platform='';}
 else if(current.cancelled){current.state='cancelled';current.estimated=null;current.delay=null;current.platform='';}
 if(!current.proof.length)current.proof.push(leg.t.src==='trenalia-schedule-only'?'Horario alternativo Trenalia; sin observación vinculada':'Solo horario oficial; sin observación vinculada');
 return current;
}

function enrichJourney(journey,board,positions,cancels,now){const legs=journey.legs.map(l=>enrichLeg(l,board,positions,cancels,now));
 const canceled=legs.some(l=>l.cancelled),conflict=legs.some(l=>l.conflict),live=legs.some(l=>!!l.position);
 const delayedFirst=journey.kind==='transfer'&&legs[0].estimated!==null&&legs[0].delay!==null;
 // This is a conservative *risk*, NOT a predicted arrival: the train might recover time.
 const connectionRisk=!!(delayedFirst&&journey.wait-Math.max(0,legs[0].delay)<480);
 return {...journey,legs,state:conflict?'conflict':canceled?'cancelled':connectionRisk?'at-risk':journey.kind==='transfer'?'transfer':live?'live':'scheduled',estimated:legs[0].estimated,cancelled:canceled,conflict,live,connectionRisk,connectionUnverified:journey.kind==='transfer'};
}
function alertsForLines(obj,lines,stationScoped=false,now=Math.floor(Date.now()/1000),requestedStation=''){
 // Valfiguer /alerts is a current official-alert listing (feed.source_timestamp
 // plus generated_at); Radar /stations/{ADIF}/alerts supplies observations.
 // A provider notice is not station ETA, a trip cancellation, or proof of
 // circulation. Never revive cached notices simply by fetching again.
 if(!obj||!Number.isFinite(now)||!lines||!lines.size)return [];
 const wrapperStamp=sourceStamp(obj),wrapperAge=sourceAge(obj,now);
 if(wrapperStamp!=null&&(wrapperAge===null||wrapperAge>180))return [];
 const feed=obj.feed;
 let sourceTime=wrapperStamp!=null?ts(wrapperStamp):null;
 if(feed!=null){
  if(feed.ok!==true||truth(feed.stale)||feed.id!=='renfe_alerts')return [];
  const age=ageSeconds(feed.source_timestamp,now);
  if(age===null||age>180||wrapperAge===null)return [];
  sourceTime=ts(feed.source_timestamp);
 }
 const requested=String(requestedStation||'').trim();
 const payloadStation=String(obj.stationCode??obj.station_code??obj.station?.code??'').trim();
 if(stationScoped&&requested&&payloadStation&&requested!==payloadStation)return [];
 const incoming=Array.isArray(obj.observations)?obj.observations:rows(obj);
 if(incoming.length>2000)return [];
 const found=[],seen=new Set();
 const madridDay=stamp=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(stamp*1000));
 for(const item of incoming){
  const r=item?.properties||item;
  if(!r||typeof r!=='object'||truth(r.stale)||truth(r.cancelled)||truth(r.expired))continue;
  const detail=r.text??r.description??r.message??r.header_text;
  if(typeof detail!=='string')continue;
  const description=detail.trim().slice(0,5000);
  if(!description)continue;
  const rowStamp=r.timestamp??r.reported_at??r.reportedAt??r.updated_at??r.updatedAt??r.observedAt;
  const rowAge=rowStamp!=null?ageSeconds(rowStamp,now):null;
  if(rowStamp!=null&&(rowAge===null||rowAge>180))continue;
  if(sourceTime===null&&rowAge===null)continue; // no fresh upstream evidence
  const startValue=r.start??r.start_at??r.startAt??r.validFrom??r.valid_from;
  const endValue=r.end??r.end_at??r.endAt??r.validThrough??r.valid_until??r.valid_to;
  const start=startValue!=null?ts(startValue):null,end=endValue!=null?ts(endValue):null;
  if(startValue!=null&&start===null||endValue!=null&&end===null||
   start!==null&&start>now||end!==null&&end<=now||start!==null&&end!==null&&end<=start)continue;
  // Valfiguer official active-period listings require a start or end;
  // a station observation may instead be bound by its own fresh row time.
  if(start===null&&end===null&&rowAge===null)continue;
  // "Hoy/avui" has a civil day boundary even when the operator omits end.
  if(start!==null&&end===null&&/(?:\bhoy\b|\bavui\b)/i.test(description)&&madridDay(start)!==madridDay(now))continue;
  const rowStation=String(r.stationCode??r.station_code??r.stop_id??r.station?.code??'').trim();
  if(stationScoped&&requested&&rowStation&&rowStation!==requested)continue;
  const explicitStation=stationScoped&&/^\d{5}$/.test(requested)&&(requested===rowStation||requested===payloadStation);
  // Incoming notices explicitly attributed to foreign/unknown lines cannot
  // be transformed into generic Catalan or station-wide notices.
  const entries=Array.isArray(r.lines)?r.lines:(r.line!=null?[r.line]:(r.product!=null?[r.product]:[]));
  const nucleus=r.nucleo??r.nucleus??r.core??'';
  if(foreignNucleus(nucleus))continue;
  const labels=[];
  for(const entry of entries){
   const label=typeof entry==='string'?entry:(entry?.line??entry?.name??entry?.id);
   const core=typeof entry==='object'?(entry?.nucleo??entry?.nucleus??entry?.core??nucleus):nucleus;
   if(foreignNucleus(core))continue;
   const mapped=scopedLine(label,core,stationScoped&&/^\d{5}$/.test(requested));
   if(mapped)labels.push(mapped);
  }
  if(entries.length&&!labels.length)continue;
  const matched=[...new Set(labels)].filter(l=>lines.has(l));
  if(labels.length&&!matched.length)continue;
  const networkWide=!labels.length&&catalanNucleus(nucleus);
  if(!labels.length&&!explicitStation&&!networkWide)continue;
  const scope=matched.length?'line':explicitStation?'station':'network';
  const key=String(r.id||'')+'|'+norm(description)+'|'+matched.join(',')+'|'+scope;
  if(seen.has(key))continue;seen.add(key);
  found.push({text:description,lines:matched,source:r.source||'',scope,station:scope==='station'?requested:'',
   validFrom:start,validUntil:end,sourceTimestamp:rowStamp!=null?ts(rowStamp):sourceTime,informational:true});
 }
 return found.slice(0,12);
}

// Official suspension: no reopening date has been confirmed. Remove this
// override (or set a verified end) only after an operator announcement.
const r7SuspensionStart=Date.parse('2026-11-15T00:00:00+01:00')/1000;
function suspendedR7Leg(leg){
 if(leg.t.l!=='R7'||leg.arrive<r7SuspensionStart)return false;
 if(leg.t.mode==='bus'){
  const busStart=Date.parse('2026-12-22T00:00:00+01:00')/1000,busEnd=Date.parse('2027-01-07T00:00:00+01:00')/1000;
  return leg.depart<busEnd&&leg.arrive>=busStart;
 }
 return true;
}
function r7SuspensionNotice(line,from,to,end){
 return end>r7SuspensionStart&&(line==='R7'||
  (line==='ALL'&&(from==='72503'||to==='72503')));
}

// Official R3 notice (updated 30 Dec 2026): local journeys La Garriga–
// Vic–Ripoll–Puigcerdà are rail-only 1–3 Jan 2027, 06:00–21:00 Madrid.
// The official planner also lists some of the GTFS bus times (e.g. 2 Jan
// La Garriga 07:45 -> Vic 08:39). Warn, never remove or mark cancelled.
// https://rodalies.gencat.cat/ca/detalls/article/12_31_Reajust_R3
// Scope by passenger leg endpoints, not entire route or service-day ID.
const r3LocalStops=new Set(('77102 77103 77104 77105 77106 77107 77109 77110 77111 77112 77113 77114 77200 77301 77303 77304 77305 77306 77307 77309').split(' '));
const r3NoticeWindows=['2027-01-01','2027-01-02','2027-01-03'].map(day=>[
 Date.parse(day+'T06:00:00+01:00')/1000,Date.parse(day+'T21:00:00+01:00')/1000
]);
function r3TemporaryBusConflict(leg){
 return leg?.t?.l==='R3'&&serviceMode(leg.t)==='bus'&&
  r3LocalStops.has(leg.from)&&r3LocalStops.has(leg.to)&&leg.from!==leg.to&&
  Number.isFinite(leg.depart)&&Number.isFinite(leg.arrive)&&leg.arrive>leg.depart&&
  r3NoticeWindows.some(([start,end])=>leg.depart>=start&&leg.arrive<end);
}

// Generalitat: Castelldefels works, 15–21 December 2026 (Madrid time).
// The boundary stations remain open on their respective sides.
const closureStart=Date.parse('2026-12-15T00:00:00+01:00')/1000;
const closureEnd=Date.parse('2026-12-22T00:00:00+01:00')/1000;
const closureLines=new Set(['R2','R2S','R13','R14','R15','R16','R17']);
const closedStops=new Set(['71701','71703','71704','71705']);
const eastStops=new Set(('71706 71707 71708 71709 71801 71802 79004 79005 79006 79007 79009 79011 79100 79101 79102 79103 79104 79105 79106 79107 79109 79200 79400').split(' '));
const westStops=new Set(('71600 71601 71602 71603 71604 71700 65314 65400 65401 65402 65403 65404 65405 65411 65420 65422 71209 71210 71211 71300 71302 71303 71304 71305 71306 71307 71400 71401 71500 71502 71503 72101 73001 73002 73003 73004 73005 73006 73007 73008 73009 73010 73100 73101 73102 76001 76002 76003 76004 78400').split(' '));
function closureOverlap(depart,arrive){return depart<closureEnd&&arrive>=closureStart;}
function closurePair(from,to){
 return closedStops.has(from)||closedStops.has(to)||
  (eastStops.has(from)&&westStops.has(to))||(westStops.has(from)&&eastStops.has(to));
}
function castelldefelsNotice(line,from,to,depart,arrive){
 return (line==='ALL'||closureLines.has(line))&&closureOverlap(depart,arrive)&&closurePair(from,to);
}
function crossesCastelldefelsClosure(leg){
 if(leg.t.mode==='bus'||!closureLines.has(leg.t.l)||!closureOverlap(leg.depart,leg.arrive))return false;
 // Check the travelled part only, including after-midnight segments and
 // sparse or supplemental data that supply only the two endpoints.
 const stops=leg.t.s;
 const first=stops.findIndex(s=>s[0]===leg.from&&s[2]===leg.depart);
 const last=stops.findIndex((s,i)=>i>first&&s[0]===leg.to&&s[1]===leg.arrive);
 if(first<0||last<0)return closurePair(leg.from,leg.to);
 let previous=null;
 for(const stop of stops.slice(first,last+1)){
  if(!closedStops.has(stop[0])&&!eastStops.has(stop[0])&&!westStops.has(stop[0]))continue;
  if(closedStops.has(stop[0])&&closureOverlap(stop[1],stop[2]))return true;
  if(previous&&closurePair(previous[0],stop[0])&&closureOverlap(previous[2],stop[1]))return true;
  previous=stop;
 }
 return false;
}

// Generalitat festive tables, 25 Dec 2026 only. Yellow cells are not served;
// some rows begin operating later on their route, at the first unmarked stop.
// Pages 2 and 4 (R4), and 3 and 4 (R2 family) of the timetables linked from:
// https://rodalies.gencat.cat/ca/detalls/article/12_17_Reduccio_Nadal
// Per row: number of shaded calls, followed by ordered ADIF stops and local
// minutes since midnight (including unshaded calls to establish direction).
const christmasDay=Date.parse('2026-12-25T00:00:00+01:00')/1000;
const christmasRules={
 R1:[
  [27,'72305:348 71801:355 78805:360 78804:363 79009:367 79403:376 79404:380 79405:382 79406:384 79407:387 79408:389 79409:393 79410:396 79412:398 79500:403 79501:407 79502:410 79600:413 79601:417 79602:423 79603:428 79604:431 79608:434 79605:438 79606:443 79607:448 79200:457'],
  [15,'79500:301 79412:305 79410:307 79409:311 79408:314 79407:317 79406:319 79405:321 79404:324 79403:327 79009:337 78804:341 78805:344 71801:349 72305:356'],
  [15,'79500:323 79412:327 79410:329 79409:333 79408:336 79407:339 79406:341 79405:343 79404:346 79403:349 79009:358 78804:362 78805:365 71801:370 72305:377'],
  [21,'79603:323 79602:329 79601:333 79600:337 79502:339 79501:342 79500:347 79412:351 79410:353 79409:357 79408:360 79407:363 79406:365 79405:367 79404:370 79403:373 79009:382 78804:386 78805:389 71801:394 72305:401'],
  [21,'79603:352 79602:358 79601:362 79600:366 79502:368 79501:371 79500:376 79412:380 79410:382 79409:386 79408:389 79407:392 79406:394 79405:396 79404:399 79403:402 79009:412 78804:416 78805:419 71801:424 72305:431'],
  [10,'79606:363 79605:367 79608:370 79604:373 79603:377 79602:382 79601:387 79600:391 79502:393 79501:396 79500:401 79412:405 79410:407 79409:411 79408:414 79407:417 79406:419 79405:421 79404:424 79403:427 79009:436 78804:440 78805:443 71801:448 72305:455'],
  [12,'79200:369 79607:376 79606:383 79605:387 79608:390 79604:393 79603:398 79602:403 79601:407 79600:411 79502:413 79501:416 79500:421 79412:425 79410:427 79409:431 79408:434 79407:437 79406:439 79405:441 79404:444 79403:447 79009:457 78804:461 78805:464 71801:469 72305:476'],
 ],
 R4:[
  [24,'72209:288 72210:294 72211:302 72300:306 72301:311 72302:315 72303:317 72305:321 71801:328 78805:333 78804:336 78806:342 78802:345 78801:348 78800:350 78708:353 78707:357 78706:360 78705:363 78703:367 78704:370 78709:373 78710:377 78700:381'],
  [14,'72209:352 72210:355 72211:362 72300:366 72301:371 72302:375 72303:377 72305:381 71801:388 78805:393 78804:396 78806:402 78802:405 78801:408 78800:410 78708:413 78707:417 78706:420 78705:423 78703:427 78704:430 78709:433 78710:437 78700:441 78610:445 78609:447 78607:453 78606:456 78605:461 78604:468 78600:477'],
  [9,'71600:355 72201:362 72202:370 72203:377 72204:383 72205:387 72206:392 72207:396 72208:403 72209:412 72210:415 72211:422 72300:426 72301:431 72302:435 72303:437 72305:441 71801:448 78805:453 78804:456 78806:462 78802:465 78801:468 78800:470 78708:473 78707:477 78706:480 78705:483 78703:487 78704:490 78709:493 78710:497 78700:501'],
  [7,'72209:543 72210:549 72211:557 72300:561 72301:566 72302:570 72303:572 72305:576 71801:583 78805:588 78804:591 78806:597 78802:600 78801:603 78800:605 78708:608 78707:612 78706:615 78705:618 78703:622 78704:625 78709:628 78710:632 78700:635'],
  [33,'78700:300 78710:303 78709:307 78704:310 78703:313 78705:316 78706:320 78707:323 78708:326 78800:330 78801:332 78802:335 78806:338 78804:344 78805:347 71801:352 72305:360 72303:363 72302:366 72301:371 72300:378 72211:381 72210:386 72209:391 72208:399 72207:406 72206:409 72205:414 72204:419 72203:424 72202:431 72201:440 71600:447'],
  [16,'78700:360 78710:363 78709:367 78704:370 78703:373 78705:376 78706:380 78707:383 78708:386 78800:390 78801:392 78802:395 78806:398 78804:404 78805:407 71801:412 72305:420 72303:423 72302:426 72301:431 72300:438 72211:441 72210:446 72209:451 72208:459 72207:466 72206:469 72205:474 72204:479 72203:484 72202:491 72201:500 71600:507'],
  [9,'78700:390 78710:393 78709:397 78704:400 78703:403 78705:406 78706:410 78707:413 78708:416 78800:420 78801:422 78802:425 78806:428 78804:434 78805:437 71801:442 72305:450 72303:453 72302:456 72301:461 72300:468 72211:471 72210:476 72209:481 72208:489 72207:496 72206:499 72205:504 72204:508'],
  [7,'78600:384 78604:393 78605:399 78606:404 78607:407 78609:413 78610:415 78700:420 78710:423 78709:427 78704:430 78703:433 78705:436 78706:440 78707:443 78708:446 78800:450 78801:452 78802:455 78806:458 78804:464 78805:467 71801:472 72305:480 72303:483 72302:486 72301:491 72300:498 72211:501 72210:506 72209:511 72208:519 72207:526 72206:529 72205:534 72204:539 72203:544 72202:551 72201:560 71600:567'],
 ],
 R2:[
  [6,'79400:297 71802:308 71801:313 71708:319 71707:324 72400:330'],
  [12,'79100:299 79007:304 79006:308 79011:311 79005:314 79004:321 79009:326 71802:332 71801:339 71708:345 71707:350 72400:356'],
  [12,'79400:328 71802:339 71801:345 71708:351 71707:356 71709:361 71706:364 71705:368 71704:371 71703:376 71701:383 71700:389'],
  [13,'79400:348 71802:359 71801:366 71709:379 71706:382 71705:386 71701:398 71700:405 71604:410 71603:414 71602:417 71601:420 71600:426'],
  [12,'79100:329 79007:334 79006:338 79011:341 79005:344 79004:351 79009:356 71802:362 71801:369 71708:375 71707:380 72400:386'],
  [13,'79400:378 71802:389 71801:396 71709:409 71706:412 71705:416 71701:428 71700:435 71604:440 71603:444 71602:447 71601:450 71600:456'],
  [17,'79104:337 79103:341 79102:346 79101:350 79109:355 79100:359 79007:364 79006:368 79011:371 79005:374 79004:381 79009:386 71802:392 71801:399 71708:405 71707:410 72400:416'],
  [12,'79400:388 71802:399 71801:405 71708:411 71707:416 71709:421 71706:424 71705:428 71704:431 71703:436 71701:443 71700:449'],
  [10,'79104:367 79103:371 79102:376 79101:380 79109:385 79100:389 79007:394 79006:398 79011:401 79005:404 79004:411 79009:416 71802:422 71801:429 71708:435 71707:440 72400:446'],
  [23,'71700:285 71701:291 71703:299 71704:304 71705:308 71706:312 71709:314 71707:319 71708:323 71801:330 71802:335 79009:339 79004:343 79005:350 79011:353 79006:358 79007:361 79100:369 79109:372 79101:377 79102:381 79103:386 79104:390'],
  [6,'72400:340 71707:346 71708:351 71801:359 71802:364 79400:374'],
  [12,'71700:314 71701:321 71703:329 71704:334 71705:338 71706:342 71709:344 71707:349 71708:354 71801:362 71802:367 79400:377'],
  [12,'71700:337 71701:344 71703:352 71704:357 71705:361 71706:366 71709:368 71707:373 71708:378 71801:387 71802:392 79400:402'],
  [17,'72400:368 71707:376 71708:381 71801:391 71802:396 79009:400 79004:404 79005:411 79011:414 79006:418 79007:421 79100:427 79109:430 79101:435 79102:439 79103:444 79104:448'],
  [3,'72400:398 71707:406 71708:411'],
  [17,'71600:357 71601:362 71602:365 71603:368 71604:371 71700:376 71701:383 71703:391 71704:396 71705:400 71706:405 71709:407 71707:412 71708:417 71801:426 71802:431 79400:441'],
  [12,'71700:398 71701:405 71703:413 71704:418 71705:422 71706:426 71709:428 71707:433 71708:438 71801:447 71802:452 79400:462'],
  [3,'72400:428 71707:436 71708:441 71801:451 71802:456 79009:460 79004:464 79005:471 79011:474 79006:478 79007:481 79100:487'],
  [13,'71600:392 71601:397 71602:400 71603:403 71604:407 71700:412 71701:419 71705:433 71706:437 71709:439 71801:456 71802:461 79400:471'],
 ],
};
const christmasOrigins=new Map();
for(const [family,rows] of Object.entries(christmasRules)){
 for(const [cancelled,raw] of rows){
  const stops=raw.split(' ').map(x=>{const [id,minute]=x.split(':');return [id,christmasDay+Number(minute)*60];});
  for(let i=0;i<cancelled;i++){
   const [id,depart]=stops[i], key=family+':'+id;
   if(!christmasOrigins.has(key))christmasOrigins.set(key,[]);
   christmasOrigins.get(key).push([depart,stops.slice(i+1)]);
  }
 }
}
function cancelledChristmasLeg(leg){
 if(leg.t.mode==='bus'||leg.depart<christmasDay||leg.depart>=christmasDay+86400)return false;
 const line=leg.t.l;
 const family=line==='R2S'||line==='R2N'?'R2':line;
 // Require both ordered stations and both times. PDFs are rounded and the
 // published GTFS may differ by up to two minutes on these known services.
 return (christmasOrigins.get(family+':'+leg.from)||[]).some(([dep,downstream])=>
  Math.abs(leg.depart-dep)<=120&&downstream.some(([id,arr])=>
   leg.to===id&&Math.abs(leg.arrive-arr)<=120));
}

return {LINES,serviceMode,journeyMode,eligibleLine,cancelledChristmasLeg,suspendedR7Leg,r7SuspensionNotice,r3TemporaryBusConflict,castelldefelsNotice,crossesCastelldefelsClosure,norm,line,scopedLine,catalanNucleus,n,ts,rows,normalizeBoard,normalizePositions,normalizeCancels,normalizeRenfeRealtime,scopeOperationalEvidence,direct,transfers,mergeSupplementalJourneys,normalizeTrenaliaTimetable,correlateTimetableBoards,matchExact,matchPosition,enrichLeg,enrichJourney,alertsForLines};
});
