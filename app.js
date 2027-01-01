'use strict';
const E=window.RodaliesEngine;
const R=window.RodaliesReliability;
const EMBEDDED_REFERENCE_CATALOG={"schema":2,"reference_only":true,"generated_at":null,"coverage_start":null,"coverage_end":null,"stations":[{"id":"79400","name":"Barcelona-Estació de França","aliases":["Barcelona Estació de França","Estació de França"],"lines":["R2S","R13","R14","R15","R16","R17"],"reference_only":true},{"id":"78802","name":"Barcelona-Fabra i Puig","aliases":["Sant Andreu Arenal","Fabra i Puig"],"lines":["R7"],"reference_only":true},{"id":"78805","name":"Barcelona-Plaça de Catalunya","aliases":["Plaça de Catalunya","Barcelona Plaça Catalunya"],"lines":["R4"],"reference_only":true},{"id":"71801","name":"Barcelona-Sants","aliases":["Barcelona Sants","Sants"],"lines":["R4","R11"],"reference_only":true},{"id":"72503","name":"Cerdanyola Universitat","aliases":["Cerdanyola-Universitat"],"lines":["R7","R8"],"reference_only":true},{"id":"78400","name":"Lleida-Pirineus","aliases":["Lleida Pirineus"],"lines":["RL3","RL4","R13","R14"],"reference_only":true},{"id":"72209","name":"Martorell Central","aliases":["Martorell"],"lines":["R8"],"reference_only":true},{"id":"65411","name":"Salou - Port Aventura","aliases":["Salou-Port Aventura","Salou-PortAventura"],"lines":["R17"],"reference_only":true},{"id":"78710","name":"Terrassa Est","aliases":[],"lines":["R4"],"reference_only":true},{"id":"78700","name":"Terrassa Estació del Nord","aliases":["Terrassa"],"lines":["RL4"],"reference_only":true}],"lines":[{"id":"R1","name":"R1","present":false,"reference_only":true},{"id":"R2","name":"R2","present":false,"reference_only":true},{"id":"R2N","name":"R2 Nord","present":false,"reference_only":true},{"id":"R2S","name":"R2 Sud","present":false,"reference_only":true},{"id":"R3","name":"R3","present":false,"reference_only":true},{"id":"R4","name":"R4","present":false,"reference_only":true},{"id":"R7","name":"R7","present":false,"reference_only":true},{"id":"R8","name":"R8","present":false,"reference_only":true},{"id":"RG1","name":"RG1","present":false,"reference_only":true},{"id":"RT1","name":"RT1","present":false,"reference_only":true},{"id":"RT2","name":"RT2","present":false,"reference_only":true},{"id":"RL3","name":"RL3","present":false,"reference_only":true},{"id":"RL4","name":"RL4","present":false,"reference_only":true},{"id":"R11","name":"R11","present":false,"reference_only":true},{"id":"R13","name":"R13","present":false,"reference_only":true},{"id":"R14","name":"R14","present":false,"reference_only":true},{"id":"R15","name":"R15","present":false,"reference_only":true},{"id":"R16","name":"R16","present":false,"reference_only":true},{"id":"R17","name":"R17","present":false,"reference_only":true}],"official_reference":{"lines":[{"id":"R1","status":"sin_horarios_publicados","url":"https://rodalies.gencat.cat/es/sobre-rodalies/linies-i-estacions/servei_rodalia_barcelona/r1/","corridor":"Molins de Rei – Maçanet-Massanes","gtfs_station_count":0,"not_found_in_gtfs":[]},{"id":"R2","status":"sin_horarios_publicados","url":"https://rodalies.gencat.cat/es/sobre-rodalies/linies-i-estacions/servei_rodalia_barcelona/r2/","corridor":"Castelldefels – Granollers Centre","gtfs_station_count":0,"not_found_in_gtfs":[]},{"id":"R2N","status":"sin_horarios_publicados","url":"https://rodalies.gencat.cat/es/sobre-rodalies/linies-i-estacions/servei_rodalia_barcelona/r2n/","corridor":"Aeroport – Maçanet-Massanes","gtfs_station_count":0,"not_found_in_gtfs":[]},{"id":"R2S","status":"sin_horarios_publicados","url":"https://rodalies.gencat.cat/es/sobre-rodalies/linies-i-estacions/servei_rodalia_barcelona/r2s/","corridor":"Barcelona-Estació de França – Sant Vicenç de Calders","gtfs_station_count":0,"not_found_in_gtfs":[]},{"id":"R3","status":"sin_horarios_publicados","url":"https://rodalies.gencat.cat/es/sobre-rodalies/linies-i-estacions/servei_rodalia_barcelona/r3/","corridor":"L’Hospitalet de Llobregat – Puigcerdà","gtfs_station_count":0,"not_found_in_gtfs":[]},{"id":"R4","status":"sin_horarios_publicados","url":"https://rodalies.gencat.cat/es/sobre-rodalies/linies-i-estacions/servei_rodalia_barcelona/r4/","corridor":"Sant Vicenç de Calders – Manresa","gtfs_station_count":0,"not_found_in_gtfs":[]},{"id":"R7","status":"sin_horarios_publicados","url":"https://rodalies.gencat.cat/es/sobre-rodalies/linies-i-estacions/servei_rodalia_barcelona/r7/","corridor":"Barcelona-Fabra i Puig – Cerdanyola Universitat","gtfs_station_count":0,"not_found_in_gtfs":[]},{"id":"R8","status":"sin_horarios_publicados","url":"https://rodalies.gencat.cat/es/sobre-rodalies/linies-i-estacions/servei_rodalia_barcelona/r8/","corridor":"Martorell – Granollers Centre","gtfs_station_count":0,"not_found_in_gtfs":[]},{"id":"RG1","status":"sin_horarios_publicados","url":"https://rodalies.gencat.cat/es/sobre-rodalies/linies-i-estacions/servei_regionals/rg1/","corridor":"L’Hospitalet de Llobregat – Figueres/Portbou","gtfs_station_count":0,"not_found_in_gtfs":[]},{"id":"RT1","status":"sin_horarios_publicados","url":"https://rodalies.gencat.cat/es/sobre-rodalies/linies-i-estacions/servei_regionals/rt1/","corridor":"Tarragona – Reus","gtfs_station_count":0,"not_found_in_gtfs":[]},{"id":"RT2","status":"sin_horarios_publicados","url":"https://rodalies.gencat.cat/es/sobre-rodalies/linies-i-estacions/servei_regionals/rt2/","corridor":"L’Arboç – L’Hospitalet de l’Infant","gtfs_station_count":0,"not_found_in_gtfs":[]},{"id":"RL3","status":"sin_horarios_publicados","url":"https://rodalies.gencat.cat/es/sobre-rodalies/linies-i-estacions/servei_regionals/linia-rl3/","corridor":"Lleida-Pirineus – Cervera","gtfs_station_count":0,"not_found_in_gtfs":[]},{"id":"RL4","status":"sin_horarios_publicados","url":"https://rodalies.gencat.cat/es/sobre-rodalies/linies-i-estacions/servei_regionals/linea-rl4/","corridor":"Lleida-Pirineus – Terrassa Estació del Nord","gtfs_station_count":0,"not_found_in_gtfs":[]},{"id":"R11","status":"sin_horarios_publicados","url":"https://rodalies.gencat.cat/es/sobre-rodalies/linies-i-estacions/servei_regionals/r11/","corridor":"Barcelona-Sants – Portbou","gtfs_station_count":0,"not_found_in_gtfs":[]},{"id":"R13","status":"sin_horarios_publicados","url":"https://rodalies.gencat.cat/es/sobre-rodalies/linies-i-estacions/servei_regionals/r13/","corridor":"Barcelona-Estació de França – Lleida por Valls","gtfs_station_count":0,"not_found_in_gtfs":[]},{"id":"R14","status":"sin_horarios_publicados","url":"https://rodalies.gencat.cat/es/sobre-rodalies/linies-i-estacions/servei_regionals/r14/","corridor":"Barcelona-Estació de França – Lleida por Tarragona y Reus","gtfs_station_count":0,"not_found_in_gtfs":[]},{"id":"R15","status":"sin_horarios_publicados","url":"https://rodalies.gencat.cat/es/sobre-rodalies/linies-i-estacions/servei_regionals/r15/","corridor":"Barcelona-Estació de França – Riba-roja d’Ebre","gtfs_station_count":0,"not_found_in_gtfs":[]},{"id":"R16","status":"sin_horarios_publicados","url":"https://rodalies.gencat.cat/es/sobre-rodalies/linies-i-estacions/servei_regionals/r16/","corridor":"Barcelona-Estació de França – Tortosa/Ulldecona","gtfs_station_count":0,"not_found_in_gtfs":[]},{"id":"R17","status":"sin_horarios_publicados","url":"https://rodalies.gencat.cat/es/sobre-rodalies/linies-i-estacions/servei_regionals/linia-r17/","corridor":"Barcelona-Estació de França – Salou-Port Aventura","gtfs_station_count":0,"not_found_in_gtfs":[]}]},"warnings":["Catálogo de referencia parcial: solo estaciones con código ADIF verificado. No contiene horarios. Es obligatorio ejecutar el generador GTFS para la cobertura completa."]};

const CONFIG={
  val:'https://trenes.valfiguer.com/api/v1',radar:'https://radardetrenes.com/api/v1',
  refreshMs:60000,timeoutMs:9000,nearDays:14,
  dataRoot:(window.__MIRODALIES_DATA_ROOT__||((location.hostname.endsWith('.github.io')&&location.pathname.split('/').filter(Boolean).length)
    ?`https://raw.githubusercontent.com/${location.hostname.split('.')[0]}/${location.pathname.split('/').filter(Boolean)[0]}/main/data/v2/`
    :'./data/v2/'))
};
const $=id=>document.getElementById(id);
const fmt=new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const partsFmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const tzFmt=new Intl.DateTimeFormat('en-US',{timeZone:'Europe/Madrid',timeZoneName:'shortOffset'});
let catalog=null,stationMap=new Map(),catalogSource='not-loaded',selection={line:'R4',from:'78710',to:'78805'},requestId=0,controller=null,results=[],visible=12,quickValue=null,latestSearch=null,loadedDay=new Map(),isBusy=false,lastCatalogCheck=0,lastLocalDay=null;
let qualityCache=null,qualityPromise=null,qualityRequestBatch=null,rtCache=null;
let activeDataRoot=CONFIG.dataRoot;
function madridParts(ms){const obj={};for(const v of partsFmt.formatToParts(new Date(ms)))if(v.type!=='literal')obj[v.type]=v.value;return obj;}
function madridDate(ms=Date.now()){const p=madridParts(ms);return `${p.year}-${p.month}-${p.day}`;}
function fmtTime(ts){return fmt.format(new Date(ts*1000));}
function tzOffset(utc){const text=tzFmt.formatToParts(new Date(utc)).find(x=>x.type==='timeZoneName')?.value||'GMT+1';const m=text.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);return m?(m[1]==='-'?-1:1)*(Number(m[2])*60+Number(m[3]||0)):60;}
function madridEpoch(day,hm){
 const [y,m,d]=day.split('-').map(Number),[h,min]=hm.split(':').map(Number);
 const naive=Date.UTC(y,m-1,d,h,min);let u=naive-tzOffset(naive)*60000;u=naive-tzOffset(u)*60000;
 const requested=day+' '+hm;
 const toLocal=v=>{const x=madridParts(v);return `${x.year}-${x.month}-${x.day} ${x.hour}:${x.minute}`;};
 if(toLocal(u)!==requested)throw new Error(`La hora ${hm} no existe ese día por el cambio horario.`);
 if(toLocal(u-3600000)===requested||toLocal(u+3600000)===requested)
  throw new Error(`La hora ${hm} aparece dos veces ese día por el cambio horario; selecciona otra franja.`);
 return Math.round(u/1000);
}
function datePlus(day,offset){const [y,m,d]=day.split('-').map(Number);return new Date(Date.UTC(y,m-1,d+offset)).toISOString().slice(0,10);}
function timeInput(ms){const p=madridParts(ms);return `${p.hour}:${p.minute}`;}
function showToast(s){const n=$('toast');n.textContent=s;n.classList.add('show');clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>n.classList.remove('show'),2400);}
function el(tag,cl,text){const n=document.createElement(tag);if(cl)n.className=cl;if(text!==undefined)n.textContent=text;return n;}
function setHealth(status,text){const x=$('health');x.className='health '+status;x.querySelector('span').textContent=text;}
function markBusy(on){isBusy=on;$('search').disabled=on;$('refresh').disabled=on;$('search').classList.toggle('loading',on);$('refresh').classList.toggle('loading',on);$('search-label').textContent=on?'Consultando…':'Consultar trenes';$('search-feedback').textContent=on?'Actualizando datos':'';}

function invalidateResults(){
 showCastelldefelsNotice(false);
 $('r7-suspension-notice').hidden=true;
 $('r3-temporary-notice').hidden=true;
  requestId++;controller?.abort();markBusy(false);results=[];visible=12;latestSearch=null;
  $('source-details').replaceChildren(el('p','subtle','Selección modificada: los diagnósticos anteriores ya no son aplicables.'));
  const q=$('quality-content');if(q)q.replaceChildren(el('p','subtle','Selecciona un trayecto y consulta su fecha para ver la cobertura.'));
  $('alerts').replaceChildren(el('p','subtle','Selecciona «Consultar trenes» para actualizar las incidencias de este trayecto.'));
  setHealth('pending','Consulta pendiente');
  $('results').replaceChildren();$('load-more').hidden=true;
  $('results-title').textContent='Próximos trenes';$('results-subtitle').textContent='Selección modificada; realiza una nueva consulta.';
  $('results-total').textContent='—';$('status').className='notice neutral';
  $('status').textContent='El trayecto o la franja han cambiado. Pulsa «Consultar trenes» para obtener resultados actualizados.';
  $('updated').textContent='';
}
function savePair(){try{localStorage.setItem('mirodalies-v2-pair',JSON.stringify(selection));}catch{}}
function lineStations(line){
 if(!catalog)return [];
 // For a named commercial line, use the independently reviewed network
 // membership, not broad GTFS route labels that can mix R2/R2N/R2S.
 // All-lines mode still exposes every catalogued station.
 return catalog.stations.filter(st=>line==='ALL'||(Array.isArray(st.reference_lines)?st.reference_lines.includes(line):Array.isArray(st.lines)&&st.lines.includes(line)))
  .slice().sort((a,b)=>a.name.localeCompare(b.name,'es',{sensitivity:'base'}));
}
function renderLineOptions(){
 const sel=$('line-select');sel.replaceChildren();sel.append(new Option('Selecciona una línea',''));
 const lines=[...catalog.lines].sort((a,b)=>[...E.LINES].indexOf(a.id)-[...E.LINES].indexOf(b.id));
 for(const l of lines){
  const amount=lineStations(l.id).length;
  const label=(l.name||l.id)+(catalog.reference_only?' · referencia parcial':l.id==='RL3'&&catalog.official_rl3_pdf?' · horario oficial PDF':!l.present?' · sin GTFS (consulta alternativa)':'')+` (${amount} estaciones)`;
  sel.append(new Option(label,l.id));
 }
 sel.append(new Option('Todas las líneas · transbordos','ALL'));
}
function renderStationSelects(){
 const options=lineStations(selection.line);
 for(const [id,field,other] of [['origin-input','from','to'],['dest-input','to','from']]){
  const sel=$(id);sel.replaceChildren();
  sel.append(new Option(options.length?'Selecciona una estación':'No hay estaciones registradas',''));
  for(const st of options){const hasSchedule=selection.line==='RL3'&&!!catalog?.official_rl3_pdf&&st.lines?.includes('RL3')|| (selection.line==='ALL'?!!st.schedule_lines?.length:st.schedule_lines?.includes(selection.line));
  // R1's published 27-stop PDF starts/ends at L'Hospitalet. Keep four
  // unconfirmed western stations visible without implying train times exist.
  const r1NotInPublished=selection.line==='R1'&&catalog?.official_r1_pdf?.exclusions?.includes(st.name);
  const label=st.name+(catalog.reference_only?' · referencia':
   r1NotInPublished?' · no figura en el cuadro R1 actual':hasSchedule?'':' · sin horario GTFS');
  const op=new Option(label,st.id);op.disabled=st.id===selection[other];sel.append(op);}
  sel.disabled=!selection.line||options.length===0;
  sel.value=options.some(s=>s.id===selection[field])?selection[field]:'';
  if(!sel.value)selection[field]='';
 }
 $('line-help').textContent=catalog.reference_only
  ?'Referencia provisional: solo puntos principales con código ADIF validado. Ejecuta la actualización GTFS para obtener todas las paradas y horarios.'
  :selection.line==='ALL'?'Permite buscar entre todas las estaciones y calcular hasta un transbordo.'
  :`${options.length} estaciones en ${selection.line}. Se consulta GTFS y, cuando faltan servicios, Trenalia. La pertenencia a la línea no confirma parada comercial.`+
     (catalog.source_quality?.by_line?.[selection.line]?.raw_two_stop_trips>0?' Aviso: el GTFS original contiene algunos viajes con únicamente dos paradas; no se conocen las horas de paso intermedias.':'');
}
function applyLine(line){
 if(!catalog||!catalog.lines.some(l=>l.id===line)&&line!=='ALL')return;
 invalidateResults();selection.line=line;selection.from='';selection.to='';$('line-select').value=line;
 renderStationSelects();savePair();syncFavorites();
}
function applyPair(from,to,searchNow=false){
 if(!stationMap.has(from)||!stationMap.has(to)){
  showToast('Estas estaciones requieren el catálogo GTFS completo.');return;
 }
 const common=stationMap.get(from).lines.filter(l=>stationMap.get(to).lines.includes(l));
 // Both saved commutes are R4; otherwise use an eligible shared line or all-lines mode.
 const routeLine=common.includes('R4')&&(from==='78710'||to==='78710')?'R4':(common.includes(selection.line)?selection.line:(common[0]||'ALL'));
 invalidateResults();selection={line:routeLine,from,to};$('line-select').value=routeLine;
 renderStationSelects();syncFavorites();savePair();if(searchNow&& !catalog.reference_only)void search();
 else if(searchNow)showToast('Falta generar el horario GTFS completo.');
}
function syncFavorites(){for(const [id,fr,to] of [['fav-ida','78710','78805'],['fav-vuelta','71801','78710']]){
 const btn=$(id),is=selection.from===fr&&selection.to===to;btn.classList.toggle('selected',is);btn.setAttribute('aria-pressed',String(is));}}
function wirePickers(){
 $('line-select').addEventListener('change',()=>applyLine($('line-select').value));
 for(const [id,which] of [['origin-input','from'],['dest-input','to']]){
  $(id).addEventListener('change',()=>{
   invalidateResults();selection[which]=$(id).value;
   if(selection.from===selection.to){selection[which]='';$(id).value='';showToast('Selecciona dos estaciones diferentes');}
   renderStationSelects();savePair();syncFavorites();
  });
 }
}
function selectQuick(hours){if(catalog)invalidateResults();const next=Math.ceil((Date.now()+180000)/300000)*300000;const end=next+hours*3600000;const beginning=madridParts(next);
 $('trip-date').value=madridDate(next);$('from-time').value=`${beginning.hour}:${beginning.minute}`;$('to-time').value=timeInput(end);quickValue=hours;
 document.querySelectorAll('[data-hours]').forEach(b=>{b.classList.toggle('selected',Number(b.dataset.hours)===hours);b.setAttribute('aria-pressed',String(Number(b.dataset.hours)===hours));});
 $('search-feedback').textContent=madridDate(next)!==madridDate(end)?'La franja termina mañana':'';
}
function manualChanged(){if(catalog)invalidateResults();quickValue=null;for(const b of document.querySelectorAll('[data-hours]')){b.classList.remove('selected');b.setAttribute('aria-pressed','false');}}
function validateRange(){const day=$('trip-date').value,from=$('from-time').value,to=$('to-time').value;
 if(!catalog)throw new Error('Todavía no se ha cargado el catálogo de estaciones.');
 if(catalog.reference_only)throw new Error('El catálogo es provisional y no incluye horarios. Ejecuta la actualización GTFS en GitHub Actions.');
 if(!selection.line)throw new Error('Selecciona primero una línea de Rodalies.');
 if(selection.line!=='ALL'&&(!lineStations(selection.line).some(st=>st.id===selection.from)||!lineStations(selection.line).some(st=>st.id===selection.to)))throw new Error('Elige origen y destino de la línea seleccionada.');
 if(!stationMap.has(selection.from)||!stationMap.has(selection.to))throw new Error('Selecciona dos estaciones del listado.');
 if(selection.from===selection.to)throw new Error('Origen y destino deben ser diferentes.');
 if(!/^\d{4}-\d\d-\d\d$/.test(day)||!/^\d\d:\d\d$/.test(from)||!/^\d\d:\d\d$/.test(to))throw new Error('Revisa la fecha y las horas seleccionadas.');
 if(day<catalog.coverage_start||day>catalog.coverage_end)throw new Error(`El GTFS está disponible del ${catalog.coverage_start} al ${catalog.coverage_end}.`);
 let start=madridEpoch(day,from),end=madridEpoch(day,to),extra=false;
 if(end<=start){
   if(datePlus(day,1)>catalog.coverage_end)throw new Error('La franja cruza a un día que aún no está cubierto por el GTFS oficial.');
   end=madridEpoch(datePlus(day,1),to);extra=true;
 }
 if(end<=start||end-start>8*3600)throw new Error('Selecciona una franja superior a 0 y de 8 horas como máximo.');
 return {day,from,to,start,end,extra};
}
async function loadJson(url,signal,timeout=CONFIG.timeoutMs){const c=new AbortController(),timer=setTimeout(()=>c.abort(),timeout),abort=()=>c.abort();signal?.addEventListener('abort',abort,{once:true});try{
 const r=await fetch(url,{signal:c.signal,cache:'no-store',headers:{'Accept':'application/json'}});
 if(!r.ok)throw new Error('HTTP '+r.status);
 const limit=20*1024*1024;
 const declared=Number(r.headers.get('content-length'));
 if(declared>limit)throw new Error('Respuesta JSON demasiado grande');
 if(!r.body){const raw=await r.text();if(raw.length>limit)throw new Error('Respuesta JSON demasiado grande');return JSON.parse(raw);}
 const reader=r.body.getReader(),decoder=new TextDecoder();let size=0,raw='';
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw new Error('Respuesta JSON demasiado grande');}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();return JSON.parse(raw);}finally{reader.releaseLock();}
}finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}}
function dataRoots(){return [...new Set([activeDataRoot,CONFIG.dataRoot,'./data/v2/'])];}
async function loadDataFile(file,signal,timeout=16000,expectedBatch=null){
 let last=null;
 for(const root of dataRoots()){
  try{
   const data=await loadJson(root+file+'?ts='+Date.now(),signal,timeout);
   if(expectedBatch&&data?.batch_id!==expectedBatch)throw new Error('Lote de datos distinto al catálogo');
   return data;
  }catch(err){if(signal?.aborted)throw err;last=err;}
 }
 throw last||new Error('No se ha podido descargar '+file);
}
async function loadCatalog(signal){
 try{
  // Raw GitHub and Pages publish the same repository but CDN edges may
  // temporarily serve different commits. Select the newest *valid* catalog
  // and prefer its origin for every document. Never regress an open session.
  const checked=await Promise.allSettled(dataRoots().map(async root=>{
    const data=await loadJson(root+'catalog.json?ts='+Date.now(),signal,8000);
    if(data?.schema!==2||data.reference_only===true||!Array.isArray(data.stations)||!Array.isArray(data.lines)||!data.batch_id||!Number.isFinite(Date.parse(data.generated_at)))throw new Error('Formato de catálogo V2 incompatible');
    return {root,data};
  }));
  if(signal?.aborted)throw new Error('Consulta cancelada');
  const valid=checked.filter(r=>r.status==='fulfilled').map(r=>r.value)
    .sort((a,b)=>String(b.data.coverage_start).localeCompare(String(a.data.coverage_start))||Date.parse(b.data.generated_at)-Date.parse(a.data.generated_at));
  if(!valid.length)throw new Error('No se ha podido obtener un catálogo de horarios verificable');
  const {root,data}=valid[0];
  if(catalog&&!catalog.reference_only&&
     (catalog.coverage_start>data.coverage_start||catalog.coverage_start===data.coverage_start&&Date.parse(catalog.generated_at)>Date.parse(data.generated_at))){
    catalogSource='gtfs';return catalog;
  }
  activeDataRoot=root;catalogSource='gtfs';return data;
 }catch(err){
  if(signal?.aborted)throw err;
  // This reference never masquerades as a complete GTFS catalogue.
  let fallback;
  try{fallback=await loadJson('./data/reference/fallback_catalog.json?ts='+Date.now(),signal,5000);}catch{fallback=EMBEDDED_REFERENCE_CATALOG;}
  if(fallback?.schema!==2||fallback?.reference_only!==true||!Array.isArray(fallback.stations))fallback=EMBEDDED_REFERENCE_CATALOG;
  catalogSource='reference';return fallback;
 }
}
async function dayData(day,signal){
 if(catalog?.reference_only)throw new Error('El catálogo provisional no contiene horarios. Ejecuta «Actualizar red Rodalies» desde GitHub Actions.');
 const cached=loadedDay.get(day);if(cached&&Date.now()-cached.loadedAt<5*60000)return cached.data;
 const data=await loadDataFile(day+'.json',signal,16000,catalog?.batch_id);
 if(data.schema!==2||data.day!==day||!Array.isArray(data.trains))throw new Error('Horario diario incorrecto para '+day);
 if(catalog?.batch_id&&data.batch_id!==catalog.batch_id)throw new Error('El catálogo y los horarios diarios pertenecen a versiones distintas de Renfe. Vuelve a consultar en unos minutos.');
 loadedDay.set(day,{loadedAt:Date.now(),data});if(loadedDay.size>4)loadedDay.delete(loadedDay.keys().next().value);return data;
}
async function loadQuality(){
 const batch=catalog?.batch_id;
 if(!batch||catalog.reference_only)return null;
 if(qualityCache?.batch===batch&&Date.now()-qualityCache.loadedAt<5*60000)return qualityCache.data;
 if(qualityPromise&&qualityRequestBatch===batch)return qualityPromise;
 qualityRequestBatch=batch;
 const task=loadDataFile('quality.json',null,9000,batch).then(raw=>{
  const data=R.validQuality(raw,catalog);
  if(data&&catalog.batch_id===batch)qualityCache={batch,loadedAt:Date.now(),data};
  return data;
 }).catch(()=>null).finally(()=>{if(qualityRequestBatch===batch&&qualityPromise===task){qualityPromise=null;qualityRequestBatch=null;}});
 qualityPromise=task;return task;
}
function fmtCoverage(n,d){return Number.isFinite(n)&&Number.isFinite(d)&&d>0?Math.round(n*100/d)+'%':'—';}
function renderQuality(quality,range){
 const root=$('quality-content');if(!root)return;
 root.replaceChildren();
 if(!quality){root.append(el('p','subtle','Auditoría de cobertura no disponible o de otro lote. No se usa un informe antiguo para dar por verificados los horarios.'));return;}
 const summary=quality.summary||{},age=Date.now()-Date.parse(quality.checked_at);
 const intro=el('p','subtle','Informe de cobertura generado '+new Date(quality.checked_at).toLocaleString('es-ES',{timeZone:'Europe/Madrid'})+'. '+(age>36*3600000?'ATENCIÓN: informe de más de 36 horas. ':'')+
 'Las cifras miden presencia de horarios por estación y día civil; no prueban todas las frecuencias ni circulación.');
 root.append(intro);
 const withheld=quality.source_states?.pdf_validity?.withheld_by_line||{};
 const pdfPending=selection.line==='ALL'?Object.values(withheld).reduce((a,b)=>a+Number(b||0),0):Number(withheld[selection.line]||0);
 if(pdfPending)root.append(el('p','notice warn','Se han separado '+pdfPending+' posibles servicios de PDF durante el período por falta de confirmación para su fecha. Los horarios GTFS permanecen disponibles. No significa que esos servicios estén cancelados.'));
 const normalization=quality.source_states?.normalization;
 if(normalization?.status==='review_required'){
  const affected=(normalization.issues||[]).filter(i=>!i.line||selection.line==='ALL'||i.line===selection.line);
  if(affected.length)root.append(el('p','notice warn','Control de fuentes: '+affected.length+' registros con coincidencia parcial, ambigüedad o fuente no válida. Se mantienen los horarios verificados disponibles; esto no acredita una cancelación.'));
 }

 if(Number.isFinite(summary.reference_station_days_with_calls)&&summary.reference_station_days>0)root.append(el('p','subtle','Todo el período: '+summary.reference_station_days_with_calls+'/'+summary.reference_station_days+' combinaciones línea-estación-fecha con horarios publicados ('+fmtCoverage(summary.reference_station_days_with_calls,summary.reference_station_days)+').'));
 const chosenDay=range.day;
 const days=[chosenDay,...(range.extra?[datePlus(chosenDay,1)]:[])];
 for(const day of days){
  const sections=Object.entries(quality.lines).filter(([id,line])=>E.LINES.has(id)&&line.days?.[day]);
  if(!sections.length){root.append(el('p','notice warn','No hay auditoría de cobertura para '+day+'.'));continue;}
  const numerator=sections.reduce((n,[,line])=>n+Number(line.days[day].reference_stations_with_calls||0),0);
  const denominator=sections.reduce((n,[,line])=>n+Number(line.days[day].reference_stations||0),0);
  const head=el('div','coverage-head');head.append(el('strong','',day+' · '+fmtCoverage(numerator,denominator)+' de combinaciones línea-estación con horario'),el('span','subtle',numerator+' de '+denominator+' estaciones de referencia (por línea)'));
  root.append(head);
  const meter=el('meter','coverage-meter');meter.min=0;meter.max=Math.max(denominator,1);meter.value=numerator;meter.setAttribute('aria-label','Estaciones con horario '+day);root.append(meter);
  if(selection.line!=='ALL'){
   const sel=quality.lines[selection.line],lineDay=sel?.days?.[day];
   if(lineDay){
    const focus=el('div','coverage-focus');focus.append(el('strong','',selection.line+' · '+lineDay.reference_stations_with_calls+'/'+lineDay.reference_stations+' estaciones con llamadas programadas'));
    const from=sel.stations?.[selection.from]?.days?.[day],to=sel.stations?.[selection.to]?.days?.[day];
    focus.append(el('small','',stationName(selection.from)+': '+(from?.outgoing??0)+' salidas; '+stationName(selection.to)+': '+(to?.incoming??0)+' llegadas (en todos los sentidos). No son conteos de este trayecto.'));
    if(!from?.outgoing||!to?.incoming)focus.append(el('small','coverage-warning','Faltan horarios publicados en uno de los extremos para esa fecha. No demuestra suspensión.'));
    root.append(focus);
   }
  }
  for(const [id,line] of sections){
   const info=line.days[day],details=el('details','coverage-line'),label=el('summary','coverage-line-title');
   const total=Number(info.reference_stations||0),n=Number(info.reference_stations_with_calls||0);
   label.append(el('span','',id),el('span',n<total?'coverage-warning':'',n+'/'+total+' estaciones · '+fmtCoverage(n,total)));
   details.append(label);
   const meta=el('p','subtle',String(info.planned_services??0)+' servicios en el fichero de fecha de servicio; '+String(info.station_calls??0)+' llamadas del día civil. Tren '+String(info.modes?.rail??0)+' · bus '+String(info.modes?.bus??0)+' · modo no confirmado '+String(info.modes?.unknown??0)+'.');
   details.append(meta);
   if(id==='R7')details.append(el('p','subtle coverage-warning','R7: inventario y programación original; los trenes están suspendidos hasta aviso oficial. Las consultas aplican las restricciones del autobús publicadas.'));
   const entries=Object.entries(line.stations||{}).filter(([,st])=>st.days?.[day]).sort(([a],[b])=>stationName(a).localeCompare(stationName(b),'es'));
   for(const [code,st] of entries){
    const counts=st.days[day],row=el('div','coverage-station');
    row.append(el('span','',stationName(code)),el('span',counts.calls?'':'coverage-warning',counts.calls?counts.incoming+' lleg. · '+counts.outgoing+' sal.':'Sin llamadas'));
    details.append(row);
   }
   if(id===selection.line)details.open=true;
   root.append(details);
  }
 }
 const comparison=quality.comparison;
 const samples=Object.values(quality.lines).map(line=>line.comparison).filter(Boolean);
 if(comparison&&samples.length){
  const section=el('details','coverage-compare');section.append(el('summary','','Contraste de fuentes por trayecto muestreado'));
  section.append(el('p','subtle','Fecha comparada: '+(comparison.date||'sin fecha')+'. '+(comparison.external_fetch_attempted?'Muestreo externo ejecutado. ':'Muestreo externo pendiente. ')+'Muestras por línea y sentido, no control exhaustivo. Renfe, Generalitat y Trenalia pueden compartir el mismo origen.'));
  for(const line of samples){
   if(!E.LINES.has(line.line))continue;
   const box=el('div','comparison-line');box.append(el('strong','',line.line));
   const g=line.generalitat||{};
   const labels={reviewed_dated_cells:'cuadro fechado cotejado',reviewed_partial_template_not_date_reverified:'plantilla revisada, fecha no revalidada',no_reviewed_printed_cells:'sin celdas PDF revisadas',outside_validity:'fuera de vigencia',reference_error:'error de referencia',reviewed_current_fingerprint_cells:'celdas de PDF con huella actual revisada',reviewed_current_fingerprint_partial_cells:'subconjunto de PDF revisado',pdf_fingerprint_changed:'documento modificado, revisión pendiente',pdf_revision_pending_review:'documento pendiente de revisión',pdf_source_unavailable_or_unchecked:'documento no comprobable'};
   box.append(el('small','', 'Generalitat: '+(labels[g.status]||'no acreditado')+' · '+(g.full_row_matches??0)+' correspondencias de recorrido completo; '+(g.unmatched_reference_rows??0)+' sin correspondencia; '+(g.ambiguous_reference_rows??0)+' ambiguas.'+(g.historical_or_pending_rows?' '+g.historical_or_pending_rows+' filas históricas o pendientes excluidas del contraste actual.':'')));
   for(const probe of line.trenalia?.directions||[]){
    const c=probe.counts||{},label=stationName(probe.from)+' → '+stationName(probe.to);
    box.append(el('small','',label+': '+(probe.status==='not_run'?'muestreo externo pendiente':probe.status&&Object.keys(c).length===0?'sin comparación utilizable ('+probe.status+')':(c.exact_od_times??0)+' horarios exactos · '+(c.clock_discrepancy??0)+' diferencias de horas · '+(probe.gtfs_without_provider_match?.length??(Number.isFinite(probe.gtfs_without_provider_match)?probe.gtfs_without_provider_match:'—'))+' sin coincidencia')+'.'));
   }
   section.append(box);
  }
  root.append(section);
 }
}
async function loadRealtime(){
 const batch=catalog?.batch_id;
 if(!batch||catalog.reference_only)throw new Error('Catálogo sin lote verificado');
 if(rtCache?.batch===batch&&Date.now()-rtCache.loadedAt<5*60000){
  if(rtCache.error)throw rtCache.error;return rtCache.data;
 }
 try{
  const snapshot=await loadDataFile('realtime.json',null,7000,batch);
  if(snapshot?.schema!==1||snapshot.batch_id!==batch||catalog.batch_id!==batch||snapshot.fixture===true)throw new Error('Muestra de tiempo real de otro lote o no válida');
  rtCache={batch,loadedAt:Date.now(),data:snapshot};return snapshot;
 }catch(error){if(catalog?.batch_id===batch)rtCache={batch,loadedAt:Date.now(),error};throw error;}
}
function sourceJobs(station){return [
  {name:'Valfiguer · panel',detail:'Salidas del origen; 2 horas',url:`${CONFIG.val}/stations/${station}`},
  {name:'RadarDeTrenes · ADIF',detail:'Panel de la estación de origen',url:`${CONFIG.radar}/stations/${station}/board-renfe`},
  {name:'Renfe · posiciones',detail:'Red redistribuida por Valfiguer',url:`${CONFIG.val}/trains`},
  {name:'Renfe/ADIF · flota',detail:'Red redistribuida por RadarDeTrenes',url:`${CONFIG.radar}/fleet?type=commuter`},
  {name:'Renfe · cancelaciones',detail:'Redistribuidas por Valfiguer',url:`${CONFIG.val}/cancellations`},
  {name:'Renfe · avisos',detail:'Redistribuidos por Valfiguer',url:`${CONFIG.val}/alerts`},
  {name:'Estado de feeds',detail:'Antigüedad publicada por origen',url:`${CONFIG.val}/status`},
  {name:'RadarDeTrenes · avisos de estación',detail:'Incidencias vinculadas al origen',url:`${CONFIG.radar}/stations/${station}/alerts`},
  {name:'Renfe · muestra directa GTFS-RT',detail:'Muestra publicada en auditoría; solo operativa si conserva marcas temporales recientes',url:CONFIG.dataRoot+'realtime.json?ts='+Date.now()}
 ];}
function renderSourceSummary(res,jobs,mode,cat,timetable,rtQuality){const content=$('source-details');content.replaceChildren();
 const catalogRow=sourceRow('Horario Renfe GTFS','Cercanías / MD con línea Rodalies explícita',true,`${cat.stations.length} estaciones · ${cat.lines.filter(x=>Number(x.gtfs_trips_in_period)>0).length}/${cat.lines.length} líneas GTFS; horarios PDF complementarios`);content.append(catalogRow);
 if(cat.official_r2_pdf){const r2=cat.official_r2_pdf,counts=r2.reconciled_counts;
  const n=counts?Object.values(counts).reduce((a,b)=>a+b,0):Object.values(r2.counts_by_day||{}).reduce((a,b)=>a+(Number.isFinite(b)?b:0),0);
  content.append(sourceRow('Cuadro oficial R2 Nord / R2 Sud (PDF)','GTFS conciliado con cuadro oficial por estaciones y horas; no acredita circulación',n>0,
   n+' servicios con ramal contrastado · vigente hasta '+r2.valid_through));}
 if(cat.regional_official_pdf){for(const [line,count] of Object.entries(cat.regional_official_pdf.counts||{})){content.append(sourceRow('Cuadro oficial '+line+' (PDF)','Servicios impresos verificables; cobertura parcial sin datos operativos',true,String(count)+' servicios añadidos en el período'));}}
 if(cat.additional_official_pdf){for(const [line,count] of Object.entries(cat.additional_official_pdf.counts||{})){content.append(sourceRow('Horario oficial '+line+' (PDF)','Horas directamente observadas por estación; calendario teórico',true,String(count)+' servicios añadidos durante el período'));}}
 if(cat.official_rl3_pdf){content.append(sourceRow('Horarios oficiales RL3 (PDF)',
  'Nueve paradas por tren entre Cervera y Lleida; no confirma circulación',true,
  String(cat.official_rl3_pdf.count_by_day?.[madridDate()]??'')+' servicios teóricos para hoy'));}
 if(cat.official_r1_pdf){content.append(sourceRow('Cuadro oficial Rodalies R1 (PDF)',
 'Servicios por parada entre L’Hospitalet y Maçanet; no confirma circulación',true,
 String(cat.official_r1_pdf.count_by_day?.[madridDate()]??'')+' servicios adicionales para hoy'));}
 if(cat.official_r4_pdf){content.append(sourceRow('Cuadro oficial Rodalies R4 (PDF)',
 'Horarios por parada, laborables y fines de semana; no confirma circulación',true,
 String(cat.official_r4_pdf.supplement_count_by_day?.[madridDate()]??'')+' servicios adicionales en catálogo para hoy'));}
 if(timetable?.queried){
  content.append(sourceRow('Trenalia · contraste del horario','Comparación del origen, destino, fecha y hora; puede compartir datos Renfe',timetable.available,timetable.available?timetable.records+' candidatos en los días consultados':'Sin respuesta verificable; permanecen los horarios GTFS'));
  const tally=results.reduce((a,j)=>{const st=j.scheduleContrast?.status||'unavailable';a[st]=(a[st]||0)+1;return a;},{});
  content.append(sourceRow('Resultado de la comparación','Solo en los trayectos directos mostrados; no demuestra la identidad física del tren',!!(tally.matched_number||tally.matched_clock),`${(tally.matched_number||0)+(tally.matched_clock||0)} coincidencias · ${(tally.discrepant_times||0)+(tally.identity_conflict||0)+(tally.ambiguous||0)} discrepancias/ambigüedades · ${tally.alternative_only||0} alternativas`));
  if(timetable.summary?.unresolved_candidates)content.append(el('p','subtle',timetable.summary.unresolved_candidates+' candidatos ambiguos en los días consultados no se han contado como nuevos trenes confirmados. Revisa las diferencias señaladas.'));}
 if(mode!=='live'){content.append(el('p','subtle','Para fechas futuras se utilizan GTFS y, si están disponibles, horarios alternativos de Trenalia. No son observaciones de circulación.'));return;}
 res.forEach((r,i)=>{
 const ok=r.status==='fulfilled';const data=ok?r.value:null;const count=ok?E.rows(data).length:0;
 if(i===8){const feeds=Object.entries(rtQuality?.feeds||{});const fresh=feeds.filter(([,f])=>f.fresh).length;
  content.append(sourceRow(jobs[i].name,jobs[i].detail,fresh>0,ok?fresh+' de '+feeds.length+' feeds con evidencia de antigüedad válida':'Muestra directa no disponible'));
  for(const [name,f] of feeds)content.append(sourceRow('Renfe GTFS-RT · '+name,'Estado de la muestra del origen, no del trayecto',!!f.fresh,f.fresh?'Reciente ('+Math.round(f.age??0)+' s)':f.status==='unavailable'?'No accesible':Number.isFinite(f.age)?'Muestra antigua ('+Math.round(f.age/60)+' min)':'Sin antigüedad acreditable'));
  if(rtQuality)content.append(el('p','subtle','Muestra directa: '+(rtQuality.matched_positions??0)+' posiciones, '+(rtQuality.matched_departures??0)+' salidas y '+(rtQuality.matched_cancellations??0)+' cancelaciones vinculables al lote actual. No equivale al número de trenes del trayecto.'));
  return;}
 content.append(sourceRow(jobs[i].name,jobs[i].detail,ok,ok?`${count} registros`:`No accesible: ${String(r.reason?.message||'Error').slice(0,42)}`));
 });
 const stats=res[6]?.status==='fulfilled'?res[6].value:null;
 for(const f of (Array.isArray(stats?.feeds)?stats.feeds:[]).filter(x=>/renfe_cer_(positions|updates)|renfe.*alerts|renfe_ld_positions/i.test(x.id||''))){
 content.append(sourceRow(f.id,'Antigüedad del feed original',!!f.ok&&!f.stale,Number.isFinite(Number(f.data_age_s))?`${f.data_age_s} s`: 'Sin dato'));
 }
 content.append(el('p','subtle','Los recuentos de las APIs son generales; no equivalen a trenes de este trayecto. Distintos proveedores pueden redistribuir las mismas observaciones de Renfe.'));
}
function renderOfficialAudit(cat){
 const intro=$('catalog-audit-intro'),root=$('catalog-audit-lines');root.replaceChildren();
 const audit=cat.official_reference;
 if(!audit||!Array.isArray(audit.lines)){
  intro.textContent='Este catálogo todavía no incorpora el contraste con la Generalitat. Ejecuta la tarea V2.0.1 de GitHub Actions.';
  return;
 }
 const total=audit.lines.length,scheduled=cat.lines.filter(l=>l.present).length;
 const full=audit.lines.filter(l=>l.status==='controles_localizados').length;
 const partial=audit.lines.filter(l=>l.status==='pendiente_contraste').length;
 intro.textContent=`${total} líneas en la referencia de la Generalitat · ${scheduled} con horarios estructurados GTFS/PDF (cobertura parcial) · ${full} con puntos de control localizados · ${partial} pendientes de contraste. La comparación no certifica todas las estaciones.`;
 for(const l of audit.lines){
  const row=el('div','catalog-line-row'),left=el('div','catalog-line-name'),right=el('div','catalog-line-status');
  const a=el('a','',l.id);a.href=l.url;a.target='_blank';a.rel='noopener noreferrer';left.append(a);
  left.append(el('small','',l.corridor));
  if(l.timetable_pdf){const expired=l.timetable_effective_through&&madridDate()>l.timetable_effective_through;const pdf=el('a','',expired?'Consultar horarios oficiales actuales':'Cuadro horario oficial (PDF)');pdf.href=expired?safeOfficialUrl(null):safeOfficialUrl(l.timetable_pdf);pdf.target='_blank';pdf.rel='noopener noreferrer';left.append(pdf);}
  if(l.timetable_pdf_weekend){const pdf=el('a','','Cuadro vigente fines de semana y festivos');pdf.href=l.timetable_pdf_weekend;pdf.target='_blank';pdf.rel='noopener noreferrer';left.append(pdf);}
  if(l.timetable_note)left.append(el('small','','Aviso de vigencia: '+l.timetable_note));
  if(l.service_alteration_url){const link=el('a','','Modificaciones oficiales del servicio');link.href=l.service_alteration_url;link.target='_blank';link.rel='noopener noreferrer';left.append(link);}
  const networkCount=cat.network_reference?.line_station_counts?.[l.id];
  const inventory=Number.isInteger(networkCount)?networkCount+' estaciones del inventario · ':'';
  const entry=cat.lines.find(x=>x.id===l.id);
  let state=inventory+'sin horarios estructurados oficiales',type='warn';
  if(entry?.present&&l.status==='sin_horarios_publicados'){
   state=inventory+`${entry.scheduled_trips_in_period} instancias PDF programadas en el período; sin GTFS, cobertura parcial`;
  }
  if(l.status==='controles_localizados'){state=inventory+`${l.gtfs_station_count} estaciones con horarios estructurados · controles principales localizados`;type='good';}
  else if(l.status==='pendiente_contraste'){state=inventory+`${l.gtfs_station_count} estaciones con horarios estructurados · ${l.not_found_in_gtfs.length} puntos sin cotejar`;type='warn';}
  right.append(el('span',type,state));
  if(cat.mode_schema===1&&entry)right.append(el('small','', 'Tren: '+(entry.rail_trips_in_period??0)+' · bus: '+(entry.bus_trips_in_period??0)+' · no confirmado: '+(entry.unknown_mode_trips_in_period??0)+' (período)'));
  if(l.not_found_in_gtfs?.length && l.status==='pendiente_contraste'){
   right.append(el('small','','Sin cotejar: '+l.not_found_in_gtfs.join(', ')));
  }
  const suggested=l.unverified_name_suggestions||{};for(const [name,sug] of Object.entries(suggested)) { if(sug.length)right.append(el('small','',`Posible alias de «${name}» (NO validado): ${sug.map(v=>v.name+' ['+v.id+']').join(' / ')}`)); }
  row.append(left,right);root.append(row);
 }
}
function sourceRow(title,description,ok,value){const r=el('div','source-row'),l=el('div');l.append(el('strong','',title),el('small','',description));r.append(l,el('span',ok?'good':'bad',value));return r;}
function renderAlerts(list,live){const elmt=$('alerts');elmt.replaceChildren();if(!live){elmt.append(el('p','subtle','Para esa fecha todavía no hay avisos futuros contrastados. Consulta el estado del servicio el mismo día.'));return;}
 if(!list.length){elmt.append(el('p','subtle','No se han recuperado avisos específicos. Esto no garantiza que el servicio funcione normalmente.'));return;}
 for(const obj of list){const x=el('div','alert',obj.text);if(obj.lines.length)x.append(el('div','subtle','Líneas: '+obj.lines.join(', ')));if(obj.source)x.append(el('div','subtle','Fuente: '+obj.source));elmt.append(x);}}
function eligibleTrips(dayTrains){return dayTrains.filter(t=>E.LINES.has(t.l)&&E.eligibleLine(t.l,selection.line)&&Array.isArray(t.s)&&t.s.length>=2).map(t=>({...t,mode:E.serviceMode(t),r2_branch_unconfirmed:t.l==='R2'&&(selection.line==='R2N'||selection.line==='R2S'),day:t.day||''}));}
function buildWindow(dayTrains,range){const good=eligibleTrips(dayTrains);
 const direct=E.direct(good,selection.from,selection.to,range.start,range.end);
 const trans=selection.line==='ALL'?E.transfers(good,selection.from,selection.to,range.start,range.end,32,leg=>E.suspendedR7Leg(leg)||E.cancelledChristmasLeg(leg)):[];
 const keys=new Set(direct.map(x=>x.key));return [...direct,...trans.filter(x=>!keys.has(x.key))].sort((a,b)=>a.depart-b.depart||a.arrive-b.arrive);
}
function timeFor(t){return fmtTime(t);}
function duration(start,end){const min=Math.round((end-start)/60);return min>=60?`${Math.floor(min/60)} h ${String(min%60).padStart(2,'0')} min`:`${min} min`;}
function stateName(st){return {scheduled:'Solo horario',estimated:'Hora estimada',live:'Posición reciente',cancelled:'Cancelado',conflict:'Datos contradictorios',transfer:'1 transbordo','at-risk':'Conexión en riesgo'}[st]||'Sin verificar';}
function displayEvidenceState(j){return j.state==='scheduled'&&j.estimated!==null?'estimated':j.state;}
function stationName(id){return stationMap.get(id)?.name||id;}
function transportName(t){return E.serviceMode(t)==='rail'?'Tren':E.serviceMode(t)==='bus'?'Autobús sustitutorio':'Modo no confirmado';}
function transportNumber(t){
 return transportName(t)+(t.n?' '+t.n:' · servicio sin número publicado');
}
function renderResultList(){const root=$('results');root.replaceChildren();for(const j of results.slice(0,visible)){
 const evidenceState=displayEvidenceState(j);
 const mode=E.journeyMode(j);const panel=el('article','train-card '+evidenceState+' mode-'+mode),top=el('div','train-top'),time=el('div'),right=el('span','train-status '+evidenceState,stateName(evidenceState));
 const selected=(j.cancelled||j.conflict)?j.depart:(j.estimated??j.depart);
 const hasEstimate=j.estimated!==null&&!j.cancelled&&!j.conflict;
 time.append(el('div','train-time',timeFor(selected)),el('div','train-time-label',hasEstimate?'Salida prevista · horario '+timeFor(j.depart):'Salida programada'));
 if(hasEstimate&&Math.abs(j.estimated-j.depart)>=30){const delta=Math.round((j.estimated-j.depart)/60);time.append(el('div','train-delta',delta>=0?'Retraso estimado: +'+delta+' min':'Adelanto estimado: '+Math.abs(delta)+' min'));}
 time.append(el('div','train-end','Llegada programada '+timeFor(j.arrive)+' · Duración programada '+duration(j.depart,j.arrive)));top.append(time,right);panel.append(top);
 if(j.kind==='direct'){
  const leg=j.legs[0],lineRow=el('div','train-line'),tag=el('span','line-pill '+(/^(R1[34567]|R11)/.test(leg.t.l)?'regional':''),leg.t.l+(leg.t.r2_branch_unconfirmed?' · ramal sin confirmar':''));lineRow.append(tag,document.createTextNode(transportNumber(leg.t)+' · '+stationName(leg.to)));panel.append(lineRow);
  panel.append(el('div','train-subline','Origen: '+stationName(leg.from)+' · destino: '+stationName(leg.to)));
 }else{
  panel.append(el('div','train-line','Conexión programada en '+stationName(j.transferAt)));
  const legs=el('div','trip-legs');for(const l of j.legs){const d=el('div','leg');d.append(el('span','small-line',l.t.l+' · '+transportName(l.t)),el('span','',timeFor(l.depart)+' '+stationName(l.from)+' → '+timeFor(l.arrive)+' '+stationName(l.to)));legs.append(d);}panel.append(legs);
 }
 const r3Conflict=j.legs.some(E.r3TemporaryBusConflict);
 const schedule=R.scheduleEvidence(j);
 const ribbon=el('div','evidence-ribbon');
 ribbon.append(el('span','evidence-tag '+(schedule.problem||r3Conflict?'warn':['matched_number','matched_clock'].includes(schedule.status)?'confirmed':'neutral'),r3Conflict?'Fuentes oficiales contradictorias':schedule.label));
 if(schedule.proofCount)ribbon.append(el('span','evidence-tag '+(schedule.officialProof?'confirmed':'neutral'),schedule.officialProof?'Cuadro oficial cotejado':schedule.proofCount+' tramo(s) con PDF cotejado'));
 panel.append(ribbon);
 const proof=el('div','train-evidence');const alternative=j.legs.some(l=>l.t.src==='trenalia-schedule-only');
 const officialPdf=j.legs.some(l=>l.t.src==='official-r4-pdf');
 const officialR1=j.legs.some(l=>l.t.src==='official-r1-pdf');
 const officialRL3=j.legs.some(l=>l.t.src==='official-rl3-pdf');
 const officialExtra=j.legs.some(l=>l.t.src==='official-supplement-pdf');
 const officialRegional=j.legs.some(l=>l.t.src==='official-regional-pdf');
 const officialR2=j.legs.some(l=>l.t.src==='official-r2-pdf'||l.t.r2_branch_source);
 let notes=[officialR2?'Origen: Renfe GTFS reconciliado con cuadro oficial R2 Nord / R2 Sud (22/12/2026–06/01/2027) por recorrido completo y tiempos publicados. Se mantienen ID, número y horarios GTFS; no confirma circulación.':
  officialRegional?'Origen: cuadro oficial de Rodalies regionales. Únicamente horarios y paradas verificadas; los trayectos parciales no incluyen transbordos a autobús ni suponen circulación confirmada.':
   officialExtra?'Origen: cuadro oficial Rodalies 2026 con horas impresas por parada. Horario programado; no confirma circulación, incidencias ni festivos especiales.':
   officialRL3?'Origen: cuadro horario oficial RL3/RL4 de Rodalies (06/07/2026); tiempos impresos por estación, sin confirmar circulación real.':
   officialR1?'Origen: cuadro horario oficial R1 (PDF de Rodalies), 27 estaciones de L’Hospitalet a Maçanet. Solo horario programado sin ETA verificable.':
   officialPdf?'Origen: cuadro horario oficial R4 (PDF de Rodalies). Solo horario programado hasta que una fuente confirme una estimación para este servicio.':
   alternative?'Origen: Trenalia (horarios Renfe). Solo horario orientativo, sin número de tren ni horas de paradas intermedias confirmadas.':'Origen: Renfe GTFS oficial'];
 if(r3Conflict)notes.push('ATENCIÓN R3: el aviso oficial anuncia solo trenes en este tramo y franja del 1 al 3 de enero. El autobús figura en el horario; su disponibilidad no está confirmada. Comprueba con Rodalies antes de viajar');
 const p=j.scheduleContrast||{};
 if(p.status==='matched_number')notes.push('Trenalia coincide por número de servicio, origen, destino, fecha y horas (tolerancia máxima de 60 s); no es una fuente de circulación independiente');
 if(p.status==='matched_clock')notes.push('Trenalia coincide en origen, destino y horas, pero no acredita identidad del tren');
 if(p.status==='discrepant_times')notes.push('ATENCIÓN: Trenalia publica '+timeFor(p.candidate_depart)+' → '+timeFor(p.candidate_arrive)+' para el mismo número. Se conserva el horario oficial sin convertir la discrepancia en retraso');
 if(p.status==='identity_conflict')notes.push('ATENCIÓN: Trenalia muestra otro número ('+p.candidate_number+') con horas coincidentes; posible duplicado o segundo servicio no confirmado. Se conserva el registro oficial');
 if(p.status==='ambiguous')notes.push('Coincidencia ambigua: no se atribuye la alternativa a un tren concreto ni se cuenta como segundo tren confirmado');
 if(p.status==='alternative_only')notes.push('Sin coincidencia única en el horario publicado: candidato de Trenalia. Número y modo no acreditados');
 if(p.status==='no_matching_sample')notes.push('Sin coincidencia adicional en la respuesta recibida; no significa cancelación');
 if(p.status==='partial_sample')notes.push('Respuesta alternativa parcial: no determina la ausencia de servicios');
 if(p.status==='unavailable')notes.push('Contraste de horarios alternativo no disponible para esta fecha');
 if(p.status==='not_compared')notes.push('No se ha cotejado todo este recorrido con otro horario; consulta cada tramo');
 if(officialR2&&$('trip-date').value==='2026-11-17')notes.push('17/11: jornada de huelga anunciada. Este cuadro teórico NO acredita servicios mínimos ni circulación efectiva.');
 for(const l of j.legs){if(l.t.r2_branch_unconfirmed)notes.push('R2 genérica · ramal Norte/Sur sin confirmar; compatible con las estaciones seleccionadas, no es un servicio de rama certificado');if(l.t.r2_branch_source)notes.push((l.t.r2_branch_source.sha256?'Ramal contrastado con fila ':'Ramal asignado mediante referencia anterior, vigencia no acreditada: fila ')+l.t.r2_branch_source.row+'; fecha '+l.t.r2_branch_source.valid_on);if(E.serviceMode(l.t)==='bus')notes.push('Autobús alternativo; consulta punto de recogida oficial, no el andén');if(E.serviceMode(l.t)==='unknown')notes.push('Modo no confirmado; consultar operador');if(l.t.scope)notes.push('Ámbito documentado: '+l.t.scope);if(l.t.rl4_fragment_proof)notes.push('RL4: tramo Manresa–Rajadell recuperado de GTFS del mismo día y número, unido mediante coincidencia con una referencia PDF histórica. No acredita vigencia del PDF ni circulación');const historical=l.t.historical_pdf_matches||l.t.official_pdf_matches;if(historical?.length)notes.push('Coincidencia con plantilla PDF histórica; vigencia para esta fecha no acreditada. Número impreso alternativo '+historical.map(x=>x.printed_number).join(', '));if(l.proof.length)notes.push(l.proof.join('; '));if(l.platform)notes.push('Vía publicada: '+l.platform);}
 for(const l of j.legs){
  const operational=l.operational;
  if(operational){const channels=new Set([...(operational.board_sources||[]),...(operational.position_sources||[]),...(operational.cancellation_sources||[])]);
   if(channels.size)notes.push('Canales operativos vinculados: '+[...channels].join(', ')+'; pueden compartir origen de datos, no son confirmaciones independientes');
  }
 }
 if(j.kind==='transfer')notes.push(j.connectionRisk?'ATENCIÓN: conexión en riesgo por retraso observado del primer tren; llegada no estimada':'Conexión teórica con margen programado; llegada y enlace no confirmados');
 if(catalog&&Date.now()-Date.parse(catalog.generated_at||'')>48*3600000)notes.push('Catálogo GTFS antiguo: comprobar el horario vigente en Renfe');
 // Dynamic nodes instead of innerHTML from external providers (XSS-safe).
 proof.append(el('b','', 'Evidencias: '),document.createTextNode(notes.join(' · ')));if(alternative){const attribution=el('a','','Trenalia · datos de Renfe');attribution.href='https://trenalia.org/api';attribution.target='_blank';attribution.rel='noopener noreferrer';proof.append(document.createTextNode(' · '),attribution);}
 if(officialPdf){const ref=el('a','','Cuadro oficial R4');ref.href=safeOfficialUrl(catalog?.official_r4_pdf?.source||'https://rodalies.gencat.cat/web/.content/02_Horaris/horaris/R4.pdf');ref.target='_blank';ref.rel='noopener noreferrer';proof.append(document.createTextNode(' · '),ref);}
 if(officialRL3){const ref=el('a','','Cuadro oficial RL3/RL4');ref.href=safeOfficialUrl(catalog?.official_rl3_pdf?.source||'https://rodalies.gencat.cat/web/.content/02_Horaris/horaris/RL3RL4.pdf');ref.target='_blank';ref.rel='noopener noreferrer';proof.append(document.createTextNode(' · '),ref);}
 if(officialR2){const ref=el('a','','Cuadro oficial R2 Nord / R2 Sud');ref.href=safeOfficialUrl(catalog?.official_r2_pdf?.source||'https://rodalies.gencat.cat/es/horaris/tots-els-horaris/');ref.target='_blank';ref.rel='noopener noreferrer';proof.append(document.createTextNode(' · '),ref);}
 if(officialRegional){for(const line of [...new Set(j.legs.filter(l=>l.t.src==='official-regional-pdf').map(l=>l.t.l))]){const url=j.legs.find(l=>l.t.l===line&&l.t.source_url)?.t.source_url||catalog?.regional_official_pdf?.sources?.[line];if(url){const ref=el('a','','Cuadro oficial '+line);ref.href=safeOfficialUrl(url);ref.target='_blank';ref.rel='noopener noreferrer';proof.append(document.createTextNode(' · '),ref);}}}
 if(officialExtra){for(const line of [...new Set(j.legs.filter(l=>l.t.src==='official-supplement-pdf').map(l=>l.t.l))]){const url=catalog?.additional_official_pdf?.sources?.[line];if(url){const ref=el('a','','Cuadro oficial '+line);ref.href=safeOfficialUrl(url);ref.target='_blank';ref.rel='noopener noreferrer';proof.append(document.createTextNode(' · '),ref);}}}
 if(officialR1){const ref=el('a','','Cuadro oficial R1');ref.href=safeOfficialUrl(j.legs.find(l=>l.t.src==='official-r1-pdf'&&l.t.source_url)?.t.source_url||catalog?.official_r1_pdf?.source||'https://rodalies.gencat.cat/web/.content/02_Horaris/horaris/R1.pdf');ref.target='_blank';ref.rel='noopener noreferrer';proof.append(document.createTextNode(' · '),ref);}
 panel.append(proof);root.append(panel);
 }
 $('load-more').hidden=results.length<=visible;
 $('load-more').textContent=`Mostrar más (${Math.max(0,results.length-visible)} restantes)`;
}
function safeOfficialUrl(value){try{const u=new URL(value);if(u.protocol==='https:'&&u.hostname==='rodalies.gencat.cat'&&!u.username&&!u.password)return u.href;}catch{}return 'https://rodalies.gencat.cat/es/horaris/tots-els-horaris/';}
function gtfsCoverageGaps(range){
 const dates=[range.day,...(range.extra?[datePlus(range.day,1)]:[])];
 const lines=selection.line==='ALL'?[...E.LINES]:[selection.line];
 const quality=catalog?.source_quality?.by_line;
 return dates.flatMap(day=>lines.filter(line=>{const r2=catalog?.official_r2_pdf?.counts_by_day?.[day];
    if((line==='R2N'||line==='R2S')&&r2&&typeof r2==='object'&&r2[line]>0)return !!r2.unmatched_or_ambiguous;
    const q=quality?.[line]?.by_date?.[day];return q?.active_trip_ids===0||q?.at_least_two_usable_stops===0||(!!quality&&Object.keys(quality).length>0&&!q);}).map(line=>({day,line})));
}
function showCastelldefelsNotice(show){
 const notice=$('castelldefels-notice');
 notice.hidden=!show;
}
function updateSummary(range,scheduleCount,live){const direct=results.filter(x=>x.kind==='direct').length,transfer=results.filter(x=>x.kind==='transfer').length,cancel=results.filter(x=>x.cancelled).length,pos=results.filter(x=>x.live).length;
 $('results-title').textContent=(selection.line==='ALL'?'Red Rodalies':selection.line)+' · '+stationName(selection.from)+' → '+stationName(selection.to);
 $('results-subtitle').textContent=range.day+' · '+range.from+'–'+range.to+(range.extra?' (hasta mañana)':'');
 $('results-total').textContent=results.length+' '+(results.length===1?'opción':'opciones');
 const etaCount=results.filter(x=>x.estimated!==null&&!x.cancelled&&!x.conflict).length;
 const st=$('status');if(!results.length){st.className='notice warn';
  const outsidePublishedR1=selection.line==='R1'&&catalog?.official_r1_pdf?.exclusions?.length&&
   [selection.from,selection.to].some(code=>catalog.official_r1_pdf.exclusions.includes(stationName(code)));
  if(selection.line==='R7'&&!$('r7-suspension-notice').hidden){
   st.textContent='Servicio ferroviario suspendido. Consulta arriba las restricciones del autobús sustitutorio.';
  }else{
  st.textContent=outsidePublishedR1?
   'La estación seleccionada no figura en el cuadro horario R1 actualmente publicado, que cubre L’Hospitalet–Maçanet. No se pueden mostrar trenes sin horarios verificados; consulta las modificaciones del servicio.':
   scheduleCount?'No se han encontrado servicios directos ni conexiones de un transbordo en esta franja. No implica que el servicio esté suspendido.':'No hay servicios GTFS verificables para esta combinación de estaciones, línea y fecha. El inventario no garantiza circulación.';
  const ref=catalog?.official_reference?.lines?.find(l=>l.id===selection.line);
  const refPdf=ref?.timetable_effective_through&&range.day>ref.timetable_effective_through?null:ref?.timetable_pdf;
  const a=el('a','','Consultar cuadro horario oficial de '+selection.line);a.href=safeOfficialUrl(refPdf);a.target='_blank';a.rel='noopener noreferrer';st.append(document.createTextNode(' · '),a);}}
 else{st.className='notice '+(cancel?'warn':pos?'good':'neutral');
  const modes={rail:0,bus:0,unknown:0,mixed:0};for(const j of results)modes[E.journeyMode(j)]++;
  st.textContent=direct+' directos · '+transfer+' con un transbordo · '+modes.rail+' ferroviarios · '+modes.bus+' autobús · '+modes.mixed+' mixtos · '+modes.unknown+' modo no confirmado · '+etaCount+' con hora estimada · '+pos+' con posición reciente · '+cancel+' cancelados. Sin observación válida se mantiene el horario programado.';}
 const gaps=gtfsCoverageGaps(range);
 if(gaps.length){st.className='notice warn';st.append(document.createTextNode(' · COBERTURA GTFS INCOMPLETA: '+gaps.map(g=>g.line+' '+g.day).join(', ')+'. Los horarios alternativos pueden ser parciales. No implica suspensión ni cancelación. Consulta el horario oficial.'));}
 if(range.day==='2026-12-31'||range.day==='2027-01-01'||(range.extra&&datePlus(range.day,1)==='2027-01-01')){
  st.className='notice warn';const holidayLink=el('a','','Consultar aviso oficial de Navidad');holidayLink.href='https://rodalies.gencat.cat/ca/detalls/article/12_17_Reduccio_Nadal';holidayLink.target='_blank';holidayLink.rel='noopener noreferrer';st.append(document.createTextNode(' · Horario base previsto; Rodalies anuncia cambios en los últimos trenes del 31 y los primeros del 1 de enero que requieren consulta por fecha. '),holidayLink);
 }
 if(results.length){
  const s=results.map(R.scheduleEvidence),matches=s.filter(x=>['matched_number','matched_clock'].includes(x.status)).length,issues=s.filter(x=>x.problem).length;
  st.append(document.createTextNode(' · Contraste de horarios: '+matches+' coincidencias; '+issues+' discrepancias o ambigüedades. No acredita circulación.'));
  if(issues)st.className='notice warn';
  const r3Issues=results.filter(j=>j.legs.some(E.r3TemporaryBusConflict)).length;
  if(r3Issues){st.className='notice warn';st.append(document.createTextNode(' · '+r3Issues+' opción(es) con contradicción entre horario y aviso oficial R3.'));}
 }
 const age=Date.now()-Date.parse(catalog?.generated_at||'');
 $('updated').textContent=`Consulta ${fmtTime(Date.now()/1000)} · Datos operativos: ${live?'consultados en este momento':'solo horarios programados para fecha futura'}. ${Number.isFinite(age)&&age>48*3600000?'ATENCIÓN: GTFS sin regenerar desde hace más de 48 horas. ':''}Esta aplicación es orientativa.`;
}
async function search(){if(!catalog){showToast('El catálogo todavía no está disponible');return;}
 let range;try{range=validateRange();}catch(err){const st=$('status');st.className='notice bad';st.textContent=err.message;showToast(err.message);return;}
 const closureNotice=E.castelldefelsNotice(selection.line,selection.from,selection.to,range.start,range.end);
 showCastelldefelsNotice(closureNotice);
 const r7Notice=E.r7SuspensionNotice(selection.line,selection.from,selection.to,range.end);
 $('r7-suspension-notice').hidden=!r7Notice;
 $('r3-temporary-notice').hidden=true;
 const id=++requestId;controller?.abort();controller=new AbortController();const signal=controller.signal;markBusy(true);setHealth('pending','Consultando');$('status').className='notice neutral';$('status').textContent='Buscando recorridos en el horario oficial…';$('results-total').textContent='…';
 try{
  // The source accepts GTFS times up to 47:59. A late previous-service-day
  // train can depart after 06:00. Always include the preceding service day.
  const days=[datePlus(range.day,-1),range.day];
  if(range.extra)days.push(datePlus(range.day,1));
  // A valid first service day has no preceding publication file.
  const availableDays=days.filter(d=>d>=datePlus(catalog.coverage_start,-1)&&d<=catalog.coverage_end);
  // Start independent sources in parallel: a slow optional timetable endpoint
  // must not add its timeout on top of the GTFS and operational requests.
  // The Trenalia timetable endpoint also supports multi-line corridors.
  // In ALL mode retain the explicit commercial line of every validated row,
  // rather than silently hiding scheduled trains not present in Renfe GTFS.
  const canSupplement=!!selection.line&&
    /^\d{5}$/.test(selection.from)&&/^\d{5}$/.test(selection.to);
  const comparisonDays=[range.day,...(range.extra?[datePlus(range.day,1)]:[])];
  const comparisonWindow={start:madridEpoch(range.day,'00:00'),end:madridEpoch(datePlus(comparisonDays.at(-1),1),'00:00')};
  const supplementalTask=canSupplement?Promise.all(comparisonDays.map(day=>{
   const query=new URLSearchParams({from:selection.from,to:selection.to,date:day,limit:'400'});
   return loadJson('https://trenalia.org/api/v1/timetable?'+query,signal,CONFIG.timeoutMs).then(payload=>({day,payload}),error=>({day,error}));
  })):Promise.resolve([]);
  const qualityTask=loadQuality();
  const today=madridDate(),live=range.day===today&&/^\d{5}$/.test(selection.from);
  const jobs=live?sourceJobs(selection.from):[];
  const operationalTask=live?Promise.allSettled(jobs.map((j,i)=>i===8?loadRealtime():loadJson(j.url,signal))):Promise.resolve([]);
  const daily=await Promise.all(availableDays.map(d=>dayData(d,signal)));
  if(signal.aborted||id!==requestId)return;
  const trips=daily.flatMap(x=>x.trains.map(t=>({...t,mode:E.serviceMode(t),day:x.day})));
  const requested=buildWindow(trips,range);
  // Contrast the complete civil day(s) to avoid mistaking a time disagreement
  // just outside the requested window for a second train. Only then filter.
  const officialDirect=E.direct(eligibleTrips(trips),selection.from,selection.to,comparisonWindow.start,comparisonWindow.end);
  const candidates=await supplementalTask;
  if(signal.aborted||id!==requestId)return;
  const sourceByDay={};let fallback=[];
  for(const {day,payload,error} of candidates){
   const ctx={day,from:selection.from,to:selection.to,line:selection.line,...comparisonWindow};
   const checked=error?{status:'unavailable',partial:true,candidates:[]}:R.normalizeCandidates(payload,ctx,E.normalizeTrenaliaTimetable,E.direct);
   sourceByDay[day]={status:checked.status,partial:checked.partial};
   fallback.push(...checked.candidates);
  }
  const fallbackAvailable=Object.values(sourceByDay).some(x=>x.status==='available');
  const contrast=R.contrastJourneys([...officialDirect,...requested.filter(j=>j.kind==='transfer')],fallback,sourceByDay);
  let scheduled=contrast.journeys.filter(j=>j.depart>=range.start&&j.depart<range.end);
  // Check every rail leg after merging both timetable sources.
  const beforeR7=scheduled.length;
  scheduled=scheduled.filter(j=>!j.legs.some(E.suspendedR7Leg));
  $('r7-suspension-notice').hidden=!(r7Notice||scheduled.length!==beforeR7);
  // Recheck after merging the independent timetable fallback.
  scheduled=scheduled.filter(j=>!j.legs.some(E.cancelledChristmasLeg));
  const unfiltered=scheduled.length;
  scheduled=scheduled.filter(j=>!j.legs.some(E.crossesCastelldefelsClosure));
  showCastelldefelsNotice(closureNotice||scheduled.length!==unfiltered);
  if(!scheduled.length&&daily.every(x=>x.trains.length===0))showToast('Sin horarios oficiales para esa fecha');
  $('status').textContent=`${scheduled.length} opciones programadas. Contrastando datos…`;
  // Do not send reference-only IDs to providers as verified ADIF station codes.
  const res=await operationalTask;
  if(signal.aborted||id!==requestId)return;
  const now=Math.floor(Date.now()/1000);
  const data=i=>res[i]?.status==='fulfilled'?res[i].value:null;
  const rt=live&&typeof E.normalizeRenfeRealtime==='function'?E.normalizeRenfeRealtime(data(8),trips,now):{board:[],positions:[],cancellations:[],alerts:[],quality:null};
  const board=live?[...E.normalizeBoard(data(0),'Valfiguer',now,selection.from).map(x=>({...x,boardStop:selection.from})),...E.normalizeBoard(data(1),'ADIF/RadarDeTrenes',now,selection.from).map(x=>({...x,boardStop:selection.from})),...rt.board]:[];
  const positions=live?[...E.normalizePositions(data(2),'Renfe/Valfiguer',now),...E.normalizePositions(data(3),'Renfe/ADIF',now),...rt.positions]:[];
  const cancellations=live?[...E.normalizeCancels(data(4),now,data(6),trips),...rt.cancellations]:[];
  // Match board destination text to one validated ADIF code. Ambiguous or
  // missing stations never establish direction for an anonymous PDF journey.
  const stationNames=new Map();
  for(const station of catalog.stations){
   if(!/^\d{5}$/.test(station.id))continue;
   for(const name of [station.name,station.gtfs_name,...(station.aliases||[])]){
    if(!name)continue;
    const key=E.norm(name);
    if(!key)continue;
    if(!stationNames.has(key))stationNames.set(key,station.id);
    else if(stationNames.get(key)!==station.id)stationNames.set(key,'');
   }
  }
  const scoped=E.scopeOperationalEvidence(board,positions,cancellations,trips,now);
  const correlatedBoard=E.correlateTimetableBoards(scheduled,scoped.board,trips,stationNames);
  results=scheduled.map(j=>E.enrichJourney(j,correlatedBoard,scoped.positions,scoped.cancellations,now));visible=12;latestSearch={range};
  const r3Notice=results.some(j=>j.legs.some(E.r3TemporaryBusConflict));
  $('r3-temporary-notice').hidden=!r3Notice;
  renderResultList();updateSummary(range,trips.length+fallback.length,live);
  const lines=selection.line==='ALL'?new Set(E.LINES):new Set([selection.line]);
  if(selection.line==='R2N'||selection.line==='R2S')lines.add('R2');
  // An incident can explain why no trips were found; do not use results to filter it.
  const alerts=live?[...E.alertsForLines(data(5),lines,false,now).map(a=>({...a,source:'Valfiguer'})),
    ...E.alertsForLines(data(7),lines,true,now,selection.from).map(a=>({...a,source:'RadarDeTrenes'})),...rt.alerts.filter(a=>a.lines?.some(line=>lines.has(line)))]:[];
  const uniqueAlerts=new Map();for(const a of alerts){const key=E.norm(a.text);if(!uniqueAlerts.has(key))uniqueAlerts.set(key,a);}
  renderAlerts([...uniqueAlerts.values()],live);
  renderSourceSummary(res,jobs,live?'live':'future',catalog,{queried:canSupplement,available:fallbackAvailable,records:fallback.length,summary:contrast.summary},rt.quality);
  // The quality report belongs to the same GTFS batch and is optional:
  // slow or unavailable report cannot block travel results.
  void qualityTask.then(q=>{if(id===requestId&&!signal.aborted)renderQuality(q,range);});
  const currentJobs=res.slice(0,8);const failures=currentJobs.filter(x=>x.status==='rejected').length;
  const operationalLinked=results.some(j=>j.estimated!==null&&!j.conflict&&!j.cancelled);
  const alternativesShown=results.some(j=>j.scheduleContrast?.status==='alternative_only');
  const failedAllLive=live&&currentJobs.length>0&&currentJobs.every(x=>x.status==='rejected')&&!(rt.board.length||rt.positions.length||rt.cancellations.length);
  setHealth(failedAllLive?'partial':operationalLinked?'good':alternativesShown?'partial':!live?'good':failures?'partial':'partial',
    failedAllLive?'Sin datos actuales':operationalLinked?'Estimación disponible':alternativesShown?'Horario orientativo':!live?'Horario programado':failures?'Datos parciales':'Sin ETA vinculada');
  if(gtfsCoverageGaps(range).length)setHealth('partial','Cobertura GTFS incompleta');
  if(r3Notice)setHealth('partial','Fuentes contradictorias');
  $('search-feedback').textContent='';
 }catch(err){if(!signal.aborted&&id===requestId){const st=$('status');st.className='notice bad';st.textContent='No se ha podido consultar el horario: '+err.message;setHealth('bad','Sin horario');}}
 finally{if(id===requestId)markBusy(false);}
}
async function refreshRuntime(){
 if(document.hidden||isBusy||!catalog)return;
 const today=madridDate();
 // Rolling quick windows must advance while the app stays open.
 if(quickValue!==null){const next=Math.ceil((Date.now()+180000)/300000)*300000;
  if($('trip-date').value!==madridDate(next)||$('from-time').value!==timeInput(next))selectQuick(quickValue);
 }
 if(lastLocalDay!==today){
  const old=lastLocalDay;lastLocalDay=today;
  $('trip-date').min=today;$('trip-date').max=datePlus(today,CONFIG.nearDays-1);
  if($('trip-date').value<today){selectQuick(quickValue||2);}
  else if(old){invalidateResults();}
 }
 if(Date.now()-lastCatalogCheck>=5*60000){
  lastCatalogCheck=Date.now();
  try{
   const candidate=await loadCatalog(null);
   if(candidate.reference_only&&!catalog.reference_only){
    setHealth('partial','Sin revalidación de datos');
    $('catalog-message').textContent='No ha sido posible comprobar la última versión del GTFS. Se conserva el catálogo anterior, que podría estar desactualizado.';
   }else if(candidate.generated_at!==catalog.generated_at||candidate.batch_id!==catalog.batch_id){
    const previous={...selection};catalog=candidate;
    stationMap=new Map(candidate.stations.map(s=>[s.id,s]));loadedDay.clear();qualityCache=null;qualityPromise=null;qualityRequestBatch=null;rtCache=null;
    renderLineOptions();renderOfficialAudit(candidate);
    $('network-tag').textContent=candidate.reference_only?`Referencia: ${candidate.stations.length} puntos`:
      `${candidate.lines.length} líneas · ${candidate.stations.length} estaciones`;
    if(stationMap.has(previous.from)&&stationMap.has(previous.to))applyPair(previous.from,previous.to);
    else applyLine(candidate.lines.find(x=>x.present)?.id||'R4');
    showToast('Catálogo ferroviario actualizado');
   }
  }catch{setHealth('partial','Sin revalidación de datos');}
 }
 if(catalog&&!catalog.reference_only&&selection.from&&selection.to)void search();
}
async function init(){const d=madridDate();lastLocalDay=d;lastCatalogCheck=Date.now();$('trip-date').value=d;$('trip-date').min=d;$('trip-date').max=datePlus(d,CONFIG.nearDays-1);
 for(const b of document.querySelectorAll('[data-hours]'))b.addEventListener('click',()=>selectQuick(Number(b.dataset.hours)));
 for(const id of ['trip-date','from-time','to-time'])$(id).addEventListener('change',manualChanged);
 $('search').addEventListener('click',()=>void search());$('refresh').addEventListener('click',()=>void search());
 $('load-more').addEventListener('click',()=>{visible+=12;renderResultList();});
 $('swap').addEventListener('click',()=>{if(stationMap.has(selection.from)&&stationMap.has(selection.to))applyPair(selection.to,selection.from,true);else showToast('Elige dos estaciones primero');});
 $('fav-ida').addEventListener('click',()=>applyPair('78710','78805',true));
 $('fav-vuelta').addEventListener('click',()=>applyPair('71801','78710',true));
 selectQuick(2);
 try{
  const response=await loadCatalog(null);catalog=response;
  stationMap=new Map(response.stations.map(s=>[s.id,s]));wirePickers();renderLineOptions();renderOfficialAudit(response);
  const available=response.lines.filter(x=>x.present);const gtfsLines=response.lines.filter(x=>Number(x.gtfs_trips_in_period)>0).length;
  $('network-tag').textContent=response.reference_only?`Referencia: ${response.stations.length} puntos`:`${response.lines.length} líneas · ${response.stations.length} estaciones`;
  const absent=response.lines.filter(x=>!x.present).map(x=>x.id);
  const generated=Date.parse(response.generated_at||'');
  const staleGTFS=!Number.isFinite(generated)||Date.now()-generated>48*3600*1000;
  const unchecked=response.official_reference?.lines?.filter(x=>x.status==='pendiente_contraste').length||0;
  if(response.reference_only){
   $('catalog-message').textContent='CATÁLOGO PROVISIONAL: puedes ver líneas y algunas estaciones verificadas, pero aún no hay horarios. Ejecuta el workflow de GitHub Actions para generar la red completa.';
   setHealth('partial','Sin horarios GTFS');
   $('status').className='notice warn';$('status').textContent='Todavía no se ha generado data/v2/catalog.json. Los desplegables solo incluyen estaciones verificadas de referencia; no están todas las paradas.';
  }else{
   $('catalog-message').textContent=(staleGTFS?'GTFS desactualizado. ':'')+
    `Red: ${response.lines.length} líneas · ${response.stations.length} estaciones · ${available.length} líneas con algún horario estructurado; GTFS en ${gtfsLines} (trenes y buses). El resto usa horarios complementarios cuando están disponibles. Consulta la cobertura detallada abajo.`;
   setHealth(staleGTFS||absent.length?'partial':'good',staleGTFS?'Horario desactualizado':absent.length?'Cobertura parcial':'Red disponible');
  }
  let pair=null;try{pair=JSON.parse(localStorage.getItem('mirodalies-v2-pair')||'null');}catch{}
  if(pair&&stationMap.has(pair.from)&&stationMap.has(pair.to))applyPair(pair.from,pair.to);
  else if(stationMap.has('78710')&&stationMap.has('78805'))applyPair('78710','78805');
  else applyLine('R4');
  if(response.reference_only){
   setHealth('partial','Sin horarios GTFS');
   $('status').className='notice warn';
   $('status').textContent='Catálogo provisional: faltan las paradas completas y los horarios. Ejecuta GitHub Actions para generar data/v2/catalog.json.';
  }
  if(!response.reference_only&&selection.from&&selection.to)await search();
 }catch(e){$('catalog-message').textContent='No se ha podido descargar ni el GTFS ni el catálogo provisional de referencia.';setHealth('bad','Sin catálogo');
  $('status').className='notice bad';$('status').textContent='No se pudo cargar el catálogo. Comprueba que data/reference/fallback_catalog.json esté publicado y ejecuta el workflow GTFS.';
  $('network-tag').textContent='Red no disponible';
 }
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshRuntime();});
 setInterval(()=>{if(!document.hidden&&!isBusy)void refreshRuntime();},CONFIG.refreshMs);
 if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
init();
