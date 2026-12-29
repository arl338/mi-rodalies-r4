/* Pure planned-timetable contrast. No network, DOM, or operational inference.
 * A matching publication can corroborate clocks, never physical circulation.
 * Renfe GTFS and Trenalia can share upstream data. */
(function(root,factory){const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;root.RodaliesReliability=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
const formatter=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'});
function civilDay(seconds){if(!Number.isFinite(seconds))return '';const d=new Date(seconds*1000);if(!Number.isFinite(d.getTime()))return '';const p=Object.fromEntries(formatter.formatToParts(d).map(x=>[x.type,x.value]));return [p.year,p.month,p.day].join('-');}
function validNumber(x){const s=String(x??'').trim();return /^\d{3,6}$/.test(s)?String(Number(s)):'';}
function candidateNumber(j){return validNumber(j.legs[0].t.candidate_number);}
function number(j){return validNumber(j.legs[0].t.n);}
function lineCompatible(a,b){const x=a.legs[0].t,y=b.legs[0].t;
 return x.l===y.l||(y.l==='R2'&&['R2N','R2S'].includes(x.l)&&!!x.r2_branch_source&&!!number(a)&&number(a)===candidateNumber(b));
}
function comparable(a,b){if(a.kind!=='direct'||b.kind!=='direct'||a.legs.length!==1||b.legs.length!==1)return false;
 const x=a.legs[0],y=b.legs[0];
 return x.from===y.from&&x.to===y.to&&lineCompatible(a,b)&&civilDay(a.depart)===civilDay(b.depart);
}
function close(a,b){return Math.abs(a.depart-b.depart)<=60&&Math.abs(a.arrive-b.arrive)<=60;}
function sameNumber(a,b){return !!number(a)&&number(a)===candidateNumber(b);}
function strictlySameClock(a,b){return Math.abs(a.depart-b.depart)<=30&&Math.abs(a.arrive-b.arrive)<=60;}
function endpointMatches(record,code){return !!record&&/^\d{1,5}$/.test(String(record.code))&&String(record.code).padStart(5,'0')===String(code);}
function verifiedPayload(payload,ctx){
 if(!payload||payload.date!==ctx.day||!endpointMatches(payload.from,ctx.from)||!endpointMatches(payload.to,ctx.to)||!Array.isArray(payload.trains))return {status:'invalid',partial:true};
 const total=payload.total;
 if(total!==undefined&&(!Number.isInteger(total)||total<payload.trains.length))return {status:'invalid',partial:true};
 return {status:'available',partial:total===undefined||payload.trains.length<total||Array.isArray(payload.missingOperators)&&payload.missingOperators.length>0};
}
/* Preserve distinct rows with the same departure time, using the existing
 * validated normalization on each row rather than dropping collisions first.
 * The provider's displayed candidate number is not an authoritative trip ID. */
function normalizeCandidates(payload,ctx,normalize,direct){
 const state=verifiedPayload(payload,ctx);if(state.status!=='available')return {...state,candidates:[]};
 const seen=new Set(), candidates=[];
 for(const raw of payload.trains){
  const trains=normalize({...payload,trains:[raw]},ctx.from,ctx.to,ctx.day,ctx.line);
  for(const t of trains){
   const dep=t.s[0]?.[2],arr=t.s.at(-1)?.[1];
   const distinct=[t.l,validNumber(t.candidate_number),dep,arr].join('|');
   if(seen.has(distinct))continue;seen.add(distinct);
   // Key must preserve overlapping distinct rows until explicit reconciliation.
   const named={...t,id:t.id+':'+(validNumber(t.candidate_number)||'unidentified')+':'+arr};
   candidates.push(...direct([named],ctx.from,ctx.to,ctx.start,ctx.end));
  }
 }
 return {...state,candidates:candidates.sort((a,b)=>a.depart-b.depart||a.arrive-b.arrive)};
}
function proof(status,candidate,official,extra={}){
 return {status,source:'Trenalia (horarios Renfe)',...candidate?{
  candidate_number:candidateNumber(candidate)||null,
  candidate_depart:candidate.depart,candidate_arrive:candidate.arrive,
  delta_depart_s:official?candidate.depart-official.depart:null,
  delta_arrive_s:official?candidate.arrive-official.arrive:null,
 }: {},...extra};
}
/* Unique one-to-one matches. Contradictory alternative clocks never override
 * official programming. Ambiguous exact-clock candidates are surfaced as
 * discrepancies, not silently counted as a second confirmed train. */
function contrastJourneys(official,alternatives,sourceByDay){
 const canon=official.filter(j=>j.kind==='direct'&&j.legs.length===1&&j.legs[0].t.src!=='trenalia-schedule-only');
 const candidates=alternatives.filter(j=>j.kind==='direct'&&j.legs.length===1&&j.legs[0].t.src==='trenalia-schedule-only');
 const out=new Map(),claimed=new Set(),unresolved=new Set(),reserved=new Set();
 const possibilities=candidates.map(c=>canon.filter(a=>comparable(a,c)));
 const edges=candidates.map((c,i)=>possibilities[i].filter(a=>sameNumber(a,c)));
 const reverse=new Map();for(let i=0;i<edges.length;i++)for(const a of edges[i])reverse.set(a.key,(reverse.get(a.key)||0)+1);
 function attach(a,c,status){out.set(a.key,proof(status,c,a));}
 function flag(a,c,status){if(!out.has(a.key))attach(a,c,status);}
 // Strong same-number/date/OD identity, but a repeated number or duplicate
 // candidate cannot settle which physical journey it is.
 for(let i=0;i<candidates.length;i++){
  const c=candidates[i],matches=edges[i];if(!matches.length)continue;
  if(matches.length===1&&reverse.get(matches[0].key)===1){
   const a=matches[0];attach(a,c,close(a,c)?'matched_number':'discrepant_times');claimed.add(i);reserved.add(a.key);
  }else{
   unresolved.add(i);for(const a of matches)flag(a,c,'ambiguous');
  }
 }
 const clockEdges=candidates.map((c,i)=>claimed.has(i)||unresolved.has(i)?[]:
  possibilities[i].filter(a=>strictlySameClock(a,c)));
 const clockReverse=new Map();for(const list of clockEdges)for(const a of list)clockReverse.set(a.key,(clockReverse.get(a.key)||0)+1);
 for(let i=0;i<candidates.length;i++){
  if(claimed.has(i)||unresolved.has(i))continue;
  const c=candidates[i],matches=clockEdges[i];if(!matches.length)continue;
  const a=matches[0];
  if(matches.length!==1||clockReverse.get(a.key)!==1||reserved.has(a.key)){
   unresolved.add(i);for(const q of matches)flag(q,c,'ambiguous');continue;
  }
  if(number(a)&&candidateNumber(c)&&!sameNumber(a,c)){
   attach(a,c,'identity_conflict');unresolved.add(i);
  }else{attach(a,c,'matched_clock');claimed.add(i);}
  reserved.add(a.key);
 }
 const additions=[];
 for(let i=0;i<candidates.length;i++){
  if(claimed.has(i)||unresolved.has(i))continue;
  const c=candidates[i];
  additions.push({...c,scheduleContrast:proof('alternative_only',c,null)});
 }
 const statuses={matched_number:0,matched_clock:0,discrepant_times:0,identity_conflict:0,ambiguous:0,no_matching_sample:0,partial_sample:0,unavailable:0,not_compared:0,alternative_only:additions.length};
 const combined=official.map(j=>{
  if(j.kind!=='direct')return {...j,scheduleContrast:proof('not_compared',null,null)};
  let evidence=out.get(j.key);
  if(!evidence){const state=sourceByDay?.[civilDay(j.depart)];
   evidence=proof(!state||state.status!=='available'?'unavailable':state.partial?'partial_sample':'no_matching_sample',null,null);
  }
  statuses[evidence.status]=(statuses[evidence.status]||0)+1;
  return {...j,scheduleContrast:evidence};
 });
 return {journeys:[...combined,...additions].sort((a,b)=>a.depart-b.depart||a.arrive-b.arrive),
  summary:{...statuses,candidates:candidates.length,unresolved_candidates:unresolved.size,claimed_candidates:claimed.size},sourceByDay};
}
const scheduleLabels=Object.freeze({
 matched_number:'Horario contrastado',matched_clock:'Horas coincidentes; identidad no acreditada',
 discrepant_times:'Horarios discrepantes',identity_conflict:'Número de servicio discrepante',
 ambiguous:'Contraste ambiguo',no_matching_sample:'Sin coincidencia adicional',partial_sample:'Contraste parcial',
 unavailable:'Contraste no disponible',not_compared:'Sin contraste del trayecto completo',alternative_only:'Solo horario alternativo'
});
function scheduleEvidence(j){
 const st=j.scheduleContrast?.status||'unavailable';
 // Historical PDF templates and structurally joined GTFS fragments are never
 // evidence that the official timetable was checked for this service date.
 const dated=l=>{const t=l.t,p=t.pdf_date_proof,b=t.r2_branch_source;
   return Boolean((p&&p.date===(t.day||civilDay(t.s[0][2]))&&p.sha256&&p.planner_url)||
     (b&&/^[a-f0-9]{64}$/.test(b.sha256||'')&&b.source_url&&b.valid_on===(t.day||civilDay(t.s[0][2]))));};
 const proofCount=j.legs.filter(dated).length;
 const officialProof=j.legs.length>0&&proofCount===j.legs.length;
 return {status:st,label:scheduleLabels[st]||scheduleLabels.unavailable,problem:['discrepant_times','identity_conflict','ambiguous'].includes(st),officialProof,proofCount};
}
function validQuality(data,catalog){
 if(!data||data.schema!==1||!catalog?.batch_id||data.batch_id!==catalog.batch_id||!data.lines||typeof data.lines!=='object'||Array.isArray(data.lines)||!Number.isFinite(Date.parse(data.checked_at)))return null;
 return data;
}
return Object.freeze({civilDay,verifiedPayload,normalizeCandidates,contrastJourneys,scheduleEvidence,validQuality});
});
