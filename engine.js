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
function mergeSupplementalJourneys(official,alternative){
 const merged=[...official];
 for(const journey of alternative){
  if(journey.kind!=='direct'||journey.legs.length!==1||
     journey.legs[0].t.src!=='trenalia-schedule-only')continue;
  const leg=journey.legs[0];
  const duplicate=merged.some(j=>j.kind==='direct'&&j.legs.length===1&&
   j.legs[0].t.l===leg.t.l&&j.legs[0].from===leg.from&&j.legs[0].to===leg.to&&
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
  const lid=line(match[1]);if(!lid||chosen!=='ALL'&&lid!==chosen)continue;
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
    dest:to,s:[[from,dep,dep],[to,arr,arr]],intermediate_stop_count:r.stops});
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
 const legs=journeys.flatMap(j=>j.legs).filter(l=>anonymousSchedule(l.t));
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
   if(!t||!Array.isArray(t.s)||t.l!==row.line||anonymousSchedule(t))return false;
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
 if(anonymousSchedule(t))return !!(item.linkedScheduleKey&&item.linkedScheduleKey===t.id+'|'+leg.from+'|'+leg.depart);
 if(item.line&&item.line!==t.l)return false;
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
 if(item.stale||item.age===null||item.age<0||item.age>90)return false;
 if(item.category==='ld'||item.category==='long_distance')return false;
 if(item.day&&t.day&&item.day!==t.day)return false;
 if(item.line&&item.line!==t.l)return false;
 if(item.number&&t.n&&String(Number(item.number))!==String(Number(t.n)))return false;
 return !!(item.trip&&serviceIds(t).includes(String(item.trip)));
}
function enrichLeg(leg,board,positions,cancels,now){
 const current={...leg,state:'scheduled',estimated:null,delay:null,platform:'',proof:[],position:null,cancelled:false,conflict:false};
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
 return leg.t.l==='R7'&&leg.arrive>=r7SuspensionStart;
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
 if(!closureLines.has(leg.t.l)||!closureOverlap(leg.depart,leg.arrive))return false;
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

return {LINES,suspendedR7Leg,r7SuspensionNotice,castelldefelsNotice,crossesCastelldefelsClosure,norm,line,scopedLine,catalanNucleus,n,ts,rows,normalizeBoard,normalizePositions,normalizeCancels,direct,transfers,mergeSupplementalJourneys,normalizeTrenaliaTimetable,correlateTimetableBoards,matchExact,matchPosition,enrichLeg,enrichJourney,alertsForLines};
});
