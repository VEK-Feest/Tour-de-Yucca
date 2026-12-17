/* Opslag: eigen server (echte koers) of Claude-database (testversie) */
const SERVER=!!self.TOUR_SERVER;
const Store=(()=>{
 const subsL=[];let raw=null,demoData=null;
 const ls={g(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},s(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
 const S={ready:false,err:'',state:{riders:[],subs:[],settings:{...T.DEF},admin:false,me:null},on:f=>subsL.push(f),ls};
 function emit(){
  if(!raw)return;S.ready=true;const set={...T.DEF,...raw.settings};T.load(set);const st={...raw,settings:set,riders:[...raw.riders],subs:[...raw.subs]};
  if(set.demo){demoData=demoData||T.demo(Date.now());const ov=ls.g('tdy-demo2')||{};st.riders.push(...demoData.riders);st.subs.push(...demoData.subs.map(s=>ov[s.id]?{...s,...ov[s.id]}:s).filter(s=>!s.gone))}
  S.state=st;subsL.forEach(f=>{try{f(st)}catch(e){console.error(e)}});
 }
 addEventListener('storage',e=>e.key==='tdy-demo2'&&emit());
 const demoDecide=(id,p)=>{const o=ls.g('tdy-demo2')||{};o[id]={...o[id],...p};ls.s('tdy-demo2',o);emit()};
 S.resetDemo=()=>{ls.s('tdy-demo2',{});emit()};
 const isDemo=id=>String(id).startsWith('x-');
 if(SERVER){
  let busy=0,again=0;
  const load=async()=>{if(busy){again=1;return}busy=1;try{const r=await fetch('/api/state');if(!r.ok)throw 0;raw=await r.json();S.err='';emit()}catch(e){S.err='Geen verbinding. We proberen opnieuw.';if(S.ready)subsL.forEach(f=>f(S.state));setTimeout(load,4000)}busy=0;if(again){again=0;load()}};
  const es=()=>{const e=new EventSource('/api/stream');e.onmessage=load;e.onerror=()=>{if(e.readyState===2){setTimeout(es,4000)}}};es();load();setInterval(load,60000);
  const post=async(p,b)=>{let r;try{r=await fetch('/api/'+p,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b||{})})}catch(e){throw Error('Geen verbinding met de server.')}const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'Er ging iets mis.');await load();return j};
  Object.assign(S,{register:b=>post('register',b),login:b=>post('login',b),leave:()=>post('leave'),adminLogin:pw=>post('admin/login',{pw}),adminLogout:()=>post('admin/logout'),
   submit:(m,file,prog)=>new Promise((ok,no)=>{const x=new XMLHttpRequest();x.open('POST',`/api/submit?kind=${m.kind}&drink=${m.drink}`);x.upload.onprogress=e=>e.lengthComputable&&prog(e.loaded/e.total);x.onload=()=>{let j={};try{j=JSON.parse(x.responseText)}catch(e){}if(x.status<300){load();ok(j)}else no(Error(j.error||'Versturen mislukt.'))};x.onerror=()=>no(Error('Versturen mislukt. Controleer je verbinding en probeer opnieuw.'));x.setRequestHeader('content-type','application/octet-stream');x.send(file)}),
   decide:(id,p)=>isDemo(id)?demoDecide(id,p):post('admin/decide',{id,...p}),settings:p=>post('admin/settings',p),pause:(id,on)=>post('admin/pause',{id,on}),schacht:(id,on)=>post('admin/schacht',{id,on}),again:id=>post('admin/again',{id}),delSub:id=>isDemo(id)?demoDecide(id,{gone:1}):post('admin/delsub',{id}),delRider:id=>post('admin/delrider',{id}),newPin:id=>post('admin/pin',{id}),
   video:s=>s.video||s.tv?'/video/'+s.id:''});
 }else{
  raw={riders:[],subs:[],settings:{},admin:true,me:null};let db=null,assets=null,sample=null,got={};
  const me=()=>{const id=ls.g('tdy-me');raw.me=raw.riders.find(r=>r.id===id)||null;emit()};
  (async()=>{
   const use=async n=>{try{return await self.claude?.use?.(n)}catch(e){return null}};
   const early=setTimeout(me,2500);
   [db,assets,sample]=await Promise.all([use('db'),use('assets'),use('sample')]);clearTimeout(early);raw.ai=!!sample;raw.local=!db;me();if(!db)return;
   const list=(c,k)=>db.collection(c).onSnapshot(q=>{raw[k]=q.docs.map(d=>({...d.data(),id:d.id}));me()},()=>{S.err='De gedeelde opslag reageert niet.';emit()});
   list('riders','riders');list('subs','subs');db.doc('config/main').onSnapshot(d=>{raw.settings=d.exists?{...d.data()}:{};me()},()=>{});
  })();
  const w=async(c,id,v)=>{const k=c==='config'?null:c;if(db){v===null?await db.doc(c+'/'+id).delete():await db.doc(c+'/'+id).set(v)}else{if(k)raw[k]=[...raw[k].filter(x=>x.id!==id),...(v?[{...v,id}]:[])];else raw.settings=v;me()}};
  const nid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8),blobs={};
  const sub=id=>raw.subs.find(s=>s.id===id),upd=(id,p)=>{const s=sub(id);if(!s)return;const n={...s,...p};for(const k in n)if(n[k]===undefined)delete n[k];raw.subs=raw.subs.map(x=>x===s?n:x);return w('subs',id,n)};
  /* contactvel: beelden uit het filmpje met de tijd erin */
  const seek=(v,t)=>new Promise((ok,no)=>{const to=setTimeout(()=>no(Error('beeld')),8000);v.onseeked=()=>{clearTimeout(to);ok()};v.currentTime=t});
  async function sheet(v,ts){const cw=320,r=v.videoHeight/v.videoWidth,ch=Math.round(cw*r),c=document.createElement('canvas'),g=c.getContext('2d');c.width=cw*4;c.height=ch*Math.ceil(ts.length/4);
   for(let i=0;i<ts.length;i++){await seek(v,ts[i]);const x=i%4*cw,y=(i>>2)*ch;g.drawImage(v,x,y,cw,ch);g.fillStyle='#000c';g.fillRect(x+3,y+3,84,32);g.fillStyle='#fff';g.font='bold 24px sans-serif';g.fillText(ts[i].toFixed(2),x+8,y+27)}
   return new Promise(ok=>c.toBlob(ok,'image/jpeg',.82))}
  async function analyse(s,url){
   const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';v.src=url;
   await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(Error('Dit toestel kan het filmpje niet openen.'));setTimeout(()=>no(Error('Het filmpje laadt niet.')),20000)});
   const d=v.duration,n=s.kind==='groen'?32:12,ts=Array.from({length:n},(_,i)=>Math.min(d-.05,d*(i+.2)/n));
   const imgs=[];for(let i=0;i<n;i+=16)imgs.push(await sheet(v,ts.slice(i,i+16)));
   const c=T.parse((await sample(T.aiPrompt(s.kind,s.drink,d),{images:imgs,cache:false})).text);let f=null;const a=+c.start,b=+c.stop;
   if(s.kind==='groen'&&a>=0&&b>a&&b<=d+.5){const r=x=>{const o=Math.max(0,Math.min(x-.8,d-1.6));return Array.from({length:16},(_,i)=>Math.min(d-.02,o+i*.1))};
    f=T.parse((await sample(T.finePrompt(a,b),{images:[await sheet(v,r(a)),await sheet(v,r(b))],cache:false})).text)}
   return T.aiResult(s.kind,c,f,d)}
  async function judge(id,url){let p;const s=sub(id);if(!sample)p={err:'AI is hier niet beschikbaar. Kijk zelf.'};else try{p={ai:await analyse(s,url),err:undefined}}catch(e){p={err:'De AI kon dit niet beoordelen'+(e&&e.message?': '+String(e.message).slice(0,120):'')+'. Kijk zelf.'}}return upd(id,{...p,status:'review'})}
  Object.assign(S,{
   async register(b){if(raw.riders.some(r=>r.name.toLowerCase()===b.name.toLowerCase()))throw Error('Die rennersnaam is al bezet.');const id=nid(),r={id,nr:Math.max(0,...raw.riders.map(r=>r.nr||0))+1,name:b.name,real:b.real,team:b.team||'',tv:!!b.tv,schacht:!!b.schacht,created:Date.now()};await w('riders',id,r);if(!raw.riders.some(x=>x.id===id))raw.riders.push(r);ls.s('tdy-me',id);me();return{nr:r.nr}},
   async login(b){const r=raw.riders.find(r=>r.nr===+b.nr);if(!r)throw Error('Rugnummer niet gevonden.');ls.s('tdy-me',r.id);me()},
   async leave(){const id=raw.me?.id;if(id)await S.delRider(id);ls.s('tdy-me',null);me()},async adminLogin(){},async adminLogout(){},
   async submit(m,file,prog){const r=raw.me;const no=T.check(S.state,r,m.kind,m.drink,Date.now());if(no)throw Error(no);
    const id=nid(),url=URL.createObjectURL(file);blobs[id]=url;let video='';
    if(assets&&db){if(file.size>32*1048576)throw Error('In de testversie mag een filmpje maximaal 32 MB zijn. Film korter of in lagere kwaliteit.');prog(.3);const a=await assets.upload(file);video=a.id;prog(.9)}
    const s={id,rider:r.id,kind:m.kind,drink:m.drink,t:Date.now(),status:'ai',tv:!!r.tv,video};if(S.state.settings.colDay===m.drink)s.dbl=true;
    await w('subs',id,s);if(!sub(id)){raw.subs.push(s);emit()}prog(1);judge(id,url);return{id}},
   decide:(id,p)=>isDemo(id)?demoDecide(id,p):upd(id,p.status==='review'?{...p,seconds:undefined}:p),
   settings:p=>w('config','main',{...raw.settings,...p}),
   pause:(id,on)=>{let t=Date.now();const k=T.stageOf(t);while(T.stageOf(t)===k)t+=6e5;return w('riders',id,{...raw.riders.find(r=>r.id===id),paused:on?t:0})},
   schacht:(id,on)=>w('riders',id,{...raw.riders.find(r=>r.id===id),schacht:!!on}),
   async again(id){const s=sub(id),u=S.video(s);if(!u)throw Error('Geen filmpje om te bekijken.');await upd(id,{status:'ai'});judge(id,u)},
   async delSub(id){if(isDemo(id))return demoDecide(id,{gone:1});const s=sub(id);if(s?.video&&assets)try{await assets.delete(s.video)}catch(e){}return w('subs',id,null)},
   async delRider(id){for(const s of raw.subs.filter(s=>s.rider===id))await S.delSub(s.id);return w('riders',id,null)},
   async newPin(){return{pin:'(geen pincode nodig in de testversie)'}},
   video:s=>blobs[s.id]||(s.video?'/_blob/'+s.video:'')});
 }
 return S;
})();
