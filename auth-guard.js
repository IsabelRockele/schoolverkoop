import { signInWithCustomToken, signOut } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js';
import { doc, getDocFromServer } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';
import { auth, db } from './firebase-config.js';
const sleutel='verkoopTab';
const root=document.documentElement;
const blokkeer=()=>root.classList.add('auth-controleren');
const toon=()=>root.classList.remove('auth-controleren');

export async function requireAdmin() {
  blokkeer();
  const match=location.hash.match(/^#verkoop\.([0-9a-f-]{36})$/);
  if(match){
    history.replaceState(null,'',location.pathname+location.search);
    sessionStorage.setItem(sleutel,match[1]);
  }
  const id=sessionStorage.getItem(sleutel);
  const kanaal=id ? new BroadcastChannel('verkoop-'+id) : null;
  let klaar=false, bezig=false, gestopt=false, timer, grens, verkoopUid;
  function stop(reden) {
    if(gestopt)return;
    gestopt=true;
    kanaal?.postMessage({stop:true});
    kanaal?.close();
    sessionStorage.removeItem(sleutel);
    clearTimeout(timer);
    blokkeer();
    location.replace('login.html?melding='+reden);
  }
  if(!kanaal){
    stop('school');
    return new Promise(()=>{});
  }
  kanaal.onmessage=({data})=>{if(data?.stop)stop('school')};
  function vraagBewijs(){
    return new Promise((resolve,reject)=>{
      const vraag=crypto.randomUUID();
      const ontvang=({data})=>{
        if(data?.vraag!==vraag&&!data?.stop)return;
        ruimOp();
        resolve(data);
      };
      const stuur=()=>{if(!gestopt)kanaal.postMessage({vraag})};
      const opnieuw=setInterval(stuur,3000);
      const einde=setTimeout(()=>{ruimOp();reject(Error('Geen verbinding'))},25000);
      function ruimOp(){
        kanaal.removeEventListener('message',ontvang);
        clearInterval(opnieuw);
        clearTimeout(einde);
      }
      kanaal.addEventListener('message',ontvang);
      stuur();
    });
  }
  async function vernieuw() {
    if(gestopt || bezig)return;
    bezig=true;
    clearTimeout(timer);
    try {
      const {token,uid,tot,email,fout}=await vraagBewijs();
      if(fout==='verbinding')throw Error();
      if(fout)return stop(fout);
      if(gestopt)return;
      if(!uid || (verkoopUid && verkoopUid!==uid))return stop('geweigerd');
      const aanmelding=await signInWithCustomToken(auth,token);
      if(aanmelding.user.uid!==uid)return stop('geweigerd');
      await getDocFromServer(doc(db,'beheercontrole','status'));
      if(gestopt)return;
      if(!Number.isSafeInteger(tot)||tot<=Date.now())throw Error();
      verkoopUid=uid;
      grens=tot;
      timer=setTimeout(vernieuw,Math.max(1000,tot-Date.now()-120000));
      if(!klaar){
        klaar=true;
        const balk=document.createElement('div');
        balk.className='beheerbalk';
        const tekst=document.createElement('span');
        tekst.textContent='Via Schooltools aangemeld als '+email;
        const knop=document.createElement('button');
        knop.type='button';
        knop.textContent='Afmelden bij Schoolverkoop';
        knop.className='beheer-afmelden';
        knop.onclick=async()=>{
          blokkeer();
          clearTimeout(timer);
          try { await signOut(auth); }
          finally { stop('afgemeld'); }
        };
        balk.append(tekst,knop);
        document.body.prepend(balk);
      }
      document.getElementById('verkoop-pauze')?.remove();
      toon();
    } catch(e) {
      if(gestopt)return;
      if(e.code==='permission-denied')return stop('geweigerd');
      if(!klaar)return stop('verbinding');
      // Bij een tijdelijke storing blijft de niet-opgeslagen invoer in dit tabblad.
      if(Date.now()>=grens)pauze();
      timer=setTimeout(vernieuw,15000);
    } finally { bezig=false; }
  }
  function pauze(){
    blokkeer();
    if(document.getElementById('verkoop-pauze'))return;
    const melding=document.createElement('p');
    melding.id='verkoop-pauze';
    melding.style.visibility='visible';
    melding.textContent='Open Schooltools opnieuw in het oorspronkelijke tabblad. Laat deze pagina open om je invoer te behouden.';
    document.body.prepend(melding);
  }
  await vernieuw();
  if(!klaar || gestopt)return new Promise(()=>{});
  const hervat=()=>{
    if(gestopt)return;
    if(Date.now()>=grens)pauze();
    if(Date.now()>=grens-120000)vernieuw();
  };
  window.addEventListener('pagehide',blokkeer);
  window.addEventListener('pageshow',e=>{if(e.persisted){if(sessionStorage.getItem(sleutel)!==id)location.replace('login.html');else vernieuw()}});
  window.addEventListener('online',vernieuw);
  document.addEventListener('visibilitychange',hervat);
  setInterval(hervat,10000);
  return auth.currentUser;
}
