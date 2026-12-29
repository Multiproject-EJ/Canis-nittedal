'use strict';
(()=>{
const api='https://vdjknbhrmtshlkjcjpzw.supabase.co';
const apikey='sb_publishable_SV1Rwg6AbJK-jIYFRr_6xw_R8h8KzR5';
const $=id=>document.getElementById(id),box=$('box'),rooms=['Rosa rom','Grønt rom'];
const oslo=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Oslo',year:'numeric',month:'2-digit',day:'2-digit'});
const today=()=>new Date(oslo.format(new Date())+'T12:00:00Z');
const key=d=>d.toISOString().slice(0,10),shift=(d,n)=>new Date(+d+n*86400000);
const label=d=>d.toLocaleDateString('nb-NO',{dateStyle:'full',timeZone:'UTC'});
const time=h=>String(h).padStart(2,'0')+':00';
let date=today(),token='',seq=0,timer,ready=false,events=[],saving=false;
async function request(path,method='GET',payload,auth=token){
 const headers={apikey,'Content-Type':'application/json'};
 if(auth)headers.Authorization='Bearer '+auth;
 if(method!=='GET'&&path.startsWith('/rest'))headers.Prefer='return=representation';
 const r=await fetch(api+path,{method,headers,body:JSON.stringify(payload),cache:'no-store',signal:AbortSignal.timeout(15000)});
 const data=await r.json().catch(()=>null);
 if(!r.ok)throw Object.assign(new Error('Request failed'),{status:r.status,code:data?.code});
 return data;
}
function node(tag,text,cls=''){
 const n=document.createElement(tag);n.textContent=text;n.className=cls;return n;
}
const changePassword=node('button','Endre passord');
changePassword.hidden=true;
$('login').before(changePassword);
changePassword.onclick=()=>{
 if(!token)return;
 modal('Endre kalenderpassord','<form id="change"><label>Nytt passord<input type="password" autocomplete="new-password" required minlength="8" id="newpass"></label><label>Gjenta passord<input type="password" autocomplete="new-password" required minlength="8" id="repeatpass"></label><button class="go">Lagre nytt passord</button></form>');
 $('change').onsubmit=async ev=>{
  ev.preventDefault();
  if(!token||saving)return;
  if($('newpass').value!==$('repeatpass').value){$('warn').textContent='Passordene er ikke like.';return}
  saving=true;
  try{
   const updated=await request('/auth/v1/user','PUT',{password:$('newpass').value});
   if(!updated?.id)throw Error();
   $('inner').innerHTML='<h2>Passordet er endret</h2><p>Bruk det nye kalenderpassordet neste gang du logger inn.</p>';
  }catch(err){$('warn').textContent=err.status===422?'Passordet ble ikke godkjent. Velg et annet passord.':'Kunne ikke endre passordet. Logg inn på nytt og prøv igjen.'}
  finally{saving=false}
 };
};
function paint(){
 $('month').textContent=date.toLocaleDateString('nb-NO',{month:'long',year:'numeric',timeZone:'UTC'});
 changePassword.hidden=!token;
 $('login').textContent=token?'Logg ut':'Logg inn';
 $('guide').textContent=token?'Velg en tid for å reservere, eller trykk på en aktivitet for å endre den.':'Kalenderen viser registrerte reservasjoner. Velg en tid og spør om leie. Trude må bekrefte at rommet er ledig.';
 const days=$('days');days.replaceChildren();
 for(let i=0;i<7;i++){
  const d=shift(date,i-(date.getUTCDay()+6)%7),on=key(d)===key(date);
  const b=node('button',['Man','Tir','Ons','Tor','Fre','Lør','Søn'][i],on?'on':'');
  b.append(node('b',d.getUTCDate()));b.setAttribute('aria-pressed',on);b.setAttribute('aria-label',label(d));b.onclick=()=>go(d);days.append(b);
 }
 const grid=$('slots');grid.replaceChildren();
 if(!ready)return;
 grid.append(node('span',''),node('strong',rooms[0],'rosa'),node('strong',rooms[1],'gronn'));
 const past=key(date)<key(today()),hour=Number(new Intl.DateTimeFormat('nb-NO',{hour:'2-digit',hourCycle:'h23',timeZone:'Europe/Oslo'}).format(new Date()));
 for(let h=8;h<22;h++){
  grid.append(node('span',time(h)));
  for(let room=0;room<2;room++){
   const e=events.find(x=>x.room===room&&h>=x.begins&&h<x.ends);
   if(e&&e.begins!==h)continue;
   const closed=past||key(date)===key(today())&&h<hour;
   const active=!!token||(!e&&!closed);
   const title=e?(token?e.activity+' · '+e.host:'Opptatt')+' '+h+'–'+e.ends:token?'+ Reserver':closed?'—':'Ledig';
   const b=node(active?'button':'strong',title,e?(room?'gronn':'rosa'):'free');
   b.style.gridColumn=room+2;b.style.gridRow=(h-6)+' / span '+(e?e.ends-e.begins:1);
   b.setAttribute('aria-label',rooms[room]+' kl. '+time(h)+' '+title);
   if(active)b.onclick=()=>edit(room,h,e);grid.append(b);
  }
 }
}
async function refresh(quiet=false){
 const id=++seq;
 if(!quiet){ready=false;paint();$('status').textContent='Henter tider …'}
 try{
  const rows=await request('/rest/v1/'+(token?'reservations':'availability')+'?day=eq.'+key(date)+'&select=*');
  if(id!==seq)return;
  if(!Array.isArray(rows))throw Error();
  events=rows;ready=true;$('status').textContent=label(date)+' · norsk tid';paint();
 }catch(err){
  if(id!==seq)return;
  if(token&&err.status===401){logout();return}
  ready=false;paint();$('status').textContent='Kunne ikke hente tider. Velg dagen på nytt eller kontakt Trude.';
 }
}
function go(d){date=d;refresh()}
$('prev').onclick=()=>go(shift(date,-7));$('next').onclick=()=>go(shift(date,7));$('today').onclick=()=>go(today());
function logout(){
 const old=token;token='';clearTimeout(timer);box.close();refresh();
 if(old)request('/auth/v1/logout?scope=local','POST',undefined,old).catch(()=>{});
}
function modal(title,body){
 $('inner').innerHTML='<h2>'+title+'</h2>'+body+'<p id="warn" role="alert"></p>';
 box.showModal()
}
$('closeBox').onclick=()=>{if(!saving)box.close()};
box.oncancel=e=>{if(saving)e.preventDefault()};
box.onclose=()=>{$('inner').replaceChildren()};
$('login').onclick=()=>{
 if(token)return logout();
 modal('Logg inn','<form id="signin"><label>E-post<input type="email" id="email" required autocomplete="username"></label><label>Kalenderpassord<input type="password" id="pass" required autocomplete="current-password"></label><button class="go">Logg inn</button></form>');
 $('signin').onsubmit=async ev=>{
  ev.preventDefault();if(saving)return;saving=true;$('warn').textContent='Logger inn …';
  try{
   const session=await request('/auth/v1/token?grant_type=password','POST',{email:$('email').value.trim(),password:$('pass').value});
   $('pass').value='';
   if(!session?.access_token)throw Error();
   const admins=await request('/rest/v1/calendar_admins?select=id','GET',undefined,session.access_token);
   if(!admins?.length)throw Error();
   token=session.access_token;timer=setTimeout(logout,Math.max(1,session.expires_in-30)*1000);
   box.close();refresh()
  }catch(err){$('warn').textContent=err.status===400?'Sjekk e-post og kalenderpassord.':'Kunne ikke logge inn. Prøv igjen senere.'}
  finally{saving=false}
 }
};
function edit(room,h,e){
 const admin=!!token;
 modal(admin?'Reservasjon':'Forespør leie','<p>'+rooms[room]+' · '+label(date)+'</p><form id="booking"><div class="hours"><label>Fra kl.<input required type="number" id="begins" min="'+(admin?8:h)+'" max="21"></label><label>Til kl.<input required type="number" id="ends" min="9" max="22"></label></div>'+
 (admin?'<label>Ansvarlig<select id="host"><option>Trude</option><option>Lena</option><option>Birthe</option><option>Marianne</option></select></label><label>Aktivitet<input id="activity" required maxlength="45"></label>'+(e?'':'<label>Antall uker, inkludert denne<input type="number" id="weeks" required min="1" max="52" value="1"></label>')+'<button class="go">Lagre reservasjon</button>':'<p id="price"></p><div class="request-links"><a class="go" id="sms">Send SMS</a><a class="go" id="mail">Send e-post</a></div><a class="call-trude" href="tel:+4790644408">Ring Trude · 906 44 408</a><p>Vent på bekreftelse fra Trude før du møter opp.</p>')+'</form>'+(e?'<button id="remove">Slett denne reservasjonen</button>':''));
 $('begins').value=h;$('ends').value=e?.ends??h+1;
 const overlaps=(a,b)=>events.some(x=>x!==e&&x.room===room&&x.begins<b&&a<x.ends);
 function validate(){
  const a=+$('begins').value,b=+$('ends').value;
  const ok=$('booking').checkValidity()&&a<b&&!overlaps(a,b);
  $('warn').textContent=ok?'':'Sjekk tidsrommet og at rommet er ledig.';
  if(!admin){
   $('price').textContent=ok?(b-a)*150+' kr per ekvipasje':'';
   if(ok){
    const message='Hei Trude! Kan jeg leie '+rooms[room].toLowerCase()+' '+label(date)+' kl. '+time(a)+'–'+time(b)+'?';
    const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    $('sms').href='sms:+4790644408'+(ios?'&':'?')+'body='+encodeURIComponent(message);
    $('mail').href='mailto:trude@canis.no?subject=Romleie&body='+encodeURIComponent(message+'\n\nNavn og telefon: ');
   }else{
    $('sms').removeAttribute('href');
    $('mail').removeAttribute('href');
   }
  }
  return ok
 }
 if(!admin){$('booking').onsubmit=ev=>ev.preventDefault();$('booking').oninput=validate;validate();return}
 $('activity').value=e?.activity||'';$('host').value=e?.host||'Trude';
 async function write(remove){
  if(saving||!token)return;
  if(!remove&&(!validate()||!$('activity').value.trim()))return;
  const row={day:key(date),room,begins:+$('begins').value,ends:+$('ends').value,activity:$('activity').value.trim(),host:$('host').value};
  const path='/rest/v1/reservations'+(e?'?id=eq.'+e.id+'&version=eq.'+e.version:'');
  saving=true;$('warn').textContent='Oppdaterer …';
  try{
   const payload=e?{...row,version:crypto.randomUUID()}:Array.from({length:+$('weeks').value},(_,i)=>({...row,day:key(shift(date,i*7))}));
   const saved=await request(path,remove?'DELETE':e?'PATCH':'POST',remove?undefined:payload);
   if(!saved?.length)throw Error();
   box.close();refresh()
  }catch(err){
   $('warn').textContent=err.code==='23P01'?'Rommet er opptatt på minst én av datoene. Ingen endringer lagret.':'Kunne ikke bekrefte endringen. Lukk og sjekk kalenderen på nytt.';
   refresh()
  }finally{saving=false}
 }
 $('booking').onsubmit=ev=>{ev.preventDefault();write(false)};
 if(e)$('remove').onclick=()=>{$('remove').textContent='Bekreft sletting';$('remove').onclick=()=>write(true)}
}
refresh();
if(location.hash==='#admin'){history.replaceState(null,'','#kalender');$('kalender').scrollIntoView();$('login').click()}
setInterval(()=>{if(!document.hidden&&!box.open)refresh(true)},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!box.open)refresh()});
})();