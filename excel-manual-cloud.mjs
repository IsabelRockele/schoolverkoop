import {auth,db} from './firebase-config.js';
import {onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js';
import {doc,getDocFromServer,runTransaction} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';
import {orderSignature} from './excel-manual.mjs';
const ready=new Promise(resolve=>{const stop=onAuthStateChanged(auth,()=>{stop();resolve();});});
function ref(year){if(!/^20\d\d$/.test(String(year)))throw Error('Ongeldig jaar.');return doc(db,'instellingen',`excel_handmatig_${year}`);}
export async function loadManual(year){await ready;if(!auth.currentUser)throw Error('Meld je aan om ook de handmatige bestellingen op te halen.');const snap=await getDocFromServer(ref(year));return snap.exists()?snap.data().orders||[]:[];}
export async function saveManual(year,order){
  await ready;if(!auth.currentUser)throw Error('Meld je aan om de bestelling te bewaren.');
  return runTransaction(db,async tx=>{
    const target=ref(year),snap=await tx.get(target),orders=snap.exists()?snap.data().orders||[]:[];
    if(orders.some(o=>o.id===order.id))return orders;
    if(orders.some(o=>o.active!==false&&orderSignature(o)===orderSignature(order)))throw Error('Deze handmatige bestelling bestaat al.');
    if(orders.length>=500)throw Error('Maximum van 500 handmatige bestellingen bereikt.');
    const next=[...orders,order];tx.set(target,{orders:next,updatedAt:new Date().toISOString()});return next;
  });
}
export async function setManualActive(year,id,active){
  await ready;if(!auth.currentUser)throw Error('Meld je aan om de bestelling aan te passen.');
  return runTransaction(db,async tx=>{const target=ref(year),snap=await tx.get(target),orders=snap.exists()?snap.data().orders||[]:[];if(!orders.some(o=>o.id===id))throw Error('Bestelling niet gevonden.');const next=orders.map(o=>o.id===id?{...o,active}:o);tx.set(target,{orders:next,updatedAt:new Date().toISOString()});return next;});
}
