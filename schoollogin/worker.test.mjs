import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
import {generateKeyPairSync,verify} from 'node:crypto';
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const rollen=['beheerder','secretariaat','zorgcoordinator'];
const profielen=rollen.map((rol,i)=>({school:'school'+i,verkoop:'verkoop'+i,rol}));
const env={SCHOOL_API_KEY:'demo',PROFIELEN:JSON.stringify(profielen),
 VERKOOP_SERVICEACCOUNT:'test@schoolverkoop-3d82d.iam.gserviceaccount.com',
 VERKOOP_SLEUTEL:privateKey.export({type:'pkcs8',format:'pem'})};
async function proef(i,{claims={},pas={},status=200,lookup=200,origin='https://isabelrockele.github.io',disabled=false}={}){
 const uid='school'+i,email='test'+i+'@example.invalid',nu=Math.floor(Date.now()/1000);
 const t={sub:uid,email,email_verified:true,auth_time:nu-60,exp:nu+3600,aud:'huiswerkapp-a311e',
  iss:'https://securetoken.google.com/huiswerkapp-a311e',
  firebase:{sign_in_provider:'password',sign_in_second_factor:'totp'},...claims};
 const id='demo.'+Buffer.from(JSON.stringify(t)).toString('base64url')+'.demo';
 const real=globalThis.fetch;
 globalThis.fetch=async (url,options)=>{
   assert.equal(options.redirect,'manual');
   if(url.includes('accounts:lookup')){
     assert.equal(JSON.parse(options.body).idToken,id);
     return Response.json({users:[{email,emailVerified:true,localId:uid,disabled}]},{status:lookup});
   }
   assert.equal(options.headers.Authorization,'Bearer '+id);
   if(url.includes('/schoolbeheer/controle/'))return Response.json({},{status});
   assert(url.includes('/schooltoegang/'));
   return Response.json({fields:{uid:{stringValue:uid},rol:{stringValue:rollen[i]||'beheerder'},actief:{booleanValue:true},...pas}});
 };
 try{return await worker.fetch(new Request('https://demo.invalid/aanmelden',{method:'POST',
  headers:{origin,Authorization:'Bearer '+id},body:JSON.stringify({uid:'andere'})}),env)}
 finally{globalThis.fetch=real}
}
for(const [i,rol] of rollen.entries())test(rol+' krijgt uitsluitend de eigen verkoopidentiteit',async()=>{
 const r=await proef(i);assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');
 const {token,uid,tot}=await r.json();assert.equal(uid,profielen[i].verkoop);
 const [a,b,c]=token.split('.');
 assert(verify('RSA-SHA256',Buffer.from(a+'.'+b),publicKey,Buffer.from(c,'base64url')));
 const inhoud=JSON.parse(Buffer.from(b,'base64url'));
 assert.equal(inhoud.uid,uid);assert.equal(inhoud.claims.verkoopTot,tot);
 assert(tot<=Date.now()+600000&&tot>Date.now());
});
test('Enkel aangeduide personen met een actuele schoolaanmelding',async()=>{
 assert.equal((await proef(3)).status,403);
 for(const opties of [{lookup:302},{status:307},{claims:{email_verified:false}},{claims:{exp:1}},{claims:{firebase:{sign_in_provider:'password'}}},
   {pas:{rol:{stringValue:'directie'}}},{pas:{actief:{booleanValue:false}}},{pas:{tot:{timestampValue:'2020-01-01T00:00:00Z'}}},
   {disabled:true},{lookup:400},{status:403},{origin:'https://voorbeeld.invalid'}]){
    assert.equal((await proef(0,opties)).status,403);
 }
 assert.equal((await proef(0,{status:503})).status,503);
});
