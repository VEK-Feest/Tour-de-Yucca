/* Koersreglement: gedeeld door server, telefoon, dashboard en tv */
(function(root){
const D=(id,n,g,c,x)=>Object.assign({id,n,g,c},x);
const DRINKS=[
 // pint: gewone consumpties (geel). adje = mag voor de groene trui
 D('bavik','Bavik Super Pils 25cl','pint','#ecd846',{adje:1}),
 D('yucca-rose','Yucca Rosé 25cl','pint','#e7676d'),
 D('kriek','Kriek 25cl','pint','#de2e37'),
 D('duvel','Duvel','pint','#e9c46a'),
 D('kwaremont','Kwaremont','pint','#c07119'),
 D('petrus','Red By Petrus 33cl','pint','#b5262e'),
 D('desperados','Desperados 33cl','pint','#e5ca00'),
 D('strongbow-apple','Strongbow Apple','pint','#99d55c'),
 D('strongbow-berry','Strongbow Red Berry','pint','#e7676d'),
 D('stelz-lemon','Stëlz Lemon','pint','#d8e25a'),
 D('stelz-peach','Stëlz Peach','pint','#f0a35e'),
 D('stelz-lychee','Stëlz Lychee','pint','#e78ac0'),
 D('cava','Cava glas','pint','#f1e3a0'),
 D('wijn-wit','Witte wijn','pint','#f3e68b'),
 D('wijn-rose','Rosé wijn','pint','#e7676d'),
 D('wijn-rood','Rode wijn','pint','#8f1e23'),
 D('ricard','Ricard','pint','#ecd846'),
 // cocktailkaart (bolletjes), p = punten; aan te passen in het dashboard
 D('aperol','Aperol','col','#ea7a1e',{p:20}),
 D('pink-pony','Pink Pony','col','#f08cc0',{p:20}),
 D('blue-lagoon','Blue Lagoon','col','#2e8fde',{p:10}),
 D('zwarte-fristi','Zwarte Vodka Fristi','col','#b04a86',{p:10}),
 D('skinny','Skinny Bitch','col','#cfd8d2',{p:10}),
 D('gin-tonic','Gin Tonic','col','#9fc9cf',{p:5}),
 D('appel-icetea','Appeljenever Ice Tea','col','#a6702a',{p:5}),
 D('rum-cola','Rum Cola','col','#6a2305',{p:5}),
 D('whisky-cola','Whisky Cola','col','#8a6642',{p:5}),
 D('vodka-rood','Rode Vodka Red Bull','col','#de2e37',{p:2}),
 D('vodka-wit','Witte Vodka Red Bull','col','#e8e3b0',{p:2}),
 D('troela-fanta','Troela + Fanta','col','#ea891e',{p:2}),
 D('troela-sap','Troela + Fruitsap','col','#efa95b',{p:1}),
 D('troela-icetea','Troela + Ice Tea','col','#955814',{p:1})];
const DR=Object.fromEntries(DRINKS.map(d=>[d.id,d]));
const KINDS={
 groen:{n:'Groene trui',s:'Snelste adje',q:'Meld je aan bij iemand van Feest en doe je adje op de adfundummeter. Je beste tijd telt.',drinks:DRINKS.filter(d=>d.adje)},
 bol:{n:'Bolletjestrui',s:'Drink de cocktailkaart leeg',q:'Elke cocktail geeft punten en telt één keer. Wie de meeste punten heeft, wint.',drinks:DRINKS.filter(d=>d.g==='col')},
 geel:{n:'Gele trui',s:'Meeste consumpties',q:'Elke consumptie telt als één, over de hele Tour.',drinks:DRINKS.filter(d=>d.g==='pint')}};
const WIT={n:'Schachtentrui',s:'Beste schacht',q:'Een aparte competitie, alleen voor schachten. De schacht met de meeste punten op de cocktailkaart draagt de trui.'};
const BASE=DRINKS.filter(d=>d.g==='col').map(d=>({...d}));
const DEF={name:'Tour de Yucca',demo:true,open:true,start:'',end:'',colDay:'',bonus:5,keep:30,pts:{},names:{},off:{},extra:{}};
/* cocktailkaart volgens de instellingen van de jury */
function load(set){const o=set||{},all=[...BASE,...Object.keys(o.extra||{}).map(id=>D(id,'Nieuwe cocktail','col','#f08cc0',{p:5}))].map(d=>({...d,n:(o.names||{})[d.id]||d.n,p:(o.pts||{})[d.id]??d.p,off:!!(o.off||{})[d.id]}));
 all.forEach(d=>DR[d.id]=d);api.COCKTAILS=all;KINDS.bol.drinks=all.filter(d=>!d.off).sort((a,b)=>b.p-a.p);return all}
const fmtD=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit'});
/* een avond loopt van 8 uur 's ochtends tot 8 uur de volgende ochtend */
const stageOf=t=>fmtD.format(new Date(t-8*3600e3));
const alive=s=>s.status!=='no';

function standings(st){
 const set={...DEF,...st.settings},R={};
 for(const r of st.riders)R[r.id]={r,geel:0,last:0,best:null,bestSub:null,bol:0,cols:{}};
 const subs=st.subs.filter(s=>R[s.rider]&&DR[s.drink]&&s.status==='ok').sort((a,b)=>a.t-b.t),first={};
 for(const s of subs){
  const x=R[s.rider],d=DR[s.drink];x.geel++;x.last=s.t;
  if(s.kind==='groen'){const v=sec(s);if(v&&(x.best==null||v<x.best)){x.best=v;x.bestSub=s}}
  if(d.g==='col'&&!x.cols[d.id]){
   let p=d.p;if(s.dbl)p*=2;const fi=!first[d.id];if(fi){first[d.id]=s.rider;p+=set.bonus}
   x.cols[d.id]={p,t:s.t,first:fi};x.bol+=p;x.lastB=s.t}
 }
 const L=Object.values(R),row=v=>x=>({id:x.r.id,name:x.r.name,team:x.r.team,nr:x.r.nr,v:v(x),x});
 const bol=L.filter(x=>x.bol).sort((a,b)=>b.bol-a.bol||a.lastB-b.lastB);
 return{first,
  geel:L.filter(x=>x.geel).sort((a,b)=>b.geel-a.geel||a.last-b.last).map(row(x=>x.geel)),
  groen:L.filter(x=>x.best).sort((a,b)=>a.best-b.best||a.bestSub.t-b.bestSub.t).map(row(x=>x.best)),
  bol:bol.map(row(x=>x.bol)),wit:bol.filter(x=>x.r.schacht).map(row(x=>x.bol))};
}
/* seconds = ingegeven door Feest, own = oude inzendingen waar de renner zelf de tijd invulde */
const sec=s=>s.seconds||s.own||null;
const tijd=v=>{const n=Math.round(parseFloat(String(v??'').trim().replace(',','.'))*100)/100;return/^\d{1,3}([.,]\d+)?$/.test(String(v??'').trim())&&n>=.5&&n<=120?n:null};

/* hoeveel stuurde deze renner vanavond in, en welke cocktails heeft hij al gehad */
function tonight(st,rid,now){
 const k=stageOf(now),mine=st.subs.filter(s=>s.rider===rid&&alive(s)&&DR[s.drink]);
 return{y:mine.filter(s=>stageOf(s.t)===k).length,done:new Set(mine.filter(s=>DR[s.drink].g==='col').map(s=>s.drink)),set:{...DEF,...st.settings}};
}
function check(st,rider,kind,drink,now){
 const q=tonight(st,rider.id,now),d=DR[drink];
 if(!KINDS[kind])return'Kies een trui.';
 if(kind==='groen')return'Voor de groene trui meld je je aan bij iemand van Feest. Je doet je adje op de adfundummeter.';
 if(rider.paused&&rider.paused>now)return'De jury heeft je voor vanavond aan de kant gezet. Morgen mag je weer meedoen.';
 if(!q.set.open)return'De koers ligt even stil. Je kan nu niets insturen.';
 if(d&&!KINDS[kind].drinks.includes(d))return'Dat drankje telt niet voor deze trui.';
 if(d&&kind==='bol'&&q.done.has(drink))return'Deze cocktail heb je al gehad.';
 return'';
}
/* ---- voorbeelddata ---- */
function demo(now){
 const N=[['Jef Kassei','Praesidium'],['Lotte Lekkeband','3de bach'],['Sander Sprint','Comité feest'],['Mira Musette','2de bach'],['Colette Col','Praesidium'],['Tuur Tandwiel','Master'],['Fien Finish','Comité PR'],['Warre Wiel','Schacht'],['Nele Nieuweling','Schacht'],['Bas Bergop','Master'],['Roos Regenjas','Schacht'],['Kobe Kopgroep','Comité sport'],['Senne Schuim','Schacht'],['Lien Lantaarn','3de bach']];
 let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,pick=a=>a[Math.floor(rnd()*a.length)];
 const riders=N.map((n,i)=>({id:'x-r'+i,nr:i+1,name:n[0],team:n[1],schacht:n[1]==='Schacht',demo:1})),subs=[],cols=BASE,beer=KINDS.geel.drinks;
 const add=(r,kind,drink,t,x)=>subs.push({id:'x-s'+subs.length,rider:'x-r'+r,kind,drink,t,status:'ok',demo:1,...x});
 const base=now-(now-new Date(now).setHours(0,0,0,0));
 for(let day=6;day>=1;day--)riders.forEach((r,i)=>{
  const t0=base-day*864e5+20.5*3600e3+i*3e5;let t=t0;const step=()=>t+=27*6e4;
  if(rnd()<.3)return;const n=1+Math.floor(rnd()*(i<3?4:3));
  for(let j=0;j<n;j++){const q=rnd();
   if(q<.34){add(i,'groen','bavik',t,{seconds:+(3.4+i*.28+rnd()*2.6).toFixed(2)})}
   else if(q<.62||(i===4&&q<.95)){const c=cols.filter(c=>!subs.some(z=>z.rider==='x-r'+i&&z.drink===c.id));add(i,'bol',pick(c).id,t)}
   else add(i,'geel',pick(beer).id,t);step()}});
 add(2,'geel','duvel',now-9*6e4,{status:'review'});
 add(9,'bol','pink-pony',now-5*6e4,{status:'review'});
 add(12,'geel','kriek',now-3*6e4,{status:'review'});
 return{riders,subs};
}
const api={DRINKS,DR,KINDS,WIT,DEF,load,stageOf,standings,sec,tijd,tonight,check,demo};
load();
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.T=api;
})(typeof self!=='undefined'?self:this);
