/* Routes, deelnemer en dashboard */
const VIEWS=['start','deelnemer','dashboard','tv'];
const SITE=self.TOUR_SITE||'',LINKS=self.TOUR_LINKS||{};
const view=()=>{if(SITE)return SITE;const v=SERVER?location.pathname.slice(1):location.hash.slice(1);return VIEWS.includes(v)?v:'start'};
function go(v){if(SERVER)location.href=v==='start'?'/':'/'+v;else location.hash=v}
let tt=0;function toast(m){$('#toast').textContent=m;clearTimeout(tt);tt=setTimeout(()=>$('#toast').textContent='',4500)}
const tryit=async(f,ok)=>{try{const r=await f();if(ok)toast(ok);return r??true}catch(e){toast(e.message||'Er ging iets mis.');return null}};
const dt=t=>new Date(t).toLocaleString('nl-BE',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const NAMES={geel:'Gele trui',groen:'Groene trui',bol:'Bolletjestrui',wit:'Schachtentrui'};
const STAT={bezig:['Wordt verwerkt','l'],review:['Bij de jury','y'],ok:['Goedgekeurd','g'],no:['Afgekeurd','r']};
let st=Store.state,route='';
function nav(){const v=view();if(v===route)return;if(route==='tv')TV.stop();route=v;VIEWS.forEach(x=>$('#'+x).classList.toggle('on',x===v));if(v==='start'&&!$('#start .bg').firstChild)$('#start .bg').innerHTML=`<svg viewBox="0 0 1920 1000" preserveAspectRatio="xMidYMax slice">${mountain()}</svg>`;if(v==='tv')TV.start();draw();scrollTo(0,0)}
addEventListener('hashchange',nav);
if(SERVER)document.querySelectorAll('[data-go]').forEach(a=>a.href='/'+a.dataset.go);
if(SITE){/* losse websites: geen overzicht, wel links vanuit het dashboard */
 $('#ctl [data-s=home]').remove();const h=$('#dashboard .home');for(const[k,n]of[['meedoen','Meedoen'],['tv','Tv-scherm']])if(LINKS[k]){const a=h.cloneNode();a.removeAttribute('data-go');a.href=LINKS[k];a.target='_blank';a.rel='noopener';a.textContent=n+' ↗';h.before(a)}h.remove()}
function draw(){if(!Store.ready)return;if(route==='deelnemer')dDraw();if(route==='dashboard')bDraw()}
Store.on(s=>{st=s;TV.update(s);draw()});
setInterval(()=>{if(route==='deelnemer')dDraw()},20000);

/* ---------- deelnemer ---------- */
const W={tab:'mee',kind:'',drink:'',file:null,url:'',busy:false,mode:'new',rank:'geel',err:'',sent:false};
const DF=['f-real','f-name','f-team'];
const ranking=(k,sd,me,n)=>`<ul class="rank">${sd[k].slice(0,n).map((r,i)=>`<li class="${me&&r.id===me?'me':''}"><b>${i+1}</b><span><b>${esc(r.name)}</b><small>${esc(r.team||'')}</small></span><span class="v">${k==='groen'?s2(r.v)+' s':r.v}</span></li>`).join('')||'<li><b>–</b><span>Nog niemand. Jij kan de eerste zijn.</span></li>'}</ul>`;
function dDraw(){
 const me=st.me,b=$('#dbody'),err=Store.err?`<p class="err">${esc(Store.err)}</p>`:'';
 $('#dwho').textContent=me?`${me.name}, rugnummer ${me.nr}`:'Van de Vlaamse Economische Kring';
 put($('#dtabs'),[['mee','Meedoen'],['rang','Klassement'],...(me?[['ik','Mijn koers']]:[])].map(t=>`<button data-t="${t[0]}" class="${W.tab===t[0]?'on':''}">${t[1]}</button>`).join(''));
 if(W.tab==='rang'){const sd=T.standings(st);put(b,`<div class="pad"><div class="seg">${Object.keys(NAMES).map(k=>`<button data-r="${k}" class="${W.rank===k?'on':''}" aria-label="${NAMES[k]}">${jersey(k,48).replace(/j\d+/g,'jr'+k)}</button>`).join('')}</div><h2>${NAMES[W.rank]}</h2><p>${(T.KINDS[W.rank]||T.WIT).q}${st.settings.demo?' <span class="tag l">met voorbeelddata</span>':''}</p>${ranking(W.rank,sd,me?.id,30)}</div>`);return}
 if(!me){
  if(W.mode==='login')return put(b,`<div class="pad"><h2>Terug in koers</h2><form id="lf"><label>Rugnummer<input id="l-nr" inputmode="numeric" required></label>${SERVER?'<label>Pincode<input id="l-pin" type="password" inputmode="numeric" maxlength="4" required></label>':''}<button class="btn">Inloggen</button></form><button class="lk" data-m="new">Nieuwe renner? Schrijf je in</button></div>`);
  put(b,`<div class="pad"><h2>Haal je rugnummer op</h2><p>Vier truien, één berg, en de aankomst is de Yucca. Stuur je filmpjes van cocktails en consumpties door. Je adjes doe je op de adfundummeter, bij iemand van Feest.</p><form id="rf">
  <label>Je echte naam<input id="f-real" maxlength="60" autocomplete="name" required><span class="note" style="font-weight:400">Alleen zichtbaar voor de jury.</span></label><label>Rennersnaam<input id="f-name" maxlength="24" required><span class="note" style="font-weight:400">Komt op de tv. Een bijnaam mag.</span></label><label>Ploeg<input id="f-team" maxlength="30" placeholder="Comité, praesidium, jaar…"></label>
  ${SERVER?'<label>Pincode (4 cijfers)<input id="f-pin" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" required><span class="note" style="font-weight:400">Nodig om op een ander toestel in te loggen.</span></label>':''}
  <label class="ck"><input type="checkbox" id="f-sch">Ik ben schacht. Dan doe je ook mee voor de schachtentrui.</label>
  <label class="ck"><input type="checkbox" id="f-adult" required>Ik ben 18 jaar of ouder.</label>
  <label class="ck"><input type="checkbox" id="f-con" required>Mijn filmpjes mogen bekeken worden door de jury van de VEK. Ze worden na ${+st.settings.keep} dagen gewist. Ik film geen mensen die dat niet willen.</label>
  <button class="btn">Inschrijven</button></form><button class="lk" data-m="login">Al een rugnummer? Log in</button></div>`);
  const dr=Store.ls.g('tdy-draft')||{};DF.forEach(i=>{const e=$('#'+i);if(e&&!e.value&&dr[i])e.value=dr[i]});return}
 const q=T.tonight(st,me.id,Date.now()),set=q.set;
 if(W.tab==='ik'){const sd=T.standings(st),mine=st.subs.filter(s=>s.rider===me.id).sort((a,b)=>b.t-a.t),pos=k=>{const i=sd[k].findIndex(r=>r.id===me.id);return i<0?'–':i+1};
  return put(b,`<div class="pad">${err}<h2>Jouw plaats</h2>
  <div class="seg">${Object.keys(NAMES).map(k=>`<div style="text-align:center">${jersey(k,54).replace(/j\d+/g,'jm'+k).replace('class="jy"','class="jy" style="margin:auto"')}<span class="big" style="font-size:30px">${pos(k)}</span></div>`).join('')}</div>
  <h2>Jouw cocktailkaart</h2><p>Rood heb je al gehad. Het cijfer is het aantal punten.</p><div class="cards">${T.KINDS.bol.drinks.map(d=>`<div class="${sd.bol.find(r=>r.id===me.id)?.x.cols[d.id]?'x':''}"><b>${+d.p}</b>${esc(d.n)}</div>`).join('')}</div>
  <h2>Jouw inzendingen</h2><div class="mine">${mine.map(s=>`<div><span><b>${esc(T.DR[s.drink]?.n)}</b><br><span class="note">${NAMES[s.kind]}, ${dt(s.t)}${s.kind==='groen'&&T.sec(s)?', '+s2(T.sec(s))+' s':''}${s.status==='no'&&s.reason?'<br>'+esc(s.reason):''}</span></span><span class="tag ${STAT[s.status][1]}">${STAT[s.status][0]}</span></div>`).join('')||'<p>Nog niets. Kies een trui en begin eraan.</p>'}</div>
  ${W.bye?'<p class="err">Dit wist je inschrijving, punten en filmpjes. Dit kan niet ongedaan gemaakt worden.</p><button class="btn r" data-bye="2">Ja, wis alles</button><button class="btn o" data-bye="0">Toch niet</button>':'<button class="lk" data-bye="1" style="justify-self:start">Uit de koers stappen en mijn gegevens wissen</button>'}</div>`)}
 if(W.sent)return put(b,`<div class="pad">${jersey(W.kind,150).replace(/j\d+/g,'js')}<h2>Je filmpje is binnen</h2><p>De jury bekijkt het. Je ziet het resultaat bij Mijn koers.</p><button class="btn" data-new>Nog iets insturen</button></div>`);
 if(!W.kind)return put(b,`<div class="pad">${err}<h2>Voor welke trui ga je?</h2><div class="kinds">${['groen','bol','geel'].map(k=>`<button data-k="${k}" class="k-${k}">${jersey(k,76).replace(/j\d+/g,'jk'+k)}<span class="t"><b>${T.KINDS[k].s}</b>${NAMES[k]}. ${T.KINDS[k].q}</span></button>`).join('')}</div><p class="note">${me.schacht?'<b>Jij bent schacht:</b> je cocktails tellen ook voor de schachtentrui. ':''}Adjes en cocktails tellen ook mee voor de gele trui.</p></div>`);
 if(W.kind==='groen'){const b=T.standings(st).groen.find(r=>r.id===me.id);return put($('#dbody'),`<div class="pad"><button class="lk" data-back style="justify-self:start">← Andere trui</button><h2>Groene trui: snelste adje</h2>
 <ol class="how st"><li>Meld je aan bij iemand van <b>Feest</b>.</li><li>Geef je rugnummer door.</li><li>Doe je adje op de <b>adfundummeter</b>: één pint van 25 cl.</li><li>Feest geeft je tijd in. Ze staat meteen op het scorebord.</li></ol>
 <div class="rug"><span>Jouw rugnummer<b>${+me.nr}</b></span><span>Jouw beste tijd<b>${b?s2(b.v)+' s':'–'}</b></span></div><p class="note">Je hoeft geen filmpje in te sturen. Je mag zo vaak proberen als je wil, je beste tijd telt.</p></div>`)}
 const K=T.KINDS[W.kind],no=T.check(st,me,W.kind,W.drink||undefined,Date.now());
 put(b,`<div class="pad"><button class="lk" data-back style="justify-self:start">← Andere trui</button><h2>${NAMES[W.kind]}: ${K.s.toLowerCase()}</h2>${no&&!W.busy?`<p class="err">${esc(no)}</p>`:''}
 <div class="drinks">${K.drinks.map(d=>{const dn=W.kind==='bol'&&q.done.has(d.id);return`<button data-d="${d.id}" style="--c:${d.c}" class="${W.drink===d.id?'on':''}" ${dn||W.busy?'disabled':''}>${esc(d.n)}${W.kind==='bol'?`<small>${dn?'al gehad':`${d.p*(set.colDay===d.id?2:1)} ${d.p===1&&set.colDay!==d.id?'punt':'punten'}${set.colDay===d.id?' (dubbel)':''}`}</small>`:''}</button>`}).join('')}</div>
 ${W.drink&&!no||W.busy?`<h2>Film het zo</h2><ul class="how">${['Film kort: 5 tot 15 seconden is genoeg.','Toon het drankje goed in beeld en neem een slok.'].map(x=>`<li>${x}</li>`).join('')}</ul>
 ${W.url?`<video src="${W.url}" controls playsinline></video>`:''}<div class="pick"><label>Film nu<input type="file" id="cam" accept="video/*" capture="environment" ${W.busy?'disabled':''}></label><label>${W.url?'Ander filmpje':'Kies een filmpje'}<input type="file" id="gal" accept="video/*" ${W.busy?'disabled':''}></label></div>${W.err?`<p class="err">${esc(W.err)}</p>`:''}${W.url?`<div class="bar"><i id="prog"></i></div><button class="btn g" data-send ${W.busy?'disabled':''}>${W.busy?'Bezig met versturen…':'Verstuur naar de jury'}</button>`:''}`:''}</div>`);
}
const D=$('#deelnemer');
D.addEventListener('input',e=>{if(DF.includes(e.target.id)){const d=Store.ls.g('tdy-draft')||{};d[e.target.id]=e.target.value;Store.ls.s('tdy-draft',d)}});
function drop(){if(W.url)URL.revokeObjectURL(W.url);W.url='';W.file=null;W.err=''}
D.addEventListener('change',async e=>{if(e.target.type!=='file')return;const f=e.target.files[0];if(!f)return;drop();const u=URL.createObjectURL(f);
 const dur=await new Promise(ok=>{const v=document.createElement('video');v.preload='metadata';v.onloadedmetadata=()=>ok(v.duration);v.onerror=()=>ok(0);setTimeout(()=>ok(0),5000);v.src=u});
 if(dur>60)W.err='Het filmpje duurt langer dan een minuut. Knip het korter of film opnieuw.';else if(f.size>150*1048576)W.err='Het filmpje is te groot (max. 150 MB).';else{W.file=f;W.url=u}dDraw()});
D.addEventListener('submit',async e=>{e.preventDefault();const b=$('button',e.target);b.disabled=true;const v=i=>$('#'+i)?.value.trim()||'';
 if(e.target.id==='rf'){const r=await tryit(()=>Store.register({real:v('f-real'),name:v('f-name'),team:v('f-team'),pin:v('f-pin'),adult:$('#f-adult').checked,consent:$('#f-con').checked,tv:false,schacht:$('#f-sch').checked}));if(r){Store.ls.s('tdy-draft',{});toast('Welkom in de koers! Je rugnummer is '+r.nr+'.')}}
 else await tryit(()=>Store.login({nr:v('l-nr'),pin:v('l-pin')}));b.disabled=false;dDraw()});
D.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t||t.type==='submit'&&t.closest('form'))return;const d=t.dataset;
 if(d.t){W.tab=d.t;W.bye=0}else if(d.r)W.rank=d.r;else if(d.m)W.mode=d.m;else if(d.k){W.kind=d.k;const o=T.KINDS[d.k].drinks;W.drink=o.length===1?o[0].id:'';drop();scrollTo(0,0)}else if('back'in d){if(W.busy)return;W.kind='';drop()}else if(d.d){W.drink=d.d}else if('new'in d){W.sent=false;W.kind='';W.drink=''}
 else if(d.bye){if(d.bye==='2'){if(await tryit(()=>Store.leave(),'Je gegevens zijn gewist.')){W.tab='mee';W.bye=0}}else W.bye=+d.bye}
 else if('send'in d&&W.file&&!W.busy){W.busy=true;W.err='';dDraw();try{await Store.submit({kind:W.kind,drink:W.drink},W.file,p=>{const i=$('#prog');if(i)i.style.width=p*100+'%'});drop();W.sent=true;scrollTo(0,0)}catch(x){W.err=x.message||'Versturen mislukt.'}W.busy=false}
 dDraw()});

/* ---------- dashboard ---------- */
const B={tab:'keur',sel:'',ask:'',q:'',r:''};
const RE=['Tijd klopt niet','Glas niet leeg','Gemorst','Drankje niet te zien','Geknipt of onduidelijk filmpje','Niet volgens het reglement'];
function bDraw(){
 const body=$('#bbody');
 if(!st.admin){put($('#btabs'),'');put($('#bdemo'),'');return put(body,`<form id="af" style="max-width:380px;display:grid;gap:14px"><h2 style="font-size:40px">Inloggen voor de jury</h2><label>Wachtwoord<input type="password" id="a-pw" autocomplete="current-password" required></label><button class="btn">Inloggen</button></form>`)}
 const que=st.subs.filter(s=>s.status==='review'||s.status==='bezig').sort((a,b)=>a.t-b.t),nm=id=>st.riders.find(r=>r.id===id)||{name:'?'};
 put($('#btabs'),[['keur','Keuren'+(que.length?` (${que.length})`:'')],['adje','Adje ingeven'],['stand','Standen'],['renners','Renners'],['log','Alle inzendingen'],['inst','Instellingen']].map(t=>`<button data-t="${t[0]}" class="${B.tab===t[0]?'on':''}">${t[1]}</button>`).join(''));
 put($('#bdemo'),(Store.err?`<p class="sos" style="border-radius:0">${esc(Store.err)}</p>`:'')+(st.settings.demo?`<div class="demo"><span>Voorbeelddata staat aan: verzonnen renners, zodat je alles kan uitproberen.</span><button class="btn o" data-rd>Voorbeeld herstellen</button><button class="btn" data-dm="0">Start de echte Tour</button></div>`:''));
 const sd=T.standings(st);
 if(B.tab==='keur'){
  if(!que.some(s=>s.id===B.sel)){B.sel=que.find(s=>s.status==='review')?.id||que[0]?.id||''}
  const s=que.find(x=>x.id===B.sel);
  if(!$('#kv')){body.__h='';put(body,'<div class="lead" id="kl"></div><div class="rev"><div class="q" id="kq"></div><div id="kv"></div></div>')}
  put($('#kl'),Object.keys(NAMES).map(k=>{const l=sd[k][0];return`<div class="k-${k}">${jersey(k,56).replace(/j\d+/g,'jl'+k)}<span class="t"><b>${l?esc(l.name):'Nog vrij'}</b>${l?plain(k,l.v):NAMES[k]}</span></div>`}).join(''));
  put($('#kq'),que.map(s=>`<button data-sel="${esc(s.id)}" class="${s.id===B.sel?'on':''}">${jersey(s.kind,42).replace(/j\d+/g,'jq'+esc(s.id))}<span><b>${esc(nm(s.rider).name)}</b><br>${esc(T.DR[s.drink]?.n)}</span><span class="tag ${s.status==='bezig'?'l':'y'}">${s.status==='bezig'?'Even geduld':s.own?s2(s.own)+' s':'Kijk na'}</span></button>`).join('')||'<p>De wachtrij is leeg. Nieuwe filmpjes verschijnen hier vanzelf.</p>');
  if(!s)return put($('#kv'),'');
  const vu=Store.video(s),r=nm(s.rider),g=s.kind==='groen',bl=s.status==='bezig',q=T.tonight(st,s.rider,Date.now());
  put($('#kv'),`<div class="det">${vu?`<video id="vid" src="${esc(vu)}" controls playsinline preload="auto"></video>`:`<div class="novid"><p>${s.demo?'Dit is een voorbeeldinzending zonder filmpje. Bij een echte inzending speelt het hier af.':bl?'Het filmpje wordt klaargezet…':'Er is geen filmpje beschikbaar.'}</p></div>`}
  <div class="col"><h2>${esc(r.name)}</h2><p>${[r.real,r.team].filter(Boolean).map(esc).join(', ')}<br>${esc(T.DR[s.drink]?.n)} voor de ${NAMES[s.kind].toLowerCase()}, ${dt(s.t)}${s.demo?'':`<br>Vanavond: ${q.y} ingestuurd`}</p>
  ${s.err?`<p class="err">${esc(s.err)}</p>`:''}${g?`<label class="own">Tijd van de renner, in seconden<input id="tijd" inputmode="decimal" autocomplete="off" maxlength="6" value="${s.own?s2(s.own):''}"></label><p class="note">Klopt de tijd niet met het filmpje? Pas ze hier aan voor je goedkeurt.</p>`:''}
  <div class="row"><button class="btn g" data-ok ${bl?'disabled':''}>Goedkeuren</button><select id="re" aria-label="Reden van afkeuring" style="width:auto;flex:1 1 170px">${RE.map(x=>`<option>${x}</option>`).join('')}</select><button class="btn r" data-no ${bl?'disabled':''}>Afkeuren</button></div>
  <div class="row">${s.demo?'':`<button class="lk" data-pz="${esc(s.rider)}">Zet aan de kant voor vanavond</button>`}</div></div></div>`);return}
 if(B.tab==='adje'){
  const R=st.riders.filter(r=>!r.demo).sort((a,b)=>a.nr-b.nr),bt=id=>sd.groen.find(x=>x.id===id),z=B.q.trim().toLowerCase(),L=R.filter(r=>!z||(/^\d+$/.test(z)?String(r.nr).startsWith(z):[r.name,r.real,r.team].some(v=>String(v||'').toLowerCase().includes(z))));
  if(!$('#tq')){body.__h='';put(body,'<div><h2 style="font-size:38px">Adje ingeven</h2><p>Voor de groene trui. Kies de renner en geef de tijd van de adfundummeter in. Ze staat meteen op het scorebord en de tv.</p></div><div class="rev"><div class="kies"><label>Rugnummer of naam<input id="tq" autocomplete="off"></label><div class="q zoek" id="tl"></div></div><div class="kies" id="tf"></div></div><div id="th"></div>');$('#tq').value=B.q}
  if(!R.some(r=>r.id===B.r))B.r='';const r=R.find(r=>r.id===B.r);
  put($('#tl'),L.map(r=>`<button data-tr="${esc(r.id)}" class="${r.id===B.r?'on':''}"><b>${+r.nr}</b><span><b>${esc(r.name)}</b><br>${[r.real,r.team].filter(Boolean).map(esc).join(', ')}</span><span class="tag ${bt(r.id)?'g':'l'}">${bt(r.id)?s2(bt(r.id).v)+' s':'nog geen tijd'}</span></button>`).join('')||`<p>${R.length?'Geen renner gevonden.':'Er is nog niemand ingeschreven.'} De renner moet zich eerst inschrijven op Meedoen. Verzonnen renners staan hier niet bij.</p>`);
  put($('#tf'),r?`<h2>${+r.nr}. ${esc(r.name)}</h2><form id="tform"><label class="own">Tijd in seconden<input id="tsec" inputmode="decimal" autocomplete="off" maxlength="6" placeholder="4,25" required></label><button class="btn g">Zet op het scorebord</button></form>`:'<p>Kies eerst een renner in de lijst.</p>');
  const H=st.subs.filter(s=>s.hand).sort((a,b)=>b.t-a.t).slice(0,15);
  return put($('#th'),H.length?`<h2 style="font-size:30px">Laatst ingegeven</h2><div class="scroll"><table style="max-width:820px"><tbody>${H.map(s=>`<tr><td>${dt(s.t)}</td><td><b>${esc(nm(s.rider).name)}</b></td><td>${s2(s.seconds)} s</td><td>${B.ask===s.id?`<span class="row"><b>Deze tijd wissen?</b><button class="btn r" data-ds="${esc(s.id)}">Wissen</button><button class="btn o" data-ask="">Nee</button></span>`:`<button class="lk" data-ask="${esc(s.id)}">Wissen</button>`}</td></tr>`).join('')}</tbody></table></div><p class="note">Foute tijd? Wis ze en geef ze opnieuw in.</p>`:'')}
 if(B.tab==='stand')return put(body,`<div class="four">${Object.keys(NAMES).map(k=>`<div><h3>${jersey(k,44).replace(/j\d+/g,'jz'+k)}${NAMES[k]}</h3>${ranking(k,sd,'',50)}</div>`).join('')}</div>`);
 if(B.tab==='renners')return put(body,`<h2 style="font-size:38px">${st.riders.length} renners</h2><div class="scroll"><table><thead><tr><th>Nr.</th><th>Rennersnaam</th><th>Echte naam</th><th>Ploeg</th><th>Vanavond</th><th></th></tr></thead><tbody>${[...st.riders].sort((a,b)=>a.nr-b.nr).map(r=>{const q=T.tonight(st,r.id,Date.now()),p=r.paused>Date.now();return`<tr><td>${+r.nr}</td><td><b>${esc(r.name)}</b> ${r.schacht?'<span class="tag l">schacht</span>':''} ${p?'<span class="tag r">aan de kant</span>':''}</td><td>${r.demo?'voorbeeld':esc(r.real)}</td><td>${esc(r.team)}</td><td>${q.y}</td><td>${r.demo?'':B.ask===r.id?`<span class="row"><b>Renner en filmpjes definitief wissen?</b><button class="btn r" data-dr="${esc(r.id)}">Wissen</button><button class="btn o" data-ask="">Nee</button></span>`:`<span class="row"><button class="lk" data-pz="${esc(r.id)}" data-on="${p?0:1}">${p?'Terug in koers':'Aan de kant zetten'}</button><button class="lk" data-sch="${esc(r.id)}" data-on="${r.schacht?0:1}">${r.schacht?'Geen schacht meer':'Maak schacht'}</button>${SERVER?`<button class="lk" data-pin="${esc(r.id)}">Nieuwe pincode</button>`:''}<button class="lk" data-ask="${esc(r.id)}">Wissen</button></span>`}</td></tr>`}).join('')}</tbody></table></div><p class="note">Aan de kant: deze renner kan tot morgenochtend 8 uur niets meer insturen.</p>`);
 if(B.tab==='log')return put(body,`<h2 style="font-size:38px">Alle inzendingen</h2><div class="scroll"><table><thead><tr><th>Wanneer</th><th>Renner</th><th>Trui</th><th>Drankje</th><th>Tijd</th><th>Status</th><th></th></tr></thead><tbody>${[...st.subs].sort((a,b)=>b.t-a.t).slice(0,200).map(s=>`<tr><td>${dt(s.t)}</td><td><b>${esc(nm(s.rider).name)}</b></td><td>${NAMES[s.kind]}</td><td>${esc(T.DR[s.drink]?.n)}</td><td>${s.kind==='groen'&&T.sec(s)?s2(T.sec(s))+' s':''}</td><td><span class="tag ${STAT[s.status][1]}">${STAT[s.status][0]}</span></td><td>${B.ask===s.id?`<span class="row"><b>Definitief wissen?</b><button class="btn r" data-ds="${esc(s.id)}">Wissen</button><button class="btn o" data-ask="">Nee</button></span>`:`<span class="row">${!s.hand&&(s.status==='ok'||s.status==='no')?`<button class="lk" data-un="${esc(s.id)}">Opnieuw keuren</button>`:''}<button class="lk" data-ask="${esc(s.id)}">Wissen</button></span>`}</td></tr>`).join('')}</tbody></table></div><p class="note">De laatste 200 inzendingen.</p>`);
 const s=st.settings,n=(k,l,h,mi,ma)=>`<label>${l}<input type="number" id="s-${k}" data-set="${k}" min="${mi}" max="${ma}" value="${+s[k]}"><small>${h}</small></label>`,c=(k,l)=>`<label class="ck"><input type="checkbox" data-set="${k}" id="s-${k}" ${s[k]?'checked':''}>${l}</label>`;
 if(body.contains(document.activeElement)&&/INPUT|SELECT/.test(document.activeElement.tagName)&&body.__h)return;
 put(body,`<h2 style="font-size:38px">De Tour</h2><div class="set"><label>Naam<input id="s-name" data-set="name" maxlength="40" value="${esc(s.name)}"></label><label>Eerste rit<input type="date" id="s-start" data-set="start" value="${esc(s.start)}"><small>Met een begin en een einde klimt het peloton mee naar de top, tot de finale.</small></label><label>Laatste rit<input type="date" id="s-end" data-set="end" value="${esc(s.end)}"></label>${c('open','Inzendingen staan open')}${c('demo','Voorbeelddata tonen')}</div>
 <div class="set">${n('bonus','Bonuspunten voor de eerste','Voor wie een cocktail als eerste van iedereen drinkt.',0,20)}${n('keep','Filmpjes bewaren (dagen)','Daarna worden ze gewist. De uitslag blijft.',1,90)}</div>
 <h2 style="font-size:38px">De cocktailkaart</h2><p>Pas hier de cocktails en punten aan. Nieuwe punten gelden ook voor wat al gedronken is. Een cocktail die uit staat, kan niemand meer insturen.</p><label style="max-width:420px">Cocktail van de dag (dubbele punten)<select id="s-colDay" data-set="colDay"><option value="">Geen</option>${T.KINDS.bol.drinks.map(d=>`<option value="${esc(d.id)}" ${s.colDay===d.id?'selected':''}>${esc(d.n)}</option>`).join('')}</select></label><div class="scroll"><table style="max-width:760px"><thead><tr><th>Doet mee</th><th>Cocktail</th><th>Punten</th></tr></thead><tbody>${T.COCKTAILS.map(d=>`<tr><td><input type="checkbox" data-ck="off" data-id="${esc(d.id)}" id="o-${esc(d.id)}" aria-label="${esc(d.n)} doet mee" ${d.off?'':'checked'}></td><td><input data-ck="names" data-id="${esc(d.id)}" id="n-${esc(d.id)}" maxlength="30" aria-label="Naam" value="${esc(d.n)}"></td><td><input type="number" data-ck="pts" data-id="${esc(d.id)}" id="p-${esc(d.id)}" min="0" max="100" aria-label="Punten ${esc(d.n)}" style="width:100px" value="${+d.p}"></td></tr>`).join('')}</tbody></table></div><button class="btn o" data-nc style="justify-self:start">Cocktail toevoegen</button>${SERVER?`<button class="btn o" data-out style="justify-self:start">Uitloggen</button>`:''}`);
}
const DB=$('#dashboard');
DB.addEventListener('input',e=>{if(e.target.id==='tq'){B.q=e.target.value;bDraw()}});
DB.addEventListener('submit',async e=>{e.preventDefault();if(e.target.id==='tform'){const r=st.riders.find(x=>x.id===B.r),v=T.tijd($('#tsec').value),b=$('button',e.target);if(!v)return toast('Vul een geldige tijd in, bijvoorbeeld 4,25.');if(b.disabled)return;b.disabled=true;
 if(await tryit(()=>Store.adje(r.id,v),`${r.name}: ${s2(v)} s staat op het scorebord`)){B.r='';B.q='';$('#tq').value='';bDraw();$('#tq').focus()}else b.disabled=false;return}await tryit(()=>Store.adminLogin($('#a-pw').value))});
DB.addEventListener('change',e=>{const t=e.target,k=t.dataset.set;if(k){const v=t.type==='checkbox'?t.checked:t.type==='number'?Math.max(+t.min,Math.min(+t.max,Math.round(+t.value||0))):t.value;if(t.type==='number')t.value=v;tryit(()=>Store.settings({[k]:v}),'Bewaard')}const c=t.dataset.ck;if(c){const id=t.dataset.id;let v=c==='off'?!t.checked:c==='pts'?Math.max(0,Math.min(100,Math.round(+t.value||0))):t.value.trim();if(c==='names'&&!v){t.value=T.DR[id].n;return}if(c==='pts')t.value=v;tryit(()=>Store.settings({[c]:{...st.settings[c],[id]:v}}),'Bewaard')}});
DB.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t||t.closest('form'))return;const d=t.dataset;
 if(d.t){B.tab=d.t;B.ask='';$('#bbody').__h='';$('#bbody').innerHTML=''}
 else if(d.sel){B.sel=d.sel}
 else if(d.tr){B.r=d.tr;bDraw();$('#tsec').focus();return}
 else if('ok'in d){const s=st.subs.find(x=>x.id===B.sel),sec=s.kind==='groen'?T.tijd($('#tijd').value):null;if(s.kind==='groen'&&!sec)return toast('Vul een geldige tijd in, bijvoorbeeld 4,25.');t.disabled=true;await tryit(()=>Store.decide(s.id,{status:'ok',...(sec?{seconds:sec}:{})}),'Goedgekeurd')||(t.disabled=false)}
 else if('no'in d){t.disabled=true;await tryit(()=>Store.decide(B.sel,{status:'no',reason:$('#re').value}),'Afgekeurd')||(t.disabled=false)}
 else if(d.pz)await tryit(()=>Store.pause(d.pz,d.on!=='0'),d.on==='0'?'Terug in koers':'Aan de kant tot morgenochtend');
 else if(d.sch)await tryit(()=>Store.schacht(d.sch,d.on==='1'),'Bewaard');
 else if('nc'in d){const id='c-'+Date.now().toString(36);await tryit(()=>Store.settings({extra:{...st.settings.extra,[id]:1},names:{...st.settings.names,[id]:'Nieuwe cocktail'},pts:{...st.settings.pts,[id]:5}}),'Toegevoegd. Vul de naam en punten in.')}
 else if('ask'in d)B.ask=d.ask;
 else if(d.dr){B.ask='';await tryit(()=>Store.delRider(d.dr),'Renner gewist')}
 else if(d.ds){B.ask='';await tryit(()=>Store.delSub(d.ds),'Gewist')}
 else if(d.un)await tryit(()=>Store.decide(d.un,{status:'review'}),'Staat terug in de wachtrij');
 else if(d.pin){const r=await tryit(()=>Store.newPin(d.pin));if(r)toast('Nieuwe pincode: '+r.pin)}
 else if('rd'in d)Store.resetDemo();
 else if(d.dm)await tryit(()=>Store.settings({demo:false}),'De echte Tour is gestart');
 else if('out'in d)await tryit(()=>Store.adminLogout());
 bDraw()});
if(Store.ready){st=Store.state;TV.update(st)}// de data kan er al zijn voor dit script laadt
nav();
