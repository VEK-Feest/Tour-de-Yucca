/* SITE=dashboard | meedoen | tv. Zonder SITE: alles op één adres (lokaal testen) */
const s=process.env.SITE||'';
if(!['','dashboard','meedoen','tv'].includes(s)){console.error('SITE moet dashboard, meedoen of tv zijn.');process.exit(1)}
require(s==='meedoen'||s==='tv'?'./front.js':'./server.js');
