// Aparte dienst voor Schoolverkoop. Geen verkoopgegevens of leerlinggegevens.
const oorsprong = 'https://isabelrockele.github.io';
const project = 'huiswerkapp-a311e';
const rollen = ['beheerder', 'secretariaat', 'zorgcoordinator'];
const enc = new TextEncoder();
const base64 = data => btoa(String.fromCharCode(...new Uint8Array(data)))
  .replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const deel = obj => base64(enc.encode(JSON.stringify(obj)));
function vereist(ok) { if (!ok) throw new Error('geweigerd'); }
async function lees(url, opties) {
  const r = await fetch(url,{...opties,redirect:'manual',signal:AbortSignal.timeout(8000)});
  if (r.status === 429 || r.status >= 500) throw new Error('verbinding');
  vereist(r.ok);
  return r.json();
}

export async function bevestig(idToken, env, nu) {
  const profielen = JSON.parse(env.PROFIELEN);
  vereist(profielen.length === 3 && rollen.every(rol=>profielen.some(p=>p.rol===rol))
    && new Set(profielen.map(p=>p.school)).size===3
    && new Set(profielen.map(p=>p.verkoop)).size===3);
  // Google valideert het schoolbewijs vóór gebruik van de bijbehorende claims.
  const account = await lees('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(env.SCHOOL_API_KEY), {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({idToken})
  });
  const u = account.users?.[0];
  vereist(u?.localId && u.emailVerified && !u.disabled);
  const claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(
    atob(idToken.split('.')[1].replaceAll('-','+').replaceAll('_','/')), c=>c.charCodeAt(0))));
  vereist(claims.aud===project && claims.iss==='https://securetoken.google.com/'+project &&
    claims.sub===u.localId && claims.email===u.email && claims.email_verified===true &&
    claims.firebase?.sign_in_provider==='password' && claims.exp*1000>nu &&
    Number.isSafeInteger(claims.auth_time) && claims.auth_time>=Number(u.validSince||0));
  const profiel = profielen.find(p=>p.school===u.localId);
  vereist(profiel && profiel.verkoop);
  // De schoolregels controleren ook de tweede stap, tijdelijk herstel en afmelding.
  const basis = 'https://firestore.googleapis.com/v1/projects/'+project+'/databases/(default)/documents/';
  const headers = {Authorization:'Bearer '+idToken};
  const [pas] = await Promise.all([
    lees(basis+'schooltoegang/'+encodeURIComponent(u.email.toLowerCase())+
      '?mask.fieldPaths=uid&mask.fieldPaths=actief&mask.fieldPaths=rol&mask.fieldPaths=tot&mask.fieldPaths=los',{headers}),
    lees(basis+'schoolbeheer/controle/instellingen?pageSize=1&mask.fieldPaths=controle',{headers})
  ]);
  const p = pas.fields;
  vereist(p.uid?.stringValue===u.localId && p.actief?.booleanValue===true &&
    p.rol?.stringValue===profiel.rol && !p.los?.booleanValue);
  let tot = Math.min(nu+600000, claims.exp*1000);
  if (p.tot && !('nullValue' in p.tot)) tot=Math.min(tot,Date.parse(p.tot.timestampValue));
  if (claims.firebase.sign_in_second_factor!=='totp') {
    const vanaf=claims.schoolHerstelVanaf;
    vereist(Number.isSafeInteger(vanaf) && vanaf>0 && vanaf<=claims.auth_time && vanaf*1000<=nu);
    tot=Math.min(tot,(vanaf+3600)*1000);
  }
  vereist(tot>nu+5000);
  return {uid:profiel.verkoop,tot};
}

async function maakBewijs(env,{uid,tot}) {
  const iss=env.VERKOOP_SERVICEACCOUNT;
  vereist(/^[a-z0-9-]+@schoolverkoop-3d82d\.iam\.gserviceaccount\.com$/.test(iss));
  const iat=Math.floor(Date.now()/1000);
  const inhoud={iss,sub:iss,aud:'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
    iat,exp:Math.min(iat+60,Math.floor(tot/1000)),uid,claims:{verkoopTot:tot}};
  const tekst=deel({alg:'RS256',typ:'JWT'})+'.'+deel(inhoud);
  const bytes=Uint8Array.from(atob(env.VERKOOP_SLEUTEL.replace(/-----[^-]+-----|\s/g,'')), c=>c.charCodeAt(0));
  const sleutel=await crypto.subtle.importKey('pkcs8',bytes,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
  return tekst+'.'+base64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',sleutel,enc.encode(tekst)));
}

export default {
  async fetch(req,env) {
    const headers={'Cache-Control':'no-store','Access-Control-Allow-Origin':oorsprong,
      'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Authorization','Vary':'Origin'};
    const antwoord=(status,data={})=>Response.json(data,{headers,status});
    if(req.headers.get('Origin')!==oorsprong || new URL(req.url).pathname!=='/aanmelden')return antwoord(403);
    if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
    if(req.method!=='POST')return antwoord(405);
    try {
      const match=/^Bearer ([\w.-]{1,8192})$/.exec(req.headers.get('Authorization')||'');
      vereist(match);
      const sessie=await bevestig(match[1],env,Date.now());
      return antwoord(200,{...sessie,token:await maakBewijs(env,sessie)});
    } catch(e) { return antwoord(e.message==='geweigerd'?403:503); }
  }
};
