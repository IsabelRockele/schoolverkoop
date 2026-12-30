// Start een lege Firestore-emulator op 127.0.0.1:18453 voor demo-verkoop.
// Met firebase en @firebase/rules-unit-testing beschikbaar: node beheer-regels.test.cjs
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {initializeTestEnvironment,assertFails}=require('@firebase/rules-unit-testing');
const {getDocFromServer:get,getDocs,collection,doc,setDoc,deleteDoc,updateDoc,addDoc,serverTimestamp,setLogLevel}=require('firebase/firestore');
const root=__dirname;
const rules=fs.readFileSync(path.join(root,'firestore.rules'),'utf8');
const ids=[...rules.split('request.auth.uid in [')[1].split(']')[0].matchAll(/'([^']+)'/g)].map(m=>m[1]);
assert.equal(new Set(ids).size,3);
setLogLevel('silent');
(async()=>{
const env=await initializeTestEnvironment({projectId:'demo-verkoop',firestore:{host:'127.0.0.1',port:18453,rules}});
try{
const user=(id,provider='custom',tot=Date.now()+540000)=>env.authenticatedContext(id,{
  firebase:{sign_in_provider:provider},verkoopTot:tot
}).firestore();
for(const id of ids){
 for(const db of [user(id,'password'),user(id,'custom',0),user(id,'custom',Date.now()+900000)]){
  await assertFails(get(doc(db,'beheercontrole/status')));
  await assertFails(get(doc(db,'instellingen/excel_laatste_bestellingen')));
 }
}
const bestaand=['instellingen/excel_laatste_bestellingen','instellingen/excel_laatste_bestellingen_deel','instellingen/excel_handmatig_2026','instellingen/kerstverkoop_2026','bestellingen_test/bestaand'];
await env.withSecurityRulesDisabled(async context=>{
 const db=context.firestore();
 for(const path of bestaand)await setDoc(doc(db,path),{waarde:'reeds ingevuld '+path});
});
for(const id of ids){
 const db=user(id);
 await get(doc(db,'beheercontrole/status'));
 for(const path of bestaand)assert.deepEqual((await get(doc(db,path))).data(),{waarde:'reeds ingevuld '+path});
}
console.log('Bestaande gedeelde instellingen, Excel en bestelling behouden. Oude login en verlopen toegang geweigerd.');
const ouder=env.unauthenticatedContext().firestore();
const order={actieId:'kerstverkoop_2026',leerling:'Fictieve leerling',klas:'2A',naamKoper:'Proef',emailKoper:'test@example.invalid',producten:[{naam:'Kerstrozen',aantal:1,prijs:5}],sponsorBedrag:0,totaal:5,status:'test',aangemaaktOp:serverTimestamp()};
const pub='publieke_instellingen/kerstverkoop_2026';
// Alleen het vaste lokale demoproject in de emulator wordt gewist.
await env.clearFirestore();
for(const id of ids){
 const db=user(id);
 await get(doc(db,'beheercontrole/status'));
 for(const p of ['producten/test',pub,'instellingen/excel_handmatig_2026','instellingen/prijzen','instellingen/werkmap']){
 const ref=doc(db,p);
 await setDoc(ref,{proef:1});await updateDoc(ref,{proef:2});assert.equal((await get(ref)).data().proef,2);
 if(!p.startsWith('instellingen/'))assert.equal((await get(doc(ouder,p))).data().proef,2);
 await deleteDoc(ref);
 }
 const placed=await addDoc(collection(ouder,'bestellingen_test'),order);
 const ref=doc(db,placed.path);
 assert.equal((await get(ref)).data().klas,'2A');
 await updateDoc(ref,{status:'verwerkt'});assert.equal((await getDocs(collection(db,'bestellingen_test'))).size,1);
 for(const other of [ouder,user('geen-beheerder')]){
 for(const p of ['beheercontrole/status','instellingen/werkmap',placed.path,'_test/order'])await assertFails(get(doc(other,p)));
 for(const p of [pub,'producten/test','instellingen/werkmap',placed.path]){await assertFails(setDoc(doc(other,p),{proef:3}));await assertFails(deleteDoc(doc(other,p)))}
 await assertFails(getDocs(collection(other,'bestellingen_test')));
 }
 await deleteDoc(ref);
 console.log('Beheerder',ids.indexOf(id)+1,'beheer en afscherming OK');
}
const db=user(ids[0]);
await setDoc(doc(db,pub),{eindOp:new Date(0)});await assertFails(addDoc(collection(ouder,'bestellingen_test'),order));
await deleteDoc(doc(db,pub));await assertFails(addDoc(collection(ouder,'bestellingen_test'),{...order,totaal:0}));
console.log('Ouder, verkoopperiode en validatie OK');
}finally{await env.cleanup()}
})().catch(e=>{console.error(e.message.slice(0,320));process.exitCode=1});
