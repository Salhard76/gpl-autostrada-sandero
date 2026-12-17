
'use strict';
const APP_VERSION='2.21.3';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],STEP=.5,KEY='gplapp.v1',DAY=864e5,STOP_MIN=15;
const STATE_SCHEMA_VERSION=2,STATE_SCHEMA_KEY='gplapp.schemaVersion.v1',LOCAL_OWNER_UID_KEY='gplapp.localOwnerUid.v1',ACCOUNT_STATE_PREFIX='gplapp.account.';
function accountStateKey(uid){return `${ACCOUNT_STATE_PREFIX}${encodeURIComponent(String(uid))}.state.v${STATE_SCHEMA_VERSION}`}
function accountCloudTsKey(uid){return `${ACCOUNT_STATE_PREFIX}${encodeURIComponent(String(uid))}.cloudModifiedAt.v1`}
function accountSchemaKey(uid){return `${ACCOUNT_STATE_PREFIX}${encodeURIComponent(String(uid))}.schemaVersion.v1`}
function currentStateStorageKey(){return typeof activeStateStorageKey==='string'&&activeStateStorageKey?activeStateStorageKey:KEY}
function safeLocalGet(key){try{return localStorage.getItem(key)}catch(e){return null}}
let localStateWarning='',localStateRecoveryBlocked=false,localStateRecoveryAlerted=false,localStateCorruptRaw='';
let activeLocalUid=safeLocalGet(LOCAL_OWNER_UID_KEY)||'';
let activeStateStorageKey=activeLocalUid?accountStateKey(activeLocalUid):KEY;
let activeCloudLocalTsKey=activeLocalUid?accountCloudTsKey(activeLocalUid):'gplapp.cloud.localModifiedAt.v1';
let activeSchemaStorageKey=activeLocalUid?accountSchemaKey(activeLocalUid):STATE_SCHEMA_KEY;
// Progressive di riferimento dalle coordinate di partenza/arrivo fornite: aggiornare e testare insieme se cambia il percorso.
const ROUTE_TOTAL={GN:702.6,NG:710.7};
const routeTotal=dir=>ROUTE_TOTAL[dir]??ROUTE_TOTAL.GN;
const CLOUD_LOCAL_TS_KEY='gplapp.cloud.localModifiedAt.v1';
const cloud={app:null,auth:null,db:null,user:null,ready:false,accountReady:true,authEpoch:0,pendingUserSync:false,syncing:false,dirty:false,timer:null,applying:false,lastSync:0,error:'',localUpdatedAt:0};
const SEED=[['GN','Riviera Sud','A12',48.7,49.9,.989,'a'],['GN','Magra Ovest (PB)','A12',96.5,97.6,.899,'x'],['GN','Serravalle Sud','A11',35.5,189.8,.969,'a'],['GN','Arno Ovest','A1',321.5,261.1,.929,'a'],['GN','Badia Al Pino Ovest','A1',362.3,301.9,.939,'a'],['GN','Montepulciano Ovest','A1',395,334.6,.899,'a'],['GN','Tevere Ovest','A1',464.7,404.5,.899,'a'],['GN','Giove Ovest','A1',481.1,420.9,.999,'a'],['GN','Flaminia Ovest','A1',509.1,449.1,.84,'a'],['GN','Mascherone Ovest','A1',535.6,475.7,.899,'a'],['GN','Prenestina Ovest','A1',566.1,506.4,.909,'a'],['GN','La Macchia Ovest','A1',610.9,551.5,.959,'a'],['GN','Casilina Ovest','A1',659.5,599.8,.979,'a'],['GN','Teano Ovest','A1',708.4,649.1,.969,'a'],
['NG','San Nicola Est','A1',737.2,23.5,.943,'a'],['NG','Teano Est','A1',708.4,52.4,.899,'a'],['NG','Casilina Est','A1',659.5,101.8,.908,'a'],['NG','La Macchia Est','A1',610.9,150.0,.969,'a'],['NG','Prenestina Est','A1',566.1,195.4,.959,'a'],['NG','Mascherone Est','A1',535.6,225.8,.899,'a'],['NG','Flaminia Est','A1',509.1,252.5,.839,'a'],['NG','Tevere Est','A1',464.7,296.7,.899,'a'],['NG','Fabro Est','A1',427.8,334.1,.969,'a'],['NG','Montepulciano Est','A1',395,366.9,.969,'a'],['NG','Lucignano Est','A1',380.7,381.4,.84,'a'],['NG','Badia Al Pino Est','A1',362.5,399.5,.999,'a'],['NG','Arno Est','A1',330.8,431.2,.886,'a'],['NG','Bisenzio Est','A1',280.4,481.8,.999,'a'],['NG','Monte Quiesa Nord (PB)','A11',73.3,559.3,.899,'x'],['NG','Magra Est (PB)','A12',96.5,613.0,.949,'x'],['NG','Brugnato Est (PB)','A12',76.8,632.7,.999,'x']];
const ROUTE_PROGRESS_MIGRATION=[
 ['GN','Riviera Sud',50.5,49.9],['GN','Magra Ovest',98,97.6],['GN','Serravalle Sud',190,189.8],
 ['GN','Badia Al Pino Ovest',302,301.9],['GN','Montepulciano Ovest',335,334.6],['GN','Tevere Ovest',405,404.5],
 ['GN','Giove Ovest',421,420.9],['GN','Flaminia Ovest',449,449.1],['GN','Mascherone Ovest',475,475.7],
 ['GN','Prenestina Ovest',506,506.4],['GN','La Macchia Ovest',551,551.5],['GN','Casilina Ovest',599,599.8],['GN','Teano Ovest',648,649.1],
 ['NG','San Nicola Est',23.3,23.5],['NG','Teano Est',52.1,52.4],['NG','Casilina Est',101,101.8,109],
 ['NG','La Macchia Est',149,150.0],['NG','Prenestina Est',195,195.4],['NG','Mascherone Est',225,225.8],
 ['NG','Flaminia Est',251,252.5],['NG','Tevere Est',296,296.7],['NG','Fabro Est',333,334.1],
 ['NG','Montepulciano Est',366,366.9],['NG','Lucignano Est',383,381.4],['NG','Badia Al Pino Est',398,399.5],
 ['NG','Bisenzio Est',481,481.8],['NG','Monte Quiesa Nord',550,559.3],['NG','Magra Est',603,613.0],['NG','Brugnato Est',623,632.7]
];
function routeAreaNorm(value){return String(value||'').replace(/^(?:IP|ENI|ENILIVE|API|Q8)[\s-]+/i,'').replace(/^area\s+di\s+servizio\s+/i,'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\([^)]*\)/g,'').replace(/[^a-z0-9]/g,'')}
// Funzione dichiarata (hoisted): load() la usa durante la migrazione iniziale, prima dei const helper.
function road(v){const m=String(v||'').toUpperCase().match(/A\s*0*(\d{1,2})/);return m?'A'+Number(m[1]):String(v||'').toUpperCase().trim()}
const ARNO_ROUTE_POSITIONS={
 'GN|arnoovest':{name:'Arno Ovest',ramo:'A1',km:321.5,d:261.1,pbId:'8600',sourceTag:'PB',basis:'Badia Al Pino Ovest 301,9 km − (362,3 − 321,5)'},
 'NG|arnoest':{name:'Arno Est',ramo:'A1',km:330.8,d:431.2,pbId:'24615',sourceTag:'PB',basis:'Badia Al Pino Est 399,5 km + (362,5 − 330,8)'}
};
function correctKnownRoutePosition(station){
 if(!station||!['GN','NG'].includes(station.dir))return false;
 const key=routeAreaNorm(station.name),arno=ARNO_ROUTE_POSITIONS[`${station.dir}|${key}`];
 if(arno){
  const changed=Number(station.d)!==arno.d||Number(station.km)!==arno.km||road(station.ramo)!==arno.ramo||Number(station.routeProgressVersion||0)<2;
  Object.assign(station,{name:arno.name,ramo:arno.ramo,km:arno.km,d:arno.d,pbId:arno.pbId,sourceTag:station.sourceTag||arno.sourceTag,routeProgressVersion:2,routeDistanceBasis:'same-carriageway-milepost',routeProgressSource:'verified-milepost',routeProgressNote:`Progressiva impostata automaticamente: ${arno.basis} km.`,requiresManualProgress:false});
  return changed;
 }
 if(station.d===null||station.d===undefined||String(station.d).trim()===''||!Number.isFinite(Number(station.d)))return false;
 const row=ROUTE_PROGRESS_MIGRATION.find(x=>x[0]===station.dir&&routeAreaNorm(x[1])===key);
 if(!row)return false;
 if(Number(station.routeProgressVersion)>=1)return false;
 const oldValues=[row[2],...(row.length>4?[row[4]]:[])];
 if(!oldValues.some(old=>Math.abs(Number(station.d)-old)<=0.55))return false;
 const changed=Math.abs(Number(station.d)-row[3])>=0.04;
 station.d=row[3];
 station.routeProgressVersion=1;
 station.routeDistanceBasis='coordinate-route-2026-12-09';
 station.routeCorrection=`Progressiva ricalcolata sul percorso stradale tra le coordinate fornite (v2.13.0).`;
 return changed;
}
const OLD_TS={a:Date.parse('2026-12-06T12:00'),x:Date.parse('2026-10-15T12:00')};
const VEHICLE_ID='dacia-sandero-stepway-extreme-my25-eco-g-120';
const SUMMARY_LITRES=50,LONG_GAP_KM=60;
const DEF={cap:49,cons:7.2,consB:5.7,pB:1.9,c:1,res:80,bRes:80,pen:3,v:100,pD:0,tankB:50,levelB:50};
const EMPTY_LEARN=()=>({samples:{GPL:[],Benzina:[]},fullAnchors:{GPL:null,Benzina:null},fuelSinceFull:{GPL:0,Benzina:0},dashboardSamples:[],manualOverride:{cons:false,consB:false,c:false},comparisons:[],distanceChecks:[]});
const LAB={cap:'GPL caricabile operativo (L)',cons:'Consumo GPL di riferimento (L/100 km)',consB:'Consumo benzina di riferimento (L/100 km)',pB:'Prezzo benzina di riferimento (€/L)',c:'Correzione autonomia cruscotto',res:'Riserva GPL protetta (km)',bRes:'Riserva benzina protetta (km)',pen:'Penalità di sosta nel confronto (€)',v:'Velocità media stimata (km/h)',pD:'GPL a destinazione (€/L, 0 = media)',tankB:'Capacità serbatoio benzina (L)',levelB:'Livello benzina stimato alla partenza (%)'};
const LIMITS={cap:[10,60],cons:[4,18],consB:[3,15],pB:[.5,5],c:[.5,1.8],res:[0,150],bRes:[0,300],pen:[0,30],v:[30,130],pD:[0,3],tankB:[20,80],levelB:[0,100]};
function normalizeSettings(raw){
 const settings={...DEF,...(raw&&typeof raw==='object'?raw:{})};
 for(const [key,fallback] of Object.entries(DEF)){
  const limits=LIMITS[key],value=Number(settings[key]);
  settings[key]=Number.isFinite(value)&&limits&&value>=limits[0]&&value<=limits[1]?value:fallback;
 }
 return settings;
}
// ID Prezzi Benzina verificati tramite schede pubbliche: chiave direzione|nome area normalizzato.
// Gli abbinamenti sono inseriti solo quando autostrada, km e direzione coincidono.
const PREZZI_BENZINA_IDS={
 'GN|rivierasud':'9331','GN|magraovest':'9321','GN|serravallesud':'6332','GN|badiaalpinoovest':'9132',
 'GN|montepulcianoovest':'9134','GN|tevereovest':'9152','GN|gioveovest':'9154',
 'GN|flaminiaovest':'9156','GN|mascheroneovest':'14368','GN|prenestinaovest':'10062',
 'GN|lamacchiaovest':'14369','GN|casilinaovest':'10898','GN|teanoovest':'10990','GN|arnoovest':'8600','GN|sannicolaovest':'11027',
 'NG|sannicolaest':'11028','NG|teanoest':'10989','NG|casilinaest':'14371',
 'NG|lamacchiaest':'6355','NG|prenestinaest':'10061','NG|mascheroneest':'11356',
 'NG|flaminiaest':'9157','NG|tevereest':'9153','NG|fabroest':'9137',
 'NG|montepulcianoest':'9135','NG|lucignanoest':'7889','NG|badiaalpinoest':'9133',
 'NG|arnoest':'24615','NG|bisenzioest':'8605','NG|montequiesanord':'9266','NG|magraest':'9320',
 'NG|brugnatoest':'5763'
};
let S=load();
let IMPORT_DIR='GN';
function cleanImportedAreaData(area){
 if(!area||typeof area!=='object')return area;
 const sourceNotes=Array.isArray(area.eventNotes)?area.eventNotes:[];
 // Conserviamo solo le note che descrivono la chiusura dell'intera area o del distributore.
 // Una nota senza orari resta visibile per verifica manuale e l'area non viene proposta.
 const wholeNotes=sourceNotes.filter(isWholeStationClosure);
 const retainedNotes=wholeNotes.filter(note=>{const events=parseEvents(note);return !events.length||events.some(closureOverlapsDaytime)});
 const events=retainedNotes.flatMap(parseEvents).filter(closureOverlapsDaytime);
 // Se manca il testo originale non possiamo sapere se una vecchia tupla riguardava
 // l'intera area o un servizio accessorio: la scartiamo invece di bloccare un distributore.
 area.ev=events;
 area.eventNotes=retainedNotes;
 const unknownClosure=retainedNotes.some(note=>parseEvents(note).length===0);
 area.unavailable=unknownClosure;
 delete area.closureNeedsCheck;
 delete area.serviceNotes;
 delete area.fuelStation;
 delete area.brands;
 delete area.services;
 delete area.chargingStations;
 delete area.otherFuelPrices;
 if(Array.isArray(area.importIssues))area.importIssues=area.importIssues.filter(v=>/(?:GPL|prezzo|chius|posizion|direzione|km autostradale|personale confermato)/i.test(String(v))&&!/(?:camper|servizi? igienici|bagni|ristoro|ristorante|ricarica|colonnina|elettric|adblue|metano|benzina|gasolio|diesel|\bHVO\b)/i.test(String(v))&&!/chiusura area segnalata ma orario\/data non leggibili|chiusura dell'intera area segnalata senza data/i.test(String(v)));
 if(unknownClosure){area.importIssues=[...new Set([...(area.importIssues||[]),'Chiusura dell’intera area segnalata senza data/orario interpretabile: verifica manualmente.'])];}
 else if(Array.isArray(area.importIssues)){area.importIssues=area.importIssues.filter(v=>!/chiusura area segnalata senza orario|chiusura dell'intera area segnalata senza data/i.test(String(v)));}
 return area;
}
function migrateTripPosition(trip,stations){
 // Se il viaggio è in corso e la posizione coincide con la vecchia progressiva di un'area migrata,
 // la sposta sulla nuova: altrimenti un'area già superata potrebbe tornare "davanti" (fino a ~10 km di scarto a nord).
 if(!trip||!(Number(trip.pos)>0)||!Array.isArray(stations))return false;
 const pos=Number(trip.pos);
 for(const row of ROUTE_PROGRESS_MIGRATION){
  if(row[0]!==trip.dir)continue;
  const key=routeAreaNorm(row[1]);
  const st=stations.find(x=>x.dir===row[0]&&routeAreaNorm(x.name)===key);
  if(!st||Number(st.routeProgressVersion)<1||Math.abs(Number(st.d)-row[3])>=0.05)continue;
  const olds=[row[2],...(row.length>4?[row[4]]:[])];
  if(olds.some(o=>Math.abs(pos-o)<=0.55)&&Math.abs(pos-row[3])>=0.04){trip.pos=row[3];trip.lastPlan=null;return true}
 }
 return false;
}
function createDefaultState(){
 return{schemaVersion:STATE_SCHEMA_VERSION,vehicle:VEHICLE_ID,st:SEED.map((r,i)=>applyWorkbookMetadata({id:i+1,dir:r[0],name:r[1],ramo:r[2],km:r[3],d:r[4],gpl:null,ts:0,src:'elenco base · prezzo da inserire',ev:[],priceHistory:[]})),ign:[],log:[],rd:[],trips:[],learn:EMPTY_LEARN(),set:{...DEF},trip:{dir:'GN',pos:0,g:'',b:'',m:.2,bAuto:true,bEstimateConfirmed:false,bLevelPct:50,bTankL:50,bConsB:5.7,status:'planned',startedAt:null,planPreview:null,planDepartureAt:null,expectedDriveMinutes:null},travelDataResetAt:0,learningResetAt:0,deletedTripIds:[],clearAllTripHistoryAt:0};
}
function readLocalStateRecord(){
 let raw='';
 try{raw=localStorage.getItem(activeStateStorageKey)||''}
 catch(error){localStateRecoveryBlocked=true;localStateWarning='Non riesco ad accedere alla memoria locale del dispositivo. Non sincronizzo né sovrascrivo dati.';return{state:null,raw:'',blocked:true}}
 if(!raw)return{state:null,raw:''};
 const parse=txt=>{const value=JSON.parse(txt);if(!value||typeof value!=='object'||!Array.isArray(value.st))throw new Error('Struttura dello stato locale non valida');return value};
 try{return{state:parse(raw),raw,recovered:false}}
 catch(primaryError){
  const backups=[`${activeStateStorageKey}.backup-before-cloud`,`${activeStateStorageKey}.backup.schema.v1`,`${activeStateStorageKey}.backup.schema.v2`];
  for(const backupKey of backups){
   try{
    const backupRaw=localStorage.getItem(backupKey);if(!backupRaw)continue;
    const state=parse(backupRaw);
    try{localStorage.setItem(`${activeStateStorageKey}.corrupt-${Date.now()}`,raw)}catch(e){}
    localStateWarning='I dati locali principali non erano leggibili: ho recuperato una copia di sicurezza. Verifica lo Storico e crea un backup completo.';
    return{state,raw:backupRaw,recovered:true};
   }catch(e){}
  }
  localStateRecoveryBlocked=true;localStateCorruptRaw=raw;
  localStateWarning='ATTENZIONE: i dati locali non sono leggibili e non ho trovato una copia valida. Il contenuto originale è stato lasciato intatto; salvataggi e sincronizzazione cloud sono bloccati per evitare di sovrascriverlo.';
  return{state:null,raw,blocked:true};
 }
}
function load(){
 const record=readLocalStateRecord();
 if(!record.state)return createDefaultState();
 const j=record.state;
 let routePositionMigrated=false;
 const schemaFrom=Math.max(1,Number(j.schemaVersion)||Number(safeLocalGet(activeSchemaStorageKey))||1);
 if(schemaFrom>STATE_SCHEMA_VERSION){localStateRecoveryBlocked=true;localStateCorruptRaw=record.raw;localStateWarning=`I dati locali appartengono allo schema ${schemaFrom}, più recente dello schema supportato (${STATE_SCHEMA_VERSION}). Non li modifico né sincronizzo per evitare una perdita di dati.`;return createDefaultState();}
 if(schemaFrom<STATE_SCHEMA_VERSION&&!record.recovered){
  try{const backupKey=`${activeStateStorageKey}.backup.schema.v${schemaFrom}`;if(!localStorage.getItem(backupKey))localStorage.setItem(backupKey,record.raw)}
  catch(e){localStateWarning='Non sono riuscito a creare una copia preventiva della vecchia versione locale. I dati sono stati caricati in memoria, ma controlla lo spazio disponibile e crea un backup.';}
 }
 // Migrazioni dati mantenute compatibili con gli archivi delle versioni precedenti.
 j.st.forEach(x=>{
  const seed=SEED[x.id-1];
  if(seed&&x.ts===OLD_TS[seed[6]]&&['autostrade','file xlsx'].includes(x.src)){
   x.gpl=null;x.ts=0;x.src='elenco base · prezzo da inserire';
  }
  if(!Array.isArray(x.ev))x.ev=[];
  cleanImportedAreaData(x);
  if(!x.priceOwner&&/manuale|inserito da te|rifornimento registrato|prezzo pagato da te/i.test(String(x.src||'')))x.priceOwner='user';
  applyWorkbookMetadata(x);
  if(correctKnownRoutePosition(x))routePositionMigrated=true;
  if(!Array.isArray(x.priceHistory))x.priceHistory=Number(x.gpl)>0?[{price:Number(x.gpl),ts:Number(x.ts)||Date.now(),source:String(x.src||'fonte precedente'),owner:x.priceOwner==='user'?'user':'imported'}]:[];
 });
 const oldSet=j.set||{};
 const wasGeneric=oldSet.cap===32&&oldSet.cons===9&&oldSet.consB===7&&oldSet.c===1.15;
 const settings={...DEF,...oldSet};
 if(wasGeneric)Object.assign(settings,DEF);
 // v2.1.1: aggiornamento del dato predefinito del serbatoio STAKO T65006212.
 if(oldSet.cap===39.7 || oldSet.cap===49.6)settings.cap=49;
 // v2.19.1: la soglia reale osservata sul cruscotto GPL è circa 80 km.
 if(oldSet.res===40)settings.res=80;
 Object.assign(settings,normalizeSettings(settings));
 const trip={dir:'GN',pos:0,g:'',b:'',m:.2,bAuto:true,bEstimateConfirmed:false,bLevelPct:Number(settings.levelB)||50,bTankL:Number(settings.tankB)||50,bConsB:Number(settings.consB)||5.7,...j.trip};
 if(typeof j.trip?.bAuto!=='boolean'){const savedB=String(j.trip?.b??'').trim();trip.bAuto=!(savedB!==''&&Number.isFinite(Number(savedB)));}
 if(wasGeneric&&j.trip?.m===.1)trip.m=.2;
 if(migrateTripPosition(trip,j.st))routePositionMigrated=true;
 const savedLog=Array.isArray(j.log)?j.log:[];
 const legacyHasTravelEvidence=Number(trip.pos)>0||savedLog.some(x=>x?.inTrip!==false);
 if(!['planned','active'].includes(trip.status)){
  trip.status=legacyHasTravelEvidence?'active':'planned';
  if(trip.status==='active')trip.startedAt=Number(trip.startedAt)||Number(savedLog.find(x=>x?.inTrip!==false)?.t)||Number(trip.initialEstimate?.at)||Date.now();
  else{trip.planPreview=trip.planPreview||trip.initialEstimate||null;trip.planDepartureAt=Number(trip.planDepartureAt)||Number(trip.departureAt)||Number(trip.initialEstimate?.plannedDepartureAt)||null;trip.initialEstimate=null;trip.departureAt=null;trip.startedAt=null;}
 }
 if(trip.status==='active')trip.startedAt=Number(trip.startedAt)||Number(trip.initialEstimate?.at)||Date.now();
 if(trip.status==='planned'){trip.startedAt=null;trip.initialEstimate=null;}
 const learn={...EMPTY_LEARN(),...(j.learn||{}),samples:{...EMPTY_LEARN().samples,...(j.learn?.samples||{})},fullAnchors:{...EMPTY_LEARN().fullAnchors,...(j.learn?.fullAnchors||{})},fuelSinceFull:{...EMPTY_LEARN().fuelSinceFull,...(j.learn?.fuelSinceFull||{})},dashboardSamples:Array.isArray(j.learn?.dashboardSamples)?j.learn.dashboardSamples:[],manualOverride:{...EMPTY_LEARN().manualOverride,...(j.learn?.manualOverride||{})},comparisons:Array.isArray(j.learn?.comparisons)?j.learn.comparisons:[],distanceChecks:Array.isArray(j.learn?.distanceChecks)?j.learn.distanceChecks:[]};
 const state={...j,schemaVersion:STATE_SCHEMA_VERSION,vehicle:VEHICLE_ID,st:j.st,ign:Array.isArray(j.ign)?j.ign.map(cleanImportedAreaData):[],log:savedLog,rd:Array.isArray(j.rd)?j.rd:[],trips:Array.isArray(j.trips)?j.trips:[],learn,set:settings,trip,travelDataResetAt:Number(j.travelDataResetAt)||0,learningResetAt:Number(j.learningResetAt)||0,deletedTripIds:Array.isArray(j.deletedTripIds)?j.deletedTripIds:[],clearAllTripHistoryAt:Number(j.clearAllTripHistoryAt)||0};
 state.trips.forEach((x,i)=>{if(!x.id)x.id=tripArchiveId(x,i)});
 if(schemaFrom<STATE_SCHEMA_VERSION||routePositionMigrated||record.recovered||safeLocalGet(activeSchemaStorageKey)!==String(STATE_SCHEMA_VERSION)){
  try{
   localStorage.setItem(activeStateStorageKey,JSON.stringify(state));
   localStorage.setItem(activeSchemaStorageKey,String(STATE_SCHEMA_VERSION));
   if(routePositionMigrated){const stamp=Date.now();localStorage.setItem(activeCloudLocalTsKey,String(stamp));cloud.localUpdatedAt=stamp;}
  }catch(error){localStateWarning=(localStateWarning?localStateWarning+' ':'')+'La migrazione è stata applicata in memoria, ma non è stato possibile salvarla sul dispositivo: verifica lo spazio disponibile.';}
 }
 return state;
}
function tripArchiveId(trip,index=0){
 const date=String(trip?.date||'viaggio'),dir=String(trip?.dir||'GN'),route=Number(trip?.routeKm||0).toFixed(1),actual=Number(trip?.actualKm||trip?.odoKm||0).toFixed(1),spend=Number(trip?.actualSpend??trip?.sp??0).toFixed(2),elapsed=Number(trip?.elapsedMinutes||0),odo=Number(trip?.odoKm||0),archived=Number(trip?.archivedAt||0);
 // ID stabile anche quando Firestore restituisce lo storico in ordine diverso.
 // archivedAt distingue due viaggi uguali effettuati nello stesso giorno.
 return `trip-${archived||Date.parse(date)||date.replace(/[^0-9a-z]/gi,'')}-${dir}-${route}-${actual}-${spend}-${elapsed}-${odo}`;
}
function tripArchiveTombstoneKeys(trip,index=0){
 const keys=[String(trip?.id||''),tripArchiveId(trip,index)].filter(Boolean);
 return [...new Set(keys)];
}
function resetTravelLearning(state=S){
 const prior={...(state.learn?.manualOverride||{})};
 state.learn=EMPTY_LEARN();
 state.learn.manualOverride={cons:!!prior.cons,consB:!!prior.consB,c:!!prior.c};
 for(const key of ['cons','consB','c'])if(!state.learn.manualOverride[key])state.set[key]=DEF[key];
 return state;
}
function clearActiveTripState(state=S){
 const old=state.trip||{},dir=old.dir==='NG'?'NG':'GN';
 state.log=(Array.isArray(state.log)?state.log:[]).filter(x=>x?.inTrip===false);state.rd=[];
 state.trip={...old,dir,pos:0,g:'',b:'',bAuto:true,bEstimateConfirmed:false,bLevelPct:Number(state.set?.levelB)||50,bTankL:Number(state.set?.tankB)||50,bConsB:Number(state.set?.consB)||5.7,status:'planned',startedAt:null,planPreview:null,planDepartureAt:null,expectedDriveMinutes:null,departureAt:null,arrivalAt:null,initialEstimate:null,lastPlan:null,startOdo:null};
 return state;
}
function markActiveTripReset(state=S){
 state.travelDataResetAt=Date.now();state.learningResetAt=Math.max(Number(state.learningResetAt)||0,state.travelDataResetAt);
 const backupBase=typeof activeStateStorageKey==='string'&&activeStateStorageKey?activeStateStorageKey:KEY;
 try{localStorage.removeItem(backupBase+'.backup-before-cloud')}catch(e){}
}
function markLearningReset(state=S){
 state.learningResetAt=Date.now();
 const backupBase=typeof activeStateStorageKey==='string'&&activeStateStorageKey?activeStateStorageKey:KEY;
 try{localStorage.removeItem(backupBase+'.backup-before-cloud')}catch(e){}
}
function deleteArchivedTrip(index){
 if(isJourneyInProgress()){alert('Prima chiudi o annulla il viaggio in corso. Per evitare di mescolare i dati, lo storico si elimina quando non c’è un viaggio attivo.');return false}
 const trip=S.trips[index];if(!trip)return false;
 const tombstones=tripArchiveTombstoneKeys(trip,index);
 if(!confirm(`Eliminare definitivamente il viaggio ${trip.date||''} (${trip.dir==='GN'?'Genova → Napoli':'Napoli → Genova'})?\n\nI dati del viaggio saranno rimossi anche da Firebase. Poiché l’apprendimento attuale non è separato per singolo viaggio, verranno azzerati TUTTI i campioni e i parametri appresi automaticamente. Prezzi manuali, aree, impostazioni manuali e gli altri viaggi resteranno. Operazione non annullabile.`))return false;
 S.trips.splice(index,1);S.deletedTripIds=[...new Set([...(S.deletedTripIds||[]),...tombstones])];resetTravelLearning(S);markLearningReset(S);save();invalidatePlan();render();return true;
}
function deleteAllTripHistory(){
 if(isJourneyInProgress()){alert('Prima chiudi o annulla il viaggio in corso.');return false}
 if(!confirm(`Eliminare TUTTO lo storico dei viaggi e azzerare l’apprendimento?\n\nSaranno cancellati viaggi archiviati, confronti, campioni GPL/benzina e correzioni apprese automaticamente. Prezzi manuali, aree e impostazioni manuali resteranno. La cancellazione sarà sincronizzata anche con Firebase. Operazione non annullabile.`))return false;
 S.trips=[];S.log=[];S.rd=[];resetTravelLearning(S);S.clearAllTripHistoryAt=Date.now();markActiveTripReset(S);save();invalidatePlan();render();return true;
}
function cancelActiveTrip(){
 if(!isJourneyInProgress()){alert('Non risulta un viaggio attivo da annullare.');return false}
 if(!confirm(`Annullare il viaggio in corso e ripartire da zero?\n\nNon verrà creato alcun elemento nello storico. Saranno eliminati i rifornimenti e i dati raccolti in questa sessione e azzerato l’apprendimento automatico, perché i campioni non sono separabili con certezza per viaggio. I viaggi già archiviati, i prezzi manuali, le aree e le impostazioni manuali resteranno. La cancellazione sarà sincronizzata con Firebase.`))return false;
 clearActiveTripState(S);resetTravelLearning(S);markActiveTripReset(S);clearPlanDrafts();
 ['endOdo','endG','endB','endElapsed','endDriving'].forEach(id=>{const el=$('#'+id);if(el)el.value=''});
 save();invalidatePlan();render();tab('piano');return true;
}
function persistLocal(markModified=true,queueCloud=true){
 if(localStateRecoveryBlocked){
  if(!localStateRecoveryAlerted){localStateRecoveryAlerted=true;alert('Salvataggio bloccato per proteggere i dati locali non leggibili. Il contenuto originale non è stato sovrascritto. Esporta la copia di recupero dalla scheda Auto o ricarica dopo aver recuperato un backup valido.');}
  updateCloudUI();return false;
 }
 S.schemaVersion=STATE_SCHEMA_VERSION;
 try{localStorage.setItem(activeStateStorageKey,JSON.stringify(S));}
 catch(e){alert('Memoria del dispositivo piena: non riesco a salvare i dati. Esporta un backup e libera spazio.');return false}
 try{localStorage.setItem(activeSchemaStorageKey,String(STATE_SCHEMA_VERSION));}
 catch(e){localStateWarning='Dati salvati, ma non è stato possibile aggiornare il promemoria della versione dello schema locale.';}
 if(markModified&&!cloud.applying){
  cloud.localUpdatedAt=Date.now();
  try{localStorage.setItem(activeCloudLocalTsKey,String(cloud.localUpdatedAt));}
  catch(e){localStateWarning='Dati salvati sul dispositivo, ma non è stato possibile aggiornare il timestamp di sincronizzazione.';}
 }
 if(queueCloud&&!cloud.applying&&cloud.user&&cloud.ready&&cloud.accountReady)scheduleCloudSync();
 return true;
}
const save=()=>persistLocal(true,true);
const invalidatePlan=()=>{if($('#res'))$('#res').innerHTML='';if(S?.trip){S.trip.lastPlan=null;if(!isJourneyInProgress(S)){S.trip.planPreview=null;S.trip.initialEstimate=null;}}renderTripLifecycle();};
const eu=n=>(Number(n)||0).toFixed(2).replace('.',',')+' €',p3=n=>(Number(n)||0).toFixed(3).replace('.',','),
 nk=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\(.*?\)/g,'').replace(/[^a-z0-9]/g,''),
 esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
 hm=d=>new Date(d).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'}),
 num=v=>{if(typeof v==='number')return v;const s=String(v??'').trim().replace(/\s/g,'').replace(/€/g,'').replace(/,/g,'.');const n=Number(s);return Number.isFinite(n)?n:NaN;},
 optNum=v=>String(v??'').trim()===''?NaN:num(v),
 safetyMargin=(v,fallback=.2)=>{const n=optNum(v);return Number.isFinite(n)&&n>=0?n:fallback},
 hasNum=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(Number(v)),
 dirSt=d=>S.st.filter(x=>x.dir===d&&hasNum(x.d)).sort((a,b)=>a.d-b.d),
 avg=a=>{a=a.filter(x=>priceEligibleForPlanning(x));return a.length?a.reduce((s,x)=>s+x.gpl,0)/a.length:.9};
const depT=()=>+new Date($('#idt').value||Date.now()),eta=(s,dep,priorStops=0)=>new Date(dep+(s.d/Math.max(1,S.set.v))*36e5+priorStops*STOP_MIN*6e4);
const costOf=x=>Number.isFinite(+x.total)?+x.total:(+x.L||0)*(+x.p||0);
function priceOriginLabel(x){
 // La provenienza dell'area (sourceTag/PB) non equivale alla provenienza del prezzo attivo.
 // Per un prezzo personale usiamo solo la fonte esplicitamente confermata; un inserimento manuale
 // generico non eredita la fonte del vecchio prezzo sostituito.
 let source='';
 if(x?.priceOwner==='user'){
  source=x?.priceConfirmed?x.priceConfirmedSource:x?.priceManualSource;
  if(!source||['manuale','modifica manuale','modifica rapida','inserito da te'].includes(String(source).trim().toLowerCase()))return '';
 }else source=x?.src||x?.importSource||'';
 if(/prezzi\s*benzina/i.test(String(source)))return 'PB';
 if(/mimit/i.test(String(source)))return 'MIMIT';
 if(/autostrade/i.test(String(source)))return 'AUTOSTRADE';
 if(x?.priceOwner!=='user'&&!source&&isPrezziBenzinaArea(x))return 'PB';
 return '';
}
function priceSourceLabel(x){
 if(x?.priceOwner==='user'){
  const base=x.priceConfirmed?'CONFERMATO DA TE':'INSERITO DA TE',origin=priceOriginLabel(x);
  return origin?`${base} · ${origin}`:base;
 }
 if(x?.src==='MIMIT Osservaprezzi')return 'AUTOMATICO · MIMIT';
 if(x?.src==='Autostrade.it')return 'AUTOSTRADE';
 if(isPrezziBenzinaArea(x)||x?.src==='Prezzi Benzina')return 'PB · PREZZI BENZINA';
 return 'IMPORTATO';
}
function lastImportedPriceLabel(x){
 const v=x?.lastImported;if(!v||v.same||!priceOK(v.gpl))return '';
 const source=priceSourceLabel({src:v.src,sourceTag:x?.sourceTag,name:x?.name});
 const date=Number(v.ts)>0?new Date(Number(v.ts)).toLocaleDateString('it-IT'):'';
 const snapshot=v.snapshotDate?` · snapshot ${compactDate(v.snapshotDate)}`:'';
 if(x.priceOwner==='user'&&/mimit/i.test(String(v.src||''))&&priceOK(x.gpl))return `Differenza MIMIT: ${p3(v.gpl)} €/L${snapshot|| (date?` · ${date}`:'')}. Resta attivo il tuo prezzo protetto: ${p3(x.gpl)} €/L.`;
 return `Rilevazione non applicata: ${p3(v.gpl)} €/L · ${source}${snapshot|| (date?` · ${date}`:'')}`;
}
function age(x){
 if(!(x.gpl>0))return 'prezzo non inserito';
 const personalPrefix=x.priceOwner==='user'?(x.priceConfirmed?'confermato da te':'inserito da te')+' · ':'';
 if(x.src==='MIMIT Osservaprezzi'){
  const snapshot=x.mimitSnapshotDate||'',snapshotLabel=snapshot?new Date(snapshot+'T12:00:00').toLocaleDateString('it-IT'):'data snapshot non indicata';
  const mode=x.priceMode?` · ${x.priceMode}`:'';
  const communicated=Number(x.mimitCommunicatedAt)>0?` · comunicato ${new Date(x.mimitCommunicatedAt).toLocaleString('it-IT',{dateStyle:'short',timeStyle:'short'})}`:'';
  return `${personalPrefix}MIMIT · rilevazione ${snapshotLabel} ore 08:00${mode}${communicated}`;
 }
 if(!x.ts)return 'data non verificata';const d=(Date.now()-x.ts)/DAY;return personalPrefix+(d<1?'oggi':Math.round(d)+' g fa')+' · '+(x.priceConfirmed?(x.priceConfirmedSource||x.src||'fonte verificata da te'):(x.src||'fonte non indicata'))
}
function compactDate(value){
 const d=new Date(String(value||'')+'T12:00:00');
 return Number.isFinite(+d)?d.toLocaleDateString('it-IT',{day:'2-digit',month:'2-digit'}):'';
}
const CLOSURE_NOTICE_HOURS=48;
function closureDataUpdatedAt(station){
 const explicit=Number(station?.closureUpdatedAt);
 if(Number.isFinite(explicit)&&explicit>0)return explicit;
 // Un aggiornamento prezzi MIMIT/PB non deve rinfrescare vecchie chiusure.
 const fallback=station?.importSource==='Autostrade.it'?Number(station?.importedAt):0;
 return Number.isFinite(fallback)&&fallback>0?fallback:0;
}
function closureDataIsFresh(station,now=Date.now()){
 const updated=closureDataUpdatedAt(station);
 return !!updated&&updated<=now+5*60e3&&now<=updated+CLOSURE_NOTICE_HOURS*3600e3;
}
function closureEventRange(event){
 if(!Array.isArray(event)||event.length<6)return null;
 const [h1,m1,h2,m2,ds,de]=event;
 const validDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||''));
 const validTime=(h,m)=>Number.isInteger(Number(h))&&Number(h)>=0&&Number(h)<=23&&Number.isInteger(Number(m))&&Number(m)>=0&&Number(m)<=59;
 if(!validDate(ds)||!validDate(de)||!validTime(h1,m1)||!validTime(h2,m2))return null;
 const pad=value=>String(value).padStart(2,'0');
 const start=new Date(`${ds}T${pad(h1)}:${pad(m1)}:00`),end=new Date(`${de}T${pad(h2)}:${pad(m2)}:00`);
 if(!Number.isFinite(+start)||!Number.isFinite(+end))return null;
 if(+end<=+start&&ds===de)end.setDate(end.getDate()+1);
 if(+end<=+start)return null;
 return{start:+start,end:+end};
}
function relevantClosureEvents(station,now=Date.now()){
 if(!station||!closureDataIsFresh(station,now))return[];
 const updated=closureDataUpdatedAt(station),lastAllowed=updated+CLOSURE_NOTICE_HOURS*3600e3;
 return(Array.isArray(station.ev)?station.ev:[]).filter(event=>{
  const range=closureEventRange(event);
  return !!range&&range.end>=now&&range.start<=lastAllowed;
 });
}
function hasRecentUnparsedClosure(station,now=Date.now()){
 return !!station?.unavailable&&closureDataIsFresh(station,now);
}
function stationHasRecentClosureInfo(station,now=Date.now()){
 return hasRecentUnparsedClosure(station,now)||relevantClosureEvents(station,now).length>0;
}
function compactClosures(eventsOrStation,now=Date.now()){
 const station=Array.isArray(eventsOrStation)?null:eventsOrStation;
 const events=station?relevantClosureEvents(station,now):eventsOrStation;
 if(!Array.isArray(events)||!events.length)return '';
 const grouped=new Map();
 const dateParts=value=>{const m=String(value||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?{y:+m[1],m:+m[2],d:+m[3]}:null};
 const clock=(h,m)=>Number(m)===0?String(h).padStart(2,'0'):String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');
 for(const e of events){
  if(!Array.isArray(e)||e.length<6)continue;
  const [h1,m1,h2,m2,ds,de]=e,a=dateParts(ds),b=dateParts(de);
  if(!a||!b)continue;
  const time=`${clock(h1,m1)}–${clock(h2,m2)}`;
  const sameMonth=a.y===b.y&&a.m===b.m;
  const monthKey=sameMonth?`${a.y}-${String(a.m).padStart(2,'0')}`:`cross:${ds}:${de}`;
  const period=sameMonth?(a.d===b.d?String(a.d).padStart(2,'0'):`${String(a.d).padStart(2,'0')}–${String(b.d).padStart(2,'0')}`):`${String(a.d).padStart(2,'0')}/${String(a.m).padStart(2,'0')}–${String(b.d).padStart(2,'0')}/${String(b.m).padStart(2,'0')}${a.y!==b.y?`/${b.y}`:''}`;
  const key=`${monthKey}|${time}`;
  if(!grouped.has(key))grouped.set(key,{month:sameMonth?`/${String(a.m).padStart(2,'0')}`:'',time,periods:new Set()});
  grouped.get(key).periods.add(period);
 }
 const parts=[...grouped.values()].map(x=>`${[...x.periods].join(', ')}${x.month} · ${x.time}`);
 return parts.length?'Chius. '+parts.join(' | '):'';
}
function conciseIssues(issues){
 return (Array.isArray(issues)?issues:[]).filter(v=>!/^CHIUSURA DIURNA PROGRAMMATA\s*:/i.test(String(v))).map(v=>/^Chiusura area segnalata|^Chiusura dell’intera area/i.test(String(v))?'Chiusura senza orari leggibili: verifica manualmente.':String(v));
}
function clearResolvedMimitIssues(item){
 if(!item||typeof item!=='object')return false;
 let changed=false;
 const resolved=/^(?:MIMIT: nessuna corrispondenza certa|Prezzo MIMIT non verificato da oltre 30 giorni|Prezzo GPL da inserire manualmente|Prezzo GPL non presente|Prezzo GPL presente ma non riconosciuto|Prezzo GPL mancante)/i;
 for(const field of ['importIssues','issues'])if(Array.isArray(item[field])){const next=item[field].filter(v=>!resolved.test(String(v)));if(next.length!==item[field].length){item[field]=next;changed=true}}
 if(priceOK(item.gpl))item.importMissingGpl=false;
 return changed;
}
function clearMimitReview(item){
 if(!item||typeof item!=='object')return;
 item.mimitNeedsReview=false;delete item.mimitReviewReason;delete item.mimitReviewSnapshot;
 clearResolvedMimitIssues(item);
}
function setPersonalPrice(item,price,stamp=Date.now(),source='modifica manuale'){
 if(!item||!priceOK(price))return false;
 item.previousPriceSource=item.src||item.importSource||item.previousPriceSource||'';
 recordPriceObservation(item,price,stamp,'inserito da te','user',{mode:item.priceMode||'',snapshotDate:item.mimitSnapshotDate||'',communicatedAt:item.mimitCommunicatedAt||0});
 item.gpl=Number(Number(price).toFixed(3));item.ts=stamp;item.src='inserito da te';item.priceOwner='user';
 item.priceConfirmed=false;delete item.priceConfirmedAt;delete item.priceConfirmedSource;
 item.priceManualAt=stamp;item.priceManualSource=source;item.reviewStatus='manual';item.reviewedAt=stamp;
 item.mimitSkipConfirmed=true;
 item.importMissingGpl=false;clearMimitReview(item);
 for(const field of ['importIssues','issues'])if(Array.isArray(item[field]))item[field]=item[field].filter(v=>!/prezzo GPL non presente|prezzo GPL presente ma non riconosciuto|prezzo GPL da inserire|prezzo importato .* non applicato|mantenuto il tuo prezzo personale/i.test(String(v)));
 return true;
}
function confirmPriceForStation(station){
 if(!station||!priceOK(station.gpl)||station.priceOwner==='user')return false;
 const now=Date.now(),source=station.src||station.importSource||'fonte importata';
 station.priceOwner='user';station.priceConfirmed=true;station.priceConfirmedAt=now;station.priceConfirmedSource=source;
 station.priceManualAt=0;station.priceManualSource='';station.reviewStatus='confirmed';station.reviewedAt=now;station.mimitSkipConfirmed=true;clearMimitReview(station);
 recordPriceObservation(station,station.gpl,now,`confermato da te · ${source}`,'user',{mode:station.priceMode||'',snapshotDate:station.mimitSnapshotDate||'',communicatedAt:station.mimitCommunicatedAt||0});
 station.importIssues=(station.importIssues||[]).filter(v=>!/prezzo GPL non presente|prezzo GPL presente ma non riconosciuto|prezzo GPL da inserire manualmente|prezzo importato .* non applicato/i.test(String(v)));
 station.importMissingGpl=false;
 return true;
}
function confirmPendingPrice(item){
 if(!item||!priceOK(item.gpl)||item.priceOwner==='user')return false;
 const now=Date.now(),source=item.src||item.importSource||'fonte importata';
 item.priceOwner='user';item.priceConfirmed=true;item.priceConfirmedAt=now;item.priceConfirmedSource=source;
 item.priceManualAt=0;item.priceManualSource='';item.reviewStatus='confirmed';item.reviewedAt=now;item.mimitSkipConfirmed=true;clearMimitReview(item);
 recordPriceObservation(item,item.gpl,now,`confermato da te · ${source}`,'user',{mode:item.priceMode||'',snapshotDate:item.mimitSnapshotDate||'',communicatedAt:item.mimitCommunicatedAt||0});
 item.issues=(item.issues||[]).filter(v=>!/prezzo GPL non presente|prezzo GPL presente ma non riconosciuto|prezzo GPL da inserire/i.test(String(v)));
 return true;
}
function overwritePrompt(source,count){
 if(!count)return false;
 return confirm(`La nuova rilevazione ${source} contiene ${count} prezzo/i GPL diverso/i da quelli che hai inserito o confermato personalmente.\n\nVuoi sostituire i tuoi prezzi con quelli della nuova rilevazione, anche se il tuo dato personale è più recente?\n\nOK = Sì, sostituisci i prezzi diversi.\nAnnulla = No, mantieni i tuoi prezzi.`);
}
function priceOK(p){return Number.isFinite(+p)&&+p>=.3&&+p<=3}
function workbookAreaKey(x){
 const name=String(x?.name||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\([^)]*\)/g,'').replace(/[^a-z0-9]/g,'');
 return `${x?.dir||'?'}|${name}`;
}
function isPrezziBenzinaArea(x){
 return x?.sourceTag==='PB'||/\(\s*PB\s*\)/i.test(String(x?.name||''))||/prezzi\s*benzina/i.test(`${x?.src||''} ${x?.importSource||''}`);
}
function prezziBenzinaMatch(station){
 if(!station||typeof station!=='object')return {url:'https://www.prezzibenzina.it/',direct:false,id:''};
 const id=String(station.pbId||PREZZI_BENZINA_IDS[workbookAreaKey(station)]||'').trim();
 return /^\d{3,8}$/.test(id)
  ?{url:`https://www.prezzibenzina.it/distributori/${id}`,direct:true,id}
  :{url:'https://www.prezzibenzina.it/',direct:false,id:''};
}
function prezziBenzinaUrl(station){return prezziBenzinaMatch(station).url;}
function prezziBenzinaLinkHtml(station,className='pb-link'){
 const match=prezziBenzinaMatch(station),label=match.direct?'Apri su Prezzi Benzina':'Cerca su Prezzi Benzina';
 const title=match.direct?'Apri la scheda del distributore su Prezzi Benzina':'ID del distributore non ancora verificato: apre Prezzi Benzina per la ricerca manuale';
 return `<a class="${className}" href="${match.url}" target="_blank" rel="noopener noreferrer" title="${title}">${label}</a>`;
}
function applyWorkbookMetadata(station,source=null){
 if(!station||typeof station!=='object')return station;
 if(!station.pbId){const pb=PREZZI_BENZINA_IDS[workbookAreaKey(station)];if(pb)station.pbId=pb;}
 // BEST non è un'etichetta fissa del vecchio Excel: viene sempre calcolato
 // dal prezzo GPL minimo corrente dell'intera direzione (incluse le aree PB).
 delete station.bestStop;
 if(source==='Autostrade.it')station.sourceTag='Autostrade';
 else if(source==='Prezzi Benzina')station.sourceTag='PB';
 else if(isPrezziBenzinaArea(station))station.sourceTag='PB';
 return station;
}
function recordPriceObservation(station,price,ts,source,owner='imported',metadata={}){
 if(!station||!priceOK(price))return;
 if(!Array.isArray(station.priceHistory))station.priceHistory=[];
 const entry={price:+Number(price).toFixed(3),ts:Number(ts)||Date.now(),source:String(source||'fonte non indicata'),owner:owner==='user'?'user':'imported'};
 if(metadata&&typeof metadata==='object'){
  if(metadata.mode)entry.mode=String(metadata.mode);
  if(metadata.snapshotDate)entry.snapshotDate=String(metadata.snapshotDate);
  if(Number(metadata.communicatedAt)>0)entry.communicatedAt=Number(metadata.communicatedAt);
 }
 const last=station.priceHistory[station.priceHistory.length-1];
 if(last&&last.owner===entry.owner&&last.source===entry.source&&Math.abs(Number(last.price)-entry.price)<.0005&&Number(last.ts)===entry.ts){Object.assign(last,entry);return;}
 station.priceHistory.push(entry);
 station.priceHistory=station.priceHistory.slice(-30);
}
function stationPriceTrend(station){
 const history=Array.isArray(station?.priceHistory)?station.priceHistory.filter(x=>priceOK(x.price)&&Number.isFinite(Number(x.ts))).sort((a,b)=>Number(a.ts)-Number(b.ts)):[];
 // Confrontiamo solo rilevazioni della stessa natura: prezzi importati con prezzi
 // importati, oppure prezzi realmente pagati/inseriti dall'utente con prezzi utente.
 // Non mescoliamo un prezzo pagato al distributore con un listino Autostrade.
 const owner=station?.priceOwner==='user'?'user':'imported';
 const currentSource=owner==='imported'?String(station?.src||''):station?.priceConfirmed?`confermato da te · ${station.priceConfirmedSource||station.src||''}`:String(station?.src||'');
 const series=history.filter(x=>(x.owner==='user'?'user':'imported')===owner&&(!currentSource||String(x.source||'')===currentSource));
 if(series.length<2)return null;
 const previous=series[series.length-2],current=series[series.length-1],delta=Number(current.price)-Number(previous.price);
 return{delta,previous:Number(previous.price),current:Number(current.price),at:Number(current.ts),source:current.source||'',owner};
}
function directionalImportedMeanTrend(positioned){
 const sources=new Map(),sourceStationsBySource=new Map();
 for(const station of positioned){
  const stationKey=String(station.id??workbookAreaKey(station));
  for(const item of Array.isArray(station.priceHistory)?station.priceHistory:[]){
   const source=String(item?.source||'');
   if(item?.owner!=='imported'||!['MIMIT Osservaprezzi','Autostrade.it','Prezzi Benzina'].includes(source)||!priceOK(item.price))continue;
   // Mantiene la copertura precedente: anche prezzi validi senza timestamp contano.
   if(!sourceStationsBySource.has(source))sourceStationsBySource.set(source,new Set());
   sourceStationsBySource.get(source).add(stationKey);
   const ts=Number(item.ts);if(!Number.isFinite(ts)||ts<=0)continue;
   if(!sources.has(source))sources.set(source,new Map());
   const rounds=sources.get(source);if(!rounds.has(ts))rounds.set(ts,new Map());
   rounds.get(ts).set(stationKey,Number(item.price));
  }
 }
 const candidates=[];
 for(const [source,group] of sources){
  const sourceStations=sourceStationsBySource.get(source)||new Set();
  const minCoverage=Math.max(3,Math.ceil(sourceStations.size*.75));
  const rounds=[...group.entries()].map(([ts,prices])=>({ts,count:prices.size,mean:[...prices.values()].reduce((a,b)=>a+b,0)/prices.size}))
   .filter(x=>x.count>=minCoverage).sort((a,b)=>a.ts-b.ts);
  if(rounds.length>=2){const previous=rounds.at(-2),current=rounds.at(-1);candidates.push({source,previous,current,latest:current.ts});}
 }
 if(!candidates.length)return null;
 candidates.sort((a,b)=>b.latest-a.latest||(a.source==='MIMIT Osservaprezzi'?-1:1));
 const {source,previous,current}=candidates[0];
 return{source,previous:previous.mean,current:current.mean,delta:current.mean-previous.mean,previousAt:previous.ts,at:current.ts,previousCount:previous.count,count:current.count};
}

/* I prezzi inseriti o pagati dall'utente sono protetti dalle importazioni successive. */
function applyImportedPrice(station,price,source,stamp,force=false,metadata={}){
 if(!station||!priceOK(price))return 'invalid';
 recordPriceObservation(station,price,stamp,source,'imported',metadata);
 if(station.priceOwner==='user'){
  station.lastImported={gpl:price,ts:stamp,src:source,...metadata};
  // Un prezzo uguale non richiede una conferma e non deve perdere la protezione personale.
  if(Math.abs(Number(station.gpl)-Number(price))<.0005){station.lastImported.same=true;return 'same'}
  station.lastImported.same=false;
  if(!force)return 'protected';
 }
 const replacedPersonal=station.priceOwner==='user'&&force;
 if(replacedPersonal){
  station.previousPersonalPrice={gpl:station.gpl,ts:station.ts,src:station.src,confirmed:!!station.priceConfirmed,confirmedAt:station.priceConfirmedAt||0};
  station.reviewStatus='overwritten';station.reviewedAt=Number(stamp)||Date.now();station.priceOverwrittenAt=Number(stamp)||Date.now();
  delete station.priceConfirmed;delete station.priceConfirmedAt;delete station.priceConfirmedSource;
 }
 station.gpl=price;station.ts=stamp;station.src=source;station.priceOwner='imported';delete station.lastImported;delete station.mimitSkipConfirmed;applyWorkbookMetadata(station,source);
 if(source==='MIMIT Osservaprezzi'){
  station.priceMode=metadata.mode||'';station.mimitSnapshotDate=metadata.snapshotDate||'';
  station.mimitCommunicatedAt=Number(metadata.communicatedAt)||0;station.mimitGeneratedAt=metadata.generatedAt||'';
 }
 return 'updated';
}

/* ---------- prezzi automatici MIMIT: snapshot ufficiale delle ore 08:00 ---------- */
const MIMIT_SOURCE='MIMIT Osservaprezzi',MIMIT_KEY='gplapp.mimitLastManualSync';
function mimitNameKey(value){return GPLAreaNormalization.normalizeMimitName(value);}
function mimitRoadCompatible(station,item){
 const roadCode=value=>{const m=String(value||'').toUpperCase().match(/\bA\s*0*(\d{1,2})\b/);return m?'A'+Number(m[1]):''};
 const sr=roadCode(station?.ramo||''),mr=roadCode(item?.autostrada||item?.indirizzo||'');
 // Per un abbinamento automatico devono essere noti e coincidenti entrambi i rami.
 return !!sr&&!!mr&&sr===mr;
}
function mimitAddressKm(item){
 const value=String(item?.indirizzo||'');
 const match=value.match(/\bkm\.?\s*(\d{1,4})(?:[.,](\d{1,3}))?(?:\s*\+\s*(\d{1,3}))?/i);
 if(!match)return null;
 const base=Number(match[1]);
 if(!Number.isFinite(base))return null;
 if(match[3])return base+Number(match[3])/1000;
 if(match[2])return base+Number('0.'+match[2]);
 return base;
}
function mimitDistanceKm(a,b){
 const valid=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(Number(v));
 if(![a?.latitudine,a?.longitudine,b?.latitudine,b?.longitudine].every(valid))return Infinity;
 const lat1=Number(a.latitudine),lon1=Number(a.longitudine),lat2=Number(b.latitudine),lon2=Number(b.longitudine);
 const rad=v=>v*Math.PI/180,R=6371,dLat=rad(lat2-lat1),dLon=rad(lon2-lon1);
 const q=Math.sin(dLat/2)**2+Math.cos(rad(lat1))*Math.cos(rad(lat2))*Math.sin(dLon/2)**2;
 return 2*R*Math.asin(Math.min(1,Math.sqrt(q)));
}
function mimitSamePhysicalStation(a,b){
 if(!a||!b||!mimitRoadCompatible({ramo:a.autostrada},{autostrada:b.autostrada}))return false;
 const geo=mimitDistanceKm(a,b),ka=mimitAddressKm(a),kb=mimitAddressKm(b);
 if(geo<=0.65&&(!(ka!==null&&kb!==null)||Math.abs(ka-kb)<=1.5))return true;
 return false;
}
function freshestMimitCandidate(candidates){
 if(candidates.length===1)return candidates[0];
 const sameSite=candidates.every((candidate,i)=>i===0||mimitSamePhysicalStation(candidates[0],candidate));
 if(!sameSite)return null;
 return [...candidates].sort((a,b)=>(Number(b.communicatedAt)||0)-(Number(a.communicatedAt)||0)||Number(a.gpl)-Number(b.gpl)||String(a.id).localeCompare(String(b.id)))[0];
}
function mimitMatch(station,list){
 if(!station||!Array.isArray(list))return null;
 const key=mimitNameKey(station.name);if(key.length<4)return null;
 // Un ID precedente è riutilizzabile anche se il generatore ha raggruppato
 // più identificativi MIMIT della stessa pompa fisica.
 if(station.mimitId){
  const known=list.find(x=>(String(x.id)===String(station.mimitId)||(Array.isArray(x.ids)&&x.ids.map(String).includes(String(station.mimitId))))&&mimitNameKey(x.nome)===key&&mimitRoadCompatible(station,x));
  if(known)return known;
 }
 const exact=list.filter(x=>mimitNameKey(x.nome)===key&&mimitRoadCompatible(station,x));
 if(exact.length===1){
  const stationKm=Number(station.km),candidateKm=mimitAddressKm(exact[0]);
  return hasNum(stationKm)&&candidateKm!==null&&Math.abs(stationKm-candidateKm)>3?null:exact[0];
 }
 if(exact.length>1){
  // Prima accorpa solo record che descrivono la stessa pompa fisica: in quel caso
  // prevale la comunicazione più recente, anche se un duplicato non riporta il km.
  const sameSite=freshestMimitCandidate(exact);
  if(sameSite)return sameSite;
  // Se sono impianti distinti, usa la progressiva solo quando un candidato è
  // nettamente più vicino e resta entro 2 km dalla posizione dichiarata.
  const stationKm=Number(station.km),ranked=exact.map(x=>({x,delta:hasNum(stationKm)&&mimitAddressKm(x)!==null?Math.abs(stationKm-mimitAddressKm(x)):Infinity})).sort((a,b)=>a.delta-b.delta);
  if(ranked[0].delta<=2&&(ranked.length===1||ranked[1].delta-ranked[0].delta>=.25))return ranked[0].x;
  return null;
 }
 return null;
}
function mimitPriceAgeDays(station,now=Date.now()){
 if(station?.src!=='MIMIT Osservaprezzi')return null;
 const communicated=Number(station.mimitCommunicatedAt)||0;
 if(!communicated)return Infinity;
 return Math.max(0,Math.floor((now-communicated)/DAY));
}
function priceTooOldForPlanning(station,now=Date.now()){
 if(!priceOK(station?.gpl)||station?.priceOwner==='user')return false;
 const age=mimitPriceAgeDays(station,now);
 return age===Infinity||(age!==null&&age>30);
}
function priceEligibleForPlanning(station,now=Date.now()){
 return priceOK(station?.gpl)&&!priceTooOldForPlanning(station,now);
}
// Restituisce il giorno di aggiornamento del prezzo, non quello di generazione
// del file MIMIT. Per MIMIT prevale la comunicazione del gestore; per i prezzi
// personali la data di inserimento/conferma; per le altre fonti il timestamp importato.
function romeCalendarDayNumber(value){
 const date=value instanceof Date?value:new Date(Number(value));
 if(!Number.isFinite(date.getTime()))return NaN;
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
 const part=type=>Number(parts.find(item=>item.type===type)?.value);
 const year=part('year'),month=part('month'),day=part('day');
 return Number.isFinite(year)&&Number.isFinite(month)&&Number.isFinite(day)?Math.floor(Date.UTC(year,month-1,day)/DAY):NaN;
}
function priceUpdatedDayNumber(station){
 if(!station||!priceOK(station.gpl))return NaN;
 if(station.priceOwner==='user'){
  const userStamp=Number(station.priceManualAt)||Number(station.priceConfirmedAt)||Number(station.reviewedAt)||Number(station.ts)||0;
  if(userStamp>0)return romeCalendarDayNumber(userStamp);
 }
 if(station.src==='MIMIT Osservaprezzi'||/mimit/i.test(String(station.src||station.importSource||''))){
  const communicated=Number(station.mimitCommunicatedAt)||0;
  if(communicated>0)return romeCalendarDayNumber(communicated);
  const snapshot=String(station.mimitSnapshotDate||'');
  if(/^\d{4}-\d{2}-\d{2}$/.test(snapshot)){
   const [year,month,day]=snapshot.split('-').map(Number);
   return Math.floor(Date.UTC(year,month-1,day)/DAY);
  }
 }
 const imported=Number(station.ts)||Number(station.importedAt)||0;
 if(imported>0)return romeCalendarDayNumber(imported);
 const owner=station.priceOwner==='user'?'user':'imported';
 const history=(Array.isArray(station.priceHistory)?station.priceHistory:[])
  .filter(item=>priceOK(item?.price)&&Math.abs(Number(item.price)-Number(station.gpl))<.0005&&(item.owner==='user'?'user':'imported')===owner)
  .sort((a,b)=>Number(b.ts||0)-Number(a.ts||0));
 if(history.length){
  const latest=history[0];
  const stamp=owner==='imported'&&Number(latest.communicatedAt)>0?Number(latest.communicatedAt):Number(latest.ts)||0;
  if(stamp>0)return romeCalendarDayNumber(stamp);
  if(/^\d{4}-\d{2}-\d{2}$/.test(String(latest.snapshotDate||''))){const [year,month,day]=latest.snapshotDate.split('-').map(Number);return Math.floor(Date.UTC(year,month-1,day)/DAY);}
 }
 return NaN;
}
function priceAgeInfo(station,now=Date.now()){
 const updatedDay=priceUpdatedDayNumber(station),todayDay=romeCalendarDayNumber(now);
 if(!Number.isFinite(updatedDay)||!Number.isFinite(todayDay))return{days:null,label:'data n/d',tone:'unknown'};
 const days=todayDay-updatedDay;
 if(days<0)return{days:null,label:'data n/d',tone:'unknown'};
 const label=days===0?'oggi':days===1?'1 giorno':`${days} giorni`;
 const tone=days<=2?'fresh':days<=14?'aging':'old';
 return{days,label,tone};
}
function priceAgeInlineHtml(station,now=Date.now()){
 if(!priceOK(station?.gpl))return '';
 const info=priceAgeInfo(station,now);
 return `<span class="price-age-inline price-age-${info.tone}" title="Ultimo aggiornamento del prezzo">(${esc(info.label)})</span>`;
}
function priceFreshnessNote(station,now=Date.now()){
 const age=mimitPriceAgeDays(station,now);
 if(age===Infinity)return 'Comunicazione MIMIT non disponibile: prezzo da verificare.';
 if(age===null||age<=14)return '';
 if(age>30&&station?.priceOwner!=='user')return `Comunicazione MIMIT di ${age} giorni fa: escluso da BEST e Piano finché non viene confermato o aggiornato.`;
 return `Ultima comunicazione MIMIT ${age} giorni fa: verifica consigliata (avviso di anzianità, non prova di prezzo errato).`;
}
function actionableImportIssues(station){
 const issues=Array.isArray(station?.importIssues)?station.importIssues:[];
 return issues.filter(value=>{
  const message=String(value||'').trim();
  if(!message)return false;
  // Le chiusure strutturate sono mostrate separatamente da ev/unavailable.
  if(/^CHIUSURA DIURNA PROGRAMMATA\s*:/i.test(message))return false;
  if(/^Prezzo importato .* non applicato/i.test(message))return !!lastImportedPriceLabel(station);
  if(/^(?:Prezzo GPL da inserire manualmente|Prezzo GPL non presente nell'elenco|Prezzo GPL presente ma non riconosciuto)/i.test(message))return !priceOK(station?.gpl);
  if(/^La lista attuale non riporta un prezzo GPL/i.test(message))return true;
  if(/Km autostradale non riconosciuto/i.test(message))return !hasNum(station?.km);
  if(/Posizione progressiva stimata/i.test(message))return !hasNum(station?.d);
  if(/^Chiusura area segnalata|^Chiusura dell[’']intera area/i.test(message))return hasRecentUnparsedClosure(station);
  return true;
 });
}
function stationHasPriceIssue(station){
 if(!station)return false;
 return actionableImportIssues(station).length>0||!!station.mimitNeedsReview||priceTooOldForPlanning(station)||!!lastImportedPriceLabel(station);
}
function stationNeedsAttention(station){
 if(!station)return false;
 return stationHasPriceIssue(station)||stationHasRecentClosureInfo(station);
}
function mimitSnapshotAgeDays(date){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(String(date||'')))return null;
 const today=new Date(),snapshot=new Date(date+'T12:00:00');
 const localToday=new Date(today.getFullYear(),today.getMonth(),today.getDate());
 const localSnapshot=new Date(snapshot.getFullYear(),snapshot.getMonth(),snapshot.getDate());
 return Math.round((localToday-localSnapshot)/DAY);
}
function mimitSnapshotLabel(data){
 const date=String(data?.estrazione||'');
 const d=/^\d{4}-\d{2}-\d{2}$/.test(date)?new Date(date+'T12:00:00').toLocaleDateString('it-IT'):'data non disponibile';
 return `prezzi in vigore alle 08:00 del ${d}`;
}
function mimitSnapshotExplanation(data,generated){
 const date=String(data?.estrazione||''),days=mimitSnapshotAgeDays(date);
 const valid=/^\d{4}-\d{2}-\d{2}$/.test(date)?new Date(date+'T12:00:00').toLocaleDateString('it-IT'):'data non disponibile';
 const age=days===null?'':days===0?'rilevazione di oggi':`rilevazione di ${days} ${days===1?'giorno':'giorni'} fa`;
 return `Lo snapshot è la fotografia dei prezzi comunicati dai gestori e in vigore alle 08:00 del ${valid} (${age}). “File elaborato” indica quando è stato generato questo archivio, non quando i prezzi sono stati rilevati. Il dato MIMIT non è in tempo reale.`;
}
function emptyMimitCounters(){return{updated:0,updatedPending:0,overwritten:0,kept:0,samePersonal:0,newer:0,stale:0,manuallyHandled:0,missing:[]}}
function mimitReportDirection(station,knownAreas=[]){
 const direct=station?.dir||station?.explicitDir;
 if(direct==='GN'||direct==='NG')return direct;
 const key=mimitNameKey(station?.name);
 if(!key)return 'unknown';
 const matches=knownAreas.filter(x=>mimitNameKey(x?.name)===key&&['GN','NG'].includes(x?.dir));
 const dirs=[...new Set(matches.map(x=>x.dir))];
 return dirs.length===1?dirs[0]:'unknown';
}
function aggregateMimitCounters(report){
 const total=emptyMimitCounters(),missingKeys=new Map();
 for(const dir of ['GN','NG','unknown']){
  const row=report[dir]||emptyMimitCounters();
  for(const key of ['updated','updatedPending','overwritten','kept','samePersonal','newer','stale','manuallyHandled'])total[key]+=Number(row[key])||0;
  for(const name of row.missing||[]){
   const clean=String(name).trim();
   if(!clean)continue;
   const key=`${dir}|${clean.toLowerCase()}`;
   const label=dir==='GN'?'Genova → Napoli':dir==='NG'?'Napoli → Genova':'Direzione non determinabile';
   if(!missingKeys.has(key))missingKeys.set(key,`${label}: ${clean}`);
  }
 }
 total.missing=[...missingKeys.values()];
 return total;
}
function staleAlreadyCounted(station,item){
 return station?.src===MIMIT_SOURCE&&station.priceOwner!=='user'&&Number(station.mimitCommunicatedAt)===Number(item?.communicatedAt)&&Math.abs(Number(station.gpl)-Number(item?.gpl))<.0005;
}
function renderMimitCounters(title,row,opts={}){
 const missing=[...new Set((row.missing||[]).filter(Boolean))];
 const metrics=[
  ['Prezzi GPL aggiornati',row.updated],
  ['Personali sovrascritti con autorizzazione',row.overwritten],
  ['Personali diversi conservati',row.kept],
  ['Personali già coincidenti',row.samePersonal],
  ['Importazioni più recenti mantenute',row.newer],
  ['Prezzi comunicati da oltre 30 giorni',row.stale||0],
  ['Aree non abbinate ma verificate manualmente',row.manuallyHandled||0],
  ['Aree senza corrispondenza certa',missing.length]
 ];
 const cards=metrics.map(([label,value])=>`<div class="mimit-metric"><span>${label}</span><b>${value}</b></div>`).join('');
 const pending=row.updatedPending?`<small>${row.updatedPending} aggiornamenti riguardano aree ancora da posizionare.</small>`:'';
 const missingLine=missing.length?`<small class="wa mimit-missing">Da verificare: ${missing.map(esc).join(', ')}. Nessun prezzo assegnato automaticamente.</small>`:'<small class="good mimit-missing">Nessuna area senza corrispondenza certa.</small>';
 return `<section class="mimit-report-section${opts.total?' mimit-report-total':''}"><b class="mimit-report-title">${title}</b><div class="mimit-report-grid">${cards}</div>${pending}${missingLine}</section>`;
}
function isJourneyInProgress(state=S){
 const trip=state?.trip||{};
 if(trip.status==='active')return true;
 if(trip.status==='planned')return false;
 return Number(trip.pos)>0||(Array.isArray(state?.log)&&state.log.some(x=>x?.inTrip!==false))||!!trip.initialEstimate;
}
function shouldDeferCloudSync(state=S){return isJourneyInProgress(state)}
function shouldInvalidatePlanAfterMimitSync(planRelevantChange,state=S){
 return !!planRelevantChange&&!isJourneyInProgress(state);
}
function mimitPlanPriceChanged(before,after,now=Date.now()){
 const oldPrice=Number(before?.gpl),newPrice=Number(after?.gpl);
 const valueChanged=!(Number.isFinite(oldPrice)&&Number.isFinite(newPrice))||Math.abs(oldPrice-newPrice)>=.0005;
 return valueChanged||priceEligibleForPlanning(before,now)!==priceEligibleForPlanning(after,now);
}

async function syncMimit(manual){
 const say=h=>{const el=$('#autor');if(el)el.innerHTML=h};
 let data;
 try{const r=await fetch('prezzi.json',{cache:'no-store'});if(!r.ok)throw new Error('HTTP '+r.status);data=await r.json()}
 catch(e){say('<div class="issue-box"><b class="er">Prezzi automatici non disponibili</b><small>Non riesco a leggere prezzi.json (offline o file non ancora pubblicato). Rimangono disponibili gli ultimi prezzi salvati nell’app.</small></div>');return}
 const list=(Array.isArray(data?.impianti)?data.impianti:[]).filter(x=>x&&x.nome&&priceOK(x.gpl));
 if(!list.length){say('<div class="issue-box"><b class="wa">Archivio prezzi MIMIT non ancora popolato</b><small>Apri GitHub → Actions → Aggiorna prezzi GPL → Esegui workflow. I prezzi già inseriti nell’app restano disponibili.</small></div>');return}
 const allAreas=[...S.st,...S.ign];
 const personalConflicts=allAreas.filter(st=>{if(st.priceOwner!=='user')return false;const match=mimitMatch(st,list);return !!match&&priceOK(match.gpl)&&Math.abs(Number(st.gpl)-Number(match.gpl))>=.0005}).length;
 const forcePersonal=manual&&personalConflicts?overwritePrompt('MIMIT',personalConflicts):false;
 const report={GN:emptyMimitCounters(),NG:emptyMimitCounters(),unknown:emptyMimitCounters()};
 const reportFor=st=>report[mimitReportDirection(st,S.st)];
 let changed=false,planRelevantChange=false;
 const snapshotDate=String(data.estrazione||''),snapshotTs=Number(data.snapshotTs)||Date.parse(snapshotDate+'T08:00:00')||0;
 const applyMimitToArea=(st,isPending=false)=>{
  const bucket=reportFor(st),m=mimitMatch(st,list);
  if(!m){
   // Se l'utente ha già controllato o corretto il prezzo, non riproporre la stessa
   // assenza di abbinamento a ogni import: resta conteggiata come gestione manuale.
   if(st.priceOwner==='user'&&st.mimitSkipConfirmed){bucket.manuallyHandled++;return;}
   bucket.missing.push(st.name||'Area senza nome');
   if(st.priceOwner!=='user'&&!st.mimitNeedsReview){st.mimitNeedsReview=true;st.mimitReviewReason='MIMIT: nessuna corrispondenza certa per nome, autostrada e posizione.';st.mimitReviewSnapshot=snapshotDate;changed=true;}
   return;
  }
  if(String(st.mimitId)!==String(m.id)){st.mimitId=m.id;changed=true}
  if(st.mimitNeedsReview){clearMimitReview(st);changed=true;}
  if(clearResolvedMimitIssues(st))changed=true;
  const stamp=Number(m.ts)||snapshotTs||Date.now();
  const metadata={mode:m.mode||'',snapshotDate,communicatedAt:Number(m.communicatedAt)||0,generatedAt:String(data.generatedAt||'')};
  const communicationAge=metadata.communicatedAt?Math.max(0,Math.floor((Date.now()-metadata.communicatedAt)/DAY)):Infinity;
  const isStale=communicationAge>30;
  if(isStale&&!staleAlreadyCounted(st,m))bucket.stale++;
  if(st.src===MIMIT_SOURCE&&st.priceOwner!=='user'&&Number(st.ts)===stamp&&Math.abs(Number(st.gpl)-m.gpl)<.0005&&String(st.priceMode||'')===String(metadata.mode||'')){
   const wasEligible=priceEligibleForPlanning(st);
   // generatedAt è solo l'ora di ricostruzione del file: non è un dato sul prezzo
   // e non deve provocare salvataggi, invalidazioni del piano o scritture cloud.
   const metaChanged=st.mimitSnapshotDate!==snapshotDate||Number(st.mimitCommunicatedAt)!==Number(metadata.communicatedAt);
   st.mimitSnapshotDate=snapshotDate;st.mimitCommunicatedAt=metadata.communicatedAt;
   recordPriceObservation(st,m.gpl,stamp,MIMIT_SOURCE,'imported',metadata);
   if(metaChanged){changed=true;if(wasEligible!==priceEligibleForPlanning(st))planRelevantChange=true;}
   return;
  }
  if(st.priceOwner!=='user'&&Number(st.ts)>stamp){bucket.newer++;return}
  const wasPersonal=st.priceOwner==='user';
  const beforePlanPrice={gpl:st.gpl,priceOwner:st.priceOwner,src:st.src,ts:st.ts,mimitCommunicatedAt:st.mimitCommunicatedAt};
  const status=applyImportedPrice(st,m.gpl,MIMIT_SOURCE,stamp,forcePersonal,metadata);
  if(status==='updated'){bucket.updated++;if(isPending)bucket.updatedPending++;if(wasPersonal)bucket.overwritten++;changed=true;if(mimitPlanPriceChanged(beforePlanPrice,st))planRelevantChange=true}
  else if(status==='protected'){bucket.kept++;changed=true}
  else if(status==='same'){bucket.samePersonal++;changed=true;}
 };
 S.st.forEach(st=>applyMimitToArea(st,false));
 S.ign.forEach(st=>applyMimitToArea(st,true));
 localStorage.setItem(MIMIT_KEY,String(Date.now()));
 const journeyActive=isJourneyInProgress();
 if(changed){
  // Durante un viaggio il piano già mostrato resta stabile. I dati importati sono
  // salvati sul dispositivo, ma la sincronizzazione cloud viene differita.
  if(journeyActive){persistLocal(true,false);cloud.dirty=true;}else save();
  if(shouldInvalidatePlanAfterMimitSync(planRelevantChange)){invalidatePlan();render()}
 }
 const generated=data.generatedAt?new Date(data.generatedAt).toLocaleString('it-IT',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Rome'}):'non indicato';
 const snapshotExplanation=mimitSnapshotExplanation(data,generated);
 const total=aggregateMimitCounters(report);
 const directionHtml=[
  renderMimitCounters('Genova → Napoli',report.GN),
  renderMimitCounters('Napoli → Genova',report.NG)
 ].join('');
 const unknownHasData=Object.values(report.unknown).some((v)=>typeof v==='number'?v>0:Array.isArray(v)?v.length>0:false);
 const unknownHtml=unknownHasData?renderMimitCounters('Direzione non determinabile',report.unknown):'';
 const totalHtml=renderMimitCounters('Totale generale · entrambe le direzioni',total,{total:true});
 const journeyNote=planRelevantChange&&journeyActive?'<small class="good">Prezzi aggiornati; il piano del viaggio in corso è stato conservato. Ricalcolalo quando avrai terminato il viaggio.</small>':'';
 // Le righe CSV malformate non contengono dati sufficienti per stabilire se
 // riguardino una delle nostre aree: non mostriamo quindi un avviso generico.
 // I conteggi restano nel file prezzi.json per diagnostica; gli eventuali
 // mancati abbinamenti delle aree preimpostate sono già elencati nel report sopra.
 say(`<div class="hint mimit-result"><b>Prezzi MIMIT · ${esc(mimitSnapshotLabel(data))}</b><br>File elaborato: ${esc(generated)}<br><small>${esc(snapshotExplanation)}</small>${journeyNote}<div class="mimit-report-heading">Esito per direzione</div>${directionHtml}${unknownHtml}${totalHtml}</div>`);
}


/* ---------- importazione liste: Autostrade.it e testo copiato da Prezzi Benzina ---------- */
function parseEvents(seg){
 const out=[],re=/dalle ore\s+(\d{1,2}):(\d{2})\s+alle ore\s+(\d{1,2}):(\d{2})\s+dal giorno\s+(\d{1,2})\/(\d{1,2})\/(\d{4})\s+al giorno\s+(\d{1,2})\/(\d{1,2})\/(\d{4})/gi;
 for(const m of String(seg||'').matchAll(re))out.push([+m[1],+m[2],+m[3],+m[4],`${m[7]}-${m[6]}-${m[5]}`,`${m[10]}-${m[9]}-${m[8]}`]);
 return out;
}
function extractAreaEvents(seg){
 const m=String(seg||'').match(/EVENTI_AREA\s*:\s*([\s\S]*?)(?=\n\s*(?:SERVIZI_GENERICI|SERVIZI_BRAND|Stazione di rifornimento|Stazione di ricarica elettrica)\s*:|$)/i);
 return m?m[1].split('\n').map(x=>x.replace(/^[-•\s]+/,'').trim()).filter(Boolean):[];
}
function isWholeStationClosure(note){
 const s=String(note||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 return /^(?:l['’]?\s*)?area di servizio\b[^,;]{0,120}\b(?:e['’]?|è)\s*chius/.test(s)
  || /^(?:la\s+)?stazione di rifornimento\b[^,;]{0,100}\b(?:e['’]?|è)\s*chius/.test(s)
  || /^(?:il\s+)?distributore\b[^,;]{0,100}\b(?:e['’]?|è)\s*chius/.test(s);
}
// La pianificazione considera solo la fascia 07:00–22:00. Le chiusure che
// toccano anche solo una parte di questa fascia vengono mantenute; quelle
// interamente notturne (ad es. 22:00–06:00) vengono ignorate.
function closureOverlapsDaytime(event){
 if(!Array.isArray(event)||event.length<6)return false;
 const [h1,m1,h2,m2,ds,de]=event;
 const hours=[h1,h2].map(Number),minutes=[m1,m2].map(Number);
 if(hours.some(v=>!Number.isInteger(v)||v<0||v>23)||minutes.some(v=>!Number.isInteger(v)||v<0||v>59))return false;
 const start=hours[0]*60+minutes[0],end=hours[1]*60+minutes[1];
 const dayStart=7*60,dayEnd=22*60;
 const validDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''))&&Number.isFinite(+new Date(v+'T00:00:00'));
 if(!validDate(ds)||!validDate(de))return false;
 if(end<=start){
  // Intervallo notturno: parte prima della mezzanotte e termina il giorno dopo.
  return start<dayEnd || end>dayStart;
 }
 return start<dayEnd && end>dayStart;
}
function extractDaytimeClosures(seg){
 const notes=extractAreaEvents(seg),events=[],keptNotes=[],unparsed=[];
 for(const note of notes){
  if(!isWholeStationClosure(note))continue;
  const parsed=parseEvents(note);
  if(!parsed.length){unparsed.push(note);continue;}
  for(const event of parsed){
   if(closureOverlapsDaytime(event)){events.push(event);keptNotes.push(note)}
  }
 }
 const unique=new Map(events.map(e=>[JSON.stringify(e),e]));
 return{events:[...unique.values()],notes:[...new Set(keptNotes)],unparsed:[...new Set(unparsed)]};
}
function explicitDirection(txt){
 const s=String(txt||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 // The destination in Autostrade's "Direzione ..." field is the safest source.
 if(/\b(genova|milano|pisa|lucca|nord)\b/.test(s))return 'NG';
 if(/\b(napoli|firenze|rosignano|livorno|sud)\b/.test(s))return 'GN';
 return null;
}
function directionFromText(txt,name=''){
 const s=String(txt||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const n=String(name||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const target=(s.match(/\bdirezione\s+([^,;\n]+)/i)||[])[1]||(s.match(/\bverso\s+([^,;\n]+)/i)||[])[1];
 if(target){const explicit=explicitDirection(target);if(explicit)return explicit}
 if(/napoli\s*(?:->|→|[-–])\s*genova/.test(s))return 'NG';
 if(/genova\s*(?:->|→|[-–])\s*napoli/.test(s))return 'GN';
 // In Autostrade's destination field this can be just a city name, without the word "Direzione".
 if(/^(?:genova|milano|napoli|firenze|rosignano|livorno|nord|sud)$/i.test(s.trim()))return explicitDirection(s);
 if(/\b(?:sud|ovest|south|west)\b/.test(s)||/\b(?:ovest|sud)\b/.test(n))return 'GN';
 if(/\b(?:nord|est|north|east)\b/.test(s)||/\b(?:est|nord)\b/.test(n))return 'NG';
 return null;
}
function parseAutostrade(lines){
 const ix=[];lines.forEach((l,i)=>{if(/^Autostrada\s*:/i.test(l))ix.push(i)});
 return ix.map((i,k)=>{
  let j=i-1;while(j>=0&&!lines[j])j--;
  const name=(lines[j]||'').replace(/^NOME_AREA\s*:\s*/i,'').trim(),end=ix[k+1]??lines.length,seg=lines.slice(i,end).join('\n');
  const dm=seg.match(/Direzione\s+([^,\n]+),?\s*al\s*km\s*([\d.,]+)/i)||seg.match(/km\s*([\d.,]+).*?Direzione\s+([^\n]+)/i);
  let dirT='',km=null;if(dm){if(/^Direzione/i.test(dm[0])){dirT=dm[1].trim();km=num(dm[2])}else{km=num(dm[1]);dirT=dm[2].trim()}}
  // Legge esclusivamente il prezzo GPL. Benzina, gasolio, metano, AdBlue,
  // ricariche elettriche e marchi/servizi non entrano nel modello dati.
  const gplLine=seg.match(/^\s*GPL\s*:\s*$/im)||seg.match(/^\s*GPL\s*:\s*(?:€\s*)?([\d]+[.,]\d{1,3})/im);
  const gm=seg.match(/^\s*GPL\s*:\s*(?:\n\s*)?(?:€\s*)?([\d]+[.,]\d{1,3})\s*(?:\/\s*L)?/im),gpl=gm?num(gm[1]):null;
  const rm=lines[i].match(/Autostrada\s*:\s*([A-Z0-9/]+)/i),branchM=seg.match(/RAMO\s*:\s*([\s\S]*?)(?=\n\s*Direzione\b|$)/i);
  const branchText=branchM?branchM[1].split('\n').map(v=>v.trim()).find(Boolean):'';
  const ramo=branchText|| (rm?road(rm[1]):''),closure=extractDaytimeClosures(seg),issues=[];
  if(!gplLine)issues.push('Prezzo GPL non presente nell’elenco: inseriscilo manualmente se il distributore lo vende.');
  else if(!priceOK(gpl))issues.push('Prezzo GPL presente ma non leggibile: inserimento manuale necessario.');
  if(!Number.isFinite(km))issues.push('Km autostradale non riconosciuto: posizione da completare manualmente.');
  closure.notes.forEach(note=>issues.push('CHIUSURA DIURNA PROGRAMMATA: '+note));
  closure.unparsed.forEach(note=>issues.push('Chiusura area segnalata ma orario/data non leggibili: verifica manualmente.'));
  return{name,ramo,km:Number.isFinite(km)?km:null,explicitDir:explicitDirection(dirT),dir:directionFromText(dirT,name),
   gpl:priceOK(gpl)?gpl:null,ev:closure.events,eventNotes:[...closure.notes,...closure.unparsed],
   unavailable:closure.unparsed.length>0,issues};
 }).filter(x=>x.name&&x.ramo);
}
function parseLoose(lines){
 const out=[];
 for(let i=0;i<lines.length;i++){
  let p=null;
  const nearby=lines.slice(Math.max(0,i-2),Math.min(lines.length,i+3));
  for(let k=0;k<nearby.length;k++){
   const ln=nearby[k];if(!/GPL/i.test(ln))continue;
   const m=ln.match(/GPL[^\d]{0,24}(\d{1,2}[.,]\d{2,3})|(\d{1,2}[.,]\d{2,3})[^\n]{0,16}GPL/i);
   if(m){p=num(m[1]||m[2]);break}
   for(let z=Math.max(0,k-1);z<=Math.min(nearby.length-1,k+1);z++){
    if(/benzina|gasolio|diesel/i.test(nearby[z]))continue;
    const pm=nearby[z].match(/(?:€\s*)?(\d[.,]\d{2,3})\s*(?:€|eur|€\/l|\/l)?/i);
    if(pm&&priceOK(num(pm[1]))){p=num(pm[1]);break}
   }
   if(p)break;
  }
  if(!priceOK(p))continue;
  const areaLines=lines.slice(Math.max(0,i-5),Math.min(lines.length,i+2));
  const roadMatch=(areaLines.join(' ').match(/\bA\s*0*\d{1,2}\b/i)||[])[0];
  const kmMatch=(areaLines.join(' ').match(/\bkm\.?\s*([\d.,]+)/i)||[])[1];
  const dir=directionFromText(areaLines.join(' '));
  const ignored=/^(?:gpl|benzina|gasolio|diesel|self|servito|self-service|prezzo|aggiornato|distanza|indicazioni|chiama|apri|chiuso|chiusa|aperta|area di servizio)$/i;
  let name='';
  for(let z=Math.min(i,lines.length-1);z>=Math.max(0,i-6);z--){const v=lines[z].replace(/\s+/g,' ').trim();if(v.length>2&&/[a-zàèìòù]/i.test(v)&&!ignored.test(v)&&!/^(?:direzione|verso|autostrada|km\b|gpl\b|benzina\b|gasolio\b|diesel\b)/i.test(v)&&!/\bA\s*0*\d{1,2}\b.*\bkm\.?\s*\d|GPL|\d[.,]\d{2,3}\s*€|km\.?\s*\d/i.test(v)){name=v;break}}
  if(!name)continue;
  const item={name,ramo:roadMatch?road(roadMatch):'',km:kmMatch?num(kmMatch):null,dir,explicitDir:explicitDirection((areaLines.join(' ').match(/Direzione\s+([^,;]+)/i)||[])[1]||''),gpl:p,ev:[],eventNotes:[],issues:[]};
  if(!out.some(x=>nk(x.name)===nk(item.name)&&x.ramo===item.ramo))out.push(item);
 }
 return out;
}
function parse(txt){
 const lines=String(txt||'').replace(/\r/g,'').split('\n').map(x=>x.trim()).filter(x=>x.length<500);
 const a=parseAutostrade(lines),b=a.length?[]:parseLoose(lines),all=[...a];
 b.forEach(x=>{const z=all.find(y=>nk(y.name)===nk(x.name)&&(y.ramo===x.ramo||!x.ramo||!y.ramo));if(z){if(!z.gpl)z.gpl=x.gpl;if(!z.ramo)z.ramo=x.ramo;if(!Number.isFinite(z.km))z.km=x.km;if(!z.dir)z.dir=x.dir}else all.push(x)});
 return all;
}

/* ---------- disponibilità aree: chiusure ed ETA prudenziale ---------- */
function closedDuring(s,from,to=from){
 const events=relevantClosureEvents(s);if(!events.length)return false;
 const a=+new Date(from),b=+new Date(to);if(!Number.isFinite(a)||!Number.isFinite(b))return false;
 for(const e of events){
  const [h1,m1,h2,m2,ds,de]=e;let day=new Date(ds+'T00:00:00');const last=new Date(de+'T00:00:00');
  if(!Number.isFinite(+day)||!Number.isFinite(+last))continue;
  const cross=(h2*60+m2)<=(h1*60+m1);
  // When an overnight event spans different dates (e.g. 10/12 to 11/12),
  // the final date is the morning when that single closure ends. Do not invent
  // another closure starting on the final date.
  const sameDate=day.getFullYear()===last.getFullYear()&&day.getMonth()===last.getMonth()&&day.getDate()===last.getDate();
  const limit=cross&&!sameDate?new Date(last.getFullYear(),last.getMonth(),last.getDate()):new Date(last.getFullYear(),last.getMonth(),last.getDate()+1);
  for(;day<limit;day=new Date(day.getFullYear(),day.getMonth(),day.getDate()+1)){
   const start=new Date(day);start.setHours(h1,m1,0,0);
   const end=new Date(day);end.setHours(h2,m2,0,0);if(cross)end.setDate(end.getDate()+1);
   if(+start<=b&&+end>=a)return true;
  }
 }
 return false;
}
function stationEtaWindow(x,dep){if(hasRecentUnparsedClosure(x))return true;const at=eta(x,dep);return closedDuring(x,at,new Date(+at+45*60e3))}

/* ---------- posizione progressiva e associazione aree nuove ---------- */
function estimateD(dir,ramo,km){
 if(!dir||!ramo||!hasNum(km))return null;
 const refs=S.st.filter(x=>x.dir===dir&&road(x.ramo)===road(ramo)&&hasNum(x.km)&&hasNum(x.d));
 if(!refs.length)return null;
 const ref=refs.sort((a,b)=>Math.abs(a.km-km)-Math.abs(b.km-km))[0];
 if(Math.abs(ref.km-km)>180)return null;
 const d=dir==='GN'?ref.d+(km-ref.km):ref.d+(ref.km-km);
 return d>=0&&d<=routeTotal(dir)?+d.toFixed(1):null;
}
function matchStation(x,dir){
 const pool=S.st.filter(t=>!dir||t.dir===dir);
 const exact=pool.filter(t=>routeAreaNorm(t.name)===routeAreaNorm(x.name));
 if(exact.length===1)return exact[0];
 if(exact.length>1)return null; // senza direzione non associare mai un prezzo alla corsia sbagliata
 if(hasNum(x.km)&&x.ramo){
  const candidates=pool.filter(t=>road(t.ramo)===road(x.ramo)&&hasNum(t.km)).sort((a,b)=>Math.abs(a.km-x.km)-Math.abs(b.km-x.km));
  if(candidates.length&&Math.abs(candidates[0].km-x.km)<=2){
   const tied=candidates.filter(t=>Math.abs(Math.abs(t.km-x.km)-Math.abs(candidates[0].km-x.km))<.01);
   return tied.length===1?candidates[0]:null;
  }
 }
 return null;
}
function pendingAreaKey(x){return nk(x?.name)+'|'+(x?.dir||'?')+'|'+road(x?.ramo||'')+'|'+(hasNum(x?.km)?(+x.km).toFixed(1):'?')}
function addPending(x){
 const key=pendingAreaKey(x),old=S.ign.find(y=>y.key===key);
 if(!old){S.ign.push({...x,key,issues:Array.isArray(x.issues)?x.issues:[]});return}
 const personal=old.priceOwner==='user'&&priceOK(old.gpl)?{
  gpl:old.gpl,ts:old.ts,src:old.src,priceOwner:old.priceOwner,priceConfirmed:old.priceConfirmed,
  priceConfirmedAt:old.priceConfirmedAt,priceConfirmedSource:old.priceConfirmedSource,priceManualAt:old.priceManualAt,
  priceManualSource:old.priceManualSource,previousPriceSource:old.previousPriceSource,reviewStatus:old.reviewStatus,
  reviewedAt:old.reviewedAt,mimitSkipConfirmed:old.mimitSkipConfirmed,priceHistory:old.priceHistory,lastImported:old.lastImported,previousPersonalPrice:old.previousPersonalPrice
 }:null;
 const mergedIssues=[...new Set([...(old.issues||[]),...(x.issues||[])])];
 Object.assign(old,{...x,key,issues:mergedIssues});
 if(personal){
  Object.assign(old,personal);
  if(priceOK(x.gpl)){
   const status=applyImportedPrice(old,x.gpl,x.src||x.importSource||'importazione',Number(x.ts)||Date.now(),!!x.forceImport,x.priceMetadata||{});
   if(status==='protected')old.issues=[...new Set([...(old.issues||[]),`Prezzo importato ${p3(x.gpl)} €/L non applicato: il tuo prezzo personale ha priorità.`])];
  }else old.issues=[...new Set([...(old.issues||[]),'La nuova lista non riporta un prezzo GPL: mantenuto il prezzo personale inserito o confermato.'])];
 }
}
function importAreaRecord(x,selectedDir,source,stamp,force){
 const dir=x.explicitDir||selectedDir,issues=[...(x.issues||[])];
 if(x.explicitDir&&x.explicitDir!==selectedDir)issues.unshift(`Direzione della scheda (${x.explicitDir==='GN'?'Genova → Napoli':'Napoli → Genova'}) diversa dalla lista selezionata: area assegnata alla direzione dichiarata.`);
 const arno=ARNO_ROUTE_POSITIONS[`${dir}|${routeAreaNorm(x.name)}`];
 const candidate={...x,dir,src:source,d:arno?arno.d:(dir&&hasNum(x.km)?estimateD(dir,x.ramo,+x.km):null)};
 let station=matchStation(candidate,dir),created=false;
 if(!station&&Number.isFinite(candidate.d)){
  const id=stamp+Math.floor(Math.random()*100000)+S.st.length;
  station={id,dir,name:x.name,ramo:x.ramo,km:hasNum(x.km)?+x.km:null,d:candidate.d,gpl:null,ts:0,src:source,priceOwner:'imported',ev:x.ev||[],eventNotes:x.eventNotes||[],unavailable:!!x.unavailable,closureUpdatedAt:source==='Autostrade.it'?stamp:0,importIssues:[],importedAt:stamp,importSource:source};
  S.st.push(station);created=true;issues.push('Posizione progressiva stimata usando l’area più vicina sullo stesso ramo: verifica il km da partenza se necessario.');
 }
 if(!station){
  const why=issues.slice();why.push('Posizione non calcolabile in modo affidabile: completare direzione, autostrada e km da partenza.');
  addPending({...candidate,dir,src:source,ts:stamp,d:null,closureUpdatedAt:source==='Autostrade.it'?stamp:0,issues:why,forceImport:!!force});
  return{status:'pending',issues:why,dir};
 }
 station.name=arno?arno.name:(x.name||station.name);station.ramo=arno?arno.ramo:(x.ramo||station.ramo);if(arno){station.d=arno.d;station.requiresManualProgress=false;station.routeProgressVersion=2;station.routeDistanceBasis='same-carriageway-milepost';station.routeProgressSource='verified-milepost';}station.pbId=arno?.pbId||station.pbId;applyWorkbookMetadata(station,source);
 // Non importare marchi, ristoro o servizi: al piano servono solo posizione, GPL e chiusure dell'area.
 delete station.fuelStation;delete station.serviceNotes;
 if(hasNum(x.km))station.km=+x.km;
 if(Number.isFinite(candidate.d))station.d=candidate.d;
 station.importedAt=stamp;station.importSource=source;if(source==='Autostrade.it'){station.eventNotes=x.eventNotes||[];delete station.serviceNotes;station.ev=x.ev||[];station.unavailable=!!x.unavailable;station.closureUpdatedAt=stamp;delete station.closureNeedsCheck;}
 const noGplIssue=issues.some(v=>/prezzo GPL non presente|prezzo GPL presente ma non riconosciuto/i.test(v));
 if(!priceOK(x.gpl)){
  if(station.priceOwner==='user'&&priceOK(station.gpl)){
   station.importIssues=issues.filter(v=>!/prezzo GPL non presente|prezzo GPL presente ma non riconosciuto/i.test(v));
   station.importIssues.push('La lista attuale non riporta un prezzo GPL: mantenuto il tuo prezzo personale inserito o confermato. Verifica comunque che sia ancora valido.');
  }else{
   station.gpl=null;station.ts=0;station.src='GPL non presente nell’ultima lista';station.priceOwner='imported';
   station.importIssues=issues;
  }
 }else{
  const status=applyImportedPrice(station,x.gpl,source,stamp,force);
  station.importIssues=issues.filter(v=>!/prezzo GPL non presente|prezzo GPL presente ma non riconosciuto/i.test(v));
  if(status==='protected')station.importIssues.push(`Prezzo importato ${p3(x.gpl)} €/L non applicato perché il tuo prezzo personale ha priorità.`);
  if(status==='invalid')station.importIssues.push('Prezzo GPL da verificare manualmente.');
 }
 station.importIssues=[...new Set(station.importIssues)];
 station.importHadGpl=priceOK(x.gpl);station.importMissingGpl=noGplIssue&&!priceOK(x.gpl);
 return{status:created?'created':'matched',station,issues:station.importIssues,dir};
}

/* ---------- stima benzina: serbatoio separato e uso solo come supporto ----------
   Se non viene inserita un'autonomia letta dal cruscotto, la stima deriva dai litri
   impostati (default 50 L al 50%) e dal consumo benzina appreso/configurato. */
function estimatePetrolTank(settings=S.set){
 const tankRaw=Number(settings?.tankB),levelRaw=Number(settings?.levelB),consRaw=Number(settings?.consB);
 const tank=Number.isFinite(tankRaw)&&tankRaw>=20&&tankRaw<=80?tankRaw:50;
 const levelPct=Number.isFinite(levelRaw)?Math.min(100,Math.max(0,levelRaw)):50;
 const cons=Number.isFinite(consRaw)&&consRaw>=3&&consRaw<=15?consRaw:5.7;
 const litres=tank*levelPct/100;
 return{tank,levelPct,cons,litres,rangeKm:litres*100/cons,reserveKm:Math.max(0,Number(settings?.bRes)||0)};
}
function petrolEstimateNeedsConfirmation(inputValue,trip=S.trip){
 return !Number.isFinite(optNum(inputValue))&&trip?.bEstimateConfirmed!==true;
}
function resolvePetrolRange(inputValue,trip=S.trip,settings=S.set){
 const manual=optNum(inputValue);
 if(Number.isFinite(manual)&&manual>=0){const estimate=estimatePetrolTank(settings),litres=manual*estimate.cons/100;return{...estimate,litres,km:manual,auto:false,source:'autonomia inserita'};}
 const estimate=estimatePetrolTank(settings);
 const sameSetup=trip?.bAuto===true&&String(trip?.b??'').trim()!==''&&Number.isFinite(Number(trip.b))&&
  Number(trip.bLevelPct)===estimate.levelPct&&Number(trip.bTankL)===estimate.tank&&Number(trip.bConsB)===estimate.cons;
 const km=sameSetup?Math.max(0,Number(trip.b)):estimate.rangeKm;
 return{...estimate,km,auto:true,source:sameSetup?'stima aggiornata dal piano':'stima da livello serbatoio'};
}
function petrolBackupSummary(petrol){
 const usable=Math.max(0,Number(petrol?.km||0)-Number(petrol?.reserveKm||0));
 return{usableKm:usable,approxLitres:Number(petrol?.km||0)*Number(petrol?.cons||5.7)/100};
}

/* ---------- scelta della prima sosta: prezzo migliore entro la finestra sicura ----------
   I km inseriti sono quelli mostrati dal cruscotto. Il margine di consumo e la riserva
   vengono sottratti prima di cercare le aree: non si pianifica mai usando la riserva. */
function recommendNextStop(o){
 const s=S.set,cl=s.cons*(1+o.m)/100,ge=Math.max(0,+o.g||0),startL=Math.min(s.cap,ge*s.cons/100),reserveL=s.res*cl;
 const usable=Math.max(0,startL-reserveL),safeKm=cl>0?usable/cl:0,dep=o.dep||depT();
 const all=dirSt(o.dir).filter(x=>!hasRecentUnparsedClosure(x)&&priceEligibleForPlanning(x)&&x.d>o.pos+1);
 const open=all.filter(x=>!stationEtaWindow(x,dep)),closedN=all.length-open.length;
 const candidates=open.map(x=>{
  const distance=x.d-o.pos,remaining=startL-distance*cl,usableAt=Math.max(0,remaining-reserveL);
  return{ s:x,distance,remaining:Math.max(0,remaining),usableAt,arrivalRange:cl>0?Math.max(0,remaining/cl):0,
   refill:Math.max(0,Math.floor((s.cap-reserveL)/STEP)*STEP-usableAt),
   stale:priceFreshnessNote(x)!=='' };
 }).filter(x=>x.distance<=safeKm+1e-6&&x.remaining>=reserveL-1e-6)
  .sort((a,b)=>a.s.gpl-b.s.gpl||a.distance-b.distance);
 return{safeKm,startL,reserveL,closedN,pricedN:all.length,candidates,best:candidates[0]||null};
}

/* Stima coerente delle autonomie dopo un rifornimento. La lettura reale del cruscotto,
   se fornita, prevale sulla proiezione. In sua assenza si scala il tratto percorso e si
   aggiunge l'autonomia teorica dei litri erogati; la correzione appresa vale per il GPL. */
function projectAfterRefuel(t,{fuel,L,station=null,inTrip=false,cons,consB,c=1,m=.2,reserveG=80,gBefore=NaN,bBefore=NaN,gAfter=NaN,bAfter=NaN}){
 const oldPos=+t.pos||0,newPos=inTrip&&station?Math.max(oldPos,+station.d||oldPos):oldPos,travel=inTrip?Math.max(0,newPos-oldPos):0;
 const requiredRange=travel*(1+m),availableG=Math.max(0,(+t.g>0?(+t.g/c):0));
 // The model preserves the configured GPL reserve and uses petrol only for the
 // distance beyond the usable GPL range. If the driver enters a dashboard reading,
 // that real value takes precedence over this projection.
 const protectedG=Math.min(availableG,Math.max(0,Number(reserveG)||0)),usableG=Math.max(0,availableG-protectedG);
 let g=Number.isFinite(+gBefore)&&+gBefore>=0?+gBefore/c:protectedG+Math.max(0,usableG-requiredRange);
 // A Sandero running on GPL does not consume the petrol range for the whole distance.
 // Petrol is treated as support only for the part that exceeds the usable GPL range.
 const petrolSupport=Math.max(0,requiredRange-usableG);
 let b=Number.isFinite(+bBefore)&&+bBefore>=0?+bBefore:(+t.b||0)-petrolSupport;
 if(fuel==='GPL')g+=L*100/cons;
 if(fuel==='Benzina')b+=L*100/consB;
 const actualG=Number.isFinite(+gAfter)&&+gAfter>=0?Math.round(+gAfter):Math.max(0,Math.round(g*c));
 const actualB=Number.isFinite(+bAfter)&&+bAfter>=0?Math.round(+bAfter):Math.max(0,Math.round(b));
 return{pos:newPos,g:actualG,b:actualB,travel};
}

/* ---------- ottimizzatore: GPL e benzina con autonomia benzina non riutilizzabile ----------
 La benzina consumata viene memorizzata nello stato della programmazione dinamica.
 La penalità sosta influenza la scelta ma non viene conteggiata come spesa carburante reale. */
function plan(o){
 const s=S.set,cl=s.cons*(1+o.m)/100,cB=s.pB*s.consB*(1+o.m)/100,bAv=Math.max(0,(+o.b||0)-s.bRes),dep=o.dep||depT();
 if(!(cl>0&&s.cap>0&&s.v>0&&cB>=0))return null;
 const base=S.st.filter(x=>x.dir===o.dir&&!hasRecentUnparsedClosure(x)&&priceEligibleForPlanning(x)&&x.d>o.pos+1&&!(o.ex||[]).includes(x.id)).sort((a,b)=>a.d-b.d);
 const first=o.firstStopId?base.find(x=>String(x.id)===String(o.firstStopId)):null;
 const all=first?base.filter(x=>String(x.id)===String(first.id)||x.d>first.d+.01):base;
 const sts=all.filter(x=>!stationEtaWindow(x,dep)),closedN=all.length-sts.length;
 const total=routeTotal(o.dir),pts=[{d:o.pos},...sts,{d:total}],n=pts.length;
 const N=Math.max(1,Math.floor((s.cap-s.res*cl)/STEP)),pD=s.pD>0?s.pD:avg(sts),
  a0=Math.max(0,Math.min(N,Math.floor(((+o.g||0)*s.cons/100-s.res*cl)/STEP))),INF=1e15;
 // Benzina di supporto in blocchi da 5 km. Ogni tratta che richiede benzina
 // viene arrotondata per eccesso: il calcolo resta prudenziale e non sottostima l'uso.
 const bStep=5,bMax=Math.min(Math.ceil(total/bStep),Math.floor(bAv/bStep+1e-9)),bCount=bMax+1,stateN=(N+1)*bCount;
 const costs=Array.from({length:n},()=>new Float64Array(stateN).fill(INF));
 const backs=Array.from({length:n},()=>({prev:new Int32Array(stateN).fill(-1),q:new Uint8Array(stateN),k:new Float32Array(stateN)}));
 costs[0][a0*bCount]=0;
 for(let i=0;i<n-1;i++){
  const need=(pts[i+1].d-pts[i].d)*cl,next=costs[i+1],cur=costs[i],back=backs[i+1],price=pts[i].gpl||0;
  for(let l=0;l<=N;l++){
   const qMax=i===0?0:N-l,baseIndex=l*bCount,qMin=o.firstStopId&&i===1?1:0;
   for(let b=0;b<=bMax;b++){
    const state=baseIndex+b,c=cur[state];if(c>=INF)continue;
    for(let q=qMin;q<=qMax;q++){
     const rem=(l+q)*STEP-need;let l2=0,k=0,bUsed=0;
     if(rem>=0)l2=Math.min(N,Math.floor(rem/STEP+1e-9));
     else{k=-rem/cl;bUsed=Math.ceil(k/bStep-1e-9);if(b+bUsed>bMax)continue}
     const b2=b+bUsed,idx=l2*bCount+b2,x=c+(q?q*STEP*price+s.pen:0)+k*cB;
     if(x<next[idx]){next[idx]=x;back.prev[idx]=state;back.q[idx]=q;back.k[idx]=k;}
    }
   }
  }
 }
 let best=-1,bv=INF;
 for(let l=0;l<=N;l++)for(let b=0;b<=bMax;b++){
  const idx=l*bCount+b,v=costs[n-1][idx]-l*STEP*pD;
  if(costs[n-1][idx]<INF&&v<bv){bv=v;best=idx}
 }
 if(best<0)return{impossible:true,closedN,pricedN:all.length,bStep};
 const stops=[];let br=0,idx=best;
 for(let j=n-1;j>0;j--){
  const back=backs[j],prev=back.prev[idx];if(prev<0)return{impossible:true,closedN,pricedN:all.length,bStep};
  const q=back.q[idx],k=back.k[idx],prevL=Math.floor(prev/bCount);br+=k;
  if(q)stops.push({s:pts[j-1],L:q*STEP,arr:s.res+prevL*STEP/cl});idx=prev;
 }
 stops.reverse();const fuelSpend=stops.reduce((a,x)=>a+x.L*x.s.gpl,0)+br*cB;
 const residualL=Math.floor(best/bCount)*STEP,residualValue=residualL*pD;
 return{stops,br,end:Math.floor(best/bCount)*STEP/cl,spend:fuelSpend,residualL,residualValue,net:fuelSpend-residualValue+stops.length*s.pen,objective:bv,stopPenalty:stops.length*s.pen,cl,a0,closedN,pricedN:all.length,bStep};
}

/* ---------- apprendimento dai dati reali inseriti dall'utente ---------- */
function median(values){
 const a=values.filter(x=>Number.isFinite(x)&&x>0).sort((x,y)=>x-y);
 if(!a.length)return null;const m=Math.floor(a.length/2);return a.length%2?a[m]:(a[m-1]+a[m])/2;
}
function learnedValue(fuel){
 const samples=S.learn?.samples?.[fuel]||[];
 return median(samples.slice(-7).map(x=>x.cons));
}
function updateLearnedConsumption(fuel){
 const field=fuel==='GPL'?'cons':'consB',samples=S.learn.samples[fuel]||[],value=learnedValue(fuel);
 if(samples.length>=2&&value&&!S.learn.manualOverride[field]){
  // Use median of recent full-to-full observations: one unusual fill does not distort the vehicle profile.
  S.set[field]=+value.toFixed(2);
 }
 return value;
}
function recordFullFill(fuel,litres,odometer,isFull=true,fuelDistance=NaN){
 if(!S.learn)S.learn=EMPTY_LEARN();
 if(!S.learn.samples)S.learn.samples={GPL:[],Benzina:[]};
 if(!S.learn.fullAnchors)S.learn.fullAnchors={GPL:null,Benzina:null};
 if(!S.learn.fuelSinceFull)S.learn.fuelSinceFull={GPL:0,Benzina:0};
 const key=fuel,odo=Number(odometer),previous=S.learn.fullAnchors[key];
 const L=Number(litres)||0;
 let result={learned:false,sample:null,message:''};
 if(!(L>0)){result.message='Quantità carburante non valida: non aggiungo dati all’apprendimento.';return result}
 // Accumula anche i rabbocchi parziali: il consumo pieno-pieno è la somma di TUTTI i litri
 // riforniti tra due pieni, non soltanto i litri dell'ultimo rifornimento.
 S.learn.fuelSinceFull[key]=(Number(S.learn.fuelSinceFull[key])||0)+L;
 if(!isFull){result.message='Rabbocco memorizzato. I litri saranno conteggiati nel prossimo intervallo pieno-pieno.';return result}
 if(!Number.isFinite(odo)||odo<=0){
  result.message='Pieno registrato, ma manca il contachilometri: conservo i litri e li confronterò al prossimo pieno con una lettura valida.';
  return result;
 }
 if(!previous||!Number.isFinite(+previous.odo)){
  S.learn.fullAnchors[key]={odo,t:Date.now()};
  S.learn.fuelSinceFull[key]=0;
  result.message='Primo pieno completo memorizzato come riferimento. Al prossimo pieno, includendo eventuali rabbocchi intermedi, potrò calcolare il consumo reale.';
  return result;
 }
 const odometerDistance=odo-(+previous.odo),explicitDistance=Number(fuelDistance);
 // If the driver knows the distance covered on this fuel, use it; otherwise the odometer
 // interval assumes the car ran almost entirely on the selected fuel.
 const hasFuelDistance=Number.isFinite(explicitDistance)&&explicitDistance>0;
 const distance=hasFuelDistance?explicitDistance:odometerDistance,totalLitres=S.learn.fuelSinceFull[key];
 const cons=distance>0?totalLitres/distance*100:NaN;
 const minCons=fuel==='GPL'?4:3,maxCons=fuel==='GPL'?18:15;
 const plausibleDistance=distance>=40&&distance<=5000;
 const plausibleConsumption=cons>=minCons&&cons<=maxCons&&Number.isFinite(cons);
 if(!plausibleDistance){
  result.message=`Non aggiorno il riferimento: la differenza del contachilometri (${Math.round(distance)} km) non è attendibile. Mantengo il riferimento precedente e i ${totalLitres.toFixed(1)} L accumulati per un prossimo pieno con lettura corretta.`;
  return result;
 }
 if(plausibleDistance&&plausibleConsumption){
  const sample={t:Date.now(),fuel,km:+distance.toFixed(1),odometerKm:+odometerDistance.toFixed(1),distanceSource:hasFuelDistance?'km specifici del carburante':'intervallo contachilometri (presunto uso prevalente del carburante)',L:+totalLitres.toFixed(2),cons:+cons.toFixed(2),fromOdo:+previous.odo,toOdo:odo,includesPartialFills:true};
  S.learn.samples[key].push(sample);S.learn.samples[key]=S.learn.samples[key].slice(-20);
  const value=updateLearnedConsumption(fuel),field=fuel==='GPL'?'cons':'consB',applied=S.learn.samples[key].length>=2&&!S.learn.manualOverride[field];
  result={learned:true,sample,message:`Consumo rilevato: ${sample.cons.toFixed(2).replace('.',',')} L/100 km su ${Math.round(distance)} km (${hasFuelDistance?'km specifici dichiarati':'km contachilometri, assumendo uso prevalente di questo carburante'}), sommando ${sample.L.toFixed(1).replace('.',',')} L di tutti i rifornimenti intermedi. ${applied?'Profilo aggiornato con la mediana degli ultimi intervalli.':S.learn.samples[key].length>=2?'La rilevazione è acquisita; il valore manuale resta prioritario finché non scegli di applicare quello appreso.':'È il primo intervallo valido: ne serve almeno un altro per una calibrazione stabile.'}`};
 }else{
  result.message=`Non uso questo intervallo per correggere il consumo: ${Math.round(distance)} km e ${totalLitres.toFixed(1)} L complessivi non producono un dato plausibile. Il dato resta nel registro.`;
 }
 // Un pieno valido con odometro diventa il nuovo punto di partenza, anche se il campione
 // è stato scartato: evita che un dato anomalo contamini tutti gli intervalli successivi.
 S.learn.fullAnchors[key]={odo,t:Date.now()};
 S.learn.fuelSinceFull[key]=0;
 return result;
}

function makeRefuelComparison(snapshot,{fuel,litres,total,paidPrice,station,actualArrivalG=NaN,actualArrivalB=NaN}){
 if(!snapshot)return null;
 const rec=snapshot.recommended||null;
 const actualDistance=station&&Number.isFinite(+station.d)?Math.max(0,+station.d-(+snapshot.pos||0)):null;
 const planDistance=rec?+rec.distance:null;
 const listedPrice=station&&priceOK(station.gpl)?+station.gpl:(rec?+rec.price:null);
 const plannedLitres=rec?+rec.litres:null;
 const predictedArrivalG=rec&&Number.isFinite(+rec.arrivalDash)?+rec.arrivalDash:null;
 const predictedArrivalB=rec&&Number.isFinite(+snapshot.dashB)&&+snapshot.dashB>0?Math.max(0,+snapshot.dashB-(+rec.distance||0)*(1+(+snapshot.margin||0))):null;
 return{
  t:Date.now(),fuel,station:station?.name||'Altro / casa',
  plannedStation:rec?.name||'',plannedDistance:planDistance,actualDistance,
  distanceDelta:planDistance!==null&&actualDistance!==null?+(actualDistance-planDistance).toFixed(1):null,
  plannedLitres,actualLitres:+litres.toFixed(2),litresDelta:plannedLitres!==null?+(litres-plannedLitres).toFixed(2):null,
  plannedPrice:rec?+rec.price:null,listedPrice,
  actualPrice:+paidPrice.toFixed(3),priceDelta:listedPrice!==null?+(paidPrice-listedPrice).toFixed(3):null,
  plannedStopCost:rec?+rec.cost:null,actualCost:+total.toFixed(2),
  actualCostAtQuote:listedPrice!==null?+(litres*listedPrice).toFixed(2):null,
  savingVsQuote:listedPrice!==null?+(litres*(listedPrice-paidPrice)).toFixed(2):null,
  predictedArrivalG,actualArrivalG:Number.isFinite(+actualArrivalG)&&+actualArrivalG>=0?+actualArrivalG:null,
  arrivalGDelta:Number.isFinite(+actualArrivalG)&&+actualArrivalG>=0&&predictedArrivalG!==null?+(+actualArrivalG-predictedArrivalG).toFixed(1):null,
  predictedArrivalB,actualArrivalB:Number.isFinite(+actualArrivalB)&&+actualArrivalB>=0?+actualArrivalB:null,
  arrivalBDelta:Number.isFinite(+actualArrivalB)&&+actualArrivalB>=0&&predictedArrivalB!==null?+(+actualArrivalB-predictedArrivalB).toFixed(1):null,
  routeStartPos:+snapshot.pos||0,margin:+snapshot.margin||0
 };
}

function parseDuration(value){
 const raw=String(value??'').trim();if(!raw)return null;
 const match=raw.match(/^(\d{1,3}):([0-5]\d)$/);if(!match)return NaN;
 return Number(match[1])*60+Number(match[2]);
}

function dateTimeLocalValueFromMs(value){
 const ms=Number(value);if(!Number.isFinite(ms)||ms<=0)return '';
 const date=new Date(ms);return localDateTimeValue(date);
}
function parseLocalDateTime(value){
 const raw=String(value??'').trim();if(!raw)return null;
 const ms=new Date(raw).getTime();return Number.isFinite(ms)?ms:NaN;
}
function tripExpectedDriveMinutes(trip,settings=S.set){
 const hasSurveyExpected=trip?.survey&&Object.prototype.hasOwnProperty.call(trip.survey,'expectedDriveMinutes');
 const explicit=Number(hasSurveyExpected?trip.survey.expectedDriveMinutes:trip?.expectedDriveMinutes);
 if(Number.isFinite(explicit)&&explicit>=60&&explicit<=24*60)return{minutes:Math.round(explicit),source:'Waze / Google Maps',explicit:true};
 const estimateSpeed=Number(trip?.initialEstimate?.averageSpeedKmh||trip?.averageSpeedKmh||settings?.v||DEF.v);
 const speed=Number.isFinite(estimateSpeed)?Math.min(130,Math.max(30,estimateSpeed)):DEF.v;
 const km=Number(trip?.actualKm??trip?.odoKm??trip?.routeKm??routeTotal(trip?.dir));
 if(!Number.isFinite(km)||km<=0)return{minutes:null,source:'stima interna',explicit:false};
 return{minutes:Math.round(km/speed*60),source:'stima interna',explicit:false};
}
function assessTripDelay(trip,survey={},settings=S.set){
 const departureValue=Object.prototype.hasOwnProperty.call(survey,'departureAt')?survey.departureAt:trip?.departureAt;
 const arrivalValue=Object.prototype.hasOwnProperty.call(survey,'arrivalAt')?survey.arrivalAt:trip?.arrivalAt;
 const departure=Number(departureValue)||null,arrival=Number(arrivalValue)||null;
 const elapsed=departure&&arrival&&arrival>departure?Math.round((arrival-departure)/60000):Number(trip?.elapsedMinutes)||null;
 if(!Number.isFinite(elapsed)||elapsed<=0)return{known:false,delayed:false,elapsedMinutes:null,expectedDriveMinutes:null,actualDriveMinutes:null,thresholdMinutes:null,overMinutes:null,source:'non disponibile'};
 const expected=tripExpectedDriveMinutes({...trip,survey},settings);
 const stops=survey.stopMinutes!==null&&survey.stopMinutes!==undefined&&survey.stopMinutes!==''&&Number.isFinite(Number(survey.stopMinutes))?Math.max(0,Number(survey.stopMinutes)):null;
 const actualDrive=stops!==null?Math.max(0,elapsed-stops):null;
 const threshold=Math.max(45,Math.round((expected.minutes||0)*.12));
 const over=actualDrive!==null&&expected.minutes!==null?actualDrive-expected.minutes:null;
 // Per le tratte lunghe (>500 km), un porta-a-porta di almeno 8 ore merita comunque
 // una verifica statistica, anche quando manca una previsione Waze/Maps.
 const longRouteReview=Number(trip?.actualKm??trip?.odoKm??trip?.routeKm??0)>=500&&elapsed>=480;
 const delayed=(over!==null&&over>=threshold)||longRouteReview;
 return{known:true,delayed,elapsedMinutes:elapsed,expectedDriveMinutes:expected.minutes,actualDriveMinutes:actualDrive,thresholdMinutes:threshold,overMinutes:over,source:expected.source,longRouteReview};
}
function tripConditionInsights(trips=S.trips){
 const rows=(Array.isArray(trips)?trips:[]).filter(t=>t?.survey&&Number.isFinite(Number(t.gplConsumption))&&Number(t.gplConsumption)>0&&Number(t.gplConsumption)<25);
 const groups=[];
 for(const [key,label,filter] of [
  ['clima-si','Climatizzatore acceso',t=>t.survey.climate==='yes'],
  ['clima-no','Climatizzatore spento',t=>t.survey.climate==='no'],
  ['clima-parziale','Climatizzatore usato in parte',t=>t.survey.climate==='partial'],
  ['1-2','1–2 occupanti',t=>Number(t.survey.occupants)>=1&&Number(t.survey.occupants)<=2],
  ['3','3 occupanti',t=>Number(t.survey.occupants)===3],
  ['4plus','4–5 occupanti',t=>Number(t.survey.occupants)>=4],
  ['bagagli-leggeri','Bagagli leggeri',t=>t.survey.luggage==='light'],
  ['bagagli-normali','Bagagli normali',t=>t.survey.luggage==='normal'],
  ['bagagli-pieni','Bagagliaio pieno',t=>t.survey.luggage==='full'],
  ['soste-0','Nessuna sosta',t=>Number(t.survey.stops)===0],
  ['soste-1','Una sosta',t=>Number(t.survey.stops)===1],
  ['soste-2','Due soste',t=>Number(t.survey.stops)===2],
  ['soste-3plus','Tre o più soste',t=>Number(t.survey.stops)>=3],
  ['soste-min-0','Soste: 0 minuti',t=>Number(t.survey.stopMinutes)===0],
  ['soste-min-1-30','Soste: 1–30 minuti',t=>Number(t.survey.stopMinutes)>=1&&Number(t.survey.stopMinutes)<=30],
  ['soste-min-31-60','Soste: 31–60 minuti',t=>Number(t.survey.stopMinutes)>=31&&Number(t.survey.stopMinutes)<=60],
  ['soste-min-61plus','Soste: oltre 60 minuti',t=>Number(t.survey.stopMinutes)>60]
 ]){
  const values=rows.filter(filter).map(t=>Number(t.gplConsumption)).filter(Number.isFinite);
  if(values.length)groups.push({key,label,count:values.length,median:median(values)});
 }
 return groups;
}
function tripDelayInsights(trips=S.trips){
 const labels={traffic:'Traffico / code',accident:'Incidenti',works:'Lavori / chiusure',weather:'Maltempo',stops:'Soste aggiuntive',vehicle:'Problemi alla vettura',other:'Altro'};
 const rows=(Array.isArray(trips)?trips:[]).filter(t=>t?.survey&&t?.delayAssessment?.delayed===true);
 const counts={};
 for(const trip of rows)for(const cause of Array.isArray(trip.survey.delayCauses)?trip.survey.delayCauses:[]){if(labels[cause])counts[cause]=(counts[cause]||0)+1;}
 return{delayedTrips:rows.length,causes:Object.entries(counts).map(([key,count])=>({key,label:labels[key],count})).sort((a,b)=>b.count-a.count)};
}
function surveyIsComplete(survey){
 return !!survey&&['yes','no','partial'].includes(survey.climate)&&Number.isInteger(Number(survey.occupants))&&Number(survey.occupants)>=1&&Number(survey.occupants)<=5&&['light','normal','full'].includes(survey.luggage)&&survey.stops!==null&&survey.stops!==undefined&&Number.isInteger(Number(survey.stops))&&Number(survey.stops)>=0&&survey.stopMinutes!==null&&survey.stopMinutes!==undefined&&Number.isFinite(Number(survey.stopMinutes))&&Number(survey.stopMinutes)>=0&&Number(survey.departureAt)>0&&Number(survey.arrivalAt)>Number(survey.departureAt);
}

function summarizeTrip({log,initialEstimate,endOdo,startOdo,startPos=0,endPos=null,dir=null,finalG=NaN,finalB=NaN,elapsedMinutes=null,drivingMinutes=null}){
 const entries=(Array.isArray(log)?log:[]).filter(x=>x?.inTrip!==false),comparable=Number.isFinite(+(initialEstimate?.at))?entries.filter(x=>(+x.t||0)>=+initialEstimate.at):entries;
 const actualSpend=comparable.reduce((a,x)=>a+costOf(x),0);
 const gplRefilled=comparable.filter(x=>x.f==='GPL').reduce((a,x)=>a+(+x.L||0),0);
 const petrolRefilled=comparable.filter(x=>x.f==='Benzina').reduce((a,x)=>a+(+x.L||0),0);
 const odoKm=Number.isFinite(+startOdo)&&Number.isFinite(+endOdo)&&+endOdo>+startOdo?+endOdo-+startOdo:null;
 const routeEnd=endPos!==null&&endPos!==undefined&&Number.isFinite(+endPos)?+endPos:routeTotal(dir||initialEstimate?.dir||S.trip.dir);
 const routeKm=Math.max(0,routeEnd-(+startPos||0)),actualKm=odoKm??(routeKm>0?routeKm:null);
 const estimate=Number.isFinite(+(initialEstimate?.spend))?+initialEstimate.spend:null;
 const elapsed=Number.isFinite(+elapsedMinutes)&&+elapsedMinutes>0?Math.round(+elapsedMinutes):null;
 const driving=Number.isFinite(+drivingMinutes)&&+drivingMinutes>0?Math.round(+drivingMinutes):null;
 const averageKmh=elapsed!==null&&actualKm!==null?+(actualKm/(elapsed/60)).toFixed(1):null;
 const drivingAverageKmh=driving!==null&&actualKm!==null?+(actualKm/(driving/60)).toFixed(1):null;
 const cfg=initialEstimate||{},c=Math.max(.1,Number(cfg.c)||1),cons=Number(cfg.cons),consB=Number(cfg.consB);
 const startG=Number(cfg.g),startB=Number(cfg.b),hasStartB=cfg.hasStartB===true;
 const gEnd=Number(finalG),bEnd=Number(finalB);
 const gStartL=Number.isFinite(startG)&&cons>0?Math.max(0,startG/c*cons/100):null;
 const bStartL=hasStartB&&Number.isFinite(startB)&&consB>0?Math.max(0,startB*consB/100):null;
 const gEndL=Number.isFinite(gEnd)&&gEnd>=0&&cons>0?gEnd/c*cons/100:null;
 const bEndL=Number.isFinite(bEnd)&&bEnd>=0&&consB>0?bEnd*consB/100:null;
 const gUsedRaw=gStartL!==null&&gEndL!==null?gStartL+gplRefilled-gEndL:null;
 const bUsedRaw=bStartL!==null&&bEndL!==null?bStartL+petrolRefilled-bEndL:null;
 // A negative balance indicates inconsistent dash readings or a missed refill; do not report it as consumption.
 const gplConsumed=gUsedRaw!==null&&gUsedRaw>=-.5?Math.max(0,gUsedRaw):null;
 const petrolConsumed=bUsedRaw!==null&&bUsedRaw>=-.5?Math.max(0,bUsedRaw):null;
 const totalConsumed=gplConsumed!==null||petrolConsumed!==null?(gplConsumed||0)+(petrolConsumed||0):null;
 const gplConsumption=gplConsumed!==null&&actualKm>0?gplConsumed/actualKm*100:null;
 const petrolConsumption=petrolConsumed!==null&&actualKm>0?petrolConsumed/actualKm*100:null;
 const estimatedGplLitres=Number.isFinite(+cfg.estimatedGplLitres)?+cfg.estimatedGplLitres:null;
 const estimatedPetrolLitres=Number.isFinite(+cfg.estimatedPetrolLitres)?+cfg.estimatedPetrolLitres:null;
 const estimatedGplConsumption=estimatedGplLitres!==null&&routeKm>0?estimatedGplLitres/routeKm*100:null;
 const estimatedPetrolConsumption=estimatedPetrolLitres!==null&&routeKm>0?estimatedPetrolLitres/routeKm*100:null;
 return{actualSpend:+actualSpend.toFixed(2),sp:+actualSpend.toFixed(2),estimatedSpend:estimate,spendDelta:estimate!==null?+(actualSpend-estimate).toFixed(2):null,
  gplLitres:+gplRefilled.toFixed(2),petrolLitres:+petrolRefilled.toFixed(2),gplRefilled:+gplRefilled.toFixed(2),petrolRefilled:+petrolRefilled.toFixed(2),
  gplConsumed:gplConsumed!==null?+gplConsumed.toFixed(2):null,petrolConsumed:petrolConsumed!==null?+petrolConsumed.toFixed(2):null,totalConsumed:totalConsumed!==null?+totalConsumed.toFixed(2):null,
  gplConsumption:gplConsumption!==null?+gplConsumption.toFixed(2):null,petrolConsumption:petrolConsumption!==null?+petrolConsumption.toFixed(2):null,
  estimatedGplLitres,estimatedPetrolLitres,estimatedGplConsumption,estimatedPetrolConsumption,
  finalDashG:Number.isFinite(gEnd)&&gEnd>=0?gEnd:null,finalDashB:Number.isFinite(bEnd)&&bEnd>=0?bEnd:null,
  refuels:comparable.length,routeKm:+routeKm.toFixed(1),actualKm:actualKm!==null?+actualKm.toFixed(1):null,odoKm:odoKm!==null?+odoKm.toFixed(1):null,
  elapsedMinutes:elapsed,drivingMinutes:driving,averageKmh,drivingAverageKmh,
  speedDistanceSource:odoKm!==null?'contachilometri':'percorso stimato',
  date:new Date().toLocaleDateString('it-IT')};
}

function recordDistanceCheck(odo,pos){
 const value=Number(odo);if(!Number.isFinite(value)||value<=0)return null;
 const previous=[...(S.log||[])].reverse().find(x=>x?.inTrip!==false&&Number.isFinite(+x.odo)&&Number.isFinite(+x.pos));
 if(!previous)return null;
 const odometerKm=value-(+previous.odo),routeKm=(+pos||0)-(+previous.pos||0);
 if(odometerKm<0||routeKm<0||odometerKm>3000||routeKm>3000)return null;
 const check={t:Date.now(),odometerKm:+odometerKm.toFixed(1),routeKm:+routeKm.toFixed(1),delta:+(odometerKm-routeKm).toFixed(1)};
 if(odometerKm>=1&&routeKm>=1){S.learn.distanceChecks.push(check);S.learn.distanceChecks=S.learn.distanceChecks.slice(-50)}
 return check;
}

function learnDashFactor(){
 if(!S.learn.dashboardSamples)S.learn.dashboardSamples=[];
 const groups={};S.rd.forEach(r=>(groups[r.seg]=groups[r.seg]||[]).push(r));
 Object.values(groups).forEach(a=>{
  a.sort((x,y)=>x.pos-y.pos);
  for(let i=1;i<a.length;i++){
   const prev=a[i-1],cur=a[i],km=(+cur.pos||0)-(+prev.pos||0),drop=(+prev.g||0)-(+cur.g||0);
   if(km<15||drop<=0)continue;
   const ratio=drop/km;if(ratio<.5||ratio>1.8)continue;
   const key=`${prev.t}-${cur.t}-${prev.pos}-${cur.pos}`;
   if(S.learn.dashboardSamples.some(x=>x.key===key))continue;
   S.learn.dashboardSamples.push({key,t:cur.t,km:+km.toFixed(1),drop:+drop.toFixed(1),ratio:+ratio.toFixed(3)});
  }
 });
 S.learn.dashboardSamples=S.learn.dashboardSamples.slice(-20);
 const ratios=S.learn.dashboardSamples.slice(-7).map(x=>x.ratio),value=median(ratios);
 if(S.learn.dashboardSamples.length>=3&&value&&!S.learn.manualOverride.c){S.set.c=+value.toFixed(2)}
 return value;
}

/* ---------- sincronizzazione cloud Firebase: stesso utente su PC e telefono ---------- */
function cloudClone(value){
 try{return JSON.parse(JSON.stringify(value===undefined?null:value));}catch(e){return null;}
}
function cloudArray(value){return Array.isArray(value)?value:[]}
const CLOUD_ARRAY_TAG='__gpl_array_value_v1__';
// Firestore non accetta un array come elemento diretto di un altro array.
// La precedente conversione copriva solo gli eventi delle aree; altre copie
// degli stessi dati potevano comparire in trip.lastPlan o nello storico.
// Questa codifica ricorsiva copre ogni documento e ripristina gli array originali.
function cloudFirestorePack(value){
 if(Array.isArray(value))return value.map(item=>Array.isArray(item)?{[CLOUD_ARRAY_TAG]:cloudFirestorePack(item)}:cloudFirestorePack(item));
 if(value&&typeof value==='object'){
  const out={};for(const [key,item] of Object.entries(value)){if(item!==undefined)out[key]=cloudFirestorePack(item)}return out;
 }
 return value;
}
function cloudFirestoreUnpack(value){
 if(Array.isArray(value))return value.map(cloudFirestoreUnpack);
 if(value&&typeof value==='object'){
  const keys=Object.keys(value);
  if(keys.length===1&&Array.isArray(value[CLOUD_ARRAY_TAG]))return cloudFirestoreUnpack(value[CLOUD_ARRAY_TAG]);
  const out={};for(const [key,item] of Object.entries(value))out[key]=cloudFirestoreUnpack(item);return out;
 }
 return value;
}
function cloudHasNestedArray(value,inArray=false){
 if(Array.isArray(value))return inArray||value.some(item=>cloudHasNestedArray(item,true));
 if(value&&typeof value==='object')return Object.values(value).some(item=>cloudHasNestedArray(item,false));
 return false;
}
// Firestore rejects arrays that directly contain other arrays. Autostrade closure
// events are stored locally as compact tuples [h1,m1,h2,m2,startDate,endDate].
// Encode each tuple as a map for Firestore, then restore the tuple format on read
// so the existing planner and closure logic remain unchanged.
function cloudPackEvents(events){
 return cloudArray(events).map(e=>{
  if(Array.isArray(e))return {startHour:Number(e[0])||0,startMinute:Number(e[1])||0,endHour:Number(e[2])||0,endMinute:Number(e[3])||0,startDate:String(e[4]||''),endDate:String(e[5]||'')};
  if(e&&typeof e==='object')return {startHour:Number(e.startHour??e.h1)||0,startMinute:Number(e.startMinute??e.m1)||0,endHour:Number(e.endHour??e.h2)||0,endMinute:Number(e.endMinute??e.m2)||0,startDate:String(e.startDate??e.ds??''),endDate:String(e.endDate??e.de??'')};
  return null;
 }).filter(Boolean);
}
function cloudPackStation(station){
 const safe=cloudClone(station)||{};
 delete safe.bestStop;
 safe.ev=cloudPackEvents(safe.ev);
 return safe;
}
function cloudUnpackStation(station){
 const safe=cloudClone(station)||{};
 delete safe.bestStop;
 safe.ev=cloudArray(safe.ev).map(e=>Array.isArray(e)?e:[Number(e.startHour??e.h1)||0,Number(e.startMinute??e.m1)||0,Number(e.endHour??e.h2)||0,Number(e.endMinute??e.m2)||0,String(e.startDate??e.ds??''),String(e.endDate??e.de??'')]);
 return safe;
}
function cloudUnique(values){return [...new Set(cloudArray(values).filter(Boolean))]}
function cloudFreshness(x){return Math.max(Number(x?.surveyDraftUpdatedAt)||0,Number(x?.surveyDraftClearedAt)||0,Number(x?.surveyUpdatedAt)||0,Number(x?.updatedAt)||0,Number(x?.importedAt)||0,Number(x?.ts)||0,Number(x?.t)||0)}
function cloudUnion(remote,local,keyFn){
 const map=new Map();
 for(const item of cloudArray(remote)){const key=keyFn(item);if(key)map.set(key,cloudClone(item));}
 for(const item of cloudArray(local)){
  const key=keyFn(item);if(!key)continue;
  if(!map.has(key)){map.set(key,cloudClone(item));continue;}
  const old=map.get(key);map.set(key,cloudFreshness(item)>=cloudFreshness(old)?{...old,...cloudClone(item)}:{...cloudClone(item),...old});
 }
 return [...map.values()];
}
function cloudStationKey(x){return `${x?.dir||'?'}|${nk(x?.name||'')}|${road(x?.ramo||'')}`}
function cloudMergeStation(remote,local){
 const r=remote||{},l=local||{};
 const rUser=r.priceOwner==='user'&&priceOK(r.gpl),lUser=l.priceOwner==='user'&&priceOK(l.gpl);
 let newer=cloudFreshness(l)>=cloudFreshness(r)?l:r,older=newer===l?r:l;
 let merged={...cloudClone(older),...cloudClone(newer)};
 if(rUser||lUser){
  const chosen=rUser&&lUser?(Number(l.ts||0)>=Number(r.ts||0)?l:r):(lUser?l:r);
  merged={...merged,gpl:chosen.gpl,ts:chosen.ts,src:chosen.src,priceOwner:'user'};
 }
 // L'importazione più recente sostituisce le chiusure precedenti; il prezzo
 // personale confermato resta invece sempre prioritario.
 const imported=Number(l.importedAt||0)>=Number(r.importedAt||0)?l:r;
 if(Number(imported.importedAt||0)>0){
  for(const k of ['ev','eventNotes','unavailable','closureUpdatedAt','importedAt','importSource','importHadGpl','importMissingGpl']){
   if(imported[k]!==undefined)merged[k]=cloudClone(imported[k]);
  }
  // Gli avvisi di importazione seguono l'ultima lista: una chiusura o un prezzo
  // mancante non devono restare segnalati dopo che una nuova lista li risolve.
  merged.importIssues=cloudUnique(imported.importIssues||[]).filter(v=>/(?:GPL|prezzo|chius|posizion|direzione|km autostradale|personale confermato)/i.test(String(v)));
  merged.unavailable=!!imported.unavailable;
 }
 if(!(Number(imported.importedAt||0)>0))merged.importIssues=cloudUnique([...(r.importIssues||[]),...(l.importIssues||[])]).filter(v=>/(?:GPL|prezzo|chius|posizion|direzione|km autostradale|personale confermato)/i.test(String(v)));
 const closureNotes=cloudUnique(imported.eventNotes||[]).filter(note=>isWholeStationClosure(note)&&(!parseEvents(note).length||parseEvents(note).some(closureOverlapsDaytime)));
 merged.eventNotes=closureNotes;delete merged.serviceNotes;delete merged.fuelStation;
 const noteEvents=closureNotes.flatMap(parseEvents).filter(closureOverlapsDaytime);
 merged.ev=noteEvents;
 const unknownClosure=closureNotes.some(note=>parseEvents(note).length===0);
 merged.unavailable=unknownClosure||!!imported.unavailable;delete merged.closureNeedsCheck;
 // Keep user-defined location fields from the newer record unless missing.
 for(const k of ['id','dir','name','ramo','km','d'])if(merged[k]===undefined||merged[k]===null)merged[k]=l[k]??r[k];
 merged.priceHistory=cloudUnion(r.priceHistory,l.priceHistory,x=>`${x.owner||'imported'}|${x.source||''}|${x.ts||''}|${x.price||''}`).sort((a,b)=>Number(a.ts||0)-Number(b.ts||0)).slice(-20);
 delete merged.bestStop;
 applyWorkbookMetadata(merged);
 return merged;
}
function cloudMergeStations(remote,local){
 const map=new Map();
 for(const x of cloudArray(remote)){const k=cloudStationKey(x);if(k!=='?| |')map.set(k,cloudClone(x));}
 for(const x of cloudArray(local)){const k=cloudStationKey(x);if(!map.has(k))map.set(k,cloudClone(x));else map.set(k,cloudMergeStation(map.get(k),x));}
 return [...map.values()];
}
function cloudMergeLearning(remote,local,localWins){
 const r=remote||{},l=local||{},winner=localWins?l:r;
 const samples={};
 for(const fuel of ['GPL','Benzina'])samples[fuel]=cloudUnion(r.samples?.[fuel],l.samples?.[fuel],x=>x.key||`${x.t||''}|${x.odo||''}|${x.km||''}|${x.cons||''}|${x.L||''}`);
 const pickAnchor=(a,b)=>{
  if(!a)return cloudClone(b);if(!b)return cloudClone(a);
  return Number(b.t||0)>Number(a.t||0)?cloudClone(b):cloudClone(a);
 };
 return {
  ...cloudClone(winner),
  samples,
  fullAnchors:{GPL:pickAnchor(r.fullAnchors?.GPL,l.fullAnchors?.GPL),Benzina:pickAnchor(r.fullAnchors?.Benzina,l.fullAnchors?.Benzina)},
  fuelSinceFull:cloudClone(winner.fuelSinceFull||{}),
  dashboardSamples:cloudUnion(r.dashboardSamples,l.dashboardSamples,x=>x.key||`${x.t||''}|${x.km||''}|${x.ratio||''}`),
  comparisons:cloudUnion(r.comparisons,l.comparisons,x=>String(x.t||JSON.stringify(x))),
  distanceChecks:cloudUnion(r.distanceChecks,l.distanceChecks,x=>String(x.t||JSON.stringify(x))),
  manualOverride:{...(r.manualOverride||{}),...(l.manualOverride||{})}
 };
}
function latestLearningResetSide(local,remote){
 const l=Number(local?.learningResetAt)||0,r=Number(remote?.learningResetAt)||0;
 // A parità di timestamp il reset è lo stesso evento propagato sui due dispositivi:
 // scegliamo comunque un lato, evitando di riunire campioni precedenti al reset.
 return l>0&&l>=r?'local':r>0?'remote':'';
}
function latestActiveResetSide(local,remote){
 const l=Number(local?.travelDataResetAt)||0,r=Number(remote?.travelDataResetAt)||0;
 return l>0&&l>=r?'local':r>0?'remote':'';
}
function archivedTripIsAfterReset(trip,resetAt){
 if(!resetAt)return true;
 return Number(trip?.archivedAt||0)>resetAt;
}
function cloudMergeState(local,remote,localWins){
 const l=local||{},r=remote||{},winner=localWins?l:r;
 const activeReset=latestActiveResetSide(l,r),learningReset=latestLearningResetSide(l,r);
 const resetSource=activeReset==='local'?l:activeReset==='remote'?r:null;
 const stations=cloudMergeStations(r.st,l.st);stations.forEach(correctKnownRoutePosition);
 const mergedTrip={dir:'GN',pos:0,g:'',b:'',m:.2,bAuto:true,bEstimateConfirmed:false,...cloudClone((resetSource||winner).trip||{})};if(typeof mergedTrip.bAuto!=='boolean'){const savedB=String(mergedTrip.b??'').trim();mergedTrip.bAuto=!(savedB!==''&&Number.isFinite(Number(savedB)));}migrateTripPosition(mergedTrip,stations);
 const deletedTripIds=[...new Set([...(l.deletedTripIds||[]),...(r.deletedTripIds||[])].map(String))];
 const clearAllAt=Math.max(Number(l.clearAllTripHistoryAt)||0,Number(r.clearAllTripHistoryAt)||0);
 const remoteTrips=cloudArray(r.trips).map((x,i)=>({...x,id:x.id||tripArchiveId(x,i)}));
 const localTrips=cloudArray(l.trips).map((x,i)=>({...x,id:x.id||tripArchiveId(x,i)}));
 const mergedTrips=cloudUnion(remoteTrips,localTrips,x=>String(x.id||tripArchiveId(x)))
  .filter(x=>!deletedTripIds.includes(String(x.id||''))&&!deletedTripIds.includes(tripArchiveId(x))&&archivedTripIsAfterReset(x,clearAllAt));
 const travelResetAt=Math.max(Number(l.travelDataResetAt)||0,Number(r.travelDataResetAt)||0);
 const learningResetAt=Math.max(Number(l.learningResetAt)||0,Number(r.learningResetAt)||0);
 const mergedLog=cloudUnion(r.log,l.log,x=>x.id||`${x.t||''}|${x.k||''}|${x.f||''}|${x.L||''}|${x.total||''}|${x.w||''}`).filter(x=>!travelResetAt||Number(x.t||0)>travelResetAt);
 const mergedRd=cloudUnion(r.rd,l.rd,x=>x.key||`${x.t||''}|${x.seg||''}|${x.pos||''}|${x.g||''}|${x.kind||''}`).filter(x=>!travelResetAt||Number(x.t||0)>travelResetAt);
 const mergedLearning=cloudMergeLearning(r.learn,l.learn,localWins);
 if(learningResetAt){
  for(const fuel of ['GPL','Benzina'])mergedLearning.samples[fuel]=(mergedLearning.samples[fuel]||[]).filter(x=>Number(x.t||0)>learningResetAt);
  mergedLearning.dashboardSamples=(mergedLearning.dashboardSamples||[]).filter(x=>Number(x.t||0)>learningResetAt);
  mergedLearning.comparisons=(mergedLearning.comparisons||[]).filter(x=>Number(x.t||0)>learningResetAt);
  mergedLearning.distanceChecks=(mergedLearning.distanceChecks||[]).filter(x=>Number(x.t||0)>learningResetAt);
  for(const fuel of ['GPL','Benzina'])if(mergedLearning.fullAnchors?.[fuel]&&Number(mergedLearning.fullAnchors[fuel].t||0)<=learningResetAt)mergedLearning.fullAnchors[fuel]=null;
 }
 const mergedState={
  schemaVersion:STATE_SCHEMA_VERSION,
  vehicle:winner.vehicle||l.vehicle||r.vehicle||VEHICLE_ID,
  set:normalizeSettings({...cloudClone(winner.set||{}),res:Number(winner.set?.res)===40?80:(winner.set?.res??DEF.res)}),
  trip:mergedTrip,
  st:stations,
  ign:cloudUnion(r.ign,l.ign,x=>x.key||`${x.dir||'?'}|${nk(x.name||'')}|${road(x.ramo||'')}|${x.km??''}`),
  log:mergedLog,
  rd:mergedRd,
  trips:mergedTrips,
  learn:mergedLearning,
  travelDataResetAt:travelResetAt,
  learningResetAt,
  deletedTripIds,
  clearAllTripHistoryAt:clearAllAt
 };
 ensureArnoStations(mergedState);
 return mergedState;
}
function cloudSplitState(state){
 const safe=cloudClone(state)||{};
 const docs={
  base:{schemaVersion:STATE_SCHEMA_VERSION,vehicle:safe.vehicle||VEHICLE_ID,set:safe.set||DEF,trip:safe.trip||{},travelDataResetAt:Number(safe.travelDataResetAt)||0,learningResetAt:Number(safe.learningResetAt)||0,deletedTripIds:cloudArray(safe.deletedTripIds),clearAllTripHistoryAt:Number(safe.clearAllTripHistoryAt)||0},
  // Closure events in st/ign were tuples (arrays inside arrays). Convert them
  // to Firestore maps before writing; Firestore does not support nested arrays.
  areas:{st:cloudArray(safe.st).map(cloudPackStation),ign:cloudArray(safe.ign).map(cloudPackStation)},
  records:{log:cloudArray(safe.log),rd:cloudArray(safe.rd),trips:cloudArray(safe.trips)},
  learning:{learn:safe.learn||EMPTY_LEARN()}
 };
 for(const [name,data] of Object.entries(docs)){
  const packed=cloudFirestorePack(data);
  if(cloudHasNestedArray(packed))throw new Error(`La sezione ${name} contiene ancora array annidati: sincronizzazione interrotta per proteggere i dati locali.`);
  docs[name]=packed;
  const bytes=new TextEncoder().encode(JSON.stringify(packed)).length;
  if(bytes>850000)throw new Error(`I dati della sezione ${name} occupano ${Math.round(bytes/1024)} KB: oltre il limite prudenziale di sincronizzazione. Esporta prima un backup e riduci lo storico.`);
 }
 return docs;
}
function cloudJoinDocs(docs){
 docs=cloudFirestoreUnpack(docs||{});
 const b=docs.base||{},a=docs.areas||{},r=docs.records||{},l=docs.learning||{};
 return{schemaVersion:STATE_SCHEMA_VERSION,vehicle:b.vehicle||VEHICLE_ID,set:b.set||{...DEF},trip:b.trip||{dir:'GN',pos:0,g:'',b:'',m:.2},st:cloudArray(a.st).map(x=>{const station=cleanImportedAreaData(cloudUnpackStation(x));correctKnownRoutePosition(station);return station}),ign:cloudArray(a.ign).map(x=>cleanImportedAreaData(cloudUnpackStation(x))),log:r.log||[],rd:r.rd||[],trips:cloudArray(r.trips).map((x,i)=>({...x,id:x.id||tripArchiveId(x,i)})),learn:l.learn||EMPTY_LEARN(),travelDataResetAt:Number(b.travelDataResetAt)||0,learningResetAt:Number(b.learningResetAt)||0,deletedTripIds:cloudArray(b.deletedTripIds),clearAllTripHistoryAt:Number(b.clearAllTripHistoryAt)||0};
}
function stableCloudValue(value){
 if(Array.isArray(value))return value.map(stableCloudValue);
 if(value&&typeof value==='object'){
  const out={};for(const key of Object.keys(value).filter(k=>k!=='updatedAt').sort())out[key]=stableCloudValue(value[key]);return out;
 }
 return value;
}
function cloudDocumentsEqual(a,b){
 try{return JSON.stringify(stableCloudValue(a))===JSON.stringify(stableCloudValue(b))}catch(e){return false}
}
function activateLocalAccount(uid){
 const nextUid=String(uid||'');if(!nextUid)return true;
 if(localStateRecoveryBlocked){cloud.accountReady=false;cloud.error='Dati locali illeggibili: recupero necessario prima di collegare un account.';return false;}
 if(nextUid===activeLocalUid){
  // Non dichiarare pronto un account se il marker persistente non conferma il proprietario.
  try{if(safeLocalGet(LOCAL_OWNER_UID_KEY)!==nextUid)localStorage.setItem(LOCAL_OWNER_UID_KEY,nextUid)}
  catch(error){cloud.accountReady=false;cloud.error='Non riesco a confermare il proprietario dei dati locali: sincronizzazione bloccata.';return false}
  cloud.accountReady=true;cloud.localUpdatedAt=Number(safeLocalGet(activeCloudLocalTsKey)||0);return true;
 }
 const previousContext={uid:activeLocalUid,stateKey:activeStateStorageKey,cloudTsKey:activeCloudLocalTsKey,schemaKey:activeSchemaStorageKey,state:S};
 try{
  // First login after the migration: associate the existing local archive with the
  // first explicit Google account. Later account changes always load a separate store.
  const previousUid=activeLocalUid;
  if(previousUid&&!persistLocal(true,false))throw new Error('Non è stato possibile salvare i dati dell’account precedente.');
  const targetStateKey=accountStateKey(nextUid),targetExists=!!localStorage.getItem(targetStateKey);
  if(!previousUid&&!targetExists){
   const legacyRaw=JSON.stringify({...S,schemaVersion:STATE_SCHEMA_VERSION});
   localStorage.setItem(targetStateKey,legacyRaw);
   const legacyTs=Number(safeLocalGet(activeCloudLocalTsKey)||cloud.localUpdatedAt||0);
   if(legacyTs)localStorage.setItem(accountCloudTsKey(nextUid),String(legacyTs));
   localStorage.setItem(accountSchemaKey(nextUid),String(STATE_SCHEMA_VERSION));
  }else if(!previousUid&&targetExists){
   // Preserve the unassigned legacy archive rather than merging it into an existing account.
   const legacyRaw=JSON.stringify({...S,schemaVersion:STATE_SCHEMA_VERSION});
   localStorage.setItem(`${KEY}.unassigned-backup.${encodeURIComponent(nextUid)}`,legacyRaw);
   localStateWarning='Questo account aveva già dati locali separati: i dati precedenti non associati sono stati conservati in una copia distinta e non sono stati fusi.';
  }
  activeLocalUid=nextUid;
  activeStateStorageKey=targetStateKey;
  activeCloudLocalTsKey=accountCloudTsKey(nextUid);
  activeSchemaStorageKey=accountSchemaKey(nextUid);
  localStorage.setItem(LOCAL_OWNER_UID_KEY,nextUid);
  if(previousUid||targetExists)S=load();
  if(localStateRecoveryBlocked)throw new Error('I dati locali dell’account selezionato richiedono un recupero prima di continuare.');
  S.schemaVersion=STATE_SCHEMA_VERSION;
  if(!persistLocal(false,false))throw new Error('Non è stato possibile inizializzare lo spazio locale del nuovo account.');
  cloud.localUpdatedAt=Number(safeLocalGet(activeCloudLocalTsKey)||0);
  cloud.lastSync=0;cloud.dirty=false;cloud.accountReady=true;
  return true;
 }catch(error){
  // Roll back the in-memory account selection. Already written copies remain as
  // recovery material; a retry cannot accidentally treat a partial switch as ready.
  S=previousContext.state;
  activeLocalUid=previousContext.uid;
  activeStateStorageKey=previousContext.stateKey;
  activeCloudLocalTsKey=previousContext.cloudTsKey;
  activeSchemaStorageKey=previousContext.schemaKey;
  cloud.accountReady=false;cloud.error=`Protezione cambio account: ${error?.message||'impossibile separare i dati locali'}`;
  return false;
 }
}
function exportLocalRecoveryData(){
 if(!localStateCorruptRaw){alert('Non è presente un contenuto locale corrotto da esportare.');return}
 const blob=new Blob([localStateCorruptRaw],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=`gpl-autostrada-dati-locali-da-recuperare-${Date.now()}.json`;a.style.display='none';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function cloudBackupLocal(){
 try{
  if(localStorage.getItem(activeStateStorageKey+'.backup-before-cloud'))return true;
  const raw=localStorage.getItem(activeStateStorageKey);if(raw)localStorage.setItem(activeStateStorageKey+'.backup-before-cloud',raw);
  return true;
 }catch(e){return false}
}
function cloudErrorText(err){
 const code=String(err?.code||'');
 if(code.includes('permission-denied'))return 'Accesso a Firestore negato: verifica che le regole pubblicate consentano users/UID/appData/...';
 if(code.includes('unauthorized-domain'))return 'Dominio non autorizzato in Firebase Authentication. Controlla salhard76.github.io.';
 if(code.includes('popup-blocked'))return 'Il browser ha bloccato la finestra Google. Consenti i popup per GitHub Pages e riprova.';
 if(code.includes('network'))return 'Connessione assente o instabile. I dati restano sul dispositivo e verranno sincronizzati quando tornerai online.';
 return err?.message||'Errore Firebase non specificato.';
}
function updateRecoveryModeUI(){
 const blocked=localStateRecoveryBlocked===true,hasRaw=typeof localStateCorruptRaw==='string'&&localStateCorruptRaw.length>0;
 document.body?.classList.toggle('local-state-readonly',blocked);
 const banner=$('#localRecoveryBanner'),bannerText=$('#localRecoveryBannerText'),bannerHint=$('#localRecoveryBannerHint'),exportButton=$('#localRecoveryExport');
 if(banner){
  banner.hidden=!blocked;
  if(bannerText)bannerText.textContent=localStateWarning||'I dati locali non sono leggibili: le modifiche sono temporaneamente bloccate per proteggerli.';
  if(bannerHint)bannerHint.textContent=hasRaw?'Non cancellare i dati del browser. Apri Auto → Backup e controllo integrità e scarica la copia originale prima di procedere.':'La memoria del browser non è accessibile: non cancellare i dati del browser e non disinstallare la PWA. È necessario ripristinare l’accesso alla memoria prima di procedere.';
 }
 if(exportButton)exportButton.hidden=!blocked||!hasRaw;
}
function updateCloudUI(message){
 updateRecoveryModeUI();
 const el=$('#cloudStatus');if(!el)return;
 let text=localStateRecoveryBlocked?(localStateWarning||'Dati locali non leggibili: sincronizzazione bloccata per protezione.'):(message||'');
 if(!text){
  if(localStateRecoveryBlocked)text=localStateWarning||'Dati locali non leggibili: sincronizzazione bloccata per protezione.';
  else if(localStateWarning)text=localStateWarning;
  else if(!cloud.ready)text='Connessione a Firebase non ancora disponibile.';
  else if(!navigator.onLine)text='Sei offline: i dati restano salvati su questo dispositivo.';
  else if(cloud.syncing)text='Sincronizzazione in corso…';
  else if(cloud.error)text='Sincronizzazione non riuscita: '+cloud.error;
  else if(cloud.user)text=`Connesso come ${cloud.user.email||'account Google'}. ${cloud.lastSync?'Ultima sincronizzazione: '+new Date(cloud.lastSync).toLocaleString('it-IT'): 'Preparazione della sincronizzazione…'}`;
  else text='Non hai ancora effettuato l’accesso. I dati restano solo su questo dispositivo.';
 }
 el.textContent=text;
 const login=$('#cloudLogin'),sync=$('#cloudSync'),logout=$('#cloudLogout');
 if(login)login.hidden=!!cloud.user;
 if(sync)sync.hidden=!cloud.user;
 if(logout)logout.hidden=!cloud.user;
 if(sync)sync.disabled=!cloud.ready||!cloud.accountReady||localStateRecoveryBlocked||cloud.syncing||!navigator.onLine;
 if(login)login.disabled=localStateRecoveryBlocked;
 const recoveryExport=$('#localRecoveryExport');if(recoveryExport)recoveryExport.hidden=!localStateRecoveryBlocked||!localStateCorruptRaw;
}
function scheduleCloudSync(delay=1200){
 if(!cloud.user||!cloud.ready||!cloud.accountReady||localStateRecoveryBlocked||cloud.applying)return;
 cloud.dirty=true;
 if(shouldDeferCloudSync()){
  if(cloud.timer){clearTimeout(cloud.timer);cloud.timer=null}
  updateCloudUI('Viaggio in corso: sincronizzazione cloud rinviata fino alla chiusura.');
  return;
 }
 if(cloud.timer)clearTimeout(cloud.timer);
 cloud.timer=setTimeout(()=>syncCloudNow(),delay);
}
async function syncCloudNow(){
 if(!cloud.ready||!cloud.user||!cloud.accountReady||localStateRecoveryBlocked)return;
 if(shouldDeferCloudSync()){cloud.dirty=true;updateCloudUI('Viaggio in corso: sincronizzazione cloud rinviata per non interferire con il piano. Sarà completata alla chiusura del viaggio.');return}
 if(!navigator.onLine){cloud.dirty=true;updateCloudUI('Sei offline: le modifiche sono conservate sul dispositivo e saranno sincronizzate al ritorno della connessione.');return}
 if(cloud.syncing){cloud.dirty=true;return}
 cloud.syncing=true;cloud.dirty=false;updateCloudUI('Sincronizzazione in corso…');
 let deferUntilTripEnds=false;
 const startState=cloudClone(S),startLocalTs=Number(localStorage.getItem(activeCloudLocalTsKey)||0),syncUid=cloud.user.uid,syncEpoch=cloud.authEpoch;
 const uid=cloud.user.uid,baseRef=cloud.db.collection('users').doc(uid).collection('appData').doc('base'),areasRef=cloud.db.collection('users').doc(uid).collection('appData').doc('areas'),recordsRef=cloud.db.collection('users').doc(uid).collection('appData').doc('records'),learningRef=cloud.db.collection('users').doc(uid).collection('appData').doc('learning');
 try{
  cloudBackupLocal();
  let mergedState=null,stamp=Date.now();
  await cloud.db.runTransaction(async tx=>{
   const snaps=await Promise.all([tx.get(baseRef),tx.get(areasRef),tx.get(recordsRef),tx.get(learningRef)]);
   const names=['base','areas','records','learning'],remoteDocs={},times=[];
   snaps.forEach((snap,i)=>{remoteDocs[names[i]]=snap.exists?snap.data():null;if(snap.exists)times.push(Number(snap.data().updatedAt)||0)});
   const remoteExists=snaps.some(x=>x.exists),remoteUpdatedAt=Math.max(0,...times);
   const remoteState=cloudJoinDocs(remoteDocs);
   const activeTrip=state=>isJourneyInProgress(state);
   const hasCustomSettings=state=>Object.keys(DEF).some(k=>Number(state?.set?.[k])!==Number(DEF[k]));
   const localHasTrip=activeTrip(startState),remoteHasTrip=activeTrip(remoteState);
   const localCustom=hasCustomSettings(startState),remoteCustom=hasCustomSettings(remoteState);
   const localWins=!remoteExists||startLocalTs>remoteUpdatedAt||(localHasTrip&&!remoteHasTrip)||(localCustom&&!remoteCustom);
   mergedState=cloudMergeState(startState,remoteState,localWins);
   const docs=cloudSplitState(mergedState);stamp=Date.now();
   const refs={base:baseRef,areas:areasRef,records:recordsRef,learning:learningRef};
   let wrote=false;
   for(const [name,ref] of Object.entries(refs)){
    const next={...docs[name],schemaVersion:STATE_SCHEMA_VERSION};
    if(!remoteDocs[name]||!cloudDocumentsEqual(remoteDocs[name],next)){
     tx.set(ref,{...next,updatedAt:stamp});wrote=true;
    }
   }
   if(!wrote)stamp=remoteUpdatedAt||stamp;
  });
  if(cloud.authEpoch!==syncEpoch||cloud.user?.uid!==syncUid){return;}
  // Se un viaggio è iniziato mentre la transazione era in corso, non applicare
  // al dispositivo la copia remota: la sessione locale resta autorevole fino
  // alla chiusura. Il salvataggio finale riprogrammerà la sincronizzazione.
  if(shouldDeferCloudSync()){
   deferUntilTripEnds=true;cloud.dirty=true;
   updateCloudUI('Viaggio iniziato durante la sincronizzazione: mantengo i dati locali e rinvio il cloud alla chiusura.');
   return;
  }
  // If the user changed data while the transaction was running, merge that live
  // state as local-newer and schedule a second write rather than discarding it.
  if(cloud.dirty){mergedState=cloudMergeState(cloudClone(S),mergedState,true);}
  cloud.applying=true;try{S=mergedState;persistLocal(false,false);const localStampAfterSync=cloud.dirty?Math.max(Date.now(),stamp+1):stamp;localStorage.setItem(activeCloudLocalTsKey,String(localStampAfterSync));cloud.localUpdatedAt=localStampAfterSync;}finally{cloud.applying=false;}
  cloud.lastSync=stamp;cloud.error='';
  render();
  updateCloudUI(cloud.dirty?'Dati aggiornati; completo la sincronizzazione delle ultime modifiche…':null);
 }catch(err){
  cloud.error=cloudErrorText(err);updateCloudUI('Sincronizzazione non riuscita: '+cloud.error);
 }finally{
  cloud.syncing=false;
  if(cloud.pendingUserSync&&cloud.user&&cloud.accountReady&&navigator.onLine){cloud.pendingUserSync=false;scheduleCloudSync(150)}
  else if(cloud.dirty&&cloud.user&&cloud.accountReady&&navigator.onLine&&!deferUntilTripEnds)scheduleCloudSync(500);
  else updateCloudUI();
 }
}
async function initCloud(){
 const cfg=window.GPL_FIREBASE_CONFIG;
 const status=$('#cloudStatus');
 if(!cfg||!window.firebase){updateCloudUI('Firebase non disponibile. Controlla la connessione e il caricamento degli SDK.');return}
 try{
  cloud.app=window.firebase.apps.length?window.firebase.app():window.firebase.initializeApp(cfg);
  cloud.auth=window.firebase.auth();cloud.db=window.firebase.firestore();cloud.ready=true;
  cloud.localUpdatedAt=Number(safeLocalGet(activeCloudLocalTsKey)||0);
  await cloud.auth.setPersistence(window.firebase.auth.Auth.Persistence.LOCAL);
  $('#cloudLogin')?.addEventListener('click',async()=>{
   try{const provider=new window.firebase.auth.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});await cloud.auth.signInWithPopup(provider)}
   catch(err){if(err?.code==='auth/popup-blocked'){try{await cloud.auth.signInWithRedirect(new window.firebase.auth.GoogleAuthProvider())}catch(e){updateCloudUI('Accesso Google non riuscito: '+cloudErrorText(e))}}else if(err?.code!=='auth/popup-closed-by-user')updateCloudUI('Accesso Google non riuscito: '+cloudErrorText(err))}
  });
  $('#cloudSync')?.addEventListener('click',()=>syncCloudNow());
  $('#cloudLogout')?.addEventListener('click',async()=>{if(!confirm('Uscire dall’account Google? I dati resteranno salvati su questo dispositivo.'))return;try{await cloud.auth.signOut()}catch(e){updateCloudUI('Uscita non riuscita: '+cloudErrorText(e))}});
  cloud.auth.onAuthStateChanged(async user=>{
   cloud.authEpoch++;
   if(user){
    const activated=activateLocalAccount(user.uid);
    cloud.user=user;cloud.accountReady=activated;
    if(!activated){updateCloudUI('Sincronizzazione sospesa per proteggere i dati locali: '+cloud.error);return}
    if(cloud.syncing){cloud.pendingUserSync=true;updateCloudUI('Account cambiato: completo in sicurezza la sincronizzazione del nuovo account.');return}
   }else{cloud.user=null;cloud.accountReady=true;cloud.pendingUserSync=false;}
   updateCloudUI();
   if(user){await syncCloudNow();}
  });
  cloud.auth.getRedirectResult().catch(err=>updateCloudUI('Accesso Google non riuscito: '+cloudErrorText(err)));
  window.addEventListener('online',()=>{updateCloudUI();if(cloud.user&&!isJourneyInProgress())scheduleCloudSync(200)});
  window.addEventListener('offline',()=>updateCloudUI());
  updateCloudUI('Firebase pronto. Accedi con Google per sincronizzare i dati fra PC e telefono.');
 }catch(err){cloud.ready=false;updateCloudUI('Configurazione Firebase non riuscita: '+cloudErrorText(err));}
}

/* ---------- riepilogo dinamico basato sui dati correnti dell'app ---------- */
function summaryForDirection(dir,state=S){
 const all=cloudArray(state?.st).filter(x=>x.dir===dir);
 const positioned=all.filter(x=>hasNum(x.d)).sort((x,y)=>Number(x.d)-Number(y.d));
 const priced=positioned.filter(x=>priceEligibleForPlanning(x));
 const mean=priced.length?priced.reduce((sum,x)=>sum+Number(x.gpl),0)/priced.length:null;
 const minPrice=priced.length?Math.min(...priced.map(x=>Number(x.gpl))):null;
 const minPriceAreas=minPrice===null?[]:priced.filter(x=>Math.abs(Number(x.gpl)-minPrice)<0.0005);
 const rows=positioned.map((x,i)=>{
  const previous=i>0?positioned[i-1]:null;
  const gap=previous?Math.max(0,Number(x.d)-Number(previous.d)):null;
  const coverageGap=gap===null?Math.max(0,Number(x.d)):gap;
  const price=priceOK(x.gpl)?Number(x.gpl):null;
  return {station:x,progress:Number(x.d),gap,coverageGap,price,cost50:price===null?null:price*SUMMARY_LITRES,
   reference:price!==null&&priceEligibleForPlanning(x)&&mean!==null&&price<=mean+0.0000001,
   best:price!==null&&priceEligibleForPlanning(x)&&minPrice!==null&&Math.abs(price-minPrice)<0.0005,
   stale:price!==null&&priceTooOldForPlanning(x),
   pb:isPrezziBenzinaArea(x),longGap:coverageGap>LONG_GAP_KM,
   trend:stationPriceTrend(x)};
 });
 const gaps=rows.map((row,i)=>({km:row.coverageGap,from:i?rows[i-1].station.name:'Partenza',to:row.station.name})).filter(x=>x.km>0);
 const last=positioned[positioned.length-1]||null;
 const remaining=last?Math.max(0,routeTotal(dir)-Number(last.d)):null;
 if(last&&remaining>0)gaps.push({km:remaining,from:last.name,to:'Destinazione'});
 const longGaps=gaps.filter(x=>x.km>LONG_GAP_KM).sort((a,b)=>b.km-a.km);
 const maxGap=gaps.reduce((best,x)=>!best||x.km>best.km?x:best,null);
 const missing=all.filter(x=>!priceOK(x.gpl)).length;
 const unavailable=all.filter(x=>stationHasRecentClosureInfo(x)).length;
 const pending=cloudArray(state?.ign).filter(x=>x.dir===dir).length;
 const bestSelected=rows.filter(x=>x.best);
 const referenceCount=rows.filter(x=>x.reference).length;
 const pbCount=rows.filter(x=>x.pb).length;
 const trendCount=rows.filter(x=>x.trend).length;
 const meanTrend=directionalImportedMeanTrend(positioned);
 return {dir,total:all.length,positioned:positioned.length,priced:priced.length,mean,mean50:mean===null?null:mean*SUMMARY_LITRES,
  minPrice,minPriceAreas,minPrice50:minPrice===null?null:minPrice*SUMMARY_LITRES,
  saving50:mean!==null&&minPrice!==null?(mean-minPrice)*SUMMARY_LITRES:null,
  bestSelected,referenceCount,pbCount,trendCount,missing,unpositioned:all.length-positioned.length,
  unavailable,pending,lastProgress:last?Number(last.d):null,remaining,maxGap,longGaps,meanTrend,rows};
}
function printPreTripReport(){
 const g=optNum($('#ig')?.value),hasG=Number.isFinite(g)&&g>0,dir=S.trip.dir||'GN',pos=Math.max(0,optNum($('#ip')?.value)||0),margin=safetyMargin($('#im')?.value,S.trip.m??.2),manualB=optNum($('#ib')?.value),petrolKnown=(Number.isFinite(manualB)&&manualB>=0)||S.trip.bEstimateConfirmed===true;
 const petrol=petrolKnown?resolvePetrolRange($('#ib')?.value,S.trip,S.set):{...estimatePetrolTank(S.set),km:0,litres:0,auto:false,source:'non inserita o non confermata'};
 const b=petrolKnown?petrol.km:0,petrolBackup=petrolBackupSummary(petrol),options={dir,pos,g:hasG?g/Math.max(.1,S.set.c):0,b,m:margin,dep:depT()};
 const rec=hasG?recommendNextStop(options):null,optimized=hasG?plan(options):null,safeKm=rec?Math.floor(rec.safeKm):null,reserve=Math.round(S.set.res||80);
 const currentArea=dirSt(dir).find(x=>Math.abs(Number(x.d)-pos)<.6);
 const directionName=d=>d==='GN'?'Genova → Napoli':'Napoli → Genova';
 const euro=n=>Number.isFinite(Number(n))?eu(n):'—';
 const stopRows=optimized&&!optimized.impossible?optimized.stops.map((stop,i)=>{
  const previous=i?optimized.stops[i-1].s.d:pos,dist=Math.max(0,stop.s.d-previous),support=i===0&&dist>rec.safeKm+.1;
  return `<tr><td class="center">${i+1}</td><td><b>${esc(stop.s.name)} ${priceAgeInlineHtml(stop.s)}</b>${support?'<small class="warning">Supporto benzina prima della sosta</small>':''}</td><td class="num">${Math.round(stop.s.d)} km</td><td class="num">${Math.round(dist)} km</td><td class="num">${p3(stop.s.gpl)} €/L</td><td class="num">${Math.max(0,Number(stop.arr)||0).toFixed(0)} km</td><td class="num">${Number(stop.L).toFixed(1).replace('.',',')} L</td></tr>`;
 }).join(''):'';
 let advice='';
 if(!hasG){
  advice='<p class="plain-note">Report informativo: non hai inserito i chilometri residui GPL. Sono comunque disponibili le tabelle complete delle due tratte con aree, progressive, distanze, prezzi, BEST, RIF. e PB. I consigli di sosta non vengono calcolati.</p>';
 }else if(optimized&&!optimized.impossible){
  advice=optimized.stops.length?`<table class="stops"><thead><tr><th>#</th><th>Sosta consigliata</th><th>Progressiva</th><th>Da precedente</th><th>GPL</th><th>GPL all’arrivo</th><th>Rifornire</th></tr></thead><tbody>${stopRows}</tbody></table>`:'<p class="plain-note">Con le autonomie inserite, il piano non prevede soste GPL prima della destinazione.</p>';
 }else if(rec.best){
  advice=`<p class="warning">Piano completo non calcolabile con i dati disponibili. Prima alternativa GPL raggiungibile nella finestra prudenziale: <b>${esc(rec.best.s.name)} ${priceAgeInlineHtml(rec.best.s)}</b>, a ${Math.round(rec.best.distance)} km, prezzo ${p3(rec.best.s.gpl)} €/L.</p>`;
 }else{
  advice='<p class="warning">Nessuna area con prezzo GPL verificabile raggiungibile nella finestra prudenziale. Non consumare la riserva: verifica le aree vicine e valuta il rifornimento/benzina di supporto.</p>';
 }
 const routeHtml=['GN','NG'].map(d=>{
  const m=summaryForDirection(d),isActive=d===dir;
  const rank=cheapestPriceRanks(m.rows);
  const planMap=new Map();
  if(isActive&&optimized&&!optimized.impossible)optimized.stops.forEach((x,i)=>planMap.set(String(x.s.id),i+1));
  const rows=m.rows.map((r,i)=>{
   const x=r.station,price=r.price,rankNo=price!==null&&priceEligibleForPlanning(x)?rank.get(Number(price).toFixed(3)):null;
   const badges=[];
   if(rankNo===1)badges.push('<span class="tag cheap1">PIÙ ECONOMICA</span>');
   else if(rankNo===2)badges.push('<span class="tag cheap2">2ª PIÙ ECONOMICA</span>');
   if(r.best)badges.push('<span class="tag">BEST</span>');
   if(r.reference)badges.push('<span class="tag">RIF.</span>');
   if(r.pb)badges.push('<span class="tag">PB</span>');
   if(stationHasRecentClosureInfo(x))badges.push('<span class="tag warning">VERIFICARE CHIUSURA</span>');
   if(price!==null&&!priceEligibleForPlanning(x))badges.push('<span class="tag warning">PREZZO DA VERIFICARE</span>');
   const p=planMap.get(String(x.id));if(p)badges.push(`<span class="tag plan">SOSTA ${p}</span>`);
   const gap=r.gap===null?r.progress:r.gap;
   const rowClass=rankNo===1?'cheapest-first':rankNo===2?'cheapest-second':'';
   return `<tr class="${rowClass}"><td class="center">${i+1}</td><td class="num">${hasNum(x.km)?Number(x.km).toFixed(1).replace('.',','):'—'}</td><td>${esc(x.ramo||'—')}</td><td class="num">${Math.round(r.progress)}</td><td class="num">${Math.round(gap)}</td><td><b>${esc(x.name)} ${priceAgeInlineHtml(x)}</b><div class="tags">${badges.join(' ')}</div></td><td class="num">${price!==null?p3(price):'—'}</td><td class="num">${r.cost50!==null?euro(r.cost50):'—'}</td></tr>`;
  }).join('');
  const total=routeTotal(d),last=m.rows[m.rows.length-1],remaining=last?Math.max(0,total-last.progress):total;
  const arrivalRow=`<tr class="arrival"><td colspan="3"><b>ARRIVO ${d==='GN'?'NAPOLI':'GENOVA'}</b></td><td class="num"><b>${total.toFixed(1).replace('.',',')}</b></td><td class="num"><b>${remaining.toFixed(1).replace('.',',')}</b></td><td colspan="3">${m.mean!==null?`Media GPL ${p3(m.mean)} €/L · ${euro(m.mean50)} / 50 L`:'Media GPL non disponibile'}</td></tr>`;
  return `<section class="route-page ${d==='NG'?'second-page':''}"><h2>${directionName(d)}</h2>${isActive?(hasG?`<p class="route-state">Tratta selezionata · autonomia GPL iniziale <b>${Math.round(g)} km</b> · posizione: <b>${pos===0?'partenza':esc(currentArea?.name||`${Math.round(pos)} km dalla partenza`)}</b> · riserva protetta <b>${reserve} km</b> · finestra prudenziale <b>${safeKm} km</b> · margine aggiuntivo +${Math.round(margin*100)}%</p>`:'<p class="route-state">Tratta selezionata · autonomie non inserite · report informativo delle aree</p>'):`<p class="route-state">Tabella prezzi e distanze · autonomia iniziale non applicata a questa direzione</p>`}<table><thead><tr><th>#</th><th>Km aut.</th><th>Aut.</th><th>Progressiva</th><th>Km dal prec.</th><th>Nome area</th><th>GPL €/L</th><th>Costo 50 L</th></tr></thead><tbody>${rows}${arrivalRow}</tbody></table><p class="legend">BEST = prezzo GPL minimo della tratta · RIF. = prezzo pari o inferiore alla media · PB = area aggiunta da Prezzi Benzina · le due aree più economiche sono evidenziate solo a fini visivi.${m.priced===0?' Nessun prezzo GPL valido disponibile.':''}${m.unpositioned?` ${m.unpositioned} area/e senza progressiva non sono inserite nella sequenza.`:''}</p></section>`;
 }).join('');
 const html=`<style>

 @page{size:A4 landscape;margin:9mm}*{box-sizing:border-box}body{font:10px Arial,Helvetica,sans-serif;color:#17221c;margin:0}h1{font-size:17px;margin:0 0 5px}h2{font-size:14px;margin:0 0 5px;color:#174b35}.subhead{font-size:10px;margin:0 0 8px}.advice{border:1px solid #82998a;padding:7px 9px;margin:7px 0 9px}.advice h2{font-size:12px;margin:0 0 5px}.advice p{margin:3px 0}.route-page{page-break-after:always;break-after:page}.route-page:last-child{page-break-after:auto;break-after:auto}.route-state{font-size:9px;margin:0 0 6px;padding:5px;background:#eef3ef;border:1px solid #d5dfd8}table{width:100%;border-collapse:collapse;table-layout:auto;font-size:8.5px}th,td{border:1px solid #b9c5bd;padding:3px 4px;vertical-align:middle}th{background:#e8eee9;text-align:left;font-weight:700;white-space:nowrap}td.num,th.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.center{text-align:center}.tags{margin-top:2px}.tag{display:inline-block;font-size:7px;border:1px solid #aebbb2;border-radius:3px;padding:1px 3px;margin:1px 2px 0 0;white-space:nowrap}.cheap1{background:#dcefe1;border-color:#548b64;font-weight:bold}.cheap2{background:#edf3df;border-color:#9aa66a}.plan{background:#e2eaf5;border-color:#8298b4}.warning{color:#8b4a12;font-size:8px}.cheapest-first td{background:#f0f8f1}.cheapest-second td{background:#f8faef}.arrival td{background:#edf1ee;font-weight:bold}.price-age-inline{font-size:.82em;font-weight:700;margin-left:3px;white-space:nowrap}.price-age-fresh{color:#16834f}.price-age-aging{color:#b66b13}.price-age-old{color:#b42318}.price-age-unknown{color:#667085}.price-age-legend{font-size:8px;color:#53645b;margin:3px 0 7px}.legend{font-size:8px;color:#4b5a50;margin:5px 0 0}.stops{font-size:8px;margin-top:5px}.stops th{white-space:normal}.plain-note{margin:4px 0}.print-actions{margin:0 0 8px;display:flex;gap:8px}.print-actions button{padding:7px 12px;border:1px solid #52695a;background:#edf3ef;border-radius:5px;font-weight:bold}@media print{.print-actions{display:none}body{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
 
 #pretripOverlay{position:fixed;z-index:10000;inset:0;background:#fff;color:#17221c;overflow:auto;padding:12px 14px calc(18px + env(safe-area-inset-bottom));font:10px Arial,Helvetica,sans-serif}
 #pretripOverlay .report-sheet{max-width:1100px;margin:0 auto}
 #pretripOverlay .print-actions{position:sticky;top:0;z-index:2;background:#fff;padding:6px 0 9px;display:flex;gap:8px;flex-wrap:wrap}
 #pretripOverlay .print-actions button{min-height:42px;padding:8px 14px;border:1px solid #52695a;background:#edf3ef;border-radius:7px;font-weight:bold;color:#17221c}
 @media print{body>*:not(#pretripOverlay){display:none!important}#pretripOverlay{position:static!important;inset:auto!important;overflow:visible!important;height:auto!important;padding:0!important}#pretripOverlay .print-actions{display:none!important}#pretripOverlay .report-sheet{max-width:none!important}}
 </style><div id="pretripOverlay"><div class="report-sheet"><div class="print-actions"><button type="button" id="pretripPrint">Stampa / Salva PDF</button><button type="button" id="pretripClose">Chiudi report</button></div><h1>GPL AUTOSTRADA — PIANO PRE-VIAGGIO</h1><p class="subhead">Tabella operativa prezzi, distanze e soste consigliate · Confronto economico GPL su 50 L</p><p class="price-age-legend">Età del prezzo tra parentesi: verde 0–2 giorni · arancione 3–14 giorni · rosso oltre 14 giorni. MIMIT: ultima comunicazione del gestore; prezzi personali: ultima modifica o conferma; altre fonti: ultimo aggiornamento importato.</p>${hasG?`<section class="advice"><h2>CONSIGLI APP · ${directionName(dir)}</h2><p>Autonomia GPL indicata dal cruscotto: <b>${Math.round(g)} km</b> · Riserva GPL protetta: <b>${reserve} km</b> · Finestra prudenziale: <b>${safeKm} km</b>.</p>${petrolKnown?`<p>Benzina di supporto: <b>${petrol.litres.toFixed(1).replace('.',',')} L equivalenti</b> · autonomia teorica <b>${Math.round(b)} km</b> · riserva benzina protetta ${Math.round(petrol.reserveKm)} km (supporto stimato fino a ${Math.round(petrolBackup.usableKm)} km). ${petrol.auto?'Stima del livello serbatoio confermata da te.':'Autonomia benzina inserita manualmente.'}</p>`:'<p>Benzina di supporto non conteggiata: autonomia non inserita o stima serbatoio non confermata.</p>'}${advice}</section>`:`<section class="advice"><h2>REPORT INFORMATIVO · ${directionName(dir)}</h2>${advice}</section>`}${routeHtml}</div></div>`;
 const oldOverlay=document.getElementById('pretripOverlay');if(oldOverlay)oldOverlay.remove();
 const oldStyles=document.getElementById('pretripReportStyles');if(oldStyles)oldStyles.remove();
 const host=document.createElement('div');host.innerHTML=html;const reportStyles=host.querySelector('style');reportStyles.id='pretripReportStyles';document.head.appendChild(reportStyles);
 const overlay=host.querySelector('#pretripOverlay');document.body.appendChild(overlay);
 overlay.querySelector('#pretripPrint')?.addEventListener('click',()=>window.print());
 overlay.querySelector('#pretripClose')?.addEventListener('click',()=>{overlay.remove();document.getElementById('pretripReportStyles')?.remove()});
 overlay.querySelector('#pretripClose')?.focus({preventScroll:true});
}

function cheapestPriceRanks(rows){
 const eligible=rows.filter(r=>r.price!==null&&priceEligibleForPlanning(r.station)).sort((a,b)=>a.price-b.price);
 const distinct=[...new Set(eligible.map(r=>Number(r.price).toFixed(3)))];
 return new Map(distinct.slice(0,2).map((price,i)=>[price,i+1]));
}
function trendText(trend){
 if(!trend)return 'storico prezzi in raccolta';
 const d=Number(trend.delta)||0;
 if(d>.0005)return `↑ +${p3(d)} €/L rispetto alla rilevazione precedente`;
 if(d<-.0005)return `↓ ${p3(Math.abs(d))} €/L rispetto alla rilevazione precedente`;
 return '→ invariato rispetto alla rilevazione precedente';
}
function renderSummary(){
 const root=$('#summaryRoutes');if(!root)return;
 const summaries=['GN','NG'].map(summaryForDirection);
 root.innerHTML=summaries.map(m=>{
  const title=m.dir==='GN'?'Genova → Napoli':'Napoli → Genova';
  const noData=m.total===0;
  const selectedBest=m.bestSelected.length?m.bestSelected.map(x=>`${esc(x.station.name)}${x.price!==null?' · '+p3(x.price)+' €/L':''}`).join('<br>'):'Nessun prezzo GPL valido disponibile';
  const minLine=m.minPriceAreas.length?m.minPriceAreas.map(x=>esc(x.name)).join(' · '):'Prezzi GPL non disponibili';
  const kpis=m.priced?`<div class="sum-kpis">
   <div class="sum-kpi"><small>MEDIA GPL</small><b>${p3(m.mean)} €/L</b><span class="sub">${eu(m.mean50)} ogni ${SUMMARY_LITRES} L${m.meanTrend?` · ${m.meanTrend.delta>.0005?'↑':m.meanTrend.delta<-.0005?'↓':'→'} ${m.meanTrend.delta>0?'+':''}${p3(m.meanTrend.delta)} €/L vs importazione precedente`:' · storico medio in raccolta'}</span></div>
   <div class="sum-kpi"><small>PREZZO MINIMO RILEVATO</small><b>${p3(m.minPrice)} €/L</b><span class="sub">${eu(m.minPrice50)} ogni ${SUMMARY_LITRES} L · ${eu(m.saving50)} meno della media</span></div>
   <div class="sum-kpi best"><small>BEST · PREZZO GPL PIÙ CONVENIENTE</small><b>${m.bestSelected.length} area/e al minimo</b><span class="sub">${selectedBest}</span></div>
   <div class="sum-kpi"><small>SELEZIONE RIF. / AREE PB</small><b>${m.referenceCount} RIF. · ${m.pbCount} PB</b><span class="sub">RIF.: prezzo pari o inferiore alla media · PB: aggiunta da Prezzi Benzina</span></div>
  </div>`:'<div class="hint">Nessun prezzo GPL valido per questa direzione. Importa la lista o completa i prezzi mancanti nella scheda Aree.</div>';
  const coverage=m.positioned?`<div class="sum-kpis">
   <div class="sum-kpi"><small>ULTIMA AREA IN ELENCO</small><b>${Math.round(m.lastProgress)} km</b><span class="sub">dalla partenza</span></div>
   <div class="sum-kpi"><small>TRATTO DOPO L’ULTIMA AREA</small><b>${Math.round(m.remaining)} km</b><span class="sub">fino alla destinazione, stima percorso</span></div>
  </div>`:'';
  const gapSummary=m.maxGap?`Intervallo massimo: <b>${Math.round(m.maxGap.km)} km</b> (${esc(m.maxGap.from)} → ${esc(m.maxGap.to)}).`: 'Intervalli tra aree non ancora calcolabili.';
  const gapWarning=m.longGaps.length?`<div class="sum-gap-warning"><b>${m.longGaps.length} tratto/i lungo/i oltre ${LONG_GAP_KM} km</b><small>${m.longGaps.map(x=>`${esc(x.from)} → ${esc(x.to)}: ${Math.round(x.km)} km`).join(' · ')}</small></div>`:`<div class="sum-gap-ok">Nessun intervallo superiore a ${LONG_GAP_KM} km.</div>`;
  const rows=m.rows.map(r=>{
   const x=r.station,badges=[];
   if(r.best)badges.push('<span class="sum-badge best">BEST</span>');
   if(r.reference)badges.push('<span class="sum-badge ref">RIF.</span>');
   if(r.pb)badges.push('<span class="sum-badge pb">PB</span>');
   if(r.longGap)badges.push(`<span class="sum-badge warn">TRATTO ${Math.round(r.coverageGap)} km</span>`);
   if(hasRecentUnparsedClosure(x))badges.push('<span class="sum-badge warn">DA VERIFICARE</span>');
   else if(relevantClosureEvents(x).length)badges.push('<span class="sum-badge warn">CHIUSURA ENTRO 48 ORE</span>');
   if(!r.price)badges.push('<span class="sum-badge warn">PREZZO MANCANTE</span>');
   const gapText=r.gap===null?`Prima area: ${Math.round(r.progress)} km dalla partenza`:`${Math.round(r.gap)} km dall’area precedente`;
   const src=r.pb?'Prezzi Benzina (aggiunta manuale)':x.priceOwner==='user'?'prezzo confermato da te':(x.src||'fonte non indicata');
   const trend=r.trend?` · ${esc(trendText(r.trend))}`:'';
   return `<div class="sum-area${r.longGap?' sum-area-longgap':''}"><div class="sum-area-head"><b>${esc(x.name)}</b><span class="sum-badges">${badges.join('')}</span></div>
    <div class="sum-area-meta"><span>${esc(x.ramo||'')} · km autostradale ${esc(x.km??'—')} · ${Math.round(r.progress)} km da partenza</span><strong>${r.price!==null?p3(r.price)+' €/L':'—'}</strong></div>
    <div class="sum-area-foot"><span>${gapText}</span><span>${r.cost50!==null?eu(r.cost50)+' / 50 L':'costo n.d.'}</span></div>
    <small>${esc(src)}${r.price!==null&&x.ts?' · '+esc(age(x)):''}${trend}${hasRecentUnparsedClosure(x)?' · chiusura non interpretabile, area esclusa dal piano':relevantClosureEvents(x).length?' · chiusura entro 48 ore':''}</small></div>`;
  }).join('');
  const pendingText=m.pending?` · ${m.pending} aree non ancora posizionate`:'';
  const dataQuality=`<small class="sum-explain">${m.total} aree registrate · ${m.positioned} posizionate · ${m.missing} senza prezzo GPL · ${m.unavailable} con chiusura o indisponibilità · ${m.trendCount} con storico prezzi${pendingText}.${m.trendCount?'':' Le variazioni saranno visibili dopo i prossimi aggiornamenti dei prezzi.'}</small>`;
  const rowDetails=m.rows.length?`<details><summary>Elenco aree, distanze e prezzi (${m.rows.length})</summary><div>${rows}</div></details>`:'<small>Nessuna area con posizione disponibile.</small>';
  return `<section class="card sum-route"><div class="sum-direction"><h3>${title}</h3><span class="sum-badge">${m.priced} prezzi</span></div>
   ${noData?'<p class="sum-intro">Non hai ancora importato aree per questa direzione.</p>':kpis+coverage}
   ${m.priced?`<div class="sum-explain">Prezzo minimo rilevato: <b>${p3(m.minPrice)} €/L</b> (${minLine}). BEST identifica automaticamente tutte le aree con il prezzo GPL minimo corrente della direzione, incluse quelle PB; si aggiorna quando cambiano prezzi o aree.</div>`:''}
   ${gapSummary}${gapWarning}${dataQuality}${rowDetails}
  </section>`;
 }).join('');
}

function exportFullBackup(){
 const payload={format:'GPL_AUTOSTRADA_BACKUP',schemaVersion:STATE_SCHEMA_VERSION,appVersion:APP_VERSION,exportedAt:new Date().toISOString(),data:cloudClone(S)};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=`gpl-autostrada-backup-v${APP_VERSION}.json`;a.style.display='none';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 const out=$('#backupStatus');if(out)out.innerHTML='<small class="good">Backup completo creato. Conserva il file in un luogo privato: contiene prezzi personali e dati dei tuoi rifornimenti.</small>';
}
function runDataIntegrityCheck(){
 const stations=cloudArray(S.st),seen=new Map(),duplicates=[],invalidPrices=[],invalidPositions=[],stalePrices=[];
 for(const x of stations){
  const key=`${x.dir}|${nk(x.name)}|${road(x.ramo)}|${hasNum(x.km)?Number(x.km).toFixed(1):'?'}`;
  if(seen.has(key))duplicates.push(`${x.name} (${x.dir==='GN'?'Genova → Napoli':'Napoli → Genova'})`);else seen.set(key,x.id);
  if(x.gpl!==null&&x.gpl!==undefined&&String(x.gpl).trim()!==''&&!priceOK(x.gpl))invalidPrices.push(x.name);
  if(hasNum(x.d)&&(Number(x.d)<0||Number(x.d)>routeTotal(x.dir)+1))invalidPositions.push(x.name);
  if(priceOK(x.gpl)&&priceTooOldForPlanning(x))stalePrices.push(x.name);
 }
 const missing=stations.filter(x=>!priceOK(x.gpl)).length,manual=stations.filter(x=>x.priceOwner==='user'&&priceOK(x.gpl)).length;
 const out=$('#dataCheckResult');if(!out)return;
 const issueCount=duplicates.length+invalidPrices.length+invalidPositions.length;
 out.innerHTML=`<div class="hint"><b class="${issueCount?'wa':'good'}">Controllo completato: ${issueCount?'attenzioni da verificare':'nessuna incoerenza strutturale rilevata'}.</b><div class="integrity-grid"><span>Aree registrate</span><b>${stations.length}</b><span>Prezzi GPL mancanti</span><b>${missing}</b><span>Prezzi personali protetti</span><b>${manual}</b><span>Prezzi datati/non utilizzabili</span><b>${stalePrices.length}</b><span>Possibili duplicati</span><b>${duplicates.length}</b><span>Progressive fuori tratta</span><b>${invalidPositions.length}</b><span>Prezzi fuori intervallo</span><b>${invalidPrices.length}</b></div>${duplicates.length?`<small>Duplicati da controllare: ${duplicates.slice(0,8).map(esc).join(' · ')}</small>`:''}${invalidPositions.length?`<small>Progressive da controllare: ${invalidPositions.slice(0,8).map(esc).join(' · ')}</small>`:''}${invalidPrices.length?`<small>Prezzi anomali: ${invalidPrices.slice(0,8).map(esc).join(' · ')}</small>`:''}<small>Il controllo è diagnostico: non modifica né corregge automaticamente i dati.</small></div>`;
}

function renderInfo(){
 const priced=S.st.filter(x=>priceOK(x.gpl)).length;
 const mimit=S.st.filter(x=>x.src==='MIMIT Osservaprezzi');
 const snapshots=mimit.map(x=>String(x.mimitSnapshotDate||'')).filter(Boolean).sort();
 const latestSnapshot=snapshots.at(-1)||'';
 const cloudText=!navigator.onLine?'Offline · dati salvati sul dispositivo':cloud.user?`Connesso · ${esc(cloud.user.email||'account Google')}`:'Non collegato · dati solo locali';
 const cloudLast=cloud.lastSync?new Date(cloud.lastSync).toLocaleString('it-IT'):'nessuna sincronizzazione completata in questa sessione';
 const routeRows=`<div class="info-row"><span>Genova → Napoli</span><b>${routeTotal('GN').toFixed(1).replace('.',',')} km</b></div><div class="info-row"><span>Napoli → Genova</span><b>${routeTotal('NG').toFixed(1).replace('.',',')} km</b></div>`;
 $('#infoContent').innerHTML=`
  <div class="info-hero"><div><strong>Il tuo assistente GPL per la Sandero</strong><small>Versione installata e dati aggiornati dall'app.</small></div><span class="info-version">v${APP_VERSION}</span></div>
  <section class="info-section"><h3>VEICOLO</h3>
   <div class="info-row"><span>Modello</span><b>Dacia Sandero Stepway Extreme MY25 Eco-G 120</b></div>
   <div class="info-row"><span>Motore</span><b>1.199 cm³ · 90 kW / 120 CV GPL</b></div>
   <div class="info-row"><span>Serbatoio STAKO</span><b>62 L lordi · ${Number(S.set.cap||49).toFixed(1).replace('.',',')} L caricabili</b></div>
   <div class="info-row"><span>Consumo GPL di riferimento</span><b>${Number(S.set.cons||7.2).toFixed(2).replace('.',',')} L/100 km</b></div>
   <div class="info-row"><span>Consumo benzina di riferimento</span><b>${Number(S.set.consB||5.7).toFixed(2).replace('.',',')} L/100 km</b></div>
   <div class="info-row"><span>Serbatoio benzina</span><b>${Number(S.set.tankB||50).toFixed(0)} L · livello ${Number(S.set.levelB??50).toFixed(0)}% (${(Number(S.set.tankB||50)*Number(S.set.levelB??50)/100).toFixed(1).replace('.',',')} L stimati)</b></div>
   <div class="info-row"><span>Riserva GPL protetta</span><b>${Math.round(Number(S.set.res??80))} km</b></div>
   <div class="info-row"><span>Riserva benzina protetta</span><b>${Math.round(Number(S.set.bRes??80))} km</b></div>
   <small>I consumi sono valori di riferimento e si adattano alle rilevazioni dei tuoi viaggi; i valori configurati manualmente restano prioritari.</small>
  </section>
  <section class="info-section"><h3>PERCORSI</h3>${routeRows}<div class="info-note">Progressive stradali impostate sulle coordinate di partenza e arrivo indicate. Le distanze reali possono variare in base al percorso seguito.</div></section>
  <section class="info-section"><h3>FONTI PREZZI</h3>
   <div class="info-row"><span>Aree registrate</span><b>${S.st.length}</b></div>
   <div class="info-row"><span>Prezzi GPL disponibili</span><b>${priced}</b></div>
   <div class="info-row"><span>Aree da verificare / posizionare</span><b>${S.ign.length}</b></div>
   <div class="info-row"><span>Prezzi MIMIT</span><b>${mimit.length}${latestSnapshot?' · snapshot '+compactDate(latestSnapshot):''}</b></div>
   <div class="info-note">MIMIT fornisce uno snapshot, non prezzi in tempo reale. Puoi integrare le liste Autostrade.it e le aree PB di Prezzi Benzina. I prezzi inseriti o confermati da te sono protetti: la loro sostituzione richiede una tua autorizzazione.</div>
  </section>
  <section class="info-section"><h3>SINCRONIZZAZIONE</h3>
   <div class="info-row"><span>Stato</span><b class="info-status">${cloudText}</b></div>
   <div class="info-row"><span>Ultima sincronizzazione</span><b>${esc(cloudLast)}</b></div>
   <div class="info-note">Con lo stesso account Google ritrovi i dati su PC e telefono. Senza connessione l'app continua a conservare i dati sul dispositivo e sincronizza quando la rete torna disponibile.</div>
  </section>
  <section class="info-section"><h3>COME LAVORA L'APP</h3>
   <div class="info-note">Protegge la riserva GPL, stima la benzina disponibile dal livello del serbatoio, usa la benzina soltanto come supporto nel piano e confronta le previsioni con i rifornimenti reali. BEST identifica il prezzo GPL minimo della direzione; RIF. i prezzi pari o inferiori alla media; PB le aree aggiunte da Prezzi Benzina.</div>
  </section>`;
}

/* I campi del Piano restano bozze finché l'utente non preme Calcola.
   render() e le sincronizzazioni cloud non devono sovrascriverli. */
const PLAN_DRAFT_IDS=['ig','ib','ip','im','io'];
function markPlanDraft(id){const el=$('#'+id);if(el)el.dataset.dirty='1';renderTripLifecycle();}
function clearRoutePositionDraft(){const el=$('#ip');if(el)delete el.dataset.dirty;}
function clearPlanDrafts(){PLAN_DRAFT_IDS.forEach(id=>{const el=$('#'+id);if(el)delete el.dataset.dirty;});}
function setPlanValue(id,value){const el=$('#'+id);if(!el)return;if(el.dataset.dirty==='1'||document.activeElement===el)return;el.value=value??'';}
function localDateTimeValue(date=new Date()){return new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,16);}
let departureManuallySet=false,lastForegroundRefresh=0;
function refreshAutomaticDeparture(){
 if(isJourneyInProgress()||departureManuallySet||document.hidden||Date.now()-lastForegroundRefresh<1200)return;
 lastForegroundRefresh=Date.now();
 const input=$('#idt'),value=localDateTimeValue();
 if(input&&input.value!==value){input.value=value;invalidatePlan();if(String($('#ig')?.value||'').trim())calc();}
}
/* ---------- interfaccia ---------- */
function calc(){
 const t=S.trip,g=num($('#ig').value),bInput=optNum($('#ib').value);
 if(Number.isFinite(bInput)&&bInput<0){$('#res').innerHTML='<div class="card er">L’autonomia benzina non può essere negativa.</div>';$('#ib').focus();return}
 if(petrolEstimateNeedsConfirmation($('#ib').value,t)){
  const estimate=estimatePetrolTank(S.set);
  $('#res').innerHTML=`<div class="card wa"><b>Conferma la benzina stimata</b><small>Il piano non userà automaticamente i ${estimate.litres.toFixed(1).replace('.',',')} L stimati (${Math.round(estimate.rangeKm)} km teorici). Spunta la conferma in «Altri parametri» oppure inserisci l’autonomia letta dal cruscotto.</small></div>`;
  $('#confirmPetrolEstimate')?.focus();return;
 }
 t.pos=num($('#ip').value)||0;t.m=safetyMargin($('#im').value);
 const petrol=resolvePetrolRange($('#ib').value,t,S.set);t.b=petrol.km;t.bAuto=petrol.auto;t.bLevelPct=petrol.auto?petrol.levelPct:null;t.bTankL=petrol.auto?petrol.tank:null;t.bConsB=petrol.auto?petrol.cons:null;
 if(Number.isFinite(bInput))t.bEstimateConfirmed=false;
 const startOdo=optNum($('#io').value);if(Number.isFinite(startOdo)&&startOdo>0)t.startOdo=startOdo;
 if(!(g>0)){$('#res').innerHTML='<div class="card er">Inserisci i km GPL residui visualizzati dal cruscotto.</div>';return}
 t.g=g;
 if(!isJourneyInProgress()){const plannedDeparture=parseLocalDateTime($('#idt')?.value);t.planDepartureAt=Number.isFinite(plannedDeparture)&&plannedDeparture>0?plannedDeparture:null;}
 clearPlanDrafts();
 if(isJourneyInProgress()){const last=S.rd[S.rd.length-1],seg=S.log.filter(x=>x.k==='r'&&x.inTrip!==false).length;if(!last||last.g!==g||last.pos!==t.pos)S.rd.push({t:Date.now(),pos:t.pos,g,b:t.b,seg});learnDashFactor();}
 save();show();
}
function mapsDirectionsUrl(station){
 const dest=[station.name,station.ramo,hasNum(station.km)?`km ${station.km}`:'',station.dir==='GN'?'direzione Napoli':'direzione Genova','Italia'].filter(Boolean).join(' ');
 return 'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(dest)+'&travelmode=driving';
}
function estimateForPlan(P,t,s){
 const available=!!(P&&!P.impossible),routeKm=Math.max(0,routeTotal(t.dir)-t.pos),petrolKm=available?Math.min(routeKm,Math.max(0,+P.br||0)):0,gplKm=available?Math.max(0,routeKm-petrolKm):null;
 return{at:Date.now(),spend:available?P.spend:null,startPos:t.pos,routeKm,stops:available?P.stops.length:null,planAvailable:available,plannedDepartureAt:Number(t.planDepartureAt||t.departureAt)||null,
  g:+t.g||0,b:Number.isFinite(+t.b)?+t.b:null,hasStartB:Number.isFinite(+t.b),margin:t.m,dir:t.dir,
  cons:s.cons,consB:s.consB,c:s.c,averageSpeedKmh:s.v,
  estimatedGplLitres:gplKm===null?null:+(gplKm*s.cons*(1+t.m)/100).toFixed(2),
  estimatedPetrolLitres:available?+(petrolKm*s.consB*(1+t.m)/100).toFixed(2):null,estimatedPetrolKm:available?+petrolKm.toFixed(1):null,estimatedGplKm:gplKm===null?null:+gplKm.toFixed(1)};
}
function netCostHtml(P){
 const L=Math.max(0,P.residualL).toFixed(1).replace('.',','),pen=P.stopPenalty>0?` + penalità soste ${eu(P.stopPenalty)}`:'';
 return `<div class="route-cost"><small>COSTO COMPARATIVO NETTO PER IL RESTO DEL VIAGGIO</small><b>${eu(P.net)}</b></div><small>Rifornimenti ${eu(P.spend)} − GPL residuo all’arrivo ${L} L (${eu(P.residualValue)})${pen}.</small>`;
}
function show(){
 const t=S.trip,s=S.set,ge=(+t.g||0)/Math.max(.1,s.c),o={dir:t.dir,pos:t.pos,g:ge,b:t.b,m:t.m,dep:depT()},rec=recommendNextStop(o);
 const optimalPlan=plan(o);
 // Se la prima sosta ottima coincide con il miglior prezzo raggiungibile i due piani sono identici: un solo calcolo.
 const pricePlan=rec.best?((optimalPlan&&!optimalPlan.impossible&&optimalPlan.stops[0]&&String(optimalPlan.stops[0].s.id)===String(rec.best.s.id))?optimalPlan:plan({...o,firstStopId:rec.best.s.id})):null;
 const optimalFirst=optimalPlan&&!optimalPlan.impossible?optimalPlan.stops[0]||null:null;
 const safe=Math.floor(rec.safeKm),gInput=Math.round(+t.g||0),petrol=resolvePetrolRange(t.bAuto===true?'':t.b,t,s),petrolBackup=petrolBackupSummary(petrol);
 const nearestCandidate=rec.candidates.slice().sort((a,b)=>a.distance-b.distance)[0]||null;
 const safety= !nearestCandidate?{tone:'critical',label:'Nessuna area GPL nella finestra prudenziale'}:nearestCandidate.distance>=safe*.85?{tone:'warn',label:'Area raggiungibile, margine ridotto'}:nearestCandidate.distance>=safe*.65?{tone:'caution',label:'Area raggiungibile, controlla il margine'}:{tone:'good',label:'Area raggiungibile mantenendo la riserva'};
 let h=`<div class="sign"><small>FINESTRA DI MARCIA PRIMA DELLA RISERVA GPL</small><div class="big">${safe} km</div><small>Spazio prudenziale prima della riserva GPL protetta di ${Math.round(s.res)} km · margine aggiuntivo +${Math.round(t.m*100)}%</small></div>
 <div class="fuel-safety fuel-safety-${safety.tone}"><b>STATO GPL · ${esc(safety.label)}</b>${nearestCandidate?`<small>Area con prezzo valido più vicina: ${esc(nearestCandidate.s.name)} · ${Math.round(nearestCandidate.distance)} km. Il consiglio continua a proteggere la riserva GPL.</small>`:'<small>La benzina è disponibile come supporto di emergenza, ma il piano segnala che manca una sosta GPL affidabile entro la finestra prudenziale.</small>'}</div>
 <div class="fuel-support"><b>BENZINA DI SUPPORTO</b><strong>${petrol.auto?'Stima serbatoio confermata':'Autonomia inserita'} · ${petrol.litres.toFixed(1).replace('.',',')} L equivalenti · ${Math.round(petrol.km)} km teorici</strong><small>${petrol.auto?`Serbatoio ${petrol.tank.toFixed(0)} L · livello impostato ${petrol.levelPct.toFixed(0)}%`:`Autonomia inserita nel piano: ${Math.round(petrol.km)} km · circa ${petrol.litres.toFixed(1).replace('.',',')} L equivalenti`} · riserva benzina protetta ${Math.round(petrol.reserveKm)} km · supporto pianificabile fino a circa ${Math.round(petrolBackup.usableKm)} km. Stima indicativa: la lettura del cruscotto, quando disponibile, prevale.</small></div>`;
 if(rec.best){
  const b=rec.best,priceFirst=pricePlan&&!pricePlan.impossible?pricePlan.stops.find(x=>String(x.s.id)===String(b.s.id)):null,litres=priceFirst?priceFirst.L:b.refill;
  h+=`<div class="card drive-card"><small>MIGLIOR PREZZO RAGGIUNGIBILE IN SICUREZZA</small><div class="drive-name">${esc(b.s.name)} ${priceAgeInlineHtml(b.s)}</div><div class="drive-meta">${esc(b.s.ramo)} · km ${esc(b.s.km)} · ${Math.round(b.distance)} km da qui</div><div class="drive-stats"><div><b>${p3(b.s.gpl)} €/L</b><small>prezzo GPL</small></div><div><b>${Math.max(0,litres).toFixed(1).replace('.',',')} L</b><small>litri stimati</small></div><div><b>${Math.round(b.arrivalRange)} km</b><small>autonomia all’arrivo</small></div></div><small>Cruscotto ${gInput} km · corretto ${Math.round(ge)} km · riserva protetta ${Math.round(s.res)} km. Prezzo ${esc(age(b.s))}.${b.stale?' Comunicazione MIMIT oltre 14 giorni.':''}</small><a class="map-link" href="${mapsDirectionsUrl(b.s)}" target="_blank" rel="noopener">Apri area in Google Maps</a><button type="button" class="pri" data-record-stop="${b.s.id}" data-plan-choice="price">Registra rifornimento qui</button></div>`;
  const compare=[];
  compare.push(`<div class="plan-option"><b>Prezzo migliore subito</b>${pricePlan&&!pricePlan.impossible?netCostHtml(pricePlan):'<div class="route-cost"><small>COSTO COMPARATIVO NETTO PER IL RESTO DEL VIAGGIO</small><b>non calcolabile</b></div>'}<small>Prima sosta: ${esc(b.s.name)} · ${Math.round(b.distance)} km · ${p3(b.s.gpl)} €/L.</small></div>`);
  if(optimalPlan&&!optimalPlan.impossible){
   if(optimalFirst){
    const same=String(optimalFirst.s.id)===String(b.s.id),diff=pricePlan&&!pricePlan.impossible?pricePlan.objective-optimalPlan.objective:null;
    compare.push(`<div class="plan-option"><b>Spesa complessiva ottimizzata</b>${netCostHtml(optimalPlan)}<small>Prima sosta: <b>${esc(optimalFirst.s.name)} ${priceAgeInlineHtml(optimalFirst.s)}</b> · ${Math.round(optimalFirst.s.d-t.pos)} km · ${p3(optimalFirst.s.gpl)} €/L. ${same?'Coincide con il miglior prezzo raggiungibile.':'Il piano sceglie una prima area diversa per ridurre il costo comparativo dell’intero viaggio.'}${optimalFirst.s.d-t.pos>rec.safeKm+0.1?' <b class="wa">Attenzione: è oltre la finestra GPL prudenziale e prevede supporto benzina prima della pompa.</b>':''}${diff!==null&&diff>=1?` Costo comparativo migliore di circa ${eu(diff)} (stima, ±1 €).`:diff!==null&&diff>.01?' Differenza entro l’incertezza del calcolo (meno di 1 €): le due scelte si equivalgono.':''}</small>${!same?`<a class="map-link" href="${mapsDirectionsUrl(optimalFirst.s)}" target="_blank" rel="noopener">Apri la prima sosta ottimizzata in Google Maps</a>${optimalFirst.s.d-t.pos<=rec.safeKm+0.1?`<button type="button" class="pri" data-record-stop="${optimalFirst.s.id}" data-plan-choice="optimal">Scegli questa prima sosta</button>`:''}`:''}</div>`);
   }else{
    compare.push(`<div class="plan-option"><b>Spesa complessiva ottimizzata</b>${netCostHtml(optimalPlan)}<small>Con le autonomie inserite non è necessaria alcuna sosta GPL prima della destinazione.</small></div>`);
   }
  }else compare.push('<small class="wa">Con i dati attuali non è possibile completare un piano complessivo sicuro. La prima sosta a prezzo migliore resta raggiungibile nella finestra prudenziale.</small>');
  if(pricePlan&&!pricePlan.impossible&&pricePlan.stops.length>1){
   compare.push('<b>Altre soste del piano “prezzo migliore subito”</b>');
   pricePlan.stops.slice(1).forEach((x,i)=>{const e=eta(x.s,o.dep,i+1);compare.push(`<div class="r"><div><b>${esc(x.s.name)} ${priceAgeInlineHtml(x.s)}</b><small>${esc(x.s.ramo)} · km ${esc(x.s.km)} · arrivo ${hm(e)}</small></div><div class="pr">${x.L.toFixed(1).replace('.',',')} L<small>${p3(x.s.gpl)} €/L</small></div></div>`)});
  }
  if(optimalPlan&&!optimalPlan.impossible&&optimalPlan.stops.length>1){
   compare.push('<b>Altre soste del piano ottimizzato</b>');
   optimalPlan.stops.slice(1).forEach((x,i)=>{const e=eta(x.s,o.dep,i+1);compare.push(`<div class="r"><div><b>${esc(x.s.name)} ${priceAgeInlineHtml(x.s)}</b><small>${esc(x.s.ramo)} · km ${esc(x.s.km)} · arrivo ${hm(e)}</small></div><div class="pr">${x.L.toFixed(1).replace('.',',')} L<small>${p3(x.s.gpl)} €/L</small></div></div>`)});
  }
  compare.push(`<small>${Number(optimalPlan?.br||0)>0?`Supporto benzina previsto nel piano: circa ${Math.ceil(Number(optimalPlan.br))} km.`:'Il piano non prevede l’uso della benzina di supporto.'} La benzina resta una riserva di continuità, non sostituisce la preferenza per una sosta GPL prima di intaccare la riserva protetta. Gli eventuali tratti oltre la finestra GPL prudenziale vengono indicati come alternativa con supporto benzina, non come sosta GPL sicura. Il supporto è arrotondato prudenzialmente a blocchi di ${optimalPlan?.bStep||5} km. La spesa mostra i rifornimenti stimati; l’indice di confronto considera anche il carburante residuo e la penalità delle soste.</small>`);
  h+=`<details class="card plan-extra" open><summary>Confronta le due strategie e le soste successive</summary><div class="plan-extra-content">${compare.join('')}</div></details>`;
 }else if(optimalPlan&&!optimalPlan.impossible&&optimalPlan.stops.length>0){
  const fallback=optimalPlan.stops[0],distance=Math.max(0,fallback.s.d-t.pos),supportKm=Math.ceil(Number(optimalPlan.br||0));
  h+=`<div class="card drive-card"><small>PIANO ALTERNATIVO · SUPPORTO BENZINA</small><div class="drive-name">${esc(fallback.s.name)}</div><div class="drive-meta">${esc(fallback.s.ramo)} · km ${esc(fallback.s.km)} · ${Math.round(distance)} km da qui</div><div class="drive-stats"><div><b>${p3(fallback.s.gpl)} €/L</b><small>prezzo GPL</small></div><div><b>${Number(fallback.L).toFixed(1).replace('.',',')} L</b><small>rifornimento stimato</small></div><div><b>${supportKm} km</b><small>benzina prevista nel piano</small></div></div><small>Non c’è un’area GPL con prezzo verificato entro la finestra prudenziale di ${safe} km. Questa alternativa usa la benzina per raggiungere la prima area più lontana, mantenendo la riserva GPL protetta nel calcolo. È un piano di continuità, non la prima scelta quando è disponibile una sosta GPL raggiungibile in sicurezza.</small><a class="map-link" href="${mapsDirectionsUrl(fallback.s)}" target="_blank" rel="noopener">Apri area in Google Maps</a></div>`;
 }else if(optimalPlan&&!optimalPlan.impossible&&optimalPlan.stops.length===0){
  h+=`<div class="card drive-card"><b>Con le autonomie inserite puoi raggiungere la destinazione senza fermarti per GPL.</b><small>Il piano non consuma la riserva protetta e non richiede supporto benzina prima di una sosta GPL.</small></div>`;
 }else{
  const reason=rec.pricedN===0?'Non ci sono aree con un prezzo GPL inserito lungo questo tratto. Importa o completa la lista.':`Nessuna area con prezzo GPL è raggiungibile entro i ${safe} km prudenziali. Non consumare la riserva: valuta un rifornimento prima di proseguire o aggiorna i prezzi delle aree vicine.`;
  h+=`<div class="card wa"><b>Nessuna sosta GPL verificabile nella finestra sicura</b><small>${reason}${rec.closedN?` ${rec.closedN} aree escluse perché potenzialmente chiuse all’arrivo.`:''}</small></div>`;
 }
 $('#res').innerHTML=h;
 const firstStop=rec.best?(pricePlan&&!pricePlan.impossible?pricePlan.stops.find(x=>String(x.s.id)===String(rec.best.s.id)):null):null;
 const fallbackStop=!rec.best&&optimalPlan&&!optimalPlan.impossible?optimalPlan.stops[0]||null:null;
 const selectedStop=rec.best?{s:rec.best.s,distance:rec.best.distance,L:firstStop?.L??rec.best.refill,arrival:rec.best.arrivalRange}:fallbackStop?{s:fallbackStop.s,distance:Math.max(0,fallbackStop.s.d-t.pos),L:fallbackStop.L,arrival:fallbackStop.arr}:null;
 const planUsed=pricePlan&&!pricePlan.impossible?pricePlan:optimalPlan&&!optimalPlan.impossible?optimalPlan:null;
 S.trip.lastPlan={at:Date.now(),dir:t.dir,pos:t.pos,dashG:+t.g||0,dashB:+t.b||0,correctedG:ge,margin:t.m,safeKm:rec.safeKm,
  recommended:selectedStop?{id:selectedStop.s.id,name:selectedStop.s.name,distance:selectedStop.distance,price:selectedStop.s.gpl,
   litres:selectedStop.L,cost:selectedStop.L*selectedStop.s.gpl,arrivalDash:Number(selectedStop.arr||0)*s.c,arrivalB:null,usesPetrolFallback:!rec.best}:null,
  routeSpend:planUsed?planUsed.spend:null,routeStops:planUsed?planUsed.stops.length:null};
 const snapshot=estimateForPlan(planUsed,t,s);
 if(isJourneyInProgress()){if(!S.trip.initialEstimate)S.trip.initialEstimate={...snapshot,at:Number(S.trip.startedAt)||Date.now()};S.trip.planPreview=null;}
 else{S.trip.planPreview=snapshot;S.trip.initialEstimate=null;}
 save();renderTripLifecycle();
}
function renderTripLifecycle(){
 const trip=S?.trip||{},active=isJourneyInProgress(),pendingEdits=PLAN_DRAFT_IDS.some(id=>$('#'+id)?.dataset.dirty==='1'),status=$('#tripLifecycleStatus'),start=$('#startTrip'),panelTitle=$('#tripPanelTitle'),closeDetails=$('#tripCloseDetails'),message=$('#noActiveTrip');
 if(status){
  if(active){const started=Number(trip.startedAt)||Number(trip.initialEstimate?.at);status.innerHTML=`<b class="good">● VIAGGIO IN CORSO</b>${started?` · partito alle ${hm(started)}`:''}`;}
  else if(trip.planPreview&&pendingEdits){status.innerHTML='<b class="wa">● DATI MODIFICATI</b> · ricalcola il piano prima di avviare il viaggio.';}
  else if(trip.planPreview){status.innerHTML='<b class="good">● PIANO PRONTO</b> · non hai ancora avviato il viaggio.';}
  else status.textContent='Piano in preparazione. Calcola la sosta, poi avvia il viaggio quando parti davvero.';
 }
 if(start){start.hidden=active;start.disabled=active||!trip.planPreview||!(Number(trip.g)>0)||pendingEdits;start.title=pendingEdits?'Hai modificato i dati: ricalcola il piano prima di avviare il viaggio.':'';}
 if(panelTitle)panelTitle.textContent=active?'Viaggio in corso':'Viaggio non avviato';
 if(closeDetails)closeDetails.hidden=!active;
 const refuelMode=$('#rt');if(refuelMode)refuelMode.value=active?'v':'p';
 if(message){message.hidden=active;message.textContent=pendingEdits?'Hai modificato i dati dopo l’ultimo calcolo: premi “Calcola / aggiorna il piano” prima di avviare.':trip.planPreview?'Il piano è pronto. Per iniziare a registrare il viaggio, torna in Piano e premi “Avvia il viaggio”.':'Calcolare o stampare il piano non avvia la sessione. I rifornimenti “Prima della partenza” non attivano il viaggio.';}
}
function activateJourneyState(trip,settings=S.set,now=Date.now()){
 if(!trip||trip.status==='active'||!trip.planPreview||!(Number(trip.g)>0))return false;
 const preview=trip.planPreview;
 trip.status='active';trip.startedAt=now;trip.departureAt=now;trip.arrivalAt=null;trip.planDepartureAt=null;
 const averageSpeed=Number(preview.averageSpeedKmh||settings?.v);
 trip.expectedDriveMinutes=Number.isFinite(averageSpeed)&&averageSpeed>0?Math.round(Number(preview.routeKm||0)/averageSpeed*60):null;
 trip.initialEstimate={...preview,at:now,startedAt:now,plannedDepartureAt:now};trip.planPreview=null;trip.legacyPlanNeedsStart=false;
 return true;
}
function startJourney(){
 if(isJourneyInProgress()){alert('Il viaggio risulta già in corso.');return false}
 const trip=S.trip||{};
 if(!trip.planPreview||!(Number(trip.g)>0)){alert('Prima calcola il piano inserendo i chilometri GPL residui.');return false}
 if(PLAN_DRAFT_IDS.some(id=>$('#'+id)?.dataset.dirty==='1')){alert('Hai modificato uno o più dati del Piano dopo l’ultimo calcolo. Premi “Calcola / aggiorna il piano” prima di avviare il viaggio.');return false}
 if(!confirm('Avviare il viaggio adesso? Da questo momento i rifornimenti in viaggio e i dati raccolti saranno associati alla sessione. Il piano potrà comunque essere ricalcolato durante il percorso.'))return false;
 const now=Date.now();if(!activateJourneyState(trip,S.set,now)){alert('Il piano non è più valido. Ricalcolalo prima di avviare il viaggio.');return false;}
 const odo=optNum($('#io')?.value);if(Number.isFinite(odo)&&odo>0)trip.startOdo=odo;
 const seg=S.log.filter(x=>x.k==='r'&&x.inTrip!==false).length;
 const last=S.rd[S.rd.length-1];if(!last||Number(last.g)!==Number(trip.g)||Number(last.pos)!==Number(trip.pos))S.rd.push({t:now,pos:Number(trip.pos)||0,g:Number(trip.g)||0,b:Number(trip.b)||0,seg});
 departureManuallySet=true;if($('#idt'))$('#idt').value=localDateTimeValue(new Date(now));
 save();render();tab('piano');renderTripLifecycle();return true;
}
function updateRegPrice(){
 const L=num($('#rl').value),tot=num($('#rtot').value),p=L>0&&tot>0?tot/L:NaN;
 $('#rp').value=priceOK(p)?p.toFixed(3):'';
 const x=S.st.find(s=>String(s.id)===$('#rw').value);
 $('#pricehint').textContent=x&&priceOK(x.gpl)?`Prezzo importato dell’area: ${p3(x.gpl)} €/L (${age(x)}). Inserisci comunque il totale realmente pagato.`:'Il prezzo effettivo al litro verrà calcolato dal totale pagato diviso i litri.';
}
function render(){
 const t=S.trip,a=dirSt(t.dir),av=avg(a),dep=depT(),bestIds=new Set(summaryForDirection(t.dir).bestSelected.map(x=>String(x.station.id)));
 $$('#dirs button').forEach(b=>b.classList.toggle('on',b.dataset.d===t.dir));
 const positionDraft=$('#ip').value,positionDirty=$('#ip').dataset.dirty==='1';
 $('#ip').innerHTML='<option value="0">Alla partenza</option>'+a.map(x=>`<option value="${x.d}">Dopo ${esc(x.name)} (${Math.round(x.d)} km)</option>`).join('');
 if(positionDirty&&[...$('#ip').options].some(o=>o.value===positionDraft))$('#ip').value=positionDraft;
 else{if(positionDirty)delete $('#ip').dataset.dirty;$('#ip').value=String(t.pos||0)}
 setPlanValue('im',t.m);setPlanValue('ig',t.g);setPlanValue('ib',t.bAuto===true?'':t.b);setPlanValue('io',t.startOdo??'');
 const petrolConfirm=$('#confirmPetrolEstimate');if(petrolConfirm)petrolConfirm.checked=t.bEstimateConfirmed===true;
 const petrolHint=$('#petrolEstimateHint');if(petrolHint){const estimate=estimatePetrolTank(S.set);petrolHint.textContent=`Stima non misurata: ${estimate.levelPct.toFixed(0)}% del serbatoio (${estimate.litres.toFixed(1).replace('.',',')} L), circa ${Math.round(estimate.rangeKm)} km teorici. Confermala per usarla nel piano oppure inserisci i km letti dal cruscotto.`;}
 $('#list').innerHTML=a.map(x=>{const isClosed=stationEtaWindow(x,dep),ageDays=mimitPriceAgeDays(x),stale=ageDays!==null&&(ageDays>14||ageDays===Infinity),expired=priceTooOldForPlanning(x),issue=(x.importIssues||[]).length>0,closure=compactClosures(x),recentUnavailable=hasRecentUnparsedClosure(x),isBest=bestIds.has(String(x.id)),closureLabel=recentUnavailable?' · <span class="er">chiusura da verificare</span>':isClosed?' · <span class="er">chiusura all’arrivo</span>':closure?` · <span class="wa">${esc(closure)}</span>`:'';return `<div class="r route-list-row${isBest?' route-best':''}"><div class="route-station-info"><b class="route-station-name">${esc(x.name)} ${priceAgeInlineHtml(x)}</b>${isBest?'<span class="route-best-badge">BEST · PREZZO MINIMO</span>':''}<small>${esc(x.ramo)} · km ${esc(x.km)} · ${Math.round(x.d)} km da partenza${closureLabel}${issue?' · <span class="wa">da verificare</span>':''}${expired?' · <span class="er">prezzo MIMIT non usato</span>':''}</small>${prezziBenzinaLinkHtml(x,'pb-link route-pb-link')}</div><div class="pr route-price" data-id="${x.id}">${priceOK(x.gpl)?p3(x.gpl)+(priceEligibleForPlanning(x)&&x.gpl<=av?' <i class="chip">RIF.</i>':''):'<span class="wa">inserisci prezzo</span>'}</div></div>`}).join('');
 // Uno stato personale da solo non è un'anomalia: mostriamo soltanto problemi,
 // differenze protette, prezzi scaduti o chiusure che richiedono davvero attenzione.
 const flagged=S.st.filter(stationNeedsAttention);
 const statusHtml=x=>{const source=priceSourceLabel(x),label=x.mimitNeedsReview?'MIMIT DA VERIFICARE · '+source:x.reviewStatus==='confirmed'||x.reviewStatus==='manual'?source:x.reviewStatus==='overwritten'?`SOVRASCRITTO · ${source}`:source;const cls=x.mimitNeedsReview?'status-source':x.reviewStatus==='confirmed'||x.reviewStatus==='manual'?'status-ok':x.reviewStatus==='overwritten'?'status-info':'status-source';return `<span class="price-status ${cls}">${esc(label)}</span>`};
 const flaggedHtml=flagged.map(x=>{const closure=compactClosures(x),recentUnavailable=hasRecentUnparsedClosure(x),recentClosure=relevantClosureEvents(x).length>0,issues=conciseIssues(actionableImportIssues(x)),actions=[],reasons=[],priceReview=stationHasPriceIssue(x);if(priceReview)reasons.push('prezzo / abbinamento da verificare');if(recentUnavailable||recentClosure)reasons.push('chiusura o disponibilità entro 48 ore');if(lastImportedPriceLabel(x))reasons.push('differenza rispetto al prezzo protetto');if(priceReview&&priceOK(x.gpl)&&x.priceOwner!=='user')actions.push(`<button type="button" class="confirm-price" data-confirm-station-price="${esc(x.id)}">Conferma prezzo ${p3(x.gpl)} €</button>`);actions.push(`<button type="button" data-edit-station-price="${esc(x.id)}">${priceOK(x.gpl)?'Modifica manualmente':'Inserisci prezzo GPL'}</button>`);actions.push(prezziBenzinaLinkHtml(x));const freshness=priceFreshnessNote(x);return `<div class="issue-box"><div class="issue-head"><b>${esc(x.name)} · ${x.dir==='GN'?'Genova → Napoli':'Napoli → Genova'}</b>${statusHtml(x)}</div><small>${esc(x.ramo)}${hasNum(x.km)?' · km '+esc(x.km):''} · ${priceOK(x.gpl)?'GPL '+p3(x.gpl)+' €/L':'<span class="er">prezzo GPL mancante</span>'}</small>${reasons.length?`<small class="status-info">Motivo: ${esc(reasons.join(' · '))}</small>`:''}${freshness?`<small class="${priceTooOldForPlanning(x)?'er':'wa'}">${esc(freshness)}</small>`:''}${closure?`<small class="closure-compact">${esc(closure)}</small>`:''}${lastImportedPriceLabel(x)?`<small class="status-info">${esc(lastImportedPriceLabel(x))}</small>`:''}${x.mimitNeedsReview?`<small class="wa">${esc(x.mimitReviewReason||'MIMIT: corrispondenza da verificare.')}</small>`:''}${recentUnavailable?'<small class="er">Chiusura totale non interpretabile: verifica manualmente.</small>':''}${issues.length?`<small>${issues.map(esc).join(' · ')}</small>`:''}<div class="issue-actions">${actions.join('')}</div></div>`}).join('');
 const pendingHtml=S.ign.map((x,i)=>{const closure=compactClosures(x),recentUnavailable=hasRecentUnparsedClosure(x),issues=conciseIssues(x.issues),statusClass=x.reviewStatus==='confirmed'||x.reviewStatus==='manual'?'status-ok':x.reviewStatus==='overwritten'?'status-info':'status-source',statusLabel=x.reviewStatus==='overwritten'?`SOVRASCRITTO · ${priceSourceLabel(x)}`:priceSourceLabel(x),status=`<span class="price-status ${statusClass}">${esc(statusLabel)}</span>`,freshness=priceFreshnessNote(x);return `<div class="issue-box"><div class="issue-head"><b>${esc(x.name)}</b>${status}</div><small>${esc(x.ramo||'autostrada da indicare')}${hasNum(x.km)?' · km '+esc(x.km):''} · ${priceOK(x.gpl)?p3(x.gpl)+' €/L':'<span class="er">prezzo mancante</span>'}</small>${freshness?`<small class="${priceTooOldForPlanning(x)?'er':'wa'}">${esc(freshness)}</small>`:''}${closure?`<small class="closure-compact">${esc(closure)}</small>`:''}${lastImportedPriceLabel(x)?`<small class="status-info">${esc(lastImportedPriceLabel(x))}</small>`:''}${x.mimitNeedsReview?`<small class="wa">${esc(x.mimitReviewReason||'MIMIT: corrispondenza da verificare.')}</small>`:''}${recentUnavailable?'<small class="er">Chiusura non interpretabile</small>':''}${issues.length?`<small>${issues.map(esc).join(' · ')}</small>`:''}<div class="issue-actions">${priceOK(x.gpl)&&x.priceOwner!=='user'?`<button type="button" class="confirm-price" data-confirm-pending-price="${esc(x.key||pendingAreaKey(x))}">Conferma prezzo ${p3(x.gpl)} €</button>`:''}<button type="button" data-edit-pending-price="${esc(x.key||pendingAreaKey(x))}">Modifica manualmente</button>${prezziBenzinaLinkHtml(x)}<button type="button" data-i="${i}">Completa / posiziona</button></div></div>`}).join('');
 $('#ign').innerHTML=flaggedHtml+pendingHtml||'<small>Nessuna anomalia importata. Dopo aver incollato le liste, le aree con dati mancanti o eventi compariranno qui.</small>';
 $('#rw').innerHTML='<option value="">Altro / casa</option>'+a.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('');
 const setDrafts=new Map($$('#sets input[data-k]').map(el=>[el.dataset.k,{value:el.value,dirty:el.dataset.dirty==='1'}]));
 $('#sets').innerHTML=Object.keys(DEF).map(k=>{const cls=['cap','cons','res'].includes(k)?'fuel-gpl-label':['consB','pB','bRes','tankB','levelB'].includes(k)?'fuel-petrol-label':k==='pD'?'price-label':'route-label';return `<label class="${cls}">${LAB[k]}<input data-k="${k}" type="number" min="${LIMITS[k][0]}" max="${LIMITS[k][1]}" step="any" value="${S.set[k]}"></label>`}).join('');
 $$('#sets input[data-k]').forEach(el=>{const prior=setDrafts.get(el.dataset.k);if(prior?.dirty){el.value=prior.value;el.dataset.dirty='1'}});
 const gN=S.learn.samples.GPL.length,bN=S.learn.samples.Benzina.length,gV=learnedValue('GPL'),bV=learnedValue('Benzina');
 const gLast=S.learn.samples.GPL.slice(-1)[0],bLast=S.learn.samples.Benzina.slice(-1)[0];
 $('#learningSummary').innerHTML=`<b>Apprendimento dai tuoi dati reali</b><br>GPL: ${gV?`mediana reale ${gV.toFixed(2).replace('.',',')} L/100 km · modello attivo ${S.set.cons.toFixed(2).replace('.',',')} L/100 km`:'in attesa di dati'} · ${gN} intervalli pieni-pieni validi${gLast?`<br><small>Ultimo intervallo GPL: ${Math.round(gLast.km)} km · ${esc(gLast.distanceSource||'distanza non specificata')}</small>`:''}<br>Benzina: ${bV?`mediana reale ${bV.toFixed(2).replace('.',',')} L/100 km · modello attivo ${S.set.consB.toFixed(2).replace('.',',')} L/100 km`:'in attesa di dati'} · ${bN} intervalli pieni-pieni validi${bLast?`<br><small>Ultimo intervallo benzina: ${Math.round(bLast.km)} km · ${esc(bLast.distanceSource||'distanza non specificata')}</small>`:''}<br><br>Cruscotto: ${S.learn.dashboardSamples.length>=3?`correzione osservata ${median(S.learn.dashboardSamples.slice(-7).map(x=>x.ratio)).toFixed(2).replace('.',',')} · modello attivo ${S.set.c.toFixed(2).replace('.',',')}`:`in raccolta · ${S.learn.dashboardSamples.length}/3 confronti validi`}<br><small>Il calcolo somma anche tutti i rabbocchi tra due pieni. Le mediane degli ultimi 7 campioni limitano l'effetto di un singolo dato anomalo. Le modifiche manuali restano prioritarie.</small>`;
 const dashV=median((S.learn.dashboardSamples||[]).slice(-7).map(x=>x.ratio));$('#applyLearned').hidden=!(gN>=2&&gV||bN>=2&&bV||(S.learn.dashboardSamples||[]).length>=3&&dashV);
 const comps=S.learn.comparisons||[],checks=S.learn.distanceChecks||[],trips=S.trips||[];
 const avgOdoDelta=checks.length?checks.reduce((a,x)=>a+(+x.delta||0),0)/checks.length:null;
 const recent=comps.slice(-5).reverse();
 const tripRows=trips.slice(-5).reverse();
 const comparisonHtml=recent.length?recent.map(x=>`<div class="r"><div><b>${esc(x.station||'Rifornimento')}</b><small>${x.plannedDistance!==null&&x.actualDistance!==null?`Sosta: prevista ${Math.round(x.plannedDistance)} km, effettiva ${Math.round(x.actualDistance)} km · `:''}${x.plannedLitres!==null?`GPL: stimati ${Number(x.plannedLitres).toFixed(1)} L, inseriti ${Number(x.actualLitres).toFixed(1)} L · `:''}${x.plannedStopCost!==null?`costo sosta stimato ${eu(x.plannedStopCost)}, pagato ${eu(x.actualCost)} · `:''}${x.listedPrice!==null?`Prezzo: riferimento ${p3(x.listedPrice)}, pagato ${p3(x.actualPrice)} €/L${x.savingVsQuote!==null?` · ${x.savingVsQuote>=0?'risparmio':'in più'} ${eu(Math.abs(x.savingVsQuote))}`:''} · `:''}${x.arrivalGDelta!==null?`GPL all’arrivo: ${Math.round(x.predictedArrivalG)} km previsti, ${Math.round(x.actualArrivalG)} km reali · `:''}${x.arrivalBDelta!==null?`benzina: ${Math.round(x.predictedArrivalB)} km previsti, ${Math.round(x.actualArrivalB)} km reali`:''}</small></div><div class="pr">${eu(x.actualCost)}<small>pagati</small></div></div>`).join(''):'<small>Il confronto si popolerà dopo aver calcolato una sosta e registrato il rifornimento effettivo.</small>';
 const tripHtml=tripRows.length?`<hr><b>Viaggi conclusi</b>${tripRows.map(x=>`<div class="r"><div><b>${esc(x.date||'Viaggio')}</b><small>${Number.isFinite(+x.actualKm)&&x.actualKm!==null?`${Math.round(x.actualKm)} km effettivi`:`${Math.round(x.routeKm||0)} km di percorso`} · riforniti ${Number(x.gplRefilled??x.gplLitres??0).toFixed(1)} L GPL / ${Number(x.petrolRefilled??x.petrolLitres??0).toFixed(1)} L benzina${x.gplConsumed!==null&&x.gplConsumed!==undefined?` · GPL consumato ${Number(x.estimatedGplLitres??0).toFixed(1)} L previsti → ${Number(x.gplConsumed).toFixed(1)} L ricostruiti (${Number(x.estimatedGplConsumption??0).toFixed(2)} → ${Number(x.gplConsumption??0).toFixed(2)} L/100 km)`:''}${x.petrolConsumed!==null&&x.petrolConsumed!==undefined?` · benzina ${Number(x.estimatedPetrolLitres??0).toFixed(1)} → ${Number(x.petrolConsumed).toFixed(1)} L (${Number(x.estimatedPetrolConsumption??0).toFixed(2)} → ${Number(x.petrolConsumption??0).toFixed(2)} L/100 km)`:''}${x.elapsedMinutes?` · durata totale ${Math.floor(x.elapsedMinutes/60)}h ${String(x.elapsedMinutes%60).padStart(2,'0')}m · media ${x.averageKmh!==null?Number(x.averageKmh).toFixed(1).replace('.',',')+' km/h':'n.d.'} (${esc(x.speedDistanceSource||'distanza')})`:''}${x.drivingMinutes?` · guida ${Math.floor(x.drivingMinutes/60)}h ${String(x.drivingMinutes%60).padStart(2,'0')}m · media in marcia ${x.drivingAverageKmh!==null?Number(x.drivingAverageKmh).toFixed(1).replace('.',',')+' km/h':'n.d.'}`:''}</small></div><div class="pr">${eu(x.actualSpend??x.sp??0)}<small>${Number.isFinite(+x.estimatedSpend)&&x.estimatedSpend!==null?`stima ${eu(x.estimatedSpend)} · ${x.spendDelta>=0?'oltre la stima':'sotto la stima'} ${eu(Math.abs(x.spendDelta))}`:'stima iniziale non disponibile'}</small></div></div>`).join('')}`:'';
 const contextual=tripConditionInsights(trips),delayInsights=tripDelayInsights(trips);
 const contextHtml=contextual.length?`<hr><b>Condizioni reali dei viaggi</b><small>${contextual.map(x=>`${esc(x.label)}: ${x.count} ${x.count===1?'viaggio':'viaggi'} · mediana ricostruita ${x.median.toFixed(2).replace('.',',')} L/100 km${x.count<3?' · campione ancora piccolo':''}`).join('<br>')}</small><small>I dati sono descrittivi: non dimostrano da soli un rapporto di causa-effetto e non modificano il consumo di riferimento. Servono almeno 3 viaggi comparabili per considerare una tendenza.</small>`:'<hr><b>Condizioni reali dei viaggi</b><small>Compila i questionari dallo Storico: l’app inizierà a confrontare climatizzatore, occupanti, bagagli e soste quando saranno disponibili consumi ricostruibili.</small>';
 const delayHtml=delayInsights.delayedTrips?`<small>Viaggi oltre previsione: ${delayInsights.delayedTrips}${delayInsights.causes.length?` · cause indicate: ${delayInsights.causes.map(x=>`${esc(x.label)} (${x.count})`).join(', ')}`:''}. Le cause sono dichiarazioni dell’utente, non diagnosi automatiche.</small>`:'';
 $('#learnInsights').innerHTML=`<b>Confronto stime / realtà</b><br>${comps.length} rifornimenti confrontati con una previsione · ${checks.length} confronti tra km contachilometri e km percorso${avgOdoDelta!==null?` · scarto medio contachilometri/percorso ${avgOdoDelta>=0?'+':''}${avgOdoDelta.toFixed(1).replace('.',',')} km`:''}.<br>${comparisonHtml}${tripHtml}${contextHtml}${delayHtml}`;
 renderSummary();
 regView();
}
let editingTripSurveyId=null,surveyDraftDirty=false;
function lastTripSurveyDefaults(){
 const previous=[...(S.trips||[])].reverse().find(x=>surveyIsComplete(x.survey))?.survey;
 // Riutilizza solo le condizioni abituali. Orari, previsione Waze e imprevisti
 // sono specifici di ogni viaggio e non devono propagarsi al successivo.
 return previous?{climate:previous.climate,occupants:previous.occupants,luggage:previous.luggage,stops:previous.stops,stopMinutes:previous.stopMinutes}:{climate:'',occupants:'',luggage:'',stops:'',stopMinutes:''};
}
function surveyFormValues(){
 const occupants=optNum($('#surveyOccupants')?.value),stops=optNum($('#surveyStops')?.value),stopMinutes=optNum($('#surveyStopMinutes')?.value),expected=parseDuration($('#surveyExpectedDrive')?.value);
 const departure=parseLocalDateTime($('#surveyDeparture')?.value),arrival=parseLocalDateTime($('#surveyArrival')?.value);
 return{climate:$('#surveyClimate')?.value||null,occupants:Number.isFinite(occupants)?occupants:null,luggage:$('#surveyLuggage')?.value||null,stops:Number.isFinite(stops)?stops:null,stopMinutes:Number.isFinite(stopMinutes)?stopMinutes:null,departureAt:Number.isFinite(departure)?departure:null,arrivalAt:Number.isFinite(arrival)?arrival:null,expectedDriveMinutes:Number.isFinite(expected)?expected:null,delayCauses:$$('[data-delay-cause]:checked').map(el=>el.value),delayNote:String($('#surveyDelayNote')?.value||'').trim().slice(0,500)};
}
function saveTripSurveyDraft(){
 if(!surveyDraftDirty)return false;
 const id=String($('#surveyTripId')?.value||'');if(!id)return false;
 const trip=S.trips.find(x=>String(x.id||tripArchiveId(x))===id);if(!trip)return false;
 trip.surveyDraft={...surveyFormValues(),savedAt:Date.now()};trip.surveyDraftUpdatedAt=trip.surveyDraft.savedAt;
 const stored=persistLocal(true,false);if(stored)surveyDraftDirty=false;return stored;
}
function updateTripSurveyPreview(){
 const trip=S.trips.find(x=>String(x.id||tripArchiveId(x))===String(editingTripSurveyId));if(!trip)return;
 const dep=parseLocalDateTime($('#surveyDeparture')?.value),arr=parseLocalDateTime($('#surveyArrival')?.value);
 const hasRange=Number.isFinite(dep)&&Number.isFinite(arr)&&arr>dep;
 const minutes=hasRange?Math.round((arr-dep)/60000):Number(trip.elapsedMinutes)||null;
 const stops=optNum($('#surveyStopMinutes')?.value),drive=minutes!==null&&Number.isFinite(stops)?minutes-stops:null;
 const preview=$('#surveyTimePreview');
 if(preview)preview.textContent=minutes===null?'Inserisci partenza e arrivo per calcolare la durata.':`Durata porta-a-porta ${Math.floor(minutes/60)}h ${String(minutes%60).padStart(2,'0')}m${drive!==null&&drive>=0?` · guida effettiva stimata ${Math.floor(drive/60)}h ${String(drive%60).padStart(2,'0')}m`:''}.`;
 const expected=parseDuration($('#surveyExpectedDrive')?.value);
 const assessment=assessTripDelay(trip,{departureAt:dep,arrivalAt:arr,stopMinutes:stops,expectedDriveMinutes:Number.isFinite(expected)?expected:null});
 const alertBox=$('#surveyDelayPrompt'),causesBox=$('#surveyDelayCauses');
 if(alertBox){alertBox.hidden=!assessment.delayed;alertBox.innerHTML=assessment.delayed?`<b>Il viaggio è durato più del previsto.</b><small>${assessment.source==='Waze / Google Maps'?'Confronto con il tempo indicato dal navigatore.':'Confronto con la stima interna del percorso.'} ${assessment.overMinutes!==null?`Scarto del tempo di marcia: ${assessment.overMinutes>0?'+':''}${assessment.overMinutes} minuti.`:'Su una tratta lunga la durata porta-a-porta ha superato le 8 ore.'} Per le statistiche, indica la causa se la conosci.</small>`:'';}
 if(causesBox)causesBox.hidden=!assessment.delayed;
}
function openTripSurvey(id){
 const trip=S.trips.find(x=>String(x.id||tripArchiveId(x))===String(id));if(!trip)return false;
 editingTripSurveyId=String(trip.id||tripArchiveId(trip));
 const dlg=$('#tripSurveyDialog');if(!dlg)return false;
 const defaults=lastTripSurveyDefaults(),hasSavedSurvey=!!trip.survey,hasDraft=!!trip.surveyDraft;
 const survey=hasDraft?trip.surveyDraft:hasSavedSurvey?trip.survey:defaults;
 surveyDraftDirty=false;
 $('#tripSurveyTitle').textContent=`Dati viaggio · ${trip.dir==='GN'?'Genova → Napoli':'Napoli → Genova'}`;
 $('#surveyTripId').value=editingTripSurveyId;
 $('#surveyClimate').value=survey.climate??'';
 $('#surveyOccupants').value=survey.occupants==null?'':String(survey.occupants);
 $('#surveyLuggage').value=survey.luggage??'';
 $('#surveyStops').value=survey.stops==null?'':String(survey.stops);
 $('#surveyStopMinutes').value=survey.stopMinutes==null?'':String(survey.stopMinutes);
 const departure=hasDraft||hasSavedSurvey?survey.departureAt:(trip.departureAt??trip.initialEstimate?.plannedDepartureAt??null);
 const arrival=hasDraft||hasSavedSurvey?survey.arrivalAt:(trip.arrivalAt??trip.archivedAt??null);
 $('#surveyDeparture').value=dateTimeLocalValueFromMs(departure);
 $('#surveyArrival').value=dateTimeLocalValueFromMs(arrival);
 const expected=hasDraft||hasSavedSurvey?survey.expectedDriveMinutes:trip.expectedDriveMinutes;
 $('#surveyExpectedDrive').value=Number.isFinite(Number(expected))&&Number(expected)>0?`${Math.floor(Number(expected)/60)}:${String(Math.round(Number(expected)%60)).padStart(2,'0')}`:'';
 $('#surveyDelayNote').value=survey.delayNote||'';
 const causes=Array.isArray(survey.delayCauses)?survey.delayCauses:[];
 $$('[data-delay-cause]').forEach(el=>{el.checked=causes.includes(el.value)});
 updateTripSurveyPreview();
 if(!dlg.open)dlg.showModal();return true;
}
function saveTripSurvey(){
 const id=String($('#surveyTripId')?.value||''),trip=S.trips.find(x=>String(x.id||tripArchiveId(x))===id);if(!trip)return false;
 const climate=$('#surveyClimate').value,occupants=optNum($('#surveyOccupants').value),luggage=$('#surveyLuggage').value;
 const stops=optNum($('#surveyStops').value),stopMinutes=optNum($('#surveyStopMinutes').value);
 if(climate&&!['yes','no','partial'].includes(climate)){alert('Seleziona un valore valido per il climatizzatore.');return false}
 if(Number.isFinite(occupants)&&(!Number.isInteger(occupants)||occupants<1||occupants>5)){alert('Gli occupanti devono essere compresi tra 1 e 5.');return false}
 if(luggage&&!['light','normal','full'].includes(luggage)){alert('Seleziona un livello di bagagli valido.');return false}
 if(Number.isFinite(stops)&&(!Number.isInteger(stops)||stops<0||stops>12)){alert('Il numero di soste deve essere compreso tra 0 e 12.');return false}
 if(Number.isFinite(stopMinutes)&&(!Number.isInteger(stopMinutes)||stopMinutes<0||stopMinutes>1440)){alert('Il tempo complessivo delle soste deve essere compreso tra 0 e 1440 minuti.');return false}
 const departure=parseLocalDateTime($('#surveyDeparture').value),arrival=parseLocalDateTime($('#surveyArrival').value);
 if(Number.isNaN(departure)||Number.isNaN(arrival)){alert('Controlla data e ora di partenza e arrivo.');return false}
 if(departure!==null&&arrival!==null&&arrival<=departure){alert('L’arrivo deve essere successivo alla partenza.');return false}
 const enteredExpected=parseDuration($('#surveyExpectedDrive').value);
 if(Number.isNaN(enteredExpected)||Number.isFinite(enteredExpected)&&(enteredExpected<60||enteredExpected>24*60)){alert('Il tempo Waze/Google Maps deve essere nel formato ore:minuti e compreso tra 01:00 e 24:00.');return false}
 const elapsed=departure!==null&&arrival!==null?Math.round((arrival-departure)/60000):Number(trip.elapsedMinutes)||null;
 if(Number.isFinite(stopMinutes)&&elapsed!==null&&stopMinutes>elapsed){alert('Il tempo delle soste non può superare la durata totale del viaggio.');return false}
 const hadSurveyStopMinutes=trip.survey?.stopMinutes!==null&&trip.survey?.stopMinutes!==undefined;
 const previousDrivingMinutes=Number(trip.drivingMinutes);
 const keepManualDrivingMinutes=trip.drivingMinutesSource==='end-form'||(!trip.survey&&!hadSurveyStopMinutes&&Number.isFinite(previousDrivingMinutes)&&previousDrivingMinutes>0);
 const causes=$$('[data-delay-cause]:checked').map(el=>el.value);
 const survey={climate:climate||null,occupants:Number.isFinite(occupants)?occupants:null,luggage:luggage||null,stops:Number.isFinite(stops)?stops:null,stopMinutes:Number.isFinite(stopMinutes)?stopMinutes:null,departureAt:Number.isFinite(departure)?departure:null,arrivalAt:Number.isFinite(arrival)?arrival:null,expectedDriveMinutes:Number.isFinite(enteredExpected)?enteredExpected:null,delayCauses:causes,delayNote:String($('#surveyDelayNote').value||'').trim().slice(0,500),savedAt:Date.now()};
 const delayAssessment=assessTripDelay(trip,survey);
 if(!delayAssessment.delayed){survey.delayCauses=[];survey.delayNote=''}
 trip.survey=survey;trip.surveyUpdatedAt=survey.savedAt;trip.surveyDraft=null;trip.surveyDraftUpdatedAt=0;trip.surveyDraftClearedAt=survey.savedAt;surveyDraftDirty=false;
 trip.departureAt=survey.departureAt;trip.arrivalAt=survey.arrivalAt;
 trip.expectedDriveMinutes=survey.expectedDriveMinutes;
 if(elapsed!==null){trip.elapsedMinutes=elapsed;const routeKm=Number(trip.actualKm??trip.odoKm??trip.routeKm??routeTotal(trip.dir));trip.averageKmh=routeKm>0?+(routeKm/(elapsed/60)).toFixed(1):null;
  if(Number.isFinite(stopMinutes)){trip.drivingMinutes=Math.max(0,elapsed-stopMinutes);trip.drivingMinutesSource='survey-stop-time';trip.drivingAverageKmh=routeKm>0&&trip.drivingMinutes>0?+(routeKm/(trip.drivingMinutes/60)).toFixed(1):null;}
  else if(keepManualDrivingMinutes){trip.drivingMinutes=previousDrivingMinutes;trip.drivingMinutesSource=trip.drivingMinutesSource||'end-form';trip.drivingAverageKmh=routeKm>0&&trip.drivingMinutes>0?+(routeKm/(trip.drivingMinutes/60)).toFixed(1):null;}
  else{trip.drivingMinutes=null;trip.drivingMinutesSource='';trip.drivingAverageKmh=null;}
 }
 trip.delayAssessment=delayAssessment;
 save();$('#tripSurveyDialog')?.close();editingTripSurveyId=null;render();return true;
}

function regView(){
 const journeyActive=isJourneyInProgress(),cancelButton=$('#cancelTrip');if(cancelButton)cancelButton.hidden=!journeyActive;
 const cancelHint=$('#cancelTripHint');if(cancelHint)cancelHint.hidden=!journeyActive;
 const allLogs=Array.isArray(S.log)?S.log:[],L=allLogs.filter(x=>x.inTrip!==false),preDepartureLogs=allLogs.filter(x=>x.inTrip===false),sp=L.reduce((s,x)=>s+costOf(x),0);
 const t=S.trip,totGPL=L.filter(x=>x.f==='GPL').reduce((a,x)=>a+(+x.L||0),0),totB=L.filter(x=>x.f==='Benzina').reduce((a,x)=>a+(+x.L||0),0),weightedGPL=totGPL>0?L.filter(x=>x.f==='GPL').reduce((a,x)=>a+(+x.L||0)*(+x.p||0),0)/totGPL:null,comparisonSpend=t.initialEstimate?L.filter(x=>(+x.t||0)>=t.initialEstimate.at).reduce((a,x)=>a+costOf(x),0):sp;
 $('#sum').innerHTML=journeyActive?`<table><tr><td>Spesa rifornimenti registrata</td><td><b>${eu(sp)}</b></td></tr><tr><td>Spesa dopo il preventivo iniziale (confronto)</td><td>${eu(comparisonSpend)}</td></tr><tr><td>GPL rifornito</td><td>${totGPL.toFixed(1).replace('.',',')} L</td></tr><tr><td>Benzina rifornita</td><td>${totB.toFixed(1).replace('.',',')} L</td></tr><tr><td>Prezzo medio GPL pagato</td><td>${weightedGPL!==null?p3(weightedGPL)+' €/L':'—'}</td></tr><tr><td>Posizione attuale</td><td>${Math.round(+t.pos||0)} km dal via</td></tr><tr><td>Autonomia GPL stimata</td><td>${Math.round(+t.g||0)} km</td></tr><tr><td>Autonomia benzina stimata</td><td>${Math.round(+t.b||0)} km</td></tr><tr><td>Fattore cruscotto appreso</td><td>${S.set.c.toFixed(2).replace('.',',')}</td></tr></table>`:'<small>Non c’è un viaggio attivo. I dati del Piano sono soltanto una simulazione finché non premi «Avvia il viaggio».</small>';
 const activeLogHtml=L.map(x=>`<div class="r"><div>${esc(x.f)} · ${x.L} L<small>${new Date(x.t).toLocaleString('it-IT')} · ${esc(x.w)}${Number.isFinite(+x.odo)?' · odometro '+x.odo+' km':''}</small></div><div class="pr">${eu(costOf(x))}<small>${p3(x.p)} €/L</small></div></div>`).join('');
 const preLogHtml=preDepartureLogs.length?`<div class="predeparture-log"><b>Rifornimenti prima della partenza (esclusi dal viaggio)</b>${preDepartureLogs.map(x=>`<div class="r"><div>${esc(x.f)} · ${Number(x.L||0).toFixed(2)} L<small>${new Date(x.t).toLocaleString('it-IT')} · ${esc(x.w||'Altro / casa')}</small></div><div class="pr">${eu(costOf(x))}<small>${p3(x.p)} €/L</small></div></div>`).join('')}</div>`:'';
 $('#log').innerHTML=(journeyActive?activeLogHtml:'')+preLogHtml;
 const tripTotal=routeTotal(S.trip.dir),a=dirSt(S.trip.dir).filter(x=>priceOK(x.gpl)),k=tripTotal*S.set.cons/100*(1+S.trip.m);
 if(a.length){const mn=Math.min(...a.map(x=>x.gpl)),av=avg(a);$('#prev').innerHTML=`<b>${eu(k*mn)} – ${eu(k*av)}</b><small>${tripTotal.toFixed(1).replace('.',',')} km a ${S.set.cons} L/100 km con margine ${Math.round(S.trip.m*100)}%, tra l'area con prezzo più basso (${p3(mn)}) e la media delle aree con prezzo. Pedaggio escluso.</small>`}
 else $('#prev').innerHTML='<small>Inserisci o importa almeno un prezzo GPL per ottenere il preventivo.</small>';
 const history=S.trips.map((x,index)=>({x,index})).reverse();
 const historyHtml=history.length?history.map(({x,index})=>{
  const surveyed=surveyIsComplete(x.survey),delay=x.delayAssessment?.delayed===true;
  const status=x.surveyDraft?'Bozza salvata · da completare':surveyed?'Questionario compilato':x.survey?'Dati parziali':'Questionario da compilare';
  const elapsed=x.elapsedMinutes?` · ${Math.floor(x.elapsedMinutes/60)}h ${String(x.elapsedMinutes%60).padStart(2,'0')}m`:'';
  return `<div class="history-trip history-trip-expanded"><div class="history-trip-main"><b>${esc(x.date||'Viaggio')} · ${x.dir==='GN'?'Genova → Napoli':'Napoli → Genova'}</b><small>${Math.round(x.actualKm??x.routeKm??routeTotal(x.dir))} km · ${eu(x.actualSpend??x.sp??0)}${elapsed} · ${esc(status)}${delay?' · <span class="wa">durata oltre previsione</span>':''}</small></div><div class="history-trip-actions"><button type="button" class="trip-survey-btn" data-trip-survey="${esc(x.id||tripArchiveId(x,index))}">${x.survey||x.surveyDraft?'Modifica dati':'Completa dati'}</button><button type="button" class="delete-trip" data-delete-trip="${index}" ${journeyActive?'disabled title="Chiudi o annulla prima il viaggio attivo"':''}>Elimina</button></div></div>`;
 }).join(''):'<small>Nessun viaggio archiviato.</small>';
 $('#prev').innerHTML+=`<div class="history-wrap"><b>Storico viaggi (${S.trips.length})</b><small>Puoi compilare o correggere i dettagli anche dopo giorni. I dati del questionario vengono salvati insieme al viaggio e sincronizzati con Firebase; la cancellazione del viaggio rimuove anche queste informazioni.</small>${historyHtml}<button type="button" class="delete-trip delete-all-trips" data-delete-all-travel ${journeyActive?'disabled title="Chiudi o annulla prima il viaggio attivo"':''}>Elimina tutto lo storico e l’apprendimento</button>${journeyActive?'<small class="wa">Per cancellare lo storico, prima chiudi o annulla il viaggio attivo.</small>':''}</div>`;
 renderTripLifecycle();
}
function tab(n){$$('.tab').forEach(x=>x.hidden=x.id!=='t-'+n);$$('nav button').forEach(b=>b.classList.toggle('on',b.dataset.t===n))}
let priceEditTarget=null;
function findPendingPriceTarget(key){return S.ign.find(x=>String(x.key||pendingAreaKey(x))===String(key)||pendingAreaKey(x)===String(key))||null}
function openPriceEditor(target){
 const x=target?.type==='pending'?findPendingPriceTarget(target.key):S.st.find(z=>String(z.id)===String(target?.id));
 if(!x)return;
 priceEditTarget=target;
 $('#priceEditName').textContent=x.name||'Area senza nome';
 $('#priceEditMeta').textContent=[x.dir==='GN'?'Genova → Napoli':x.dir==='NG'?'Napoli → Genova':'Direzione da definire',x.ramo||'Autostrada non indicata',hasNum(x.km)?`km ${x.km}`:'km non indicato'].filter(Boolean).join(' · ');
 $('#priceEditValue').value=priceOK(x.gpl)?Number(x.gpl).toFixed(3):'';
 $('#priceEditValue').setAttribute('aria-label',`Prezzo GPL per ${x.name||'area'}`);
 const dialog=$('#priceEditDialog');
 if(dialog?.showModal)dialog.showModal();
 else if(dialog){dialog.setAttribute('open','');}
 else {setManualForm(x);return;}
 setTimeout(()=>$('#priceEditValue')?.focus(),50);
}
function closePriceEditor(){const dialog=$('#priceEditDialog');if(dialog?.open&&dialog.close)dialog.close();else dialog?.removeAttribute('open');priceEditTarget=null}
function saveEditedPrice(){
 const price=optNum($('#priceEditValue').value);
 if(!priceOK(price)){$('#priceEditError').textContent='Inserisci un prezzo GPL valido tra 0,300 e 3,000 €/L.';return}
 let item=null;
 if(priceEditTarget?.type==='pending')item=findPendingPriceTarget(priceEditTarget.key);
 else if(priceEditTarget?.type==='station')item=S.st.find(x=>String(x.id)===String(priceEditTarget.id));
 if(!item){$('#priceEditError').textContent='Area non più presente: aggiorna l’elenco e riprova.';return}
 if(!setPersonalPrice(item,price,Date.now(),'modifica manuale')){$('#priceEditError').textContent='Non riesco a salvare il prezzo. Riprova.';return}
 $('#priceEditError').textContent='';closePriceEditor();save();invalidatePlan();render();
}
function setManualForm(x){
 $('#an').value=x.name||'';$('#ar').value=x.ramo||'';$('#ad').value=x.dir||S.trip.dir;$('#ak').value=hasNum(x.km)?x.km:'';$('#ap').value=hasNum(x.d)?x.d:'';$('#ag').value=priceOK(x.gpl)?x.gpl:'';
 $('#asrc').value=x.priceOwner==='user'?'manuale':x.src==='Autostrade.it'?'Autostrade.it':x.src==='Prezzi Benzina'?'Prezzi Benzina':'manuale';
 const details=$('#an')?.closest('details');if(details)details.open=true;
 tab('prezzi');setTimeout(()=>$('#an')?.scrollIntoView({behavior:'smooth',block:'center'}),40);
}
function saveManualArea(){
 const name=$('#an').value.trim(),ramo=road($('#ar').value),dir=$('#ad').value,kmRaw=$('#ak').value,dRaw=$('#ap').value,p=optNum($('#ag').value),km=kmRaw.trim()?num(kmRaw):NaN;
 if(!name){$('#addr').innerHTML='<small class="er">Inserisci il nome dell’area.</small>';return}
 if(Number.isFinite(p)&&!priceOK(p)){$('#addr').innerHTML='<small class="er">Prezzo GPL non valido. Usa un valore tra 0,300 e 3,000 €/L oppure lascia il campo vuoto.</small>';return}
 let d=dRaw.trim()?num(dRaw):estimateD(dir,ramo,km);
 if(!Number.isFinite(d)||d<0||d>routeTotal(dir)){$('#addr').innerHTML=`<small class="er">Non riesco a collocare l’area sul percorso. Inserisci il km progressivo da partenza (0–${routeTotal(dir).toFixed(1).replace('.',',')}). Il km indicato da Prezzi Benzina in linea d’aria non è sufficiente.</small>`;return}
 const existing=S.st.find(x=>x.dir===dir&&(nk(x.name)===nk(name)||(ramo&&road(x.ramo)===ramo&&Number.isFinite(km)&&hasNum(x.km)&&Math.abs(x.km-km)<.6)));
 const stamp=Date.now(),src=$('#asrc').value,hasPrice=priceOK(p);
 if(existing){existing.name=name;existing.ramo=ramo||existing.ramo;existing.km=Number.isFinite(km)?km:existing.km;existing.d=d;
  if(hasPrice){existing.previousPriceSource=existing.src||existing.importSource||'';const displaySrc=src==='manuale'?'inserito da te':src;recordPriceObservation(existing,p,stamp,displaySrc,'user');existing.gpl=p;existing.ts=stamp;existing.src=displaySrc;existing.priceOwner='user';existing.priceConfirmed=false;delete existing.priceConfirmedAt;delete existing.priceConfirmedSource;existing.priceManualAt=stamp;existing.priceManualSource=src;existing.reviewStatus='manual';existing.reviewedAt=stamp;existing.importMissingGpl=false;existing.importIssues=(existing.importIssues||[]).filter(v=>!/prezzo GPL non presente|prezzo GPL presente ma non riconosciuto|mantenuto il tuo prezzo personale|prezzo GPL da inserire|prezzo importato .* non applicato/i.test(v));}
  else if(!priceOK(existing.gpl)){existing.importIssues=[...new Set([...(existing.importIssues||[]),'Prezzo GPL da inserire manualmente: nessun valore è stato importato o confermato.'])];}
  applyWorkbookMetadata(existing,src);
 }
 else {const created={id:stamp+Math.floor(Math.random()*1000),dir,name,ramo,km:Number.isFinite(km)?km:null,d,gpl:hasPrice?p:null,ts:hasPrice?stamp:0,src:hasPrice?(src==='manuale'?'inserito da te':src):'GPL da inserire manualmente',previousPriceSource:'',priceOwner:hasPrice?'user':'imported',priceConfirmed:false,priceManualAt:hasPrice?stamp:0,priceManualSource:hasPrice?src:'',reviewStatus:hasPrice?'manual':'',reviewedAt:hasPrice?stamp:0,ev:[],importIssues:hasPrice?[]:['Prezzo GPL da inserire manualmente.'],priceHistory:[]};applyWorkbookMetadata(created,src);if(hasPrice)recordPriceObservation(created,p,stamp,created.src,'user');S.st.push(created);}
 S.ign=S.ign.filter(y=>!(y.dir===dir&&nk(y.name)===nk(name)));
 $('#addr').innerHTML=hasPrice?'<small class="good">Area salvata. Il prezzo inserito manualmente ha priorità sui successivi import.</small>':'<small class="good">Area salvata senza prezzo: sarà visibile nel percorso ma non verrà usata per consigliare una sosta finché non inserirai il GPL.</small>';
 ['an','ar','ak','ap','ag'].forEach(id=>$('#'+id).value='');save();invalidatePlan();render();
}
function completePending(i){
 const x=S.ign[i];if(!x)return;
 let dir=x.dir;if(!dir){const v=prompt('Direzione: scrivi GN per Genova → Napoli oppure NG per Napoli → Genova','GN');if(!v)return;dir=v.trim().toUpperCase();if(!['GN','NG'].includes(dir)){alert('Direzione non valida.');return}}
 let ramo=x.ramo||prompt('Autostrada (es. A1, A11, A12):','A1')||'';ramo=road(ramo);
 let km=hasNum(x.km)?+x.km:num(prompt('Km autostradale (se disponibile):',''));if(!Number.isFinite(km))km=null;
 let d=hasNum(x.d)?+x.d:estimateD(dir,ramo,km);
 if(x.requiresManualProgress&&!hasNum(x.d)){const raw=prompt(`Inserisci i km progressivi dal punto di partenza ${dir==='NG'?'Napoli':'Genova'} fino ad Arno Est. Il km autostradale 330,8 non coincide con i km del viaggio.`,'');if(raw===null)return;d=num(raw);if(!Number.isFinite(d)||d<0||d>routeTotal(dir)){alert(`Progressiva non valida. Inserisci un valore tra 0 e ${routeTotal(dir).toFixed(1).replace('.',',')} km.`);return}}
 if(!Number.isFinite(d)){setManualForm({...x,dir,ramo,km});alert('Completa il campo “Km da partenza” nel modulo per collocare correttamente l’area. Il prezzo può restare vuoto: l’area verrà salvata senza essere proposta come sosta finché non lo inserirai.');return}
 const old=S.st.find(t=>t.dir===dir&&(nk(t.name)===nk(x.name)||(ramo&&road(t.ramo)===ramo&&Number.isFinite(km)&&hasNum(t.km)&&Math.abs(t.km-km)<.6)));
 if(x.requiresManualProgress){x.routeProgressSource='manual';x.routeProgressConfirmedAt=Date.now()}
 const src=x.src||'importazione',stamp=Date.now(),keepPersonal=x.priceOwner==='user'&&priceOK(x.gpl);
 if(old){
  old.name=x.name;old.ramo=ramo||old.ramo;old.km=km??old.km;old.d=d;if(x.requiresManualProgress){old.routeProgressSource='manual';old.routeProgressConfirmedAt=x.routeProgressConfirmedAt||Date.now()}if(x.pbId)old.pbId=x.pbId;if(x.sourceTag)old.sourceTag=x.sourceTag;delete old.requiresManualProgress;applyWorkbookMetadata(old,src);
  if(keepPersonal){old.gpl=x.gpl;old.ts=Number(x.ts)||Number(x.priceConfirmedAt)||stamp;old.src=x.src||'inserito da te';old.priceOwner='user';old.priceConfirmed=!!x.priceConfirmed;old.priceConfirmedAt=x.priceConfirmedAt||0;old.priceConfirmedSource=x.priceConfirmedSource||'';old.priceManualAt=x.priceManualAt||0;old.priceManualSource=x.priceManualSource||'';old.previousPriceSource=x.previousPriceSource||old.previousPriceSource||'';old.reviewStatus=x.reviewStatus||'confirmed';old.reviewedAt=x.reviewedAt||stamp;old.mimitSkipConfirmed=!!x.mimitSkipConfirmed;recordPriceObservation(old,old.gpl,old.ts,old.priceConfirmed?`confermato da te · ${old.priceConfirmedSource||old.src}`:old.src,'user');}
  else if(priceOK(x.gpl)){const status=applyImportedPrice(old,x.gpl,src,stamp,!!x.forceImport);if(status==='protected')old.importIssues=[...(old.importIssues||[]),'Prezzo importato non applicato: il tuo prezzo personale ha priorità.']}
  if(src==='Autostrade.it'){old.ev=x.ev||[];old.eventNotes=x.eventNotes||[];delete old.serviceNotes;delete old.fuelStation;old.unavailable=!!x.unavailable;old.closureUpdatedAt=stamp;delete old.closureNeedsCheck;}
  old.importedAt=stamp;old.importSource=src;old.importIssues=[...new Set([...(old.importIssues||[]).filter(v=>!/prezzo GPL non presente|prezzo GPL da inserire manualmente|chiusura diurna programmata|chiusura area segnalata/i.test(v)),...(x.issues||[])])];
 }else{
  const created={id:stamp+i,dir,name:x.name,ramo,km,d,pbId:x.pbId||'',sourceTag:x.sourceTag||'',gpl:priceOK(x.gpl)?x.gpl:null,ts:priceOK(x.gpl)?(Number(x.ts)||stamp):0,src,priceOwner:keepPersonal?'user':'imported',priceConfirmed:keepPersonal&&!!x.priceConfirmed,priceConfirmedAt:keepPersonal?(x.priceConfirmedAt||0):0,priceConfirmedSource:keepPersonal?(x.priceConfirmedSource||''): '',priceManualAt:keepPersonal?(x.priceManualAt||0):0,priceManualSource:keepPersonal?(x.priceManualSource||''):'',previousPriceSource:keepPersonal?(x.previousPriceSource||''):'',reviewStatus:keepPersonal?(x.reviewStatus||'confirmed'):'',reviewedAt:keepPersonal?(x.reviewedAt||stamp):0,mimitSkipConfirmed:keepPersonal?!!x.mimitSkipConfirmed:false,ev:x.ev||[],eventNotes:x.eventNotes||[],unavailable:!!x.unavailable,closureUpdatedAt:src==='Autostrade.it'?stamp:0,importedAt:stamp,importSource:src,importIssues:[...(x.issues||[]),...(!priceOK(x.gpl)?['Prezzo GPL da inserire manualmente.']:[])],priceHistory:Array.isArray(x.priceHistory)?x.priceHistory:[]};applyWorkbookMetadata(created,src);if(priceOK(created.gpl)&&!created.priceHistory.length)recordPriceObservation(created,created.gpl,created.ts,created.priceConfirmed?`confermato da te · ${created.priceConfirmedSource||src}`:src,created.priceOwner);S.st.push(created);
 }
 S.ign.splice(i,1);save();invalidatePlan();render();
}

function ensureArnoStations(state=S){
 let changed=false;
 for(const [key,target] of Object.entries(ARNO_ROUTE_POSITIONS)){
  const [dir] = key.split('|'),normName=routeAreaNorm(target.name);
  const inRoute=state.st.filter(x=>routeAreaNorm(x.name)===normName);
  const pending=state.ign.filter(x=>routeAreaNorm(x.name)===normName);
  const candidates=[...inRoute,...pending];
  // Prima scelta: prezzo personale valido; altrimenti record già presente nel Piano;
  // infine il record con aggiornamento più recente. Nessun prezzo viene inventato.
  const ranked=[...candidates].sort((a,b)=>{
   const ap=a.priceOwner==='user'&&priceOK(a.gpl)?1:0,bp=b.priceOwner==='user'&&priceOK(b.gpl)?1:0;
   if(ap!==bp)return bp-ap;
   const av=priceOK(a.gpl)?1:0,bv=priceOK(b.gpl)?1:0;
   if(av!==bv)return bv-av;
   const at=Math.max(Number(a.ts)||0,Number(a.importedAt)||0),bt=Math.max(Number(b.ts)||0,Number(b.importedAt)||0);
   if(at!==bt)return bt-at;
   const ar=state.st.includes(a)?1:0,br=state.st.includes(b)?1:0;
   return br-ar;
  });
  const primary=ranked[0]||{id:`base-${key.replace('|','-')}`,dir,name:target.name,ramo:target.ramo,km:target.km,d:target.d,gpl:null,ts:0,src:'elenco base · prezzo da verificare',priceOwner:'imported',ev:[],priceHistory:[]};
  const beforeSignature=JSON.stringify({dir:primary.dir,ramo:primary.ramo,km:primary.km,d:primary.d,pbId:primary.pbId,routeProgressVersion:primary.routeProgressVersion,requiresManualProgress:primary.requiresManualProgress});
  // Se una copia contiene un prezzo personale valido, conserviamo quel dato e la sua storia.
  const priced=ranked.find(x=>priceOK(x.gpl));
  if(priced&&priced!==primary){
   for(const field of ['gpl','ts','src','priceOwner','priceConfirmed','priceConfirmedAt','priceConfirmedSource','priceManualAt','priceManualSource','previousPriceSource','reviewStatus','reviewedAt','mimitSkipConfirmed','lastImported','previousPersonalPrice','priceMode','mimitSnapshotDate','mimitCommunicatedAt','mimitId']){
    if(priced[field]!==undefined)primary[field]=priced[field];
   }
  }
  const histories=ranked.flatMap(x=>Array.isArray(x.priceHistory)?x.priceHistory:[]);
  if(histories.length)primary.priceHistory=[...new Map(histories.map(x=>[`${x.owner||''}|${x.ts||''}|${x.price||''}|${x.source||''}`,x])).values()].slice(-30);
  const events=[...ranked].sort((a,b)=>(Number(b.importedAt)||0)-(Number(a.importedAt)||0))[0];
  Object.assign(primary,{dir,name:target.name,ramo:target.ramo,km:target.km,d:target.d,pbId:target.pbId,sourceTag:primary.sourceTag||target.sourceTag,routeProgressVersion:2,routeDistanceBasis:'same-carriageway-milepost',routeProgressSource:'verified-milepost',routeProgressNote:`Progressiva automatica verificata: ${target.basis} km.`,requiresManualProgress:false});
  if(events){primary.ev=Array.isArray(events.ev)?events.ev:[];primary.eventNotes=Array.isArray(events.eventNotes)?events.eventNotes:[];primary.unavailable=!!events.unavailable;primary.closureUpdatedAt=Number(events.closureUpdatedAt)||(events.importSource==='Autostrade.it'?Number(events.importedAt)||0:Number(primary.closureUpdatedAt)||0);primary.importedAt=Number(events.importedAt)||Number(primary.importedAt)||0;primary.importSource=events.importSource||primary.importSource;}
  applyWorkbookMetadata(primary);
  const sameKey=x=>routeAreaNorm(x.name)===normName;
  const priorRoute=state.st.filter(sameKey);
  if(candidates.length===0||priorRoute.length!==1||priorRoute[0]!==primary||beforeSignature!==JSON.stringify({dir:primary.dir,ramo:primary.ramo,km:primary.km,d:primary.d,pbId:primary.pbId,routeProgressVersion:primary.routeProgressVersion,requiresManualProgress:primary.requiresManualProgress}))changed=true;
  state.st=state.st.filter(x=>!sameKey(x));
  state.st.push(primary);
  const beforePending=state.ign.length;
  state.ign=state.ign.filter(x=>!sameKey(x));
  if(state.ign.length!==beforePending)changed=true;
 }
 return changed;
}
function reportAppBootError(error,context='Avvio applicazione'){
 const message=`${context}: ${error?.message||String(error||'errore non specificato')}`;
 console.error('[GPL Autostrada]',message,error);
 if(typeof window.__gplBootError==='function')window.__gplBootError(message);
 else{const box=$('#bootRecoveryBanner'),text=$('#bootRecoveryText');if(text)text.textContent=message;if(box)box.hidden=false;}
}
function bindNavigationSafely(){
 $$('nav button').forEach(button=>{
  button.onclick=()=>{
   tab(button.dataset.t);
   try{render()}catch(error){reportAppBootError(error,`Errore aprendo la scheda ${button.dataset.t}`)}
  };
 });
}
function init(){
 // La navigazione viene collegata per prima: un errore successivo non deve rendere irraggiungibili le altre schede.
 bindNavigationSafely();
 updateRecoveryModeUI();
 // In modalità recupero blocchiamo anche gli eventi da tastiera/click sui controlli:
 // il CSS evita l'interazione visiva, questo guard protegge dagli eventi sintetici o da tastiera.
 document.addEventListener('click',event=>{
  if(!localStateRecoveryBlocked)return;
  const button=event.target?.closest?.('main .tab button');
  const control=event.target?.closest?.('main .tab input, main .tab select, main .tab textarea, main .tab label');
  if((button&&button.id!=='localRecoveryExport')||control){event.preventDefault();event.stopImmediatePropagation();}
 },true);
 document.addEventListener('beforeinput',event=>{
  if(localStateRecoveryBlocked&&event.target?.matches?.('main .tab input, main .tab select, main .tab textarea')){event.preventDefault();event.stopImmediatePropagation();}
 },true);
 document.addEventListener('keydown',event=>{
  if(!localStateRecoveryBlocked||event.key==='Tab'||event.key==='Escape')return;
  if(event.target?.matches?.('main .tab input, main .tab select, main .tab textarea, main .tab button:not(#localRecoveryExport)')){event.preventDefault();event.stopImmediatePropagation();}
 },true);
 const infoDialog=$('#infoDialog');
 $('#infoBtn')?.addEventListener('click',()=>{renderInfo();if(infoDialog&&!infoDialog.open)infoDialog.showModal()});
 $('#infoClose')?.addEventListener('click',()=>infoDialog?.close());
 infoDialog?.addEventListener('click',e=>{if(e.target===infoDialog)infoDialog.close()});
 const priceDialog=$('#priceEditDialog');
 $('#priceEditSave')?.addEventListener('click',saveEditedPrice);
 $('#priceEditCancel')?.addEventListener('click',closePriceEditor);
 $('#priceEditCancelBottom')?.addEventListener('click',closePriceEditor);
 $('#priceEditValue')?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();saveEditedPrice()}});
 priceDialog?.addEventListener('click',e=>{if(e.target===priceDialog)closePriceEditor()});
 priceDialog?.addEventListener('close',()=>{priceEditTarget=null});
 const surveyDialog=$('#tripSurveyDialog');
 $('#tripSurveySave')?.addEventListener('click',saveTripSurvey);
 const closeSurvey=()=>{if(editingTripSurveyId)saveTripSurveyDraft();surveyDialog?.close()};
 $('#tripSurveyCancel')?.addEventListener('click',closeSurvey);
 $('#tripSurveyCancelBottom')?.addEventListener('click',closeSurvey);
 ['surveyClimate','surveyOccupants','surveyLuggage','surveyStops','surveyStopMinutes','surveyExpectedDrive','surveyDeparture','surveyArrival','surveyDelayNote'].forEach(id=>{
  const el=$('#'+id);el?.addEventListener('input',()=>{surveyDraftDirty=true;saveTripSurveyDraft();updateTripSurveyPreview()});
  el?.addEventListener('change',()=>{surveyDraftDirty=true;saveTripSurveyDraft();updateTripSurveyPreview()});
 });
 $$('[data-delay-cause]').forEach(el=>el.addEventListener('change',()=>{
  if(el.checked&&el.value==='none')$$('[data-delay-cause]').forEach(other=>{if(other!==el)other.checked=false});
  else if(el.checked) {const none=$('[data-delay-cause="none"]');if(none)none.checked=false}
  surveyDraftDirty=true;saveTripSurveyDraft();updateTripSurveyPreview();
 }));
 surveyDialog?.addEventListener('click',e=>{if(e.target===surveyDialog)closeSurvey()});
 surveyDialog?.addEventListener('close',()=>{
  if(editingTripSurveyId)saveTripSurveyDraft();
  const trip=S.trips.find(x=>String(x.id||tripArchiveId(x))===String(editingTripSurveyId));
  if(trip?.surveyDraft)scheduleCloudSync(400);
  editingTripSurveyId=null;
 });
 const versionLabel=$('#appVersion');if(versionLabel)versionLabel.textContent='v'+APP_VERSION;
 $('#idt').value=localDateTimeValue();departureManuallySet=false;$('#rt').value=isJourneyInProgress()?'v':'p';
 $$('#dirs button').forEach(b=>b.onclick=()=>{if(isJourneyInProgress()){alert('Non puoi cambiare tratta mentre il viaggio è in corso. Chiudi o annulla prima la sessione.');return}S.trip.dir=b.dataset.d;S.trip.pos=0;S.trip.status='planned';S.trip.startedAt=null;S.trip.planPreview=null;S.trip.planDepartureAt=null;S.trip.departureAt=null;S.trip.bEstimateConfirmed=false;clearRoutePositionDraft();S.trip.lastPlan=null;S.trip.initialEstimate=null;S.trip.startOdo=null;save();$('#res').innerHTML='';render()});
 $('#go').onclick=calc;$('#startTrip')?.addEventListener('click',startJourney);$('#printPreTrip')?.addEventListener('click',printPreTripReport);
 $('#confirmPetrolEstimate')?.addEventListener('change',e=>{S.trip.bEstimateConfirmed=e.target.checked===true;save();invalidatePlan();});$('#idt').addEventListener('input',()=>{departureManuallySet=true;invalidatePlan()});$('#idt').addEventListener('change',()=>{departureManuallySet=true;invalidatePlan()});
 PLAN_DRAFT_IDS.forEach(id=>{const el=$('#'+id);el.addEventListener('input',()=>markPlanDraft(id));el.addEventListener('change',()=>{markPlanDraft(id);invalidatePlan()})});
 $('#sets').addEventListener('input',e=>{if(e.target.matches('input[data-k]'))e.target.dataset.dirty='1'});
 $('#backupExport')?.addEventListener('click',exportFullBackup);
 $('#localRecoveryExport')?.addEventListener('click',exportLocalRecoveryData);
 $('#cancelTrip')?.addEventListener('click',cancelActiveTrip);
 $('#prev')?.addEventListener('click',e=>{const survey=e.target.closest('[data-trip-survey]');if(survey){openTripSurvey(survey.dataset.tripSurvey);return}const del=e.target.closest('[data-delete-trip]');if(del){deleteArchivedTrip(Number(del.dataset.deleteTrip));return}if(e.target.closest('[data-delete-all-travel]'))deleteAllTripHistory()});
 $('#dataCheck')?.addEventListener('click',runDataIntegrityCheck);
 function updateOfflineNotice(){const note=$('#offlineNotice');if(!note)return;note.hidden=navigator.onLine!==false;if(!note.hidden)note.textContent='OFFLINE · Prezzi e aree già salvati restano consultabili; aggiornamenti MIMIT e sincronizzazione cloud riprenderanno quando torna la connessione.';}
 updateOfflineNotice();window.addEventListener('online',()=>{updateOfflineNotice();updateCloudUI();});window.addEventListener('offline',updateOfflineNotice);
 document.addEventListener('visibilitychange',refreshAutomaticDeparture);window.addEventListener('pageshow',refreshAutomaticDeparture);
 $('#auto').onclick=()=>syncMimit(true);
 $('#list').onclick=e=>{const el=e.target.closest('.pr');if(!el)return;const x=S.st.find(s=>String(s.id)===String(el.dataset.id));if(x)openPriceEditor({type:'station',id:x.id})};
 $$('#importDirs button').forEach(b=>b.onclick=()=>{IMPORT_DIR=b.dataset.importDir;$$('#importDirs button').forEach(x=>x.classList.toggle('on',x===b));$('#importDirLabel').textContent=IMPORT_DIR==='GN'?'Genova → Napoli':'Napoli → Genova'});
 $('#imp').onclick=()=>{
  const raw=$('#paste').value,r=parse(raw),now=Date.now(),hasAutostrade=/Autostrada\s*:/i.test(raw),source=hasAutostrade?'Autostrade.it':'Prezzi Benzina';
  if(!r.length){$('#impr').innerHTML='<div class="issue-box"><b class="er">Nessuna area riconosciuta</b><small>Controlla di aver copiato la lista completa, compresi i blocchi con “Autostrada:” o le righe con nome area, direzione e prezzo GPL.</small></div>';return}
  const conflicts=r.filter(x=>{
   if(!priceOK(x.gpl))return false;
   const dir=x.explicitDir||IMPORT_DIR,area={...x,dir},existing=matchStation(area,dir);
   if(existing)return existing.priceOwner==='user'&&Math.abs(Number(existing.gpl)-Number(x.gpl))>=.0005;
   const pending=S.ign.find(y=>y.key===pendingAreaKey(area));
   return pending?.priceOwner==='user'&&Math.abs(Number(pending.gpl)-Number(x.gpl))>=.0005;
  }).length;
  const force=overwritePrompt(source==='Autostrade.it'?'Autostrade.it':'Prezzi Benzina',conflicts);
  let updated=0,pending=0,matched=0,created=0,protectedPrices=0,overwrittenPrices=0,missing=0,events=0,mismatches=0;
  r.forEach(x=>{
   const candidateDir=x.explicitDir||IMPORT_DIR,prior=matchStation({...x,dir:candidateDir},candidateDir),wasPersonal=prior?.priceOwner==='user';
   const result=importAreaRecord(x,IMPORT_DIR,source,now,force);
   if(result.status==='pending'){pending++;return}
   if(result.status==='created')created++;else matched++;
   if(!priceOK(x.gpl))missing++;
   if((x.eventNotes||[]).length)events++;
   if(x.explicitDir&&x.explicitDir!==IMPORT_DIR)mismatches++;
   const st=result.station;
   if(priceOK(x.gpl)&&st){if(st.priceOwner==='user'&&st.lastImported?.ts===now)protectedPrices++;else if(st.ts===now&&st.src===source){updated++;if(wasPersonal&&force)overwrittenPrices++;}}
  });
  save();invalidatePlan();
  const route=IMPORT_DIR==='GN'?'Genova → Napoli':'Napoli → Genova';
  $('#impr').innerHTML=`<div class="hint"><b>Importazione completata · ${esc(route)}</b><br>${r.length} aree lette · ${created} nuove · ${matched} associate · ${updated} prezzi GPL aggiornati · ${overwrittenPrices} prezzi personali sovrascritti su tua autorizzazione · ${protectedPrices} prezzi personali conservati.<br><b class="wa">${missing} aree senza prezzo GPL leggibile</b> · ${events} chiusure diurne registrate · ${pending} aree da posizionare.<br><small>Importati soltanto nome/posizione necessari al percorso, prezzo GPL e chiusure di area che interessano la fascia 07:00–22:00. Tutti gli altri carburanti, i marchi e le note sui servizi sono ignorati.</small></div>`;
  render();
 };
 $('#ign').onclick=e=>{
  const confirmStation=e.target.closest('button[data-confirm-station-price]');
  if(confirmStation){const x=S.st.find(z=>String(z.id)===confirmStation.dataset.confirmStationPrice);if(x&&confirmPriceForStation(x)){save();invalidatePlan();render()}return}
  const confirmPending=e.target.closest('button[data-confirm-pending-price]');
  if(confirmPending){const x=findPendingPriceTarget(confirmPending.dataset.confirmPendingPrice);if(x&&confirmPendingPrice(x)){save();render()}return}
  const editStation=e.target.closest('button[data-edit-station-price]');
  if(editStation){openPriceEditor({type:'station',id:editStation.dataset.editStationPrice});return}
  const editPending=e.target.closest('button[data-edit-pending-price]');
  if(editPending){openPriceEditor({type:'pending',key:editPending.dataset.editPendingPrice});return}
  const b=e.target.closest('button[data-i]');if(!b)return;completePending(+b.dataset.i)
 };
 $('#addarea').onclick=saveManualArea;
 $('#sets').onchange=e=>{const k=e.target.dataset.k;if(k){const n=num(e.target.value),lim=LIMITS[k];if(Number.isFinite(n)&&n>=lim[0]&&n<=lim[1]){S.set[k]=n;if(['tankB','levelB','consB'].includes(k))S.trip.bEstimateConfirmed=false;if(k==='cons'||k==='consB'||k==='c')S.learn.manualOverride[k]=true;const current=$(`#sets input[data-k="${k}"]`);if(current)delete current.dataset.dirty;save();invalidatePlan();render()}else{alert(`Valore non valido: per ${LAB[k]} usa un numero tra ${lim[0]} e ${lim[1]}.`);render()}}};
 $('#rw').onchange=updateRegPrice;$('#rl').oninput=updateRegPrice;$('#rtot').oninput=updateRegPrice;$('#rf').onchange=updateRegPrice;
 $('#applyLearned').onclick=()=>{['GPL','Benzina'].forEach(f=>{const key=f==='GPL'?'cons':'consB',v=learnedValue(f);if((S.learn.samples[f]||[]).length>=2&&v){S.set[key]=+v.toFixed(2);S.learn.manualOverride[key]=false;if(f==='Benzina')S.trip.bEstimateConfirmed=false}});const dashV=median((S.learn.dashboardSamples||[]).slice(-7).map(x=>x.ratio));if((S.learn.dashboardSamples||[]).length>=3&&dashV){S.set.c=+dashV.toFixed(2);S.learn.manualOverride.c=false}save();invalidatePlan();render();alert('Parametri appresi dai tuoi dati applicati al profilo Sandero.')};
 $('#res').onclick=e=>{const b=e.target.closest('[data-record-stop]');if(!b)return;const id=b.dataset.recordStop,strategy=b.dataset.planChoice||'price';tab('reg');render();$('#rw').value=id;$('#rf').value='GPL';$('#rt').value=isJourneyInProgress()?'v':'p';const area=S.st.find(x=>String(x.id)===String(id));const opts=area?{dir:S.trip.dir,pos:S.trip.pos,g:(+S.trip.g||0)/Math.max(.1,S.set.c),b:S.trip.b,m:S.trip.m,dep:depT()}:null;const recommendation=opts?recommendNextStop(opts):null;const pick=recommendation?.candidates.find(x=>String(x.s.id)===String(id));const routePlan=pick?(strategy==='optimal'?plan(opts):plan({...opts,firstStopId:id})):null;const planned=routePlan&&!routePlan.impossible?routePlan.stops.find(x=>String(x.s.id)===String(id)):null;if(pick){$('#rl').value=(planned?planned.L:pick.refill).toFixed(1);const arrival=pick.arrivalRange;S.trip.lastPlan={at:Date.now(),dir:S.trip.dir,pos:S.trip.pos,dashG:+S.trip.g||0,dashB:+S.trip.b||0,correctedG:(+S.trip.g||0)/Math.max(.1,S.set.c),margin:S.trip.m,safeKm:recommendation.safeKm,recommended:{id:pick.s.id,name:pick.s.name,distance:pick.distance,price:pick.s.gpl,litres:planned?.L??pick.refill,cost:(planned?.L??pick.refill)*pick.s.gpl,arrivalDash:arrival*S.set.c,arrivalB:+S.trip.b>0?Math.max(0,+S.trip.b-Math.max(0,pick.distance*(1+S.trip.m)-((+S.trip.g||0)/Math.max(.1,S.set.c)))):null},routeSpend:routePlan&&!routePlan.impossible?routePlan.spend:null,routeStops:routePlan&&!routePlan.impossible?routePlan.stops.length:null};if(isJourneyInProgress()){const laterRefuels=S.trip.initialEstimate&&S.log.some(x=>x.inTrip!==false&&(+x.t||0)>S.trip.initialEstimate.at);if(!S.trip.initialEstimate||!laterRefuels)S.trip.initialEstimate=estimateForPlan(routePlan&&!routePlan.impossible?routePlan:null,S.trip,S.set)}else{S.trip.planPreview=null;S.trip.initialEstimate=null}save()}$('#rtot').value='';$('#rg').value='';$('#rb').value='';$('#rga').value='';$('#rba').value='';$('#rodo').value='';$('#rkmFuel').value='';$('#rfull').checked=false;updateRegPrice();tab('reg')};
 $('#rs').onclick=()=>{const L=num($('#rl').value),total=num($('#rtot').value),p=total/L,f=$('#rf').value,x=S.st.find(s=>String(s.id)===$('#rw').value),requestedInTrip=$('#rt').value==='v',inTrip=isJourneyInProgress();if(!(L>0&&total>0&&priceOK(p))){alert('Inserisci i litri erogati e il totale pagato. Il prezzo effettivo al litro deve risultare tra 0,300 e 3,000 €/L.');return}
  const t=S.trip,oldPos=t.pos,odo=optNum($('#rodo').value),isFull=$('#rfull').checked,arrivalG=optNum($('#rga').value),arrivalB=optNum($('#rba').value),quote=x&&priceOK(x.gpl)?+x.gpl:null;
  const actualPos=inTrip&&x?Math.max(oldPos,+x.d||oldPos):oldPos;
  const segmentBefore=S.log.filter(x=>x.k==='r'&&x.inTrip!==false).length;
  if(inTrip&&arrivalG>0){S.rd.push({t:Date.now(),pos:actualPos,g:arrivalG,b:arrivalB>0?arrivalB:0,seg:segmentBefore,kind:'arrival-before-refuel'});learnDashFactor()}
  const comparison=f==='GPL'&&inTrip?makeRefuelComparison(t.lastPlan,{fuel:f,litres:L,total,paidPrice:p,station:x,actualArrivalG:arrivalG,actualArrivalB:arrivalB}):null;
  const distanceCheck=inTrip?recordDistanceCheck(odo,actualPos):null;
  const petrolBefore=Number(t.b)||0;const projected=projectAfterRefuel(t,{fuel:f,L,station:x,inTrip,cons:S.set.cons,consB:S.set.consB,c:S.set.c,m:t.m,reserveG:S.set.res,gBefore:arrivalG,bBefore:arrivalB,gAfter:optNum($('#rg').value),bAfter:optNum($('#rb').value)});
  const fillResult=recordFullFill(f,L,odo,isFull,optNum($('#rkmFuel').value));
  const logItem={t:Date.now(),k:'r',f,L,p,total,w:x?x.name:'Altro / casa',pos:actualPos,odo:Number.isFinite(odo)?odo:null,full:isFull,quote,comparison:comparison?comparison.t:null,odometerDelta:distanceCheck?.odometerKm??null,routeDelta:distanceCheck?.routeKm??null,inTrip,phase:inTrip?'journey':'pre-departure'};
  S.log.push(logItem);t.pos=projected.pos;t.g=projected.g;t.b=projected.b;if(f==='Benzina'||Math.abs((+projected.b||0)-petrolBefore)>.5)t.bAuto=false;
  if(comparison){S.learn.comparisons.push(comparison);S.learn.comparisons=S.learn.comparisons.slice(-100)}
  if(x&&f==='GPL'){const stamp=Date.now();recordPriceObservation(x,p,stamp,'prezzo pagato da te','user');x.gpl=p;x.ts=stamp;x.src='prezzo pagato da te';x.priceOwner='user';}
  if(inTrip&&Number.isFinite(+num($('#rg').value))&&num($('#rg').value)>0){S.rd.push({t:Date.now(),pos:t.pos,g:t.g,b:t.b,seg:S.log.filter(z=>z.k==='r'&&z.inTrip!==false).length});learnDashFactor()}
  const preTripMessage=requestedInTrip&&!inTrip?'Rifornimento registrato prima della partenza: non avvia il viaggio. Quando parti davvero, calcola il piano e premi “Avvia il viaggio”.':'';
  t.lastPlan=null;
  $('#learnHint').innerHTML=[preTripMessage,fillResult.message].filter(Boolean).map((message,i)=>`<small class="${i===1&&fillResult.learned?'good':'hint'}">${esc(message)}</small>`).join('');
  if(comparison){const lines=[];if(comparison.plannedDistance!==null&&comparison.actualDistance!==null)lines.push(`Sosta: prevista ${Math.round(comparison.plannedDistance)} km, effettiva ${Math.round(comparison.actualDistance)} km.`);if(comparison.plannedLitres!==null)lines.push(`Litri: previsti ${comparison.plannedLitres.toFixed(1)} L, inseriti ${L.toFixed(1)} L.`);if(comparison.listedPrice!==null){const effect=comparison.savingVsQuote;lines.push(`Prezzo: riferimento ${p3(comparison.listedPrice)} €/L, pagato ${p3(p)} €/L${effect!==null?` (${effect>=0?'risparmio':'in più'} ${eu(Math.abs(effect))} sul volume acquistato)`:''}.`)};if(comparison.arrivalGDelta!==null)lines.push(`Autonomia GPL all’arrivo: prevista ${Math.round(comparison.predictedArrivalG)} km, effettiva ${Math.round(comparison.actualArrivalG)} km.`);if(comparison.arrivalBDelta!==null)lines.push(`Autonomia benzina all’arrivo: prevista ${Math.round(comparison.predictedArrivalB)} km, effettiva ${Math.round(comparison.actualArrivalB)} km.`);$('#learnHint').innerHTML+=`<small class="hint">Confronto previsione / realtà: ${esc(lines.join(' '))}</small>`}
  clearPlanDrafts();$('#rl').value='';$('#rtot').value='';$('#rg').value='';$('#rb').value='';$('#rga').value='';$('#rba').value='';$('#rodo').value='';$('#rkmFuel').value='';$('#rfull').checked=false;save();invalidatePlan();render();tab('piano')};
 $('#end').onclick=()=>{
  if(!isJourneyInProgress()){alert('Non c’è un viaggio attivo. Calcola il piano e premi “Avvia il viaggio” quando parti davvero.');return}
  if((!S.log.some(x=>x.inTrip!==false)&&!S.trip.initialEstimate)||!confirm('Chiudere e archiviare il viaggio? Non devi compilare adesso il questionario: potrai richiamare questo viaggio dallo Storico e inserire o correggere con calma clima, occupanti, bagagli, soste e imprevisti.'))return;
  const elapsedMinutes=parseDuration($('#endElapsed').value),drivingMinutes=parseDuration($('#endDriving').value);
  if(Number.isNaN(elapsedMinutes)||Number.isNaN(drivingMinutes)){alert('Inserisci i tempi nel formato ore:minuti, per esempio 07:35.');return}
  if(elapsedMinutes===0||drivingMinutes===0){alert('La durata deve essere maggiore di zero.');return}
  if(drivingMinutes!==null&&elapsedMinutes===null){alert('Per registrare il tempo di guida devi inserire anche il tempo totale trascorso.');return}
  if(drivingMinutes!==null&&drivingMinutes>elapsedMinutes){alert('Il tempo di guida non può superare il tempo totale trascorso.');return}
  const endOdo=optNum($('#endOdo').value),finalG=optNum($('#endG').value),finalB=optNum($('#endB').value),startPos=S.trip.initialEstimate?.startPos??(S.log.find(x=>x.inTrip!==false)?.pos||0),activeLogs=S.log.filter(x=>x.inTrip!==false),preDepartureLogs=S.log.filter(x=>x.inTrip===false),summary=summarizeTrip({log:activeLogs,initialEstimate:S.trip.initialEstimate,endOdo,startOdo:S.trip.startOdo,startPos,endPos:routeTotal(S.trip.dir),dir:S.trip.dir,finalG,finalB,elapsedMinutes,drivingMinutes});
  summary.dir=S.trip.dir;summary.initialEstimate=S.trip.initialEstimate||null;summary.id=`trip-${Date.now()}-${S.trip.dir}-${S.trips.length}`;summary.archivedAt=Date.now();summary.startedAt=Number(S.trip.startedAt)||Number(S.trip.departureAt)||null;summary.departureAt=summary.startedAt||Number(S.trip.initialEstimate?.plannedDepartureAt)||null;summary.arrivalAt=summary.archivedAt;summary.expectedDriveMinutes=Number(S.trip.expectedDriveMinutes)||null;summary.drivingMinutesSource=drivingMinutes!==null?'end-form':'';summary.survey=null;summary.delayAssessment=null;summary.preDepartureRefuels=preDepartureLogs;S.trips.push(summary);S.log=[];S.rd=[];S.trip.pos=0;S.trip.g='';S.trip.b='';S.trip.bAuto=true;S.trip.bEstimateConfirmed=false;S.trip.bLevelPct=Number(S.set.levelB)||50;S.trip.bTankL=Number(S.set.tankB)||50;S.trip.bConsB=Number(S.set.consB)||5.7;S.trip.status='planned';S.trip.startedAt=null;S.trip.planPreview=null;S.trip.planDepartureAt=null;S.trip.initialEstimate=null;S.trip.lastPlan=null;S.trip.startOdo=null;S.trip.departureAt=null;S.trip.expectedDriveMinutes=null;$('#endOdo').value='';$('#endG').value='';$('#endB').value='';$('#endElapsed').value='';$('#endDriving').value='';$('#rt').value='p';save();invalidatePlan();render()
 };
 $('#csv').onclick=()=>{const cols=['data','carburante','litri','prezzo_eur_l','totale_eur','dove','contachilometri','pieno','prezzo_riferimento_eur_l','km_percorso_da_ultimo_rifornimento','km_contachilometri_da_ultimo_rifornimento','sosta_prevista','distanza_prevista_km','litri_previsti','autonomia_gpl_prevista_all_arrivo_km','autonomia_gpl_reale_all_arrivo_km','autonomia_benzina_prevista_all_arrivo_km','autonomia_benzina_reale_all_arrivo_km'];const rows=S.log.map(x=>{const c=S.learn.comparisons.find(y=>y.t===x.comparison);return[new Date(x.t).toISOString(),x.f,x.L,x.p,costOf(x),x.w,x.odo??'',x.full?'si':'no',x.quote??'',x.routeDelta??'',x.odometerDelta??'',c?.plannedStation??'',c?.plannedDistance??'',c?.plannedLitres??'',c?.predictedArrivalG??'',c?.actualArrivalG??'',c?.predictedArrivalB??'',c?.actualArrivalB??''].map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')});const csv=[cols.join(';'),...rows].join('\n'),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='rifornimenti-e-confronto-stime.csv';a.click();URL.revokeObjectURL(a.href)};
 tab('piano');render();if(localStateWarning&&!localStateRecoveryAlerted){localStateRecoveryAlerted=true;setTimeout(()=>alert(localStateWarning),80)}if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});initCloud();
}
let arnoBootstrapError=null;
try{if(ensureArnoStations())persistLocal(true,false)}catch(error){arnoBootstrapError=error;reportAppBootError(error,'Normalizzazione iniziale delle aree');}
try{
 init();
 window.__gplAppJsLoaded=true;
 const versionLabel=$('#appVersion');if(versionLabel)versionLabel.textContent='v'+APP_VERSION;
 const bootBanner=$('#bootRecoveryBanner');if(bootBanner&&!arnoBootstrapError)bootBanner.hidden=true;
 document.documentElement.dataset.appBoot='ready';
 if(arnoBootstrapError)reportAppBootError(arnoBootstrapError,'Normalizzazione iniziale delle aree: app avviata in modalità degradata');
}catch(error){
 reportAppBootError(error,'Avvio applicazione interrotto');
 // La barra inferiore resta comunque attiva per consentire di cambiare scheda e leggere la diagnosi.
 bindNavigationSafely();
 document.documentElement.dataset.appBoot='partial';
}
