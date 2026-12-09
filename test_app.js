const fs=require('fs'),vm=require('vm'),assert=require('assert');
const {TextEncoder}=require('util');
let code=fs.readFileSync(__dirname+'/app.js','utf8').replace(/\ninit\(\);\s*$/,'');
code += `\nglobalThis.TEST={S,parse,parseAutostrade,parseLoose,closedDuring,plan,estimateD,directionFromText,priceOK,hasNum,mapsDirectionsUrl,DEF,LIMITS,matchStation,recommendNextStop,projectAfterRefuel,costOf,recordFullFill,learnedValue,updateLearnedConsumption,median,applyImportedPrice,makeRefuelComparison,parseDuration,summarizeTrip,recordDistanceCheck,learnDashFactor,explicitDirection,extractAreaEvents,importAreaRecord,cloudMergeState,cloudSplitState,cloudJoinDocs,parseEvents,isWholeStationClosure,closureOverlapsDaytime,cloudFirestorePack,cloudFirestoreUnpack,cloudPackStation,cloudUnpackStation,cloudHasNestedArray,cleanImportedAreaData,summaryForDirection,recordPriceObservation,stationPriceTrend,directionalImportedMeanTrend,applyWorkbookMetadata,isPrezziBenzinaArea};`;
const ctx={localStorage:{getItem(){return null},setItem(){}},console,Date,Math,Number,String,Array,Float64Array,Int32Array,Uint8Array,Float32Array,Map,Set,JSON,RegExp,Promise,TextEncoder};
vm.createContext(ctx);vm.runInContext(code,ctx);
const t=ctx.TEST;

// Sandero profile defaults.
assert.strictEqual(t.DEF.cons,7.2);
assert.strictEqual(t.DEF.consB,5.7);
assert.strictEqual(t.DEF.cap,49);
assert.strictEqual(t.DEF.c,1);

// Autostrade list copied as text.
const auto=`RIVIERA SUD\nAutostrada: A12\nDirezione Livorno, al km 48,7\nGPL: € 0,899\n\nMAGRA OVEST\nAutostrada: A12\nDirezione Livorno, al km 96,5\nGPL: € 0.879`;
const parsed=t.parse(auto);
assert.strictEqual(parsed.length,2);
assert.strictEqual(parsed[0].gpl,0.899);
assert.strictEqual(parsed[0].km,48.7);
assert.strictEqual(parsed[0].dir,'GN');

// Prezzi Benzina-style pasted list.
const pb=`Area di servizio Nuova\nA1 km 123,4 - Direzione Sud\nGPL\n0,849 €/l`;
const parsedPB=t.parse(pb);
assert(parsedPB.some(x=>x.gpl===0.849));
assert.strictEqual(parsedPB.find(x=>x.gpl===0.849).dir,'GN');
const pbTwo=`Area di servizio Magra Ovest\nA12 km 96,5\nDirezione Livorno\nBenzina 1,899 €/L\nGPL\n0,899 €/L\n\nArea di servizio Brugnato Est\nA12 km 76,8\nDirezione Genova\nGPL\n0,999 €/L`;
const pbTwoParsed=t.parse(pbTwo);
assert(pbTwoParsed.some(x=>x.name==='Area di servizio Magra Ovest'&&x.gpl===0.899&&x.dir==='GN'));
assert(pbTwoParsed.some(x=>x.name==='Area di servizio Brugnato Est'&&x.gpl===0.999&&x.dir==='NG'));
assert(!pbTwoParsed.some(x=>x.gpl===1.899),'Parser must not treat petrol price as GPL price');

// Direction recognition and safety against ambiguous station association.
assert.strictEqual(t.directionFromText('Direzione Genova'),'NG');
assert.strictEqual(t.directionFromText('Direzione Napoli'),'GN');
assert.strictEqual(t.directionFromText('Direzione Milano'),'NG');
assert.strictEqual(t.directionFromText('A1 Milano-Napoli'),null,'A1 route description alone must not determine a carriageway');
t.S.st=[{id:1,dir:'GN',name:'Magra Ovest',ramo:'A12',km:96.5,d:98},{id:2,dir:'NG',name:'Magra Ovest',ramo:'A12',km:96.5,d:603}];
assert.strictEqual(t.matchStation({name:'Magra Ovest',ramo:'A12',km:96.5},null),null,'No direction must not bind to the wrong carriageway');
assert.strictEqual(t.matchStation({name:'Magra Ovest',ramo:'A12',km:96.5},'NG').id,2);

// Overnight closure interval.
const eventStation={ev:[[22,0,6,0,'2026-12-06','2026-12-06']]};
assert(t.closedDuring(eventStation,new Date('2026-12-06T23:00:00'),new Date('2026-12-07T00:00:00')));
const oneNight={ev:[[21,0,6,0,'2026-12-10','2026-12-11']]};
assert(t.closedDuring(oneNight,new Date('2026-12-11T05:00:00'),new Date('2026-12-11T05:30:00')),'A 10→11 Dec 21:00–06:00 closure must include the morning of the 11th');
assert(!t.closedDuring(oneNight,new Date('2026-12-11T21:30:00'),new Date('2026-12-11T22:00:00')),'A 10→11 Dec single-night closure must not be extended to a second night');

// A closed stop must be removed from the planner; the later open stop remains usable.
t.S.set={...t.DEF,cap:40,cons:7.2,consB:5.7,pB:1.9,c:1,res:0,bRes:0,pen:0,v:100,pD:0};
t.S.st=[
 {id:11,dir:'GN',name:'Area chiusa',ramo:'A1',km:100,d:100,gpl:.8,ts:Date.now(),src:'test',ev:[[0,0,23,59,'2026-12-06','2026-12-06']]},
 {id:12,dir:'GN',name:'Area aperta',ramo:'A1',km:250,d:250,gpl:.9,ts:Date.now(),src:'test',ev:[]}
];
const closurePlan=t.plan({dir:'GN',pos:0,g:100,b:200,m:.2,dep:+new Date('2026-12-06T12:00:00')});
assert(!closurePlan.impossible);
assert(closurePlan.stops.some(x=>x.s.id===12));
assert(!closurePlan.stops.some(x=>x.s.id===11));

// Petrol autonomy is cumulative and cannot be re-used on several legs.
t.S.set={...t.DEF,cap:32,cons:9,consB:7,pB:1.9,c:1,res:0,bRes:0,pen:0,v:100,pD:0};
t.S.st=[
 {id:101,dir:'GN',name:'A',ramo:'A1',km:100,d:100,gpl:.8,ts:Date.now(),src:'test',ev:[]},
 {id:102,dir:'GN',name:'B',ramo:'A1',km:300,d:300,gpl:.8,ts:Date.now(),src:'test',ev:[]}
];
const impossible=t.plan({dir:'GN',pos:0,g:0,b:100,m:0,dep:+new Date('2026-12-06T12:00:00')});
assert(impossible.impossible,'Petrol autonomy must not be re-used across route legs');

// Google Maps hand-off resolves to a driving directions URL.
const mapUrl=t.mapsDirectionsUrl({name:'Area Test',ramo:'A1',km:250,dir:'GN'});
assert(mapUrl.startsWith('https://www.google.com/maps/dir/?api=1&destination='));
assert(mapUrl.includes('travelmode=driving'));

// Legacy saved defaults are migrated from the old generic vehicle setup, and its seeded example prices are removed.
const oldState={
 st:[{id:1,dir:'GN',name:'Riviera Sud',ramo:'A12',km:48.7,d:50.5,gpl:.989,ts:Date.parse('2026-12-06T12:00'),src:'autostrade',ev:[]}],
 ign:[],log:[],rd:[],trips:[],set:{cap:32,cons:9,consB:7,pB:1.9,c:1.15,res:40,bRes:80,pen:3,v:100,pD:0},trip:{dir:'GN',pos:0,g:'',b:'',m:.1}
};
let migrationCode=fs.readFileSync(__dirname+'/app.js','utf8').replace(/\ninit\(\);\s*$/,'');
migrationCode+='\nglobalThis.MIG={S};';
const migrationCtx={localStorage:{getItem(){return JSON.stringify(oldState)},setItem(){}},console,Date,Math,Number,String,Array,Float64Array,Int32Array,Uint8Array,Float32Array,Map,Set,JSON,RegExp,Promise};
vm.createContext(migrationCtx);vm.runInContext(migrationCode,migrationCtx);
assert.strictEqual(migrationCtx.MIG.S.set.cons,7.2);
assert.strictEqual(migrationCtx.MIG.S.set.cap,49);
assert.strictEqual(migrationCtx.MIG.S.trip.m,.2);
assert.strictEqual(migrationCtx.MIG.S.st[0].gpl,null,'Old preloaded example price must be removed');

// The v2.1.0 tank default is migrated to the label-confirmed STAKO value.
const oldTankState={st:[],set:{cap:39.7,cons:7.2,consB:5.7,c:1},trip:{dir:'GN',pos:0,g:'',b:'',m:.2}};
const tankMigrationCtx={localStorage:{getItem(){return JSON.stringify(oldTankState)},setItem(){}},console,Date,Math,Number,String,Array,Float64Array,Int32Array,Uint8Array,Float32Array,Map,Set,JSON,RegExp,Promise};
vm.createContext(tankMigrationCtx);vm.runInContext(migrationCode,tankMigrationCtx);
assert.strictEqual(tankMigrationCtx.MIG.S.set.cap,49,'Old default tank capacity must migrate to 49 L');

// Fuel-specific distance overrides total odometer interval for mixed bi-fuel use.
t.S.learn={samples:{GPL:[],Benzina:[]},fullAnchors:{GPL:null,Benzina:null},fuelSinceFull:{GPL:0,Benzina:0},dashboardSamples:[],manualOverride:{cons:false,consB:false,c:false},comparisons:[],distanceChecks:[]};
t.recordFullFill('GPL',35,10000,true);
t.recordFullFill('GPL',5,10100,false);
const specificSample=t.recordFullFill('GPL',8,10200,true,150);
assert(specificSample.learned);
assert.strictEqual(specificSample.sample.km,150,'Use entered GPL-only distance, not full odometer interval');
assert.strictEqual(specificSample.sample.odometerKm,200);
assert.strictEqual(specificSample.sample.distanceSource,'km specifici del carburante');
assert(Math.abs(specificSample.sample.cons-(5+8)/150*100)<0.005);


// Trip close reconstructs fuel consumed from initial range + refuels - final range,
// keeping refuel spend separate and comparing forecasted vs reconstructed liters.
const tripBalance=t.summarizeTrip({
 log:[{t:110,f:'GPL',L:30,total:30,p:1},{t:120,f:'Benzina',L:5,total:9.5,p:1.9}],
 initialEstimate:{at:100,spend:50,startPos:0,routeKm:500,g:390,b:200,hasStartB:true,cons:7.2,consB:5.7,c:1,
  estimatedGplLitres:36,estimatedPetrolLitres:3,estimatedGplKm:450,estimatedPetrolKm:50},
 startOdo:25000,endOdo:25500,startPos:0,endPos:500,finalG:100,finalB:100
});
assert(Math.abs(tripBalance.gplConsumed-(390*7.2/100+30-100*7.2/100))<1e-8);
assert(Math.abs(tripBalance.petrolConsumed-(200*5.7/100+5-100*5.7/100))<1e-8);
assert.strictEqual(tripBalance.gplRefilled,30);
assert.strictEqual(tripBalance.petrolRefilled,5);
assert.strictEqual(tripBalance.actualSpend,39.5);
assert.strictEqual(tripBalance.actualKm,500);
assert.strictEqual(tripBalance.estimatedGplLitres,36);
assert.strictEqual(tripBalance.estimatedPetrolLitres,3);
const noFinalDash=t.summarizeTrip({log:[],initialEstimate:{at:1,spend:10,startPos:0,routeKm:100,g:300,b:null,hasStartB:false,cons:7.2,consB:5.7,c:1,estimatedGplLitres:8},startPos:0,endPos:100});
assert.strictEqual(noFinalDash.gplConsumed,null,'Without final dash range the app must not fabricate actual consumption');
assert.strictEqual(noFinalDash.petrolConsumed,null);
const inconsistentBalance=t.summarizeTrip({log:[],initialEstimate:{at:1,spend:10,startPos:0,routeKm:100,g:100,b:null,hasStartB:false,cons:7.2,consB:5.7,c:1,estimatedGplLitres:8},startPos:0,endPos:100,finalG:500});
assert.strictEqual(inconsistentBalance.gplConsumed,null,'Impossible negative balance must be withheld rather than reported');


// The displayed autonomy is converted into a safe planning window: 390 km on the dash,
// +20% motorway margin and 40 km reserve leave a 285 km search window.
t.S.set={...t.DEF,cap:49,cons:7.2,consB:5.7,res:40,bRes:80,c:1,v:100,pen:3,pD:0};
t.S.st=[
 {id:201,dir:'GN',name:'Area 100',ramo:'A1',km:100,d:100,gpl:.99,ts:Date.now(),src:'test',ev:[]},
 {id:202,dir:'GN',name:'Area migliore',ramo:'A1',km:250,d:250,gpl:.80,ts:Date.now(),src:'test',ev:[]},
 {id:203,dir:'GN',name:'Area fuori finestra',ramo:'A1',km:290,d:290,gpl:.70,ts:Date.now(),src:'test',ev:[]},
 {id:204,dir:'GN',name:'Area chiusa economica',ramo:'A1',km:200,d:200,gpl:.60,ts:Date.now(),src:'test',ev:[[0,0,23,59,'2030-01-01','2030-01-01']]}
];
const rec=t.recommendNextStop({dir:'GN',pos:0,g:390,b:200,m:.2,dep:+new Date('2030-01-01T10:00:00')});
assert(Math.abs(rec.safeKm-285)<1e-8,'390 dash-km should yield a 285 km safe search window');
assert.strictEqual(rec.best.s.id,202,'Choose the lowest GPL price among open stations inside the safety window');
assert(!rec.candidates.some(x=>x.s.id===203),'A cheaper station beyond the safety window must not be offered');
assert(!rec.candidates.some(x=>x.s.id===204),'A closed station must not be recommended');
assert.strictEqual(rec.candidates[1].s.id,201,'Show the next best reachable option as an alternative');

// The full route planner must keep the recommended cheapest safe station as the first stop.
const preferredPlan=t.plan({dir:'GN',pos:0,g:390,b:200,m:.2,dep:+new Date('2030-01-01T10:00:00'),firstStopId:202});
assert(!preferredPlan.impossible,'A reachable first stop should remain plannable');
assert.strictEqual(preferredPlan.stops[0].s.id,202,'The full route plan must start at the recommended safe-price station');

// When a stop is registered, the app subtracts the travelled section and adds the actual litres.
const updated=t.projectAfterRefuel({pos:0,g:390,b:250},{fuel:'GPL',L:38,station:{d:200},inTrip:true,cons:7.2,consB:5.7,c:1,m:.2});
assert.strictEqual(updated.pos,200);
assert.strictEqual(updated.g,678,'Estimated dash GPL range must reflect the distance driven and liters added');
assert.strictEqual(updated.b,250,'When the journey leg is covered by GPL, the petrol range must not be reduced as if both fuels were used');
const actualReadings=t.projectAfterRefuel({pos:0,g:390,b:250},{fuel:'GPL',L:38,station:{d:200},inTrip:true,cons:7.2,consB:5.7,c:1,m:.2,gAfter:710,bAfter:55});
assert.strictEqual(actualReadings.g,710,'A real dashboard reading takes precedence over the projection');
assert.strictEqual(actualReadings.b,55);
assert.strictEqual(t.costOf({L:38,p:.9,total:34.2}),34.2,'Use actual amount paid when available');
assert.strictEqual(t.costOf({L:38,p:.9}),34.2,'Keep compatibility with old refuel records');

// User-entered/refuel prices have priority over imported lists unless the user explicitly allows overwrite.
const personal={gpl:.879,ts:100,src:'prezzo pagato da te',priceOwner:'user'};
assert.strictEqual(t.applyImportedPrice(personal,.999,'Autostrade.it',200,false),'protected');
assert.strictEqual(personal.gpl,.879,'An imported list must not overwrite a personally confirmed price');
assert.strictEqual(personal.lastImported.gpl,.999,'The latest imported quote can be retained separately');
assert.strictEqual(t.applyImportedPrice(personal,.999,'Autostrade.it',300,true),'updated');
assert.strictEqual(personal.gpl,.999,'An explicit user-authorized import can overwrite the personal price');
assert.strictEqual(personal.priceOwner,'imported');

// Two consecutive full-to-full readings, using odometer values, learn the Sandero's real GPL consumption.
t.S.learn={samples:{GPL:[],Benzina:[]},fullAnchors:{GPL:null,Benzina:null},manualOverride:{cons:false,consB:false}};
t.S.set={...t.DEF,cons:7.2,consB:5.7};
let full=t.recordFullFill('GPL',35,50000);
assert.strictEqual(full.learned,false,'First full tank establishes the baseline');
full=t.recordFullFill('GPL',144,52000);
assert.strictEqual(full.learned,true);
assert.strictEqual(full.sample.cons,7.2);
full=t.recordFullFill('GPL',35,52500);
assert.strictEqual(full.learned,true);
assert.strictEqual(t.S.learn.samples.GPL.length,2);
assert.strictEqual(t.S.set.cons,7.1,'Median of two valid full-to-full samples is their midpoint');

// A manual consumption value is not silently overridden by automatic learning.
t.S.learn.manualOverride.cons=true;
t.recordFullFill('GPL',70,53500); // 7 L/100 km sample
assert.strictEqual(t.S.set.cons,7.1,'Manual setting remains authoritative');
t.S.learn.manualOverride.cons=false;
t.updateLearnedConsumption('GPL');
assert.strictEqual(t.S.set.cons,7);

// Implausible full-to-full observations are rejected and do not contaminate the learned model.
const beforeSamples=t.S.learn.samples.GPL.length;
const rejected=t.recordFullFill('GPL',2,53510);
assert.strictEqual(rejected.learned,false);
assert.strictEqual(t.S.learn.samples.GPL.length,beforeSamples);


// Partial top-ups between full fills must be included in the observed consumption.
t.S.learn={samples:{GPL:[],Benzina:[]},fullAnchors:{GPL:null,Benzina:null},fuelSinceFull:{GPL:0,Benzina:0},manualOverride:{cons:false,consB:false},comparisons:[],distanceChecks:[]};
t.S.set={...t.DEF,cons:7.2,consB:5.7};
t.recordFullFill('GPL',40,10000,true); // first complete fill = baseline
t.recordFullFill('GPL',10,10100,false); // partial top-up
t.recordFullFill('GPL',5,10200,false);  // second partial top-up
const partialResult=t.recordFullFill('GPL',27,10500,true); // total consumed fuel represented by fills = 42 L / 500 km
assert.strictEqual(partialResult.learned,true);
assert.strictEqual(partialResult.sample.L,42);
assert.strictEqual(partialResult.sample.cons,8.4);
assert.strictEqual(partialResult.sample.includesPartialFills,true);

// The prediction-vs-reality record compares station, route distance, litres, price and arrival range.
const compare=t.makeRefuelComparison({pos:20,dashB:250,margin:.2,recommended:{name:'Area prevista',distance:150,price:.899,litres:25,cost:22.475,arrivalDash:110}},
 {fuel:'GPL',litres:27,total:24.3,paidPrice:.9,station:{name:'Area effettiva',d:180,gpl:.92},actualArrivalG:95,actualArrivalB:180});
assert.strictEqual(compare.distanceDelta,10);
assert.strictEqual(compare.litresDelta,2);
assert.strictEqual(compare.priceDelta,-.02);
assert.strictEqual(compare.arrivalGDelta,-15);
assert.strictEqual(compare.actualCostAtQuote,24.84);
assert.strictEqual(compare.savingVsQuote,.54);
assert.strictEqual(compare.predictedArrivalB,70);
assert.strictEqual(compare.arrivalBDelta,110);

// Route/odometer comparisons are stored only when both values are available and plausible.
t.S.log=[{odo:10000,pos:20}];
const distanceCheck=t.recordDistanceCheck(10163,180);
assert.strictEqual(distanceCheck.odometerKm,163);
assert.strictEqual(distanceCheck.routeKm,160);
assert.strictEqual(distanceCheck.delta,3);

// Closed-trip analytics compare planned and paid fuel totals, and retain odometer distance if supplied.
const tripSummary=t.summarizeTrip({log:[{f:'GPL',L:30,total:27,p:.9},{f:'Benzina',L:5,total:9.5,p:1.9}],initialEstimate:{spend:35},startOdo:10000,endOdo:10704,startPos:0,endPos:701});
assert.strictEqual(tripSummary.actualSpend,36.5);
assert.strictEqual(tripSummary.spendDelta,1.5);
assert.strictEqual(tripSummary.gplLitres,30);
assert.strictEqual(tripSummary.petrolLitres,5);
assert.strictEqual(tripSummary.odoKm,704);
assert.strictEqual(tripSummary.routeKm,701);


// A bad odometer interval does not move the full-fill anchor or discard pending liters.
t.S.learn={samples:{GPL:[],Benzina:[]},fullAnchors:{GPL:null,Benzina:null},fuelSinceFull:{GPL:0,Benzina:0},manualOverride:{cons:false,consB:false},comparisons:[],distanceChecks:[]};
t.recordFullFill('GPL',40,20000,true);
t.recordFullFill('GPL',10,20010,false);
const badOdo=t.recordFullFill('GPL',25,20020,true);
assert.strictEqual(badOdo.learned,false);
assert.strictEqual(t.S.learn.fullAnchors.GPL.odo,20000,'An implausibly short odometer interval must not replace the baseline');
assert.strictEqual(t.S.learn.fuelSinceFull.GPL,35,'Fuel volumes remain accumulated for the next valid full interval');
const recovered=t.recordFullFill('GPL',45,20500,true);
assert.strictEqual(recovered.learned,true);
assert.strictEqual(recovered.sample.L,80);
assert.strictEqual(recovered.sample.cons,16);



// A refuel made before the first route estimate is not counted as trip spending after the estimate.
const comparableTrip=t.summarizeTrip({log:[{t:50,f:'GPL',L:20,total:18,p:.9},{t:150,f:'GPL',L:30,total:27,p:.9}],initialEstimate:{at:100,spend:26},startOdo:1000,endOdo:1700,startPos:0,endPos:701});
assert.strictEqual(comparableTrip.actualSpend,27);
assert.strictEqual(comparableTrip.gplLitres,30);
assert.strictEqual(comparableTrip.refuels,1);

// Old local storage records are upgraded with empty prediction/reality learning collections.
const legacyLearn={st:[],set:{cap:49,cons:7.2,consB:5.7},trip:{dir:'GN',pos:0,g:'',b:'',m:.2},learn:{samples:{GPL:[],Benzina:[]},fullAnchors:{GPL:null,Benzina:null},manualOverride:{cons:false,consB:false}}};
const legacyLearnCtx={localStorage:{getItem(){return JSON.stringify(legacyLearn)},setItem(){}},console,Date,Math,Number,String,Array,Float64Array,Int32Array,Uint8Array,Float32Array,Map,Set,JSON,RegExp,Promise};
vm.createContext(legacyLearnCtx);vm.runInContext(migrationCode,legacyLearnCtx);
assert.strictEqual(legacyLearnCtx.MIG.S.learn.fuelSinceFull.GPL,0);
assert.deepStrictEqual(Array.from(legacyLearnCtx.MIG.S.learn.comparisons),[]);



// Dashboard autonomy correction is learned from multiple real route-segment observations, not one reading.
t.S.learn={samples:{GPL:[],Benzina:[]},fullAnchors:{GPL:null,Benzina:null},fuelSinceFull:{GPL:0,Benzina:0},dashboardSamples:[],manualOverride:{cons:false,consB:false,c:false},comparisons:[],distanceChecks:[]};
t.S.set={...t.DEF,c:1};
t.S.rd=[
 {t:1,pos:0,g:400,seg:0},{t:2,pos:100,g:280,seg:0},
 {t:3,pos:200,g:170,seg:0},{t:4,pos:300,g:50,seg:0}
];
const dash=t.learnDashFactor();
assert.strictEqual(t.S.learn.dashboardSamples.length,3);
assert.strictEqual(dash,1.2);
assert.strictEqual(t.S.set.c,1.2,'Three valid route comparisons update the dashboard correction factor');
// Reprocessing the same observations does not duplicate learning samples.
t.learnDashFactor();
assert.strictEqual(t.S.learn.dashboardSamples.length,3);
// A user-entered correction remains authoritative.
t.S.learn.manualOverride.c=true;
t.S.rd.push({t:5,pos:400,g:0,seg:0});
t.learnDashFactor();
assert.strictEqual(t.S.set.c,1.2);



// Journey duration is optional, stored in minutes, and produces two distinct average speeds.
assert.strictEqual(t.parseDuration('07:35'),455);
assert.strictEqual(t.parseDuration('1:05'),65);
assert.strictEqual(t.parseDuration(''),null);
assert(Number.isNaN(t.parseDuration('07:75')),'Minutes above 59 must be rejected');
assert(Number.isNaN(t.parseDuration('7h35')),'Duration must use HH:MM format');
const timedTrip=t.summarizeTrip({log:[],initialEstimate:{spend:0},startOdo:10000,endOdo:10700,startPos:0,endPos:701,elapsedMinutes:420,drivingMinutes:360});
assert.strictEqual(timedTrip.actualKm,700);
assert.strictEqual(timedTrip.elapsedMinutes,420);
assert.strictEqual(timedTrip.drivingMinutes,360);
assert.strictEqual(timedTrip.averageKmh,100,'Overall speed includes stops');
assert.strictEqual(timedTrip.drivingAverageKmh,116.7,'Moving average uses the optional driving duration');
assert.strictEqual(timedTrip.speedDistanceSource,'contachilometri');
const routeOnlyTimedTrip=t.summarizeTrip({log:[],initialEstimate:{spend:0},startPos:0,endPos:350,elapsedMinutes:210});
assert.strictEqual(routeOnlyTimedTrip.averageKmh,100);
assert.strictEqual(routeOnlyTimedTrip.speedDistanceSource,'percorso stimato');
const legacyTripWithoutDuration=t.summarizeTrip({log:[],initialEstimate:{spend:0},startPos:0,endPos:350});
assert.strictEqual(legacyTripWithoutDuration.averageKmh,null,'Old or untimed trips remain valid without an average speed');


// Autostrade.it multi-area blocks as copied by the user: GPL values on following lines,
// direction-specific A1 stations, dated closures, and an area with no GPL price section.
const autostradeGN=`Arno Ovest
Autostrada: A1
RAMO:
A1 Milano-Napoli
Direzione Napoli, al km 321.5
SERVIZI_GENERICI:
SERVIZI_BRAND:
    IP GRUPPO API
I servizi igienici dell'edificio OIL sono accessibili dall'esterno
Stazione di rifornimento: Ip Gruppo Api
Stazione di rifornimento
LISTA_PREZZI_CARB:
    Benzina:
    € 1.899/L
    Gasolio:
    € 2.179/L
    GPL:
    € 0.929/L
    GPL

NOME_AREA: Badia Al Pino Ovest
Autostrada: A1
RAMO:
A1 Milano-Napoli
Direzione Napoli, al km 362.3
EVENTI_AREA:
    L'area di servizio Badia al Pino ovest e' chiusa dalle ore 21:00 alle ore 06:00 dal giorno 10/12/2026 al giorno 11/12/2026 per lavori
SERVIZI_GENERICI:
SERVIZI_BRAND:
    IP GRUPPO API
Stazione di rifornimento: Ip Gruppo Api
Stazione di rifornimento
LISTA_PREZZI_CARB:
    Benzina:
    € 1.899/L
    GPL:
    € 0.939/L
    GPL

NOME_AREA: San Nicola Ovest
Autostrada: A1
RAMO:
A1 Milano-Napoli
Direzione Napoli, al km 737.2
SERVIZI_GENERICI:
SERVIZI_BRAND:
    SARNI OIL
Stazione di rifornimento: Sarni Oil
Stazione di rifornimento
LISTA_PREZZI_CARB:
    Benzina:
    € 1.879/L
    Gasolio:
    € 2.158/L
    AdBlue:
    Disponibile`;
const gnParsed=t.parse(autostradeGN);
assert.strictEqual(gnParsed.length,3,'Autostrade paste should be split into individual station records');
assert.strictEqual(gnParsed[0].name,'Arno Ovest');
assert.strictEqual(gnParsed[0].ramo,'A1 Milano-Napoli','Preserve the full route-branch label from RAMO');
assert.strictEqual(gnParsed[0].fuelStation,undefined,'Do not import fuel-station brand');
assert.strictEqual(gnParsed[0].gpl,.929,'Parse GPL price located on the next line');
assert.strictEqual(gnParsed[0].km,321.5);
assert.strictEqual(gnParsed[0].explicitDir,'GN','Napoli direction should map to Genova → Napoli');
assert.strictEqual(gnParsed[0].serviceNotes,undefined,'Do not store non-fuel service notes at all');
assert.strictEqual(gnParsed[1].ev.length,1,'Parse dated overnight closure events');
assert(gnParsed[1].eventNotes[0].includes('chiusa'));
assert(gnParsed[1].issues.some(x=>x.includes('CHIUSURA DIURNA PROGRAMMATA')));
assert.strictEqual(gnParsed[2].gpl,null,'An area without a GPL price must not inherit a nearby petrol price');
assert(gnParsed[2].issues.some(x=>x.includes('Prezzo GPL non presente')));
assert.strictEqual(t.explicitDirection('Milano'),'NG','Autostrade direction Milano should map to Napoli → Genova');
assert.strictEqual(t.explicitDirection('Pisa Nord'),'NG','A11 return direction towards Pisa should map to Napoli → Genova');
assert.strictEqual(t.explicitDirection('Firenze'),'GN','A11 direction towards Firenze should map to Genova → Napoli');

const autostradeNG=`San Nicola Est
Autostrada: A1
RAMO:
A1 Milano-Napoli
Direzione Milano, al km 737.2
EVENTI_AREA:
    L'area di servizio San Nicola est ha il camper service chiuso
SERVIZI_GENERICI:
SERVIZI_BRAND:
    ENI
Stazione di rifornimento: Eni
LISTA_PREZZI_CARB:
    Benzina:
    € 1.88/L
    Gasolio:
    € 2.16/L
    GPL:
    € 0.943/L
    GPL`;
const ngParsed=t.parse(autostradeNG);
assert.strictEqual(ngParsed.length,1);
assert.strictEqual(ngParsed[0].explicitDir,'NG');
assert.strictEqual(ngParsed[0].gpl,.943);
assert.strictEqual(ngParsed[0].eventNotes.length,0,'Ignore camper service closures');
assert.strictEqual(ngParsed[0].issues.length,0,'Non-fuel service notes should not be surfaced');
assert.strictEqual(ngParsed[0].ev.length,0,'A service-only issue must not close the fuel station automatically');
const tevere=`Tevere Ovest
Autostrada: A1
Direzione Napoli, al km 464.7
EVENTI_AREA:
L'area di servizio Tevere ovest e' chiusa dalle ore 21:00 alle ore 06:00 dal giorno 17/12/2026 al giorno 18/12/2026 per lavori
L'area di servizio Tevere ovest e' chiusa dalle ore 21:00 alle ore 06:00 dal giorno 14/12/2026 al giorno 15/12/2026 per lavori
L'area di servizio Tevere ovest e' chiusa dalle ore 21:00 alle ore 06:00 dal giorno 10/12/2026 al giorno 11/12/2026 per lavori
SERVIZI_GENERICI:
Stazione di rifornimento: Q8
LISTA_PREZZI_CARB:
GPL:
€ 0.899/L`;
const tevereParsed=t.parse(tevere);
assert.strictEqual(tevereParsed.length,1);
assert.strictEqual(tevereParsed[0].ev.length,3,'21:00 closures are retained because they overlap the 21:00-22:00 part of the daytime operating window');
assert.strictEqual(tevereParsed[0].eventNotes.length,3);
const untimedClosure=t.parse(`Area temporaneamente chiusa\nAutostrada: A1\nDirezione Napoli, al km 500\nEVENTI_AREA:\nL'area di servizio Area temporaneamente chiusa e' chiusa per lavori\nSERVIZI_GENERICI:\nStazione di rifornimento: Q8\nLISTA_PREZZI_CARB:\nGPL:\n€ 0.899/L`);
assert.strictEqual(untimedClosure.length,1);
assert.strictEqual(untimedClosure[0].unavailable,true,'An untimed full-area closure must be treated as unavailable until manually checked');

// Import records are assigned by the block's explicit direction, new locations are added,
// missing GPL is highlighted and removed from an older imported quote, while personal prices win.
t.S.st=t.S.st.filter(x=>x.dir==='GN'||x.dir==='NG');
t.S.st.push({id:9001,dir:'GN',name:'Area senza GPL',ramo:'A1',km:708.4,d:648,gpl:.888,ts:10,src:'vecchio import',priceOwner:'imported',ev:[]});
let imp=t.importAreaRecord({name:'Area senza GPL',ramo:'A1',km:708.4,explicitDir:'GN',gpl:null,ev:[],eventNotes:[],issues:['Prezzo GPL non presente nella lista: verificare disponibilità e inserire il prezzo manualmente.']},'NG','Autostrade.it',200,false);
assert.strictEqual(imp.dir,'GN','Explicit direction takes priority over selected list direction');
assert.strictEqual(imp.station.gpl,null,'Do not keep a stale imported GPL price when the new list omits GPL');
assert(imp.station.importIssues.some(x=>x.includes('diversa dalla lista selezionata')));
const personalArea={id:9002,dir:'GN',name:'Area personale',ramo:'A1',km:708.4,d:648,gpl:.877,ts:10,src:'prezzo pagato da te',priceOwner:'user',ev:[]};
t.S.st.push(personalArea);
t.importAreaRecord({name:'Area personale',ramo:'A1',km:708.4,explicitDir:'GN',gpl:null,ev:[],eventNotes:[],issues:['Prezzo GPL non presente nella lista: verificare disponibilità e inserire il prezzo manualmente.']},'GN','Autostrade.it',300,false);
assert.strictEqual(personalArea.gpl,.877,'A confirmed user price must remain protected even when the new source omits GPL');
assert(personalArea.importIssues.some(x=>x.includes('prezzo personale confermato')));
const arnoImported=t.importAreaRecord({name:'Arno Ovest',ramo:'A1',km:321.5,explicitDir:'GN',gpl:.929,ev:[],eventNotes:[],issues:[]},'GN','Autostrade.it',400,false);
assert.strictEqual(arnoImported.status,'created','A new station with a locatable road km should be added automatically');
assert(arnoImported.station.d>0&&arnoImported.station.d<701);
assert(arnoImported.station.importIssues.some(x=>x.includes('progressiva stimata')),'An inferred route-progress value must be disclosed to the user');


// Firebase cloud merge: user-confirmed prices always win over imported values,
// while imported events and non-duplicate records are merged between devices.
const localCloudState={
 vehicle:'dacia-sandero-stepway-extreme-my25-eco-g-120',
 set:{...t.DEF,cons:7.6},trip:{dir:'GN',pos:100,g:250,b:200,m:.2},
 st:[{id:1,dir:'GN',name:'Area prova',ramo:'A1',km:100,d:100,gpl:.879,ts:300,src:'prezzo pagato da te',priceOwner:'user',importedAt:100,ev:[]}],
 ign:[],log:[{t:100,k:'r',f:'GPL',L:20,total:18}],rd:[{t:101,pos:100,g:250,seg:0}],trips:[],
 learn:{samples:{GPL:[{t:102,cons:7.6}],Benzina:[]},fullAnchors:{GPL:null,Benzina:null},fuelSinceFull:{GPL:0,Benzina:0},dashboardSamples:[],manualOverride:{cons:false,consB:false,c:false},comparisons:[],distanceChecks:[]}
};
const remoteCloudState={
 vehicle:localCloudState.vehicle,set:{...t.DEF,cons:7.2},trip:{dir:'GN',pos:0,g:390,b:200,m:.2},
 st:[{id:2,dir:'GN',name:'Area prova',ramo:'A1',km:100,d:100,gpl:.999,ts:400,src:'Autostrade.it',priceOwner:'imported',importedAt:400,ev:[[7,0,22,0,'2026-12-10','2026-12-10']],eventNotes:["L'area di servizio Area prova e' chiusa dalle ore 07:00 alle ore 22:00 dal giorno 10/12/2026 al giorno 10/12/2026 per lavori"],importIssues:['nota importata']}],
 ign:[],log:[{t:200,k:'r',f:'Benzina',L:5,total:9}],rd:[{t:201,pos:200,g:150,seg:0}],trips:[{date:'06/12/2026',dir:'GN',actualKm:700,actualSpend:20}],
 learn:{samples:{GPL:[],Benzina:[{t:202,cons:5.8}]},fullAnchors:{GPL:null,Benzina:null},fuelSinceFull:{GPL:0,Benzina:0},dashboardSamples:[{key:'dash-1',t:202,km:50,ratio:1}],manualOverride:{cons:false,consB:false,c:false},comparisons:[],distanceChecks:[]}
};
const mergedCloud=t.cloudMergeState(localCloudState,remoteCloudState,true);
assert.strictEqual(mergedCloud.st.length,1,'Cloud merge must not duplicate the same service station');
assert.strictEqual(mergedCloud.st[0].gpl,.879,'A user-confirmed price must beat a newer imported quote');
assert.strictEqual(mergedCloud.st[0].ev.length,1,'The latest imported closure data must be retained');
const clearedClosureMerge=t.cloudMergeState(
 {...localCloudState,st:[{id:1,dir:'GN',name:'Area prova',ramo:'A1',km:100,d:100,gpl:.879,ts:300,src:'prezzo pagato da te',priceOwner:'user',importedAt:500,ev:[],eventNotes:[],importIssues:[],unavailable:false}]},
 {...remoteCloudState,st:[{id:2,dir:'GN',name:'Area prova',ramo:'A1',km:100,d:100,gpl:.999,ts:400,src:'Autostrade.it',priceOwner:'imported',importedAt:400,ev:[[21,0,6,0,'2026-12-10','2026-12-11']],eventNotes:["L'area di servizio Area prova e' chiusa dalle ore 21:00 alle ore 06:00 dal giorno 10/12/2026 al giorno 11/12/2026 per lavori"],importIssues:['CHIUSURA DIURNA PROGRAMMATA'],unavailable:false}]},true);
assert.strictEqual(clearedClosureMerge.st[0].ev.length,0,'A newer Autostrade list without closure must clear the old closure in cloud merge');
assert.strictEqual(clearedClosureMerge.st[0].importIssues.length,0,'Resolved imported warnings must clear with the newest list');
assert.strictEqual(clearedClosureMerge.st[0].gpl,.879,'The personal GPL price remains protected when closures are refreshed');
assert.strictEqual(mergedCloud.set.cons,7.6,'Locally newer settings must be preserved');
assert.strictEqual(mergedCloud.log.length,2,'Refuel history from both devices must be merged');
assert.strictEqual(mergedCloud.rd.length,2,'Dashboard readings from both devices must be merged');
assert.strictEqual(mergedCloud.trips.length,1,'Completed trips must be merged');
assert.strictEqual(mergedCloud.learn.samples.GPL.length,1);
assert.strictEqual(mergedCloud.learn.samples.Benzina.length,1);
const cloudDocs=t.cloudSplitState(mergedCloud);
assert.deepStrictEqual(Object.keys(cloudDocs).sort(),['areas','base','learning','records']);
assert(cloudDocs.areas.st.length===1);

// Firestore cannot store nested arrays. Closure tuples are encoded as maps in
// cloud documents and restored to the app's original tuple format after reading.
const withClosures={...mergedCloud,
 st:[{id:77,dir:'GN',name:'Area con chiusura',ramo:'A1',km:464.7,d:405,gpl:.899,ev:[[21,0,6,0,'2026-12-10','2026-12-11']],eventNotes:["L'area di servizio Area con chiusura e' chiusa dalle ore 21:00 alle ore 06:00 dal giorno 10/12/2026 al giorno 11/12/2026 per lavori"]}],
 ign:[{key:'pending-1',name:'Area da verificare',dir:'NG',ev:[[22,30,5,0,'2026-12-12','2026-12-13']]}]
};
const packedClosures=t.cloudSplitState(withClosures);
assert.strictEqual(Array.isArray(packedClosures.areas.st[0].ev[0]),false,'Firestore closure tuple must be encoded as a map, not a nested array');
assert.strictEqual(packedClosures.areas.st[0].ev[0].startHour,21);
assert.strictEqual(packedClosures.areas.ign[0].ev[0].startDate,'2026-12-12');
const restoredClosures=t.cloudJoinDocs(packedClosures);
assert(Array.isArray(restoredClosures.st[0].ev[0]),'Closure event is restored to the local tuple format');
assert.deepStrictEqual(Array.from(restoredClosures.st[0].ev[0]),[21,0,6,0,'2026-12-10','2026-12-11']);
assert.strictEqual(restoredClosures.ign[0].ev.length,0,'Out-of-window night closures are removed during cloud migration');



// v2.8: Autostrade import keeps only GPL prices and daytime whole-area closures.
const dayList=`Arno Ovest
Autostrada: A1
RAMO:
A1 Milano-Napoli
Direzione Napoli, al km 321.5
SERVIZI_BRAND:
    IP GRUPPO API
Stazione di rifornimento: Ip Gruppo Api
LISTA_PREZZI_CARB:
    Benzina:
    € 1.899/L
    Gasolio:
    € 2.179/L
    GPL:
    € 0.929/L
    Metano:
    € 2.049/L
EVENTI_AREA:
    L'area di servizio Arno ovest e' chiusa dalle ore 07:00 alle ore 22:00 dal giorno 10/12/2026 al giorno 11/12/2026 per lavori
Stazione di ricarica elettrica:
Free To X

Badia Al Pino Ovest
Autostrada: A1
RAMO:
A1 Milano-Napoli
Direzione Napoli, al km 362.3
EVENTI_AREA:
    L'area di servizio Badia al Pino ovest e' chiusa dalle ore 21:00 alle ore 06:00 dal giorno 10/12/2026 al giorno 11/12/2026 per lavori
SERVIZI_GENERICI:
    Camper service
LISTA_PREZZI_CARB:
    GPL:
    € 0.939/L
    Benzina:
    € 1.899/L
    Metano:
    € 2.049/L

Tevere Ovest
Autostrada: A1
RAMO:
A1 Milano-Napoli
Direzione Napoli, al km 464.7
EVENTI_AREA:
    L'area di servizio Tevere ovest e' chiusa dalle ore 22:00 alle ore 06:00 dal giorno 17/12/2026 al giorno 18/12/2026 per lavori

Flaminia Ovest
Autostrada: A1
RAMO:
A1 Milano-Napoli
Direzione Napoli, al km 509.1
EVENTI_AREA:
    L'area di servizio Flaminia ovest e' chiusa dalle ore 23:00 alle ore 06:00 dal giorno 11/12/2026 al giorno 12/12/2026 per lavori
    Il camper service e' chiuso
`;
const minimalParsed=t.parse(dayList);
assert.strictEqual(minimalParsed.length,4);
const arno=minimalParsed.find(x=>x.name==='Arno Ovest');
assert.strictEqual(arno.gpl,.929);
assert.strictEqual(arno.ev.length,1,'Daytime 07:00-22:00 whole-area closure must be retained');
assert(arno.eventNotes[0].includes('chiusa'));
assert.strictEqual(arno.fuelStation,undefined,'Distributor brand/name must not be imported');
assert.strictEqual(arno.serviceNotes,undefined,'Non-fuel service notes are not stored');
const badia=minimalParsed.find(x=>x.name==='Badia Al Pino Ovest');
assert.strictEqual(badia.gpl,.939);
assert.strictEqual(badia.ev.length,1,'21:00-06:00 overlaps 21:00-22:00 daytime planning window');
const tevereNight=minimalParsed.find(x=>x.name==='Tevere Ovest');
assert.strictEqual(tevereNight.ev.length,0,'A wholly night-time 22:00-06:00 closure must be ignored');
const flaminia=minimalParsed.find(x=>x.name==='Flaminia Ovest');
assert.strictEqual(flaminia.ev.length,0,'A wholly night-time 23:00-06:00 closure must be ignored');
assert.strictEqual(t.closureOverlapsDaytime([7,0,22,0,'2026-12-10','2026-12-11']),true);
assert.strictEqual(t.closureOverlapsDaytime([22,0,6,0,'2026-12-10','2026-12-11']),false);
assert.strictEqual(t.closureOverlapsDaytime([6,0,8,0,'2026-12-10','2026-12-10']),true);
assert.strictEqual(t.closureOverlapsDaytime([23,0,6,0,'2026-12-10','2026-12-11']),false);
assert.strictEqual(t.isWholeStationClosure('Il camper service e\' chiuso'),false,'Camper-service note is not a station closure');

// Nested arrays anywhere in cloud documents (including base.trip.lastPlan) must be
// reversibly packed before Firestore writes, not just station.ev tuples.
const cloudState={
 vehicle:'dacia',set:{cap:49},trip:{dir:'GN',lastPlan:{stops:[{s:{name:'A',ev:[[21,0,6,0,'2026-12-10','2026-12-11']]},q:1}],tuple:[[1,2],[3,4]]}},
 st:[{id:1,dir:'GN',name:'Area',ramo:'A1',d:10,gpl:.9,ev:[[7,0,22,0,'2026-12-10','2026-12-10']]}],
 ign:[{name:'Pending',issues:['x'],ev:[[7,0,22,0,'2026-12-10','2026-12-10']]}],
 log:[{t:1,meta:{matrix:[[1,2],[3,4]]}}],rd:[],trips:[],
 learn:{samples:{GPL:[],Benzina:[]},dashboardSamples:[],nested:[[1],[2]]}
};
const cloudDocs28=t.cloudSplitState(cloudState);
for(const [name,doc] of Object.entries(cloudDocs28))assert.strictEqual(t.cloudHasNestedArray(doc),false,`Firestore document ${name} must not contain nested arrays`);
const joined28=t.cloudJoinDocs(cloudDocs28);
assert.strictEqual(JSON.stringify(joined28.trip.lastPlan.stops[0].s.ev),JSON.stringify(cloudState.trip.lastPlan.stops[0].s.ev));
assert.strictEqual(JSON.stringify(joined28.trip.tuple),JSON.stringify(cloudState.trip.tuple));
assert.strictEqual(JSON.stringify(joined28.log[0].meta.matrix),JSON.stringify(cloudState.log[0].meta.matrix));
assert.strictEqual(JSON.stringify(joined28.learn.nested),JSON.stringify(cloudState.learn.nested));
const recursivePack=t.cloudFirestorePack({x:[[[1]],2]});
assert.strictEqual(t.cloudHasNestedArray(recursivePack),false);
assert.strictEqual(JSON.stringify(t.cloudFirestoreUnpack(recursivePack)),JSON.stringify({x:[[[1]],2]}));

// Legacy imported metadata is stripped and only daytime whole-area closures survive migration.
const legacyArea={name:'Area legacy',fuelStation:'Q8',serviceNotes:['Camper service closed'],brands:['Q8'],services:['Ristoro'],chargingStations:['Free To X'],otherFuelPrices:{benzina:1.9},ev:[[22,0,6,0,'2026-12-10','2026-12-11'],[21,0,6,0,'2026-12-11','2026-12-12']],eventNotes:["L'area di servizio Area legacy e' chiusa dalle ore 22:00 alle ore 06:00 dal giorno 10/12/2026 al giorno 11/12/2026 per lavori"]};
t.cleanImportedAreaData(legacyArea);
assert.strictEqual(legacyArea.fuelStation,undefined);
assert.strictEqual(legacyArea.serviceNotes,undefined);
assert.strictEqual(legacyArea.brands,undefined);
assert.strictEqual(legacyArea.services,undefined);
assert.strictEqual(legacyArea.chargingStations,undefined);
assert.strictEqual(legacyArea.otherFuelPrices,undefined);
assert.strictEqual(legacyArea.closureNeedsCheck,undefined);
assert.strictEqual(legacyArea.ev.length,0,'Old night-only closure entries are removed during migration');

// Unparsed full-area closures remain flagged for manual review; amenity-only closures are ignored.
const unknownClosed=t.parse(`Area senza orario\nAutostrada: A1\nDirezione Napoli, al km 500\nEVENTI_AREA:\nL'area di servizio Area senza orario e' chiusa per lavori\nSERVIZI_GENERICI:\nCamper service\n`)[0];
assert.strictEqual(unknownClosed.unavailable,true);
assert(unknownClosed.eventNotes.length===1,'The full-area note without a recognizable time remains available for manual review');
const amenityOnly=t.parse(`Area con camper service\nAutostrada: A1\nDirezione Napoli, al km 501\nEVENTI_AREA:\nL'area di servizio Area con camper service ha il camper service chiuso\n`)[0];
assert.strictEqual(amenityOnly.unavailable,false,'An amenity closure must not make the entire station unavailable');
assert.strictEqual(amenityOnly.eventNotes.length,0);

// Legacy amenity-only notes must not exclude the whole service station.
const legacyAmenity={name:'San Nicola Est',eventNotes:["L'area di servizio San Nicola est ha il camper service chiuso"],ev:[[21,0,6,0,'2026-12-10','2026-12-11']],unavailable:true,importIssues:['Camper service chiuso']};
t.cleanImportedAreaData(legacyAmenity);
assert.strictEqual(legacyAmenity.unavailable,false);
assert.strictEqual(legacyAmenity.ev.length,0);
assert.strictEqual(legacyAmenity.eventNotes.length,0);
assert.strictEqual(legacyAmenity.importIssues.length,0,'Legacy camper/service warnings are removed during migration');
assert.strictEqual(t.closureOverlapsDaytime([25,0,6,0,'2026-12-10','2026-12-11']),false,'Impossible event hour is rejected');

// v2.10.0: summary is computed dynamically from the app's current area data.
t.S.st=[
 {id:1,dir:'GN',name:'Prima area',ramo:'A12',km:48.7,d:50.5,gpl:.939,ts:10,src:'Autostrade.it',bestStop:true,ev:[]},
 {id:2,dir:'GN',name:'Area economica (PB)',ramo:'A1',km:509.1,d:302,gpl:.790,ts:20,src:'Prezzi Benzina',priceOwner:'user',sourceTag:'PB',ev:[]},
 {id:3,dir:'GN',name:'Area senza prezzo',ramo:'A1',km:600,d:400,gpl:null,ev:[]},
 {id:4,dir:'NG',name:'Area ritorno 1',ramo:'A1',km:737.2,d:23.3,gpl:.893,ts:30,ev:[]},
 {id:5,dir:'NG',name:'Area ritorno 2',ramo:'A1',km:509.1,d:251,gpl:.790,ts:40,ev:[[7,0,22,0,'2026-12-10','2026-12-10']]}
];
t.S.ign=[{dir:'GN',name:'Da posizionare',issues:['km da verificare']}];
let liveSummary=t.summaryForDirection('GN');
assert.strictEqual(liveSummary.total,3);
assert.strictEqual(liveSummary.positioned,3);
assert.strictEqual(liveSummary.priced,2);
assert(Math.abs(liveSummary.mean-.8645)<1e-10,'Average must use only valid current GPL prices');
assert(Math.abs(liveSummary.mean50-43.225)<1e-10,'Average 50 L comparison must be derived from live prices');
assert.strictEqual(liveSummary.minPrice,.79);
assert(Math.abs(liveSummary.minPrice50-39.5)<1e-10);
assert(Math.abs(liveSummary.saving50-3.725)<1e-10);
assert.strictEqual(liveSummary.bestSelected.length,1,'BEST is calculated from the lowest current price in the direction');
assert.strictEqual(liveSummary.bestSelected[0].station.name,'Area economica (PB)','A lower-priced PB area must qualify as BEST');
assert.strictEqual(liveSummary.minPriceAreas[0].name,'Area economica (PB)');
assert.strictEqual(liveSummary.pbCount,1,'PB identifies an area added from Prezzi Benzina');
assert.strictEqual(liveSummary.rows[0].reference,false);
assert.strictEqual(liveSummary.rows[1].reference,true,'RIF. selects prices at or below the directional average');
assert.strictEqual(liveSummary.rows[0].gap,null,'First station is reported as distance from the origin, not inter-station gap');
assert.strictEqual(liveSummary.rows[1].gap,251.5);
assert(liveSummary.longGaps.some(x=>x.from==='Prima area'&&x.to==='Area economica (PB)'&&x.km===251.5),'Inter-station stretches over 60 km must be highlighted');
assert.strictEqual(liveSummary.missing,1);
assert.strictEqual(liveSummary.pending,1);
let returnSummary=t.summaryForDirection('NG');
assert.strictEqual(returnSummary.priced,2);
assert.strictEqual(returnSummary.bestSelected.length,1,'The lowest-priced return-direction pump is dynamically BEST');
assert.strictEqual(returnSummary.bestSelected[0].station.name,'Area ritorno 2');
assert.strictEqual(returnSummary.minPriceAreas.length,1);
assert.strictEqual(returnSummary.minPriceAreas[0].name,'Area ritorno 2');
assert.strictEqual(returnSummary.unavailable,1,'Daytime closures appear in the live route summary');
// A changed price immediately changes the metrics: no workbook snapshot or hard-coded benchmark.
t.S.st[0].gpl=.700;
liveSummary=t.summaryForDirection('GN');
assert.strictEqual(liveSummary.minPriceAreas[0].name,'Prima area');
assert.strictEqual(liveSummary.bestSelected[0].station.name,'Prima area','BEST changes automatically when another station becomes cheapest');
assert(Math.abs(liveSummary.mean-(.700+.790)/2)<1e-10);

// v2.11.1: BEST is always dynamic and never assigned to fixed Flaminia names.
const workbookBest={dir:'GN',name:'Flaminia Ovest',src:'Autostrade.it',bestStop:true};
t.applyWorkbookMetadata(workbookBest);
assert.strictEqual(workbookBest.bestStop,undefined,'Legacy fixed BEST marker is removed from saved areas');
const workbookBestReturn={dir:'NG',name:'Flaminia Est',bestStop:true};
t.applyWorkbookMetadata(workbookBestReturn);
assert.strictEqual(workbookBestReturn.bestStop,undefined,'Legacy fixed BEST marker is removed for the return direction too');
const pbArea={dir:'NG',name:'Nuova area',src:'Prezzi Benzina'};
t.applyWorkbookMetadata(pbArea,'Prezzi Benzina');
assert.strictEqual(pbArea.sourceTag,'PB');
assert.strictEqual(t.isPrezziBenzinaArea(pbArea),true);
// Reproduce workbook annotations from the provided spreadsheet without storing its prices in the app.
const workbookGN=[
 ['Riviera Sud',.939,50.5],['Magra Ovest (PB)',.899,98],['Serravalle Sud',.899,190],['Badia Al Pino Ovest',.899,302],
 ['Montepulciano Ovest',.889,335],['Tevere Ovest',.849,405],['Giove Ovest',.989,421],['Flaminia Ovest',.790,449],
 ['Mascherone Ovest',.879,475],['Prenestina Ovest',.899,506],['La Macchia Ovest',.899,551],['Casilina Ovest',.969,599],['Teano Ovest',.919,648]
].map(([name,gpl,d],i)=>({id:i+1,dir:'GN',name,ramo:'A1',km:d,d,gpl,bestStop:name==='Flaminia Ovest',sourceTag:name.includes('(PB)')?'PB':'Autostrade'}));
const workbookNG=[
 ['S.Nicola Est',.893,23.3],['Teano Est',.879,52.1],['Casilina Est',.879,109],['La Macchia Est',.929,149],['Prenestina Est',.919,195],['Mascherone Est',.879,225],
 ['Flaminia Est',.790,251],['Tevere Est',.849,296],['Fabro Est',.899,333],['Montepulciano Est',.899,366],['Lucignano Est',.840,383],['Badia Al Pino Est',.949,398],
 ['Bisenzio Est',.999,481],['Monte Quiesa Nord (PB)',.899,550],['Magra Est (PB)',.949,603],['Brugnato Est (PB)',.999,623]
].map(([name,gpl,d],i)=>({id:100+i,dir:'NG',name,ramo:'A1',km:d,d,gpl,bestStop:name==='Flaminia Est',sourceTag:name.includes('(PB)')?'PB':'Autostrade'}));
const sourceWorkbook={st:[...workbookGN,...workbookNG],ign:[]};
const workbookGNSummary=t.summaryForDirection('GN',sourceWorkbook);
const workbookNGSummary=t.summaryForDirection('NG',sourceWorkbook);
assert.strictEqual(workbookGNSummary.referenceCount,9,'The workbook RIF. group on GN is reproduced by prices at or below the directional mean');
assert.strictEqual(workbookGNSummary.pbCount,1,'GN has one PB area in the provided workbook');
assert.strictEqual(workbookGNSummary.bestSelected[0].station.name,'Flaminia Ovest','GN BEST dynamically selects the cheapest station in the current workbook prices');
assert.strictEqual(workbookNGSummary.referenceCount,10,'The workbook RIF. group on NG is reproduced by prices at or below the directional mean');
assert.strictEqual(workbookNGSummary.pbCount,3,'NG has three PB areas in the provided workbook');
assert.strictEqual(workbookNGSummary.bestSelected[0].station.name,'Flaminia Est','NG BEST dynamically selects the cheapest station in the current workbook prices');
assert(Math.abs(workbookGNSummary.mean50-workbookGNSummary.mean*50)<1e-10,'Workbook summary comparison uses 50 L');
// BEST must recalculate after changing the total price data, including PB entries.
const priorBestGN=sourceWorkbook.st[1].gpl;
sourceWorkbook.st[1].gpl=.700; // PB becomes the new lowest-priced area.
const changedBestGN=t.summaryForDirection('GN',sourceWorkbook);
assert.strictEqual(changedBestGN.bestSelected.length,1);
assert.strictEqual(changedBestGN.bestSelected[0].station.name,'Magra Ovest (PB)','A PB pump may become BEST when its current price is lowest');
sourceWorkbook.st[1].gpl=priorBestGN;
sourceWorkbook.st.push({id:999,dir:'GN',name:'Seconda pompa allo stesso prezzo',ramo:'A1',km:520,d:460,gpl:.790,sourceTag:'Autostrade'});
const tiedBest=t.summaryForDirection('GN',sourceWorkbook);
assert.strictEqual(tiedBest.bestSelected.length,2,'All pumps tied at the lowest price are marked BEST');
assert(tiedBest.rows.filter(x=>x.best).every(x=>Math.abs(x.price-tiedBest.minPrice)<.0005),'BEST badges are restricted to the current minimum price');

const observed={gpl:.899,priceOwner:'imported',src:'Autostrade.it',priceHistory:[]};
t.recordPriceObservation(observed,.899,1000,'Autostrade.it','imported');
t.recordPriceObservation(observed,.879,2000,'Autostrade.it','imported');
const trend=t.stationPriceTrend(observed);
assert(trend&&Math.abs(trend.delta-(-.020))<1e-10,'Price trend compares successive imported observations');
const userPriceTrend={priceOwner:'user',priceHistory:[
 {price:.950,ts:1000,owner:'user',source:'prezzo pagato da te'},
 {price:.800,ts:1500,owner:'imported',source:'Autostrade.it'},
 {price:.930,ts:2000,owner:'user',source:'prezzo pagato da te'}
]};
const userTrend=t.stationPriceTrend(userPriceTrend);
assert(userTrend&&userTrend.owner==='user'&&Math.abs(userTrend.delta+0.020)<1e-10,'User-paid trend compares only user-entered/user-paid observations');
const noMixedTrend={priceOwner:'user',priceHistory:[
 {price:.950,ts:1000,owner:'user',source:'prezzo pagato da te'},
 {price:.800,ts:1500,owner:'imported',source:'Autostrade.it'},
 {price:.780,ts:2000,owner:'imported',source:'Autostrade.it'}
]};
assert.strictEqual(t.stationPriceTrend(noMixedTrend),null,'Never mix imported list prices with a user-confirmed current price to invent a trend');
const batchStations=[1,2,3,4].map((id,i)=>({id,priceHistory:[
 {price:.90+i*.01,ts:1000,owner:'imported',source:'Autostrade.it'},
 {price:.88+i*.01,ts:2000,owner:'imported',source:'Autostrade.it'}
]}));
const routeMeanTrend=t.directionalImportedMeanTrend(batchStations);
assert(routeMeanTrend&&Math.abs(routeMeanTrend.delta+0.020)<1e-10,'Directional mean trend compares sufficiently complete imported price rounds');
const incompleteBatches=[{id:1,priceHistory:[{price:.90,ts:1000,owner:'imported',source:'Autostrade.it'},{price:.88,ts:2000,owner:'imported',source:'Autostrade.it'}]}];
assert.strictEqual(t.directionalImportedMeanTrend(incompleteBatches),null,'An isolated price correction must not be presented as a route-wide average trend');
assert.strictEqual(t.cloudHasNestedArray({priceHistory:observed.priceHistory}),false,'Price history is Firestore-safe: array of objects, no nested arrays');
const firestoreDocs=t.cloudSplitState({vehicle:'dacia-sandero-stepway-extreme-my25-eco-g-120',set:t.DEF,
 trip:{dir:'GN',pos:0,g:390,b:200,m:.2,lastPlan:{stops:[[1,2],[3,4]]}},
 st:[{id:1,dir:'GN',name:'Flaminia Ovest',ramo:'A1',km:509.1,d:449,gpl:.79,ts:2000,src:'Autostrade.it',bestStop:true,sourceTag:'Autostrade',priceOwner:'imported',priceHistory:observed.priceHistory,ev:[[7,0,22,0,'2026-12-10','2026-12-10']]}],
 ign:[],log:[],rd:[],trips:[],learn:{samples:{GPL:[],Benzina:[]},dashboardSamples:[],comparisons:[],distanceChecks:[]}});
assert(Object.values(firestoreDocs).every(doc=>!t.cloudHasNestedArray(doc)),'All cloud documents, including nested route plan and area price history, must be Firestore-safe');
assert.strictEqual(firestoreDocs.areas.st[0].bestStop,undefined,'Legacy fixed BEST marker is not uploaded to Firestore');
const unpackedAreas=t.cloudJoinDocs(firestoreDocs).st;
assert(Array.isArray(unpackedAreas[0].priceHistory)&&unpackedAreas[0].priceHistory.length===2,'Price history must survive Firestore pack/unpack');
const unpackedStation=t.cloudUnpackStation(t.cloudFirestoreUnpack(firestoreDocs.areas.st[0]));
assert.strictEqual(JSON.stringify(unpackedStation.ev[0]),JSON.stringify([7,0,22,0,'2026-12-10','2026-12-10']),'Area closures must preserve their tuple form after Firestore serialization');
console.log('ALL TESTS PASSED');
