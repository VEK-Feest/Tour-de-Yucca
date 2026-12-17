'use strict';
/* Pagina's en bestanden, gedeeld door de drie websites */
const fs=require('fs'),path=require('path'),PUB=path.join(__dirname,'public');
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const VIEW={meedoen:'deelnemer',dashboard:'dashboard',tv:'tv'},ALL=['/','/start','/deelnemer','/dashboard','/tv'];
const link=v=>/^https?:\/\/[\w.:-]+\/?$/.test(v||'')?v:v&&/^[\w.-]+$/.test(v)?'https://'+v:'';
const LINKS={meedoen:link(process.env.MEEDOEN_URL),tv:link(process.env.TV_URL),dashboard:link(process.env.DASHBOARD_URL)};
exports.serve=(p,r,site)=>{
 const page=site?p==='/'||p==='/'+VIEW[site]:ALL.includes(p),file=page?'index.html':p.slice(1);
 if((file==='index.html'&&!page)||!/^[\w-]+\.(html|js|png|woff2|webmanifest)$/.test(file)||!fs.existsSync(path.join(PUB,file)))return false;
 let b=fs.readFileSync(path.join(PUB,file));
 if(page)b=String(b).replace('<!--MODE-->',()=>`<script>window.TOUR_SERVER=1;window.TOUR_SITE=${JSON.stringify(site?VIEW[site]:'')};window.TOUR_LINKS=${JSON.stringify(LINKS)}</script><link rel="manifest" href="/app.webmanifest"><link rel="icon" href="/logo.png"><link rel="apple-touch-icon" href="/logo.png">`);
 r.writeHead(200,{'content-type':MIME[path.extname(file)],'cache-control':'no-cache','x-content-type-options':'nosniff','referrer-policy':'same-origin','x-frame-options':'SAMEORIGIN'});r.end(b);return true};
