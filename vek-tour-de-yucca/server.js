'use strict';
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),{execFile}=require('child_process');
const T=require('./public/shared.js');
const PORT=process.env.PORT||8080,DATA=process.env.DATA_DIR||(fs.existsSync('/data')?'/data':path.join(__dirname,'data')),VID=path.join(DATA,'videos'),DBF=path.join(DATA,'tour.json');
fs.mkdirSync(VID,{recursive:true});
const KEY=process.env.ANTHROPIC_API_KEY||'',MODEL=process.env.ANTHROPIC_MODEL||'claude-sonnet-5-5',AIURL=process.env.ANTHROPIC_BASE_URL||'https://api.anthropic.com';
let PW=process.env.DASHBOARD_PASSWORD||'';
if(!PW){PW=crypto.randomBytes(6).toString('hex');console.log('DASHBOARD_PASSWORD is niet ingesteld. Tijdelijk wachtwoord tot de volgende herstart: '+PW)}
const MAXB=150*1024*1024;
let db={riders:[],subs:[],settings:{},sessions:{},nr:0};
if(fs.existsSync(DBF))db={...db,...JSON.parse(fs.readFileSync(DBF,'utf8'))};// een kapot bestand stopt de start: nooit stil overschrijven
let dirty=0;
const flush=()=>{fs.writeFileSync(DBF+'.tmp',JSON.stringify(db));fs.renameSync(DBF+'.tmp',DBF)};
const clients=new Set();
function save(){if(!dirty){dirty=1;setTimeout(()=>{dirty=0;flush();for(const c of clients)c.write('data: x\n\n')},120)}}
process.on('SIGTERM',()=>{try{flush()}finally{process.exit(0)}});
const id=()=>crypto.randomBytes(9).toString('base64url'),sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const pinHash=(p,salt)=>crypto.scryptSync(p,salt,32).toString('hex');
const same=(a,b)=>{a=Buffer.from(sha(a));b=Buffer.from(sha(b));return crypto.timingSafeEqual(a,b)};
const clean=(s,n)=>String(s??'').replace(/[\u0000-\u001f]/g,' ').trim().slice(0,n);
const tries=new Map();
function limited(k,max){const n=Date.now();const a=(tries.get(k)||[]).filter(t=>n-t<6e5);a.push(n);tries.set(k,a);return a.length>max}
setInterval(()=>{const n=Date.now();for(const[k,a]of tries)if(n-a[a.length-1]>6e5)tries.delete(k)},6e5).unref();
const cookies=q=>Object.fromEntries((q.headers.cookie||'').split(';').map(c=>c.trim().split('=')).filter(c=>c[1]));
const isAdmin=q=>{const s=cookies(q).ta;const e=s&&db.sessions[sha(s)];return!!e&&e>Date.now()};
const riderOf=q=>{const t=cookies(q).tr;return t?db.riders.find(r=>r.tok===sha(t)):null};
const ck=(q,n,v,d)=>`${n}=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${d*86400}${q.headers['x-forwarded-proto']==='https'?'; Secure':''}`;
const send=(r,c,o,h)=>{r.writeHead(c,{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...h});r.end(JSON.stringify(o))};
const body=q=>new Promise((ok,no)=>{let s='';q.on('data',c=>{s+=c;if(s.length>2e5){no(Error('te groot'));q.destroy()}});q.on('end',()=>{try{const v=JSON.parse(s||'{}');ok(v&&typeof v==='object'&&!Array.isArray(v)?v:{})}catch(e){no(e)}});q.on('error',no)});
const set=()=>({...T.DEF,...db.settings});T.load(set());
const pubSub=s=>({id:s.id,rider:s.rider,kind:s.kind,drink:s.drink,t:s.t,status:s.status,dbl:s.dbl,tv:s.tv&&s.status==='ok'&&!!s.video,seconds:s.seconds,ai:s.ai?{ok:s.ai.ok,seconds:s.ai.seconds}:undefined});
function view(q){
 const a=isAdmin(q),me=riderOf(q),S=set();
 const riders=db.riders.map(({tok,pin,salt,...r})=>a?r:{id:r.id,nr:r.nr,name:r.name,team:r.team,schacht:!!r.schacht});
 const subs=a?db.subs.map(({raw,...s})=>s):db.subs.filter(s=>s.status==='ok'||(S.prov&&s.status==='review'&&s.ai&&s.ai.ok)||(me&&s.rider===me.id)).map(s=>me&&s.rider===me.id?{...pubSub(s),reason:s.reason,video:s.video}:pubSub(s));
 return{riders,subs,settings:S,admin:a,me:me?{id:me.id,nr:me.nr,name:me.name,team:me.team,schacht:!!me.schacht,paused:me.paused||0,tv:me.tv}:null,ai:!!KEY,now:Date.now()};
}
/* ---- video en AI ---- */
const run=(c,a)=>new Promise((ok,no)=>execFile(c,a,{timeout:240000,maxBuffer:1e7},(e,o,er)=>e?no(Error((er||e.message).slice(-400))):ok(o)));
const FONT=['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'].find(f=>fs.existsSync(f));
async function sheets(f,tag,ss,dur,fps,tile){
 const out=f+'.'+tag+'.%d.jpg',txt=`drawtext=${FONT?'fontfile='+FONT+':':''}text='%{pts\\:flt}':x=6:y=6:fontsize=26:fontcolor=white:box=1:boxcolor=black@0.75:boxborderw=5`;
 await run('ffmpeg',['-v','error','-y','-ss',String(ss),'-t',String(dur),'-i',f,'-vf',`setpts=PTS-STARTPTS+${ss}/TB,fps=${fps}:start_time=${ss},scale=340:340:force_original_aspect_ratio=decrease,${txt},tile=${tile}:padding=4`,'-q:v','4',out]);
 const r=[];for(let i=1;i<9;i++){const p=out.replace('%d',i);if(!fs.existsSync(p))break;r.push(fs.readFileSync(p).toString('base64'));fs.unlinkSync(p)}
 return r;
}
async function ask(text,imgs){
 const r=await fetch(AIURL+'/v1/messages',{method:'POST',signal:AbortSignal.timeout(120000),headers:{'content-type':'application/json','x-api-key':KEY,'anthropic-version':'2023-06-01'},body:JSON.stringify({model:MODEL,max_tokens:4000,messages:[{role:'user',content:[...imgs.map(d=>({type:'image',source:{type:'base64',media_type:'image/jpeg',data:d}})),{type:'text',text}]}]})});
 if(!r.ok)throw Error('AI '+r.status+' '+(await r.text()).slice(0,160));
 const j=await r.json();return T.parse(j.content.filter(c=>c.type==='text').map(c=>c.text).join(''));
}
async function analyse(s){
 const f=path.join(VID,s.video);
 const dur=s.dur;
 const c=await ask(T.aiPrompt(s.kind,s.drink,dur),(await sheets(f,'a',0,dur,Math.min(4,(s.kind==='groen'?32:12)/dur).toFixed(4),'4x4')).slice(0,3));
 let fine=null;const a=+c.start,b=+c.stop;
 if(s.kind==='groen'&&b>a&&a>=0&&b<=dur+.5){const w=x=>Math.max(0,Math.min(x-.8,dur-1.6));
  const one=(await sheets(f,'b',w(a).toFixed(2),1.6,10,'4x4')).slice(0,1),two=(await sheets(f,'c',w(b).toFixed(2),1.6,10,'4x4')).slice(0,1);
  if(one.length&&two.length)fine=await ask(T.finePrompt(a,b),[...one,...two])}
 return T.aiResult(s.kind,c,fine,dur);
}
/* altijd gewone kleuren (geen HDR-label), 30 beelden per seconde: zo speelt het filmpje in elke browser */
async function convert(raw,out){
 const tr=(await run('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=color_transfer','-of','csv=p=0',raw])).trim(),base="scale='min(720,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,fps=30";
 const go=vf=>run('ffmpeg',['-v','error','-y','-t','75','-i',raw,'-map','0:v:0','-map','0:a:0?','-vf',vf,'-c:v','libx264','-preset','veryfast','-profile:v','main','-crf','25','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:a','aac','-ac','1','-map_metadata','-1','-movflags','+faststart',out]);
 if(/arib-std-b67|smpte2084/.test(tr))try{return await go(base+',zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p')}catch(e){console.error('hdr',e.message)}
 return go(base+',format=yuv420p');
}
const queue=[];let busy=false;
async function work(){
 if(busy)return;busy=true;
 while(queue.length){const sid=queue.shift(),s=db.subs.find(x=>x.id===sid);if(!s)continue;
  try{
   if(!s.raw&&s.video&&s.enc!==2){s.raw=s.id+'.old';fs.copyFileSync(path.join(VID,s.video),path.join(VID,s.raw))}
   if(s.raw){const raw=path.join(VID,s.raw),out=s.id+'-2.mp4';
    await convert(raw,path.join(VID,out));
    const d=+(await run('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',path.join(VID,out)]));
    if(!(d>0))throw Error('leeg filmpje');
    if(!db.subs.includes(s)){fs.rmSync(raw,{force:true});fs.rmSync(path.join(VID,out),{force:true});continue}
    if(s.video&&s.video!==out)fs.rmSync(path.join(VID,s.video),{force:true});s.dur=d;s.video=out;s.enc=2;s.raw=undefined;fs.rmSync(raw,{force:true})}
  }catch(e){console.error('video',s.id,e.message);s.err='Het filmpje kon niet omgezet worden.';if(s.raw)fs.rmSync(path.join(VID,s.raw),{force:true});s.raw=undefined;if(s.status==='ai')s.status='review';save();continue}
  if(KEY&&s.status==='ai')try{s.ai=await analyse(s);s.err=undefined}catch(e){console.error('ai',s.id,e.message);s.err='De AI kon dit niet beoordelen. Kijk zelf.'}
  if(s.status==='ai')s.status='review';save();
 }
 busy=false;
}
db.subs.filter(s=>s.status==='ai'||(s.video&&s.enc!==2)).forEach(s=>queue.push(s.id));work();
const rmV=s=>[s.video,s.raw].forEach(v=>v&&fs.rmSync(path.join(VID,v),{force:true}));
function sweep(){const lim=Date.now()-set().keep*864e5;let c=0;for(const s of db.subs)if(s.video&&s.t<lim&&s.status!=='review'&&s.status!=='ai'){rmV(s);s.video=undefined;c=1}
 for(const k in db.sessions)if(db.sessions[k]<Date.now())delete db.sessions[k];if(c)save()}
setInterval(sweep,36e5).unref();sweep();
/* ---- http ---- */
const W=require('./web.js'),SITE=process.env.SITE||'';
async function handle(q,r){
 const u=new URL(q.url,'http://x'),p=u.pathname,ip=String(q.headers['x-forwarded-for']||q.socket.remoteAddress).split(',')[0];
 if(q.method==='GET'||q.method==='HEAD'){
  if(p==='/api/health')return send(r,200,{ok:true});
  if(p==='/api/state')return send(r,200,view(q));
  if(p==='/api/stream'){r.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-store','x-accel-buffering':'no'});r.write('data: x\n\n');clients.add(r);const i=setInterval(()=>r.write(': \n\n'),25000);q.on('close',()=>{clearInterval(i);clients.delete(r)});return}
  if(p.startsWith('/video/')){const s=db.subs.find(x=>x.id===p.slice(7)),me=riderOf(q);
   if(!s||!s.video||!(isAdmin(q)||(me&&me.id===s.rider)||(s.tv&&s.status==='ok')))return send(r,404,{error:'Niet gevonden'});
   const f=path.join(VID,s.video);if(!fs.existsSync(f))return send(r,404,{error:'Niet gevonden'});
   const size=fs.statSync(f).size,m=/bytes=(\d*)-(\d*)/.exec(q.headers.range||'');let a=0,b=size-1;
   if(m){if(m[1]){a=+m[1];if(m[2])b=Math.min(+m[2],b)}else if(m[2])a=Math.max(0,size-+m[2]);if(a>b){r.writeHead(416,{'content-range':'bytes */'+size});return r.end()}}
   r.writeHead(m?206:200,{'content-type':'video/mp4','accept-ranges':'bytes','content-length':b-a+1,'cache-control':'private, no-store',...(m?{'content-range':`bytes ${a}-${b}/${size}`}:{})});
   return q.method==='HEAD'?r.end():fs.createReadStream(f,{start:a,end:b}).on('error',()=>r.destroy()).pipe(r)}
  return W.serve(p,r,SITE)||send(r,404,{error:'Niet gevonden'});
 }
 if(q.method!=='POST')return send(r,405,{error:'Niet toegestaan'});
 const o=q.headers.origin;if(o&&new URL(o).host!==q.headers.host)return send(r,403,{error:'Verkeerde herkomst'});
 const now=Date.now(),me=riderOf(q);
 if(p==='/api/submit'){
  if(!me)return send(r,401,{error:'Schrijf je eerst in.'});
  const kind=u.searchParams.get('kind'),drink=u.searchParams.get('drink');
  const no=!T.DR[drink]?'Kies een drankje.':T.check({...db,settings:set()},me,kind,drink,now);if(no)return send(r,409,{error:no},{connection:'close'});
  if(+q.headers['content-length']>MAXB)return send(r,413,{error:'Het filmpje is te groot (max. 150 MB).'},{connection:'close'});
  const s={id:id(),rider:me.id,kind,drink,t:now,status:'ai',tv:!!me.tv,dbl:set().colDay===drink||undefined};s.raw=s.id+'.raw';
  const f=path.join(VID,s.raw),w=fs.createWriteStream(f);let n=0,done=0;
  db.subs.push(s);// meteen reserveren: twee uploads tegelijk omzeilen de limiet niet
  const bad=(c,m)=>{if(done)return;done=1;w.destroy();fs.rm(f,{force:true},()=>{});db.subs=db.subs.filter(x=>x!==s);if(!r.headersSent&&!r.destroyed)send(r,c,{error:m},{connection:'close'})};
  q.on('data',c=>{n+=c.length;if(n>MAXB){q.unpipe(w);bad(413,'Het filmpje is te groot (max. 150 MB).')}});
  q.on('aborted',()=>bad(400,'Upload afgebroken'));w.on('error',()=>bad(500,'Opslaan mislukt'));
  w.on('finish',()=>{if(done)return;if(n<1000)return bad(400,'Het filmpje is leeg.');done=1;save();queue.push(s.id);work();send(r,200,{id:s.id})});
  return q.pipe(w);
 }
 const b=await body(q);
 if(p==='/api/register'){
  if(limited('reg'+ip,60))return send(r,429,{error:'Te veel inschrijvingen. Probeer straks opnieuw.'});
  const name=clean(b.name,24),real=clean(b.real,60),pin=String(b.pin||'');
  if(name.length<2||real.length<3)return send(r,400,{error:'Vul je naam en rennersnaam in.'});
  if(!/^\d{4}$/.test(pin))return send(r,400,{error:'Kies een pincode van 4 cijfers.'});
  if(b.adult!==true||b.consent!==true)return send(r,400,{error:'Vink de twee verplichte vakjes aan.'});
  if(db.riders.some(x=>x.name.toLowerCase()===name.toLowerCase()))return send(r,409,{error:'Die rennersnaam is al bezet.'});
  const tok=id()+id(),salt=id(),x={id:id(),nr:++db.nr,name,real,team:clean(b.team,30),tv:b.tv===true,schacht:b.schacht===true,created:now,tok:sha(tok),salt,pin:pinHash(pin,salt)};
  db.riders.push(x);save();return send(r,200,{nr:x.nr},{'set-cookie':ck(q,'tr',tok,180)});
 }
 if(p==='/api/login'){
  const x=db.riders.find(x=>x.nr===+b.nr);if(limited('l'+(+b.nr),8)||limited('li'+ip,40))return send(r,429,{error:'Te veel pogingen. Wacht 10 minuten.'});
  if(!x||!same(pinHash(String(b.pin||''),x.salt),x.pin))return send(r,401,{error:'Rugnummer of pincode klopt niet.'});
  const tok=id()+id();x.tok=sha(tok);save();return send(r,200,{},{'set-cookie':ck(q,'tr',tok,180)});
 }
 if(p==='/api/leave'){if(!me)return send(r,401,{error:'Niet ingeschreven'});db.subs.filter(s=>s.rider===me.id).forEach(rmV);db.subs=db.subs.filter(s=>s.rider!==me.id);db.riders=db.riders.filter(x=>x!==me);save();return send(r,200,{},{'set-cookie':ck(q,'tr','x',0)})}
 if(p==='/api/admin/login'){
  if(limited('a'+ip,10))return send(r,429,{error:'Te veel pogingen. Wacht 10 minuten.'});
  if(!same(String(b.pw||''),PW))return send(r,401,{error:'Wachtwoord klopt niet.'});
  const t=id()+id();db.sessions[sha(t)]=now+30*864e5;save();return send(r,200,{},{'set-cookie':ck(q,'ta',t,30)});
 }
 if(!isAdmin(q))return send(r,401,{error:'Log eerst in.'});
 if(p==='/api/admin/logout'){delete db.sessions[sha(cookies(q).ta)];save();return send(r,200,{},{'set-cookie':ck(q,'ta','x',0)})}
 if(p==='/api/admin/settings'){const v={};for(const k in T.DEF)if(k in b&&typeof b[k]===typeof T.DEF[k])v[k]=typeof b[k]==='number'?Math.max(0,Math.min(365,Math.round(b[k]))):typeof b[k]==='string'?clean(b[k],40):b[k];
  const map=(o,f)=>Object.fromEntries(Object.entries(o||{}).filter(([k])=>/^[\w-]{1,40}$/.test(k)&&k!=='__proto__').slice(0,60).map(([k,x])=>[k,f(x)]));if(v.pts)v.pts=map(v.pts,x=>Math.max(0,Math.min(100,Math.round(+x)||0)));if(v.names)v.names=map(v.names,x=>clean(x,30));if(v.off)v.off=map(v.off,x=>!!x);if(v.extra)v.extra=map(v.extra,()=>1);if('keep'in v)v.keep=Math.max(1,v.keep);if('capNight'in v)v.capNight=Math.max(1,v.capNight);
  Object.assign(db.settings,v);T.load(set());save();return send(r,200,{})}
 const s=db.subs.find(x=>x.id===b.id),x=db.riders.find(x=>x.id===b.id);
 if(p==='/api/admin/decide'&&s&&['ok','no','review'].includes(b.status)){
  if(s.status==='ai')return send(r,409,{error:'De AI is nog bezig.'});
  const v=+b.seconds;if(s.kind==='groen'&&b.status==='ok'&&!(v>0&&v<120))return send(r,400,{error:'Zet eerst een geldige tijd.'});
  s.status=b.status;s.reason=clean(b.reason,120);s.at=now;if(s.kind==='groen'&&b.status==='ok')s.seconds=+v.toFixed(2);if(b.status==='review')s.seconds=undefined;save();return send(r,200,{})}
 if(p==='/api/admin/again'&&s&&s.video){if(!KEY)return send(r,409,{error:'Er is nog geen AI-sleutel ingesteld op de server.'});s.status='ai';queue.push(s.id);work();save();return send(r,200,{})}
 if(p==='/api/admin/delsub'&&s){rmV(s);db.subs=db.subs.filter(y=>y!==s);save();return send(r,200,{})}
 if(p==='/api/admin/schacht'&&x){x.schacht=b.on===true;save();return send(r,200,{})}
 if(p==='/api/admin/pause'&&x){const h=new Date(now);let t=now;if(b.on){t=now;const k=T.stageOf(now);while(T.stageOf(t)===k)t+=6e5}x.paused=b.on?t:0;save();return send(r,200,{})}
 if(p==='/api/admin/delrider'&&x){db.subs.filter(y=>y.rider===x.id).forEach(rmV);db.subs=db.subs.filter(y=>y.rider!==x.id);db.riders=db.riders.filter(y=>y!==x);save();return send(r,200,{})}
 if(p==='/api/admin/pin'&&x){const n=String(crypto.randomInt(1000,10000));x.salt=id();x.pin=pinHash(n,x.salt);save();return send(r,200,{pin:n})}
 send(r,404,{error:'Niet gevonden'});
}
http.createServer((q,r)=>handle(q,r).catch(e=>{console.error(e.message);if(!r.headersSent)send(r,400,{error:'Er ging iets mis.'});else r.destroy()})).listen(PORT,()=>console.log('Tour de Yucca op poort '+PORT+(KEY?' (AI aan)':' (AI uit: geen ANTHROPIC_API_KEY)')));
