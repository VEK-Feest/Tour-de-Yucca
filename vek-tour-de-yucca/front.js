'use strict';
/* Losse website (meedoen of tv): toont één pagina en haalt alles op bij de dashboard-dienst, die de gegevens bewaart */
const http=require('http'),https=require('https'),fs=require('fs'),path=require('path'),W=require('./web.js');
const SITE=process.env.SITE,PORT=process.env.PORT||8080,B=new URL(process.env.BACKEND_URL||'http://dashboard.railway.internal:8080');
const GET=/^\/(api\/(state|stream)|video\/[\w-]+)$/,POST=SITE==='meedoen'?/^\/api\/(submit|register|login|leave)$/:/^$/;
const err=(r,c,m)=>{if(r.headersSent)return r.destroy();r.writeHead(c,{'content-type':'application/json; charset=utf-8',connection:'close'});r.end(JSON.stringify({error:m}))};
http.createServer((q,r)=>{
 const p=q.url.split('?')[0],get=q.method==='GET'||q.method==='HEAD';
 if(p==='/api/health'){r.writeHead(200);return r.end('ok')}
 if(get&&!GET.test(p))return W.serve(p,r,SITE)||err(r,404,'Niet gevonden');
 if(!get&&!(q.method==='POST'&&POST.test(p)))return err(r,404,'Niet gevonden');
 const h={...q.headers},o=h.origin;let oh='';try{oh=o&&new URL(o).host}catch(e){return err(r,403,'Verkeerde herkomst')}
 if(o&&oh!==h.host)return err(r,403,'Verkeerde herkomst');
 delete h.origin;h.host=B.host;if(SITE==='tv')delete h.cookie;if(!h['x-forwarded-for'])h['x-forwarded-for']=q.socket.remoteAddress;
 const x=(B.protocol==='https:'?https:http).request(new URL(q.url,B),{method:q.method,headers:h},a=>{r.writeHead(a.statusCode,a.headers);a.on('error',()=>r.destroy()).pipe(r)});
 x.on('error',e=>{console.error(e.message);err(r,502,'De server van de Tour antwoordt niet. Probeer straks opnieuw.')});
 r.on('close',()=>x.destroy());q.pipe(x);
}).listen(PORT,()=>console.log(`Tour de Yucca: ${SITE} op poort ${PORT}, gegevens via ${B.host}`));
