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
function n(v){if(v===null||v===undefined||v==='')return null;const x=Number(v);return Number.isFinite(x)?x:null;}
function truth(v){return v===true||v==='true'||v===1;}
function rows(r){if(Array.isArray(r))return r;for(const v of [r?.trains,r?.alerts,r?.departures,r?.results,r?.data?.trains,r?.data?.departures,r?.board?.departures,r?.items,r?.features])if(Array.isArray(v))return v;return [];}
function ts(v){if(typeof v==='number')return v>=1e12?Math.floor(v/1000):v;if(typeof v==='string'){if(/^\d+$/.test(v))return ts(Number(v));const d=Date.parse(v);return Number.isFinite(d)?Math.floor(d/1000):null;}return null;}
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
function sourceAge(o,now){return ageSeconds(o?.generated_ts??o?.generated_at??o?.generatedAt??o?.updatedAt??o?.updated_at??o?.reported_at??o?.last_updated,now);}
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
  const rowAge=ageSeconds(rowStamp,now);
  const rawAge=n(r.age_s);
  // A malformed or future row timestamp cannot be rescued by a fresh response header.
  const age=rowStamp!==null&&rowStamp!==undefined?rowAge:
   (rawAge!==null&&rawAge>=0&&overallAge!==null?Math.max(rawAge,overallAge):
    rawAge!==null&&rawAge>=0?rawAge:overallAge);
  const state=String(r.circulationState??r.state??r.status??'');
  // Some station APIs include estimated_ts even for trains that have only
  // a planned schedule. A scheduled-only record with no measured delay
  // is NOT an operational ETA, even when its estimated_ts is populated.
  const scheduledOnly=/^(scheduled|timetabled|planificado|programado)$/i.test(state.trim());
  const explicitDelay=(ds!==null||dm!==null);
  if(tt==='SCHEDULED'||scheduledOnly&&!explicitDelay)estimated=null;
  const station=String(r.stationCode??r.station_code??r.stop_id??obj?.station?.code??requestedStation??'');
  if(requestedStation&&station&&station!==String(requestedStation))continue;
  const nucleus=r.nucleo??r.nucleus??r.core??obj?.station?.nucleo??'';
  if(foreignNucleus(nucleus))continue;
  const scoped=!!requestedStation&&station===String(requestedStation);
  out.push({source,number:num,trip,line:scopedLine(r.line,nucleus,scoped)||scopedLine(r.product,nucleus,scoped)||scopedLine(r.route,nucleus,scoped),planned,estimated,stale:truth(r.stale)||truth(obj?.stale),
   platform:String(r.platform??r.track??r.via??''),cancelled:truth(r.cancelled)||/cancel|suprim|anula|supprim|suppress|suspend/i.test(state),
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
   const product=String(run.product??p.product??run.productName??p.productName??'').toUpperCase();
   if(/^(ld|long_distance|high_speed)$/.test(category)||/^(AVE|AVANT|ALVIA|EUROMED|INTERCITY)$/.test(product))continue;
   const trip=String(run.trip_id??run.tripId??run.trip?.tripId??p.trip_id??p.tripId??'').trim();
   const num=number(run.train_number??run.trainNumber??run.trainCode??run.number??p.train_number??p.trainNumber??p.trainCode??p.number);
   if(!trip&&!num)continue;
   const reported=ts(run.reported_at??run.reported_ts??p.reported_at??p.reported_ts??run.timestamp??p.timestamp);
   const rawAge=n(run.age_s??p.age_s);
   // Use the actual position timestamp when available; never silently turn
   // a stale or future observation into fresh telemetric evidence.
   const age=reported!==null?ageSeconds(reported,now):
    (rawAge!==null&&rawAge>=0&&overallAge!==null?Math.max(rawAge,overallAge):
     rawAge!==null&&rawAge>=0?rawAge:null);
   const nucleus=run.nucleo??p.nucleo??run.core??p.core??'';
   if(foreignNucleus(nucleus))continue;
   const ln=scopedLine(run.line,nucleus)||scopedLine(p.line,nucleus)||scopedLine(run.product,nucleus)||scopedLine(p.product,nucleus)||scopedLine(run.route,nucleus);
   const seconds=n(run.delay_s??p.delay_s??run.delaySeconds??p.delaySeconds);
   const minutes=n(run.delayMinutes??p.delayMinutes??run.delay_minutes??p.delay_minutes);
   const delaySeconds=seconds!==null?seconds:minutes!==null?minutes*60:null;
   out.push({source,trip,number:num,line:ln,day:String(run.day??run.service_day??p.service_day??''),age,
    stale:truth(run.stale)||truth(p.stale),cancelled:truth(run.cancelled),reported,category,
    delaySeconds:delaySeconds!==null&&delaySeconds>=-600&&delaySeconds<=7200?delaySeconds:null});
  }
 }return out;
}
function normalizeCancels(obj){return rows(obj).flatMap(x=>{const r=x?.properties||x;if(!r||typeof r!=='object')return [];const nucleus=r.nucleo??r.core??'';if(foreignNucleus(nucleus))return [];const item={trip:String(r.trip_id??r.tripId??r.trip?.tripId??''),number:number(r.train_number??r.trainNumber??r.trainCode??r.number),line:scopedLine(r.line,nucleus)||scopedLine(r.product,nucleus),day:String(r.service_day??r.day??''),updated:ts(r.updated_at??r.updatedAt??r.timestamp),cancelled:true};return item.trip||item.number?[item]:[];});}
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
 const legs=journeys.flatMap(j=>j.legs).filter(l=>anonymousSchedule(l.t)&&l.t.mode!=='bus'&&l.t.mode!=='unknown');
 if(!legs.length)return boards;
 const candidates=new Map();
 const fresh=x=>!x.stale&&x.age!==null&&x.age>=0&&x.age<=180&&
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
 if(t.mode==='bus'||t.mode==='unknown')return false;
 if(anonymousSchedule(t))return !!(item.linkedScheduleKey&&item.linkedScheduleKey===t.id+'|'+leg.from+'|'+leg.depart);
 if(item.line&&item.line!==t.l&&!(r2Branch(t.l)&&t.gtfs_label==='R2'&&item.line==='R2'&&item.trip&&serviceIds(t).includes(String(item.trip))))return false;
 if(item.day&&t.day&&item.day!==t.day)return false;
 if(item.station&&item.station!==leg.from)return false;
 if(item.number&&t.n&&String(Number(item.number))!==String(Number(t.n)))return false;
 if(item.planned!==null&&item.planned!==undefined&&Math.abs(item.planned-leg.depart)>180)return false;
 if(item.trip){return serviceIds(t).includes(String(item.trip));}
 // Without trip id, require all three independent matching dimensions.
 return !!(t.n&&item.number&&String(Number(t.n))===String(Number(item.number))&&item.line===t.l&&item.planned!==null&&item.planned!==undefined);
}
function matchPosition(leg,item){
 const t=leg.t;
 if(t.mode==='bus'||t.mode==='unknown')return false;
 if(item.stale||item.age===null||item.age<0||item.age>90)return false;
 if(item.category==='ld'||item.category==='long_distance')return false;
 if(item.day&&t.day&&item.day!==t.day)return false;
 if(item.line&&item.line!==t.l&&!(r2Branch(t.l)&&t.gtfs_label==='R2'&&item.line==='R2'&&item.trip&&serviceIds(t).includes(String(item.trip))))return false;
 if(item.number&&t.n&&String(Number(item.number))!==String(Number(t.n)))return false;
 return !!(item.trip&&serviceIds(t).includes(String(item.trip)));
}
function enrichLeg(leg,board,positions,cancels,now){
 const current={...leg,state:'scheduled',estimated:null,delay:null,platform:'',proof:[],position:null,cancelled:false,conflict:false};
 // Do not associate railway-only position, ETA or cancellation feeds
 // with known replacement buses or services with explicitly unknown mode.
 if(leg.t.mode==='bus'||leg.t.mode==='unknown'){
  current.proof.push(leg.t.mode==='bus'?'Autobús de sustitución según tipo de ruta GTFS; no se atribuyen posiciones ni estimaciones ferroviarias':'Modo de transporte no confirmado; no se atribuyen observaciones ferroviarias');
  return current;
 }
 const matched=board.filter(x=>(!x.boardStop||x.boardStop===leg.from)&&matchExact(leg,x));
 const freshBoard=matched.filter(x=>!x.stale&&x.age!==null&&x.age>=0&&x.age<=180&&x.planned!==null);
 const plausible=freshBoard.filter(x=>x.estimated!==null&&x.estimated>=now-300&&x.estimated>=leg.depart-1200&&x.estimated<leg.depart+4*3600);
 plausible.sort((a,b)=>a.age-b.age);
 if(plausible.length){
  // A large contradiction means no single verified ETA can be selected.
  if(plausible.some(x=>Math.abs(x.estimated-plausible[0].estimated)>300)){
   current.conflict=true;
   current.proof.push('Estimaciones contradictorias (>5 min): '+plausible.slice(0,3).map(x=>x.source+' '+new Date(x.estimated*1000).toLocaleTimeString('es-ES',{timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit'})).join(' / '));
  }else{
   const candidate=plausible[0];current.estimated=candidate.estimated;
   current.delay=candidate.estimated-leg.depart;current.platform=candidate.platform;
   current.proof.push(candidate.linkedByScheduleOnly?`Estimación ${candidate.source} asociada por línea, estación y hora (${Math.round(candidate.age)} s); identidad del tren no confirmada`:`Estimación ${candidate.source} (${Math.round(candidate.age)} s)`);
  }
 }
 const pos=positions.filter(p=>matchPosition(leg,p)).sort((a,b)=>a.age-b.age)[0];
 if(pos){
  current.position=pos;current.state='live';
  current.proof.push(`Posición identificada hace ${Math.round(pos.age)} s (${pos.source})`);
  // A train-level delay is a secondary estimate, not a measured station
  // passage. Never override an attributable station-board ETA with it.
  if(!current.conflict&&current.estimated===null&&pos.delaySeconds!==null){
   const eta=leg.depart+pos.delaySeconds;
   if(eta>=now-300&&eta>=leg.depart-1200&&eta<leg.depart+4*3600){
    current.estimated=eta;current.delay=pos.delaySeconds;
    current.proof.push(`Hora orientativa: horario + retraso del tren observado (${pos.source}); sin paso confirmado en esta estación`);
   }
  }
 }
 const todayParts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(now*1000));
 const today=['year','month','day'].map(k=>todayParts.find(p=>p.type===k).value).join('-');
 const officialCancelled=cancels.some(x=>x.trip&&serviceIds(leg.t).includes(String(x.trip))&&(x.day===leg.t.day||( !x.day&&leg.t.day===today&&Number.isFinite(x.updated)&&now-x.updated>=0&&now-x.updated<=180))&&(!x.line||x.line===leg.t.l));
 const boardCancelled=freshBoard.some(x=>x.cancelled);
 if(officialCancelled||boardCancelled){current.cancelled=true;current.conflict=!!current.position||current.conflict;current.proof.push('Cancelación atribuida al servicio');}
 if(current.conflict)current.state='conflict';else if(current.cancelled)current.state='cancelled';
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
function alertsForLines(obj,lines,stationScoped=false){
 const incoming=rows(obj),found=[],seen=new Set();
 for(const item of incoming){
  const r=item?.properties||item;
  if(!r||typeof r!=='object')continue;
  const description=String(r.text??r.description??r.message??r.header_text??'').trim();
  if(!description)continue;
  // Some station-scoped providers return one 'line' rather than 'lines'.
  // A declared non-matching line must never become a generic alert.
  const entries=Array.isArray(r.lines)?r.lines:
    (r.line!=null?[r.line]:(r.product!=null?[r.product]:[]));
  const nucleus=r.nucleo??r.nucleus??r.core??'';
  if(foreignNucleus(nucleus))continue;
  const labels=[];
  for(const entry of entries){
   const label=typeof entry==='string'?entry:(entry?.line??entry?.name??entry?.id);
   const core=typeof entry==='object'?(entry?.nucleo??entry?.nucleus??entry?.core??nucleus):nucleus;
   if(foreignNucleus(core))continue;
   const mapped=scopedLine(label,core,stationScoped);
   if(mapped)labels.push(mapped);
  }
  // Never turn a foreign/unknown line into a network-wide notice.
  if(entries.length&&!labels.length)continue;
  if(labels.length&&!labels.some(x=>lines.has(x)))continue;
  // General alerts need explicit geographic scope, not the generic phrase
  // "servicio de Cercanías" which can refer to any Spanish rail nucleus.
  if(!labels.length&&!stationScoped&&!catalanNucleus(nucleus)&&!/(rodalies de catalunya|rodalies catalunya|catalunya)/i.test(description))continue;
  const key=String(r.id||'')+'|'+norm(description)+'|'+labels.join(',');
  if(seen.has(key))continue;seen.add(key);
  found.push({text:description,lines:[...new Set(labels)],source:r.source||''});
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

return {LINES,serviceMode,journeyMode,eligibleLine,cancelledChristmasLeg,suspendedR7Leg,r7SuspensionNotice,castelldefelsNotice,crossesCastelldefelsClosure,norm,line,scopedLine,catalanNucleus,n,ts,rows,normalizeBoard,normalizePositions,normalizeCancels,direct,transfers,mergeSupplementalJourneys,normalizeTrenaliaTimetable,correlateTimetableBoards,matchExact,matchPosition,enrichLeg,enrichJourney,alertsForLines};
});
