/* Stukko – preventivi per artigiani – beta */
'use strict';
{
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const EUR=new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'});
const eur=n=>EUR.format(n||0);
const eur0=n=>new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(n||0);
const fq=n=>new Intl.NumberFormat('it-IT',{maximumFractionDigits:2}).format(n||0);
const num=v=>{const n=parseFloat(String(v??'').replace(',','.'));return isFinite(n)?n:0};
const r2=n=>Math.round((n+Number.EPSILON)*100)/100;
const uid=()=>Math.random().toString(36).slice(2,9);
const today=()=>new Date().toISOString().slice(0,10);
const fmtD=d=>d?d.slice(0,10).split('-').reverse().join('/'):'';
const addDays=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return x.toISOString().slice(0,10)};
const daysFrom=d=>Math.round((new Date(today()+'T12:00:00')-new Date(d.slice(0,10)+'T12:00:00'))/864e5);
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
const UN={mq:['m²','€/m²','al m²'],stanza:['stanze','€/stanza','a stanza'],ora:['ore','€/ora',"all'ora"],ml:['m','€/m','al metro'],pz:['pz','€/pz','cad.'],corpo:['','€','a corpo']};
const UNLAB={mq:'metri quadri',stanza:'a stanza',ora:'a ora',ml:'metri lineari',pz:'a pezzo',corpo:'a corpo'};
const U=k=>UN[k]||UN.corpo;
const GC=['#1c64c8','#0d8c9c','#5b55cc','#2f8ae0','#b5562a'];
const KEY='preventivo-facile-beta-v1';
const FREE=2;
const VER=()=>NATIVO?VERSIONE.replace(' beta',''):VERSIONE;
const VERSIONE='0.8 beta · 9 dicembre 2026';

/* ---------- LISTINI DI PARTENZA ---------- */
const MESTIERI={
 'Posatore pavimenti':[['Taglio e posa pavimento SPC','mq',18],['Taglio e posa battiscopa','stanza',100],['Rimozione vecchio pavimento','mq',0],['Posa materassino','mq',0],['Posa parquet incollato','mq',0]],
 'Imbianchino':[['Rasatura pareti','ora',30],['Primerizzazione e bianco','mq',8],['Verniciatura con effetto spugnato','mq',14],['Pittura stanza (pareti e soffitto)','stanza',180],['Stuccatura crepe','ora',0]],
 'Cartongessista':[['Costruzione muro in cartongesso','ora',30],['Controsoffitto in cartongesso','mq',0],['Stuccatura e rasatura giunti','mq',0]],
 'Muratore':[['Demolizione tramezzo','mq',0],['Costruzione tramezzo in laterizio','mq',0],['Intonaco','mq',0],['Massetto','mq',0]],
 'Idraulico':[['Sostituzione rubinetto','pz',0],['Installazione sanitario','pz',0],['Manodopera idraulica','ora',0]],
 'Elettricista':[['Punto luce','pz',0],['Presa elettrica','pz',0],['Manodopera elettrica','ora',0]],
 'Piastrellista':[['Posa piastrelle a pavimento','mq',0],['Posa rivestimento bagno','mq',0],['Fugatura','mq',0]],
 'Tuttofare':[['Manodopera','ora',0],['Montaggio mobili','ora',0],['Piccole riparazioni','ora',0]]
};
const CAT={'Posatore pavimenti':'Pavimenti','Imbianchino':'Pittura','Cartongessista':'Cartongesso','Muratore':'Muratura','Idraulico':'Idraulica','Elettricista':'Elettricità','Piastrellista':'Piastrelle','Tuttofare':'Varie'};

/* ---------- STATO ---------- */
const nuovoStato=()=>({v:1,onb:0,profilo:{nome:'',cognome:'',ditta:'',telefono:'',email:'',indirizzo:'',cap:'',comune:'',prov:'',piva:null,regime:'forfettario',partitaIva:'',cf:'',iban:'',mestieri:[]},
 imp:{kmRate:0.4,ricarico:15,consumo:60,smalt:80},listino:[],preventivi:[],fatture:[],numP:0,numF:{},backup:''});
/* App iPhone/Android (Capacitor) o web app */
const NATIVO=!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
const plug=n=>NATIVO&&window.Capacitor.Plugins&&window.Capacitor.Plugins[n];
let S;try{S=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
if(!S)S=nuovoStato();
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
let tSave=0;
function save(){clearTimeout(tSave);tSave=setTimeout(saveNow,250)}
function saveNow(){clearTimeout(tSave);try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){toast('Memoria piena: fai un backup')}}
window.addEventListener('pagehide',saveNow);document.addEventListener('visibilitychange',()=>{if(document.hidden)saveNow()});

/* ---------- CONTI ---------- */
const nuovoViaggio=()=>({on:false,km:'',viaggi:'',fatti:'',ar:true,tariffa:S.imp.kmRate});
const nuovoLavoro=()=>({id:uid(),titolo:'',voci:[],viaggio:nuovoViaggio(),matCliente:false,ricarico:S.imp.ricarico,materiali:[]});
const wf=p=>p.stato==='accettato'||p.stato==='finito';
const rc=g=>num(g.ricarico)/100;
const gLav=(g,k='qta')=>sum(g.voci,v=>num(v.prezzo)*num(v[k]));
const gKm=(g,n)=>g.viaggio.on?num(g.viaggio.km)*(g.viaggio.ar?2:1)*num(n):0;
const gVia=g=>gKm(g,g.viaggio.viaggi)*num(g.viaggio.tariffa);
const gViaF=g=>gKm(g,g.viaggio.fatti)*num(g.viaggio.tariffa);
const comprato=m=>String(m.speso??'').trim()!=='';
const gMatCosto=g=>g.matCliente?0:sum(g.materiali,m=>num(m.prev));
const gMatPrev=g=>g.matCliente?0:sum(g.materiali,m=>r2(num(m.prev)*(1+rc(g))));
const gMancato=g=>g.matCliente?sum(g.materiali,m=>num(m.prev))*rc(g):0;
const gTot=g=>gLav(g)+gVia(g)+gMatPrev(g)+gMancato(g);
const gSpeso=g=>g.matCliente?0:sum(g.materiali,m=>num(m.speso));
const gDaComprare=g=>g.matCliente?0:sum(g.materiali.filter(m=>!comprato(m)),m=>num(m.prev));
const gFatto=g=>gLav(g,'fatto')+gViaF(g)+(g.matCliente?gMancato(g):sum(g.materiali.filter(comprato),m=>r2(num(m.prev)*(1+rc(g)))));
const pRaw=p=>sum(p.lavori,gTot);
const pSconto=p=>{const st=num(p.arrot);if(!st)return 0;const t=totCli(sezioniCliente(p)),f=Math.floor(t/st)*st;return f>0?r2(t-f):0};
const pTotCli=p=>r2(totCli(sezioniCliente(p))-pSconto(p));
const pTot=p=>pRaw(p)-pSconto(p);
const pFatto=p=>{const raw=pRaw(p);return sum(p.lavori,gFatto)*(raw>0?1-pSconto(p)/raw:1)};
const pSpeso=p=>sum(p.lavori,gSpeso);
const pDaComprare=p=>sum(p.lavori,gDaComprare);
const pGuadPrev=p=>pTot(p)-sum(p.lavori,gMatCosto);
const pVia=p=>sum(p.lavori,gVia);
const pMancato=p=>sum(p.lavori,gMancato);
const pRicarico=p=>sum(p.lavori,g=>g.matCliente?0:gMatPrev(g)-gMatCosto(g));
const fatturato=p=>sum(S.fatture.filter(f=>f.prevId===p.id),fTot);
/* righe come le vede il cliente: viaggio e mancato ricarico spalmati sulle voci di lavoro */
function sezioniCliente(p){
  return p.lavori.map((g,gi)=>{
    const work=g.voci.filter(v=>num(v.qta)>0&&num(v.prezzo)>0),extra=gVia(g)+gMancato(g);
    const tgt=work.some(v=>!v.tipo)?work.filter(v=>!v.tipo):work,tb=sum(tgt,v=>num(v.prezzo)*num(v.qta)),k=tb>0?1+extra/tb:1;
    const rows=work.map(v=>{const pu=r2(num(v.prezzo)*(tgt.includes(v)?k:1));return {desc:v.nome||'Voce',unita:v.unita,qta:num(v.qta),prezzo:pu,tot:r2(pu*num(v.qta))}});
    if(tb<=0&&extra>0)rows.push({desc:'Trasferta',unita:'corpo',qta:1,prezzo:r2(extra),tot:r2(extra)});
    if(!g.matCliente)g.materiali.filter(m=>num(m.prev)>0).forEach(m=>{const t=r2(num(m.prev)*(1+rc(g)));rows.push({desc:m.nome||'Materiale',unita:'corpo',qta:1,prezzo:t,tot:t})});
    const nota=g.matCliente&&g.materiali.length?'Materiale fornito dal cliente: '+g.materiali.map(m=>m.nome).filter(Boolean).join(', '):'';
    return {titolo:g.titolo||(p.lavori.length>1?'Lavoro '+(gi+1):'Lavori'),rows,nota,tot:r2(sum(rows,r=>r.tot))};
  }).filter(s=>s.rows.length);
}
const totCli=ss=>r2(sum(ss,s=>s.tot));
const qCli=r=>r.unita==='corpo'?'':`${fq(r.qta)} ${U(r.unita)[0]}`;
const pCli=r=>r.unita==='corpo'?'a corpo':`${eur(r.prezzo)} ${U(r.unita)[2]}`;
/* fatture */
const fImp=f=>r2(sum(f.righe,r=>r.tot)-sum(f.acconti||[],a=>a.importo));
const fIvaPerc=f=>f.iva==='10'?10:f.iva==='22'?22:0;
const fIva=f=>r2(fImp(f)*fIvaPerc(f)/100);
const fBollo=f=>f.bollo&&f.bolloCliente?2:0;
const fTot=f=>r2(fImp(f)+fIva(f)+fBollo(f));
const fScaduta=f=>f.stato!=='pagata'&&f.scadenza&&f.scadenza<today();

/* ---------- UI BASE ---------- */
const app=$('#app');
let R={n:'home'};const stack=[];
const UI={openLav:{},openVoce:null,filtroP:'tutti',filtroF:'tutte',q:'',catL:'',qL:'',editL:null};
function go(n,o={}){stack.push(R);R={n,...o};render(true)}
function back(){R=stack.pop()||{n:'home'};render(true)}
function tab(n){stack.length=0;R={n};render(true)}
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),2600)}
const IC={
 x:'<path d="M6 6l12 12M18 6L6 18"/>',back:'<path d="M15 6l-6 6 6 6"/>',next:'<path d="M5 12h14M13 6l6 6-6 6"/>',plus:'<path d="M12 5v14M5 12h14"/>',
 home:'<path d="M3 11l9-7 9 7v9H3z"/>',doc:'<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>',cant:'<path d="M3 21h18M5 21V10l7-5 7 5v11"/><path d="M10 21v-6h4v6"/>',
 fatt:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',list:'<path d="M4 6h16M4 12h16M4 18h10"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6"/>',cart:'<path d="M6 6h15l-1.5 9h-12z"/><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M6 6L5 3H2"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',check:'<path d="M5 12l5 5L20 7"/>',up:'<path d="M6 15l6-6 6 6"/>',down:'<path d="M6 9l6 6 6-6"/>',
 eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><path d="M3 3l18 18"/>',lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
 send:'<path d="M4 12l16-8-6 16-2-6z"/>',car:'<path d="M5 17h14l-1.5-6h-11z"/><circle cx="8" cy="18" r="1.6"/><circle cx="16" cy="18" r="1.6"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',chat:'<path d="M4 5h16v11H8l-4 4z"/>'
};
const ic=(n,s=22,w=2)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
const nav=a=>`<nav class="nav" aria-label="Sezioni">${[['home','Home','home'],['prev','Preventivi','doc'],['cantieri','Cantieri','cant'],['fatture','Fatture','fatt'],['listino','Listino','list']].map(([k,l,i])=>`<button data-act="tab" data-v="${k}" class="${a===k?'on':''}">${ic(i)}${l}</button>`).join('')}</nav>`;
const STATI={bozza:'Bozza',inviato:'Inviato',accettato:'In corso',finito:'Finito',rifiutato:'Rifiutato'};
const tagP=p=>`<span class="tag t-${p.stato}">${STATI[p.stato]}</span>`;
const nomeCli=p=>p.cliente.nome||'Senza nome';
const titoli=p=>p.lavori.map(g=>g.titolo).filter(Boolean).join(' + ')||'Nessun lavoro';
const P=()=>S.preventivi.find(x=>x.id===R.id);
const F=()=>S.fatture.find(x=>x.id===R.fid);
const proSi=()=>!!S.profilo.piva;

/* ---------- PRIMO AVVIO ---------- */
function scrOnb1(){const pr=S.profilo;return `<div class="onb">
 <img src="icon-180.png" alt="Stukko" width="56" height="56" style="border-radius:14px">
 <div><h1>Benvenuto in Stukko <span class="beta">BETA</span></h1><p class="mute" style="margin:8px 0 0">Che lavori fai? Ti preparo un listino di partenza: poi correggi i prezzi come vuoi.</p></div>
 <div class="tiles">${Object.keys(MESTIERI).map(m=>{const on=pr.mestieri.includes(m);return `<button class="tile ${on?'on':''}" data-act="mest" data-v="${esc(m)}" aria-pressed="${on}">${on?ic('check',20,2.4):''}${esc(m)}</button>`}).join('')}</div>
 <div class="grid2"><label class="f">Nome<input class="i" data-t="prof" data-k="nome" value="${esc(pr.nome)}" autocomplete="given-name"></label><label class="f">Cognome<input class="i" data-t="prof" data-k="cognome" value="${esc(pr.cognome)}" autocomplete="family-name"></label></div>
 <label class="f">Telefono (va sui preventivi)<input class="i" data-t="prof" data-k="telefono" value="${esc(pr.telefono)}" inputmode="tel" autocomplete="tel"></label>
 <div style="margin-top:auto;display:flex;flex-direction:column;gap:10px"><button class="btn pri xl" data-act="onb2">Avanti</button><p class="hint" style="text-align:center">Nessun account: i dati restano sul telefono e nei file che salvi su iCloud.</p></div></div>`}
function scrOnb2(){const pr=S.profilo;return `<div class="onb">
 <button class="ib" data-act="onb1" aria-label="Indietro" style="margin-left:-10px">${ic('back')}</button>
 <div><h1>Hai la partita IVA?</h1><p class="mute" style="margin:8px 0 0">Serve per sapere che documento dare al cliente quando finisci un lavoro.</p></div>
 <button class="opt ${pr.piva===true?'on':''}" data-act="piva" data-v="1"><span class="row"><span class="radio"></span><span><b style="display:block;font-size:17px">Sì, ho la partita IVA</b><span class="small mute">Farai fatture elettroniche</span></span></span></button>
 ${pr.piva===true?`<div class="card pad" style="display:flex;flex-direction:column;gap:12px"><span class="small" style="font-weight:600">Il tuo regime</span>
   <div class="seg" style="grid-template-columns:1fr 1fr"><button class="${pr.regime==='forfettario'?'on':''}" data-act="regime" data-v="forfettario">Forfettario</button><button class="${pr.regime==='ordinario'?'on':''}" data-act="regime" data-v="ordinario">Ordinario, con IVA</button></div>
   <p class="hint">Partita IVA, codice fiscale e indirizzo li inserisci dopo nel profilo: servono solo per le fatture.</p></div>`:''}
 <button class="opt ${pr.piva===false?'on':''}" data-act="piva" data-v="0"><span class="row"><span class="radio"></span><span><b style="display:block;font-size:17px">No, faccio lavoretti occasionali</b><span class="small mute">Farai ricevute per prestazione occasionale</span></span></span></button>
 <p class="hint">Puoi cambiarlo quando vuoi dal profilo.</p>
 <div style="margin-top:auto"><button class="btn pri xl" data-act="onbFine" style="width:100%" ${pr.piva===null?'disabled':''}>Inizia</button></div></div>`}
function creaListino(){const have=new Set(S.listino.map(l=>l.nome));S.profilo.mestieri.forEach(m=>(MESTIERI[m]||[]).forEach(([n,u,p])=>{if(!have.has(n)){S.listino.push({id:uid(),nome:n,cat:CAT[m],unita:u,prezzo:p});have.add(n)}}))}

/* ---------- HOME ---------- */
function scrHome(){
  const pr=S.profilo,daInc=S.fatture.filter(f=>f.stato!=='pagata'),mese=today().slice(0,7);
  const guad=sum(S.preventivi.filter(p=>p.stato==='finito'&&(p.finitoIl||'').startsWith(mese)),p=>pFatto(p)-pSpeso(p));
  const inCorso=S.preventivi.filter(p=>p.stato==='accettato'),attesa=S.preventivi.filter(p=>p.stato==='inviato');
  const daFatt=S.preventivi.filter(p=>p.stato==='finito'&&fatturato(p)<pFatto(p)-0.5);
  const todo=[...inCorso.map(p=>{const n=p.lavori.reduce((a,g)=>a+(g.matCliente?0:g.materiali.filter(m=>!comprato(m)).length),0);return `<button class="li" data-act="cantiere" data-id="${p.id}"><span class="ico" style="background:var(--warnbg);color:var(--warn)">${ic('cart',20)}</span><span class="sp"><b>${esc(nomeCli(p))} · ${esc(titoli(p))}</b><span class="small mute">${n?n+' cose da comprare':'In corso'}</span></span><span class="small warn" style="font-weight:600">Apri</span></button>`}),
   ...attesa.map(p=>`<button class="li" data-act="apriP" data-id="${p.id}"><span class="ico" style="background:var(--blue2);color:var(--blue)">${ic('clock',20)}</span><span class="sp"><b>${esc(nomeCli(p))} · ${esc(titoli(p))}</b><span class="small mute">Inviato ${p.inviatoIl?daysFrom(p.inviatoIl)+' giorni fa':''} · ${eur0(pTot(p))}</span></span><span class="small" style="font-weight:600;color:var(--blue)">Sentilo</span></button>`),
   ...daFatt.map(p=>`<button class="li" data-act="${proSi()?'nuovaF':'nuovaF'}" data-id="${p.id}"><span class="ico" style="background:var(--okbg);color:var(--ok)">${ic('fatt',20)}</span><span class="sp"><b>${esc(nomeCli(p))}: ${proSi()?'fattura':'ricevuta'} da fare</b><span class="small mute">Lavoro finito · ${eur0(pFatto(p)-fatturato(p))}</span></span><span class="small ok" style="font-weight:600">Prepara</span></button>`)];
  const recenti=[...S.preventivi].sort((a,b)=>(b.agg||'').localeCompare(a.agg||'')).slice(0,4);
  return `<div class="scr"><div class="home-h"><div><p>${saluto()}</p><h1>${esc(pr.nome||'Ciao')}</h1></div><button class="ib bd" data-act="go" data-v="profilo" aria-label="Profilo e impostazioni">${ic('user',20)}</button></div>
  <div class="main">
   <div class="grid2"><div class="kpi blue"><p>Da incassare</p><b>${eur0(sum(daInc,fTot))}</b><p class="xs">${daInc.length} ${proSi()?'fatture aperte':'documenti aperti'}</p></div>
   <div class="kpi"><p>Guadagno del mese</p><b class="ok">${eur0(guad)}</b><p class="xs">lavori finiti, dopo gli acquisti</p></div></div>
   <button class="btn pri xl" style="width:100%" data-act="nuovoP">${ic('plus',20,2.4)}Nuovo preventivo</button>
   ${todo.length?`<h2 class="sec">Da fare</h2><div class="card">${todo.slice(0,5).join('')}</div>`:''}
   <div class="row"><h2 class="sec sp">Preventivi recenti</h2>${S.preventivi.length?'<button class="del" style="color:var(--blue)" data-act="tab" data-v="prev">Vedi tutti</button>':''}</div>
   ${recenti.length?`<div class="card">${recenti.map(rigaP).join('')}</div>`:`<div class="card empty">Ancora nessun preventivo.<br>Tocca il tasto qui sotto per farne uno.</div>`}
   ${!NATIVO&&S.preventivi.length<FREE+1?`<p class="hint" style="text-align:center">Beta di prova: tutto sbloccato. Nella versione finale i primi ${FREE} preventivi sono gratis.</p>`:''}${VENDITA()&&!S.pro&&S.preventivi.length<FREE?`<p class="hint" style="text-align:center">Ti restano ${FREE-S.preventivi.length} preventivi gratis.</p>`:''}
  </div>
  <p class="hint" style="text-align:center;font-size:12px;padding:0 0 12px">Stukko ${VER()}</p>
  ${nav('home')}</div>`}
const saluto=()=>{const h=new Date().getHours();return h<13?'Buongiorno':h<18?'Buon pomeriggio':'Buonasera'};
const rigaP=p=>`<button class="li" data-act="apriP" data-id="${p.id}"><span class="sp"><b>${esc(nomeCli(p))}</b><span class="small mute">${esc(titoli(p))} · ${fmtD(p.data)}</span></span><span class="r"><b>${eur0(pTot(p))}</b>${tagP(p)}</span></button>`;

/* ---------- LISTA PREVENTIVI ---------- */
function scrPrev(){
  const f=UI.filtroP,q=UI.q.toLowerCase();
  let l=S.preventivi.filter(p=>(f==='tutti'||p.stato===f)&&(!q||(nomeCli(p)+' '+titoli(p)+' '+p.cliente.indirizzo).toLowerCase().includes(q)));
  l.sort((a,b)=>(b.data||'').localeCompare(a.data||'')||b.numero-a.numero);
  const cnt=s=>S.preventivi.filter(p=>p.stato===s).length;
  return `<div class="scr"><div class="home-h"><h1>Preventivi</h1><button class="btn pri" data-act="nuovoP">${ic('plus',18,2.4)}Nuovo</button></div>
  <div class="main"><label class="row card" style="padding:0 12px;min-height:46px">${ic('search',18)}<input class="i" style="border:0;min-height:44px;padding:0" placeholder="Cerca cliente o lavoro" data-act="q" value="${esc(UI.q)}" aria-label="Cerca"></label>
  <div class="chips">${[['tutti','Tutti'],['bozza','Bozze '+cnt('bozza')],['inviato','In attesa '+cnt('inviato')],['accettato','In corso '+cnt('accettato')],['finito','Finiti '+cnt('finito')],['rifiutato','Rifiutati']].map(([k,t])=>`<button class="chip ${f===k?'on':''}" data-act="filtroP" data-v="${k}">${t}</button>`).join('')}</div>
  ${l.length?`<div class="card">${l.map(rigaP).join('')}</div>`:'<div class="card empty">Nessun preventivo qui.</div>'}</div>${nav('prev')}</div>`}

/* ---------- SCHEDA PREVENTIVO (apre il passo giusto o il cantiere) ---------- */
function apriP(id){const p=S.preventivi.find(x=>x.id===id);if(!p)return;if(wf(p)&&p.stato==='accettato')go('cantiere',{id});else go('riep',{id})}
function scrRiep(){const p=P();if(!p)return scrHome();
  const ss=sezioniCliente(p);
  return `<div class="scr"><div class="top"><div class="toprow"><button class="ib" data-act="back" aria-label="Indietro">${ic('back')}</button><div class="tt"><p>Preventivo n. ${p.numero} · ${fmtD(p.data)}</p><h1>${esc(nomeCli(p))}</h1></div>${tagP(p)}</div></div>
  <div class="main">
   <div class="card pad"><div class="row"><span class="sp mute">Totale</span><b class="big">${eur(pTotCli(p))}</b></div><p class="hint">${esc(titoli(p))}${pSconto(p)?' · sconto '+eur(pSconto(p)):''}</p></div>
   <div class="card">
    <button class="li" data-act="step" data-v="1">${ic('user',20)}<span class="sp"><b>Cliente</b><span class="small mute">${esc(p.cliente.indirizzo||'—')}</span></span>${ic('next',18)}</button>
    <button class="li" data-act="step" data-v="2">${ic('doc',20)}<span class="sp"><b>Lavori</b><span class="small mute">${p.lavori.length} ${p.lavori.length===1?'lavoro':'lavori'}</span></span>${ic('next',18)}</button>
    <button class="li" data-act="step" data-v="3">${ic('cart',20)}<span class="sp"><b>Materiale</b><span class="small mute">${eur0(sum(p.lavori,gMatCosto))} da comprare</span></span>${ic('next',18)}</button>
    <button class="li" data-act="step" data-v="4">${ic('send',20)}<span class="sp"><b>Controlla e invia</b><span class="small mute">PDF per il cliente</span></span>${ic('next',18)}</button>
   </div>
   <h2 class="sec">Risposta del cliente</h2>
   <div class="grid2"><button class="btn ${p.stato==='accettato'?'pri':''}" data-act="stato" data-v="accettato">Ha accettato</button><button class="btn ${p.stato==='rifiutato'?'red':''}" data-act="stato" data-v="rifiutato">Ha rifiutato</button></div>
   ${p.stato==='finito'?`<button class="btn" data-act="cantiere" data-id="${p.id}">Apri il cantiere chiuso</button><button class="btn pri" data-act="nuovaF" data-id="${p.id}">${proSi()?'Prepara fattura':'Prepara ricevuta'}</button>`:''}
   <div class="row" style="margin-top:6px"><button class="btn" data-act="duplica" style="flex:1">Duplica</button><button class="btn red" data-act="eliminaP" style="flex:1">${ic('trash',18)}Elimina</button></div>
  </div></div>`}

/* ---------- PASSI ---------- */
function topStep(p,n,titolo){return `<div class="top"><div class="toprow"><button class="ib" data-act="${n===1?'chiudiWiz':'step'}" data-v="${n-1}" aria-label="${n===1?'Chiudi':'Indietro'}">${ic(n===1?'x':'back')}</button><div class="tt"><p>Passo ${n} di 4${p.cliente.nome?' · '+esc(p.cliente.nome.split(' ').slice(-1)[0]):''}</p><h1>${titolo}</h1></div><div class="tot"><p>Totale</p><b data-o="tot">${eur0(pTot(p))}</b></div></div><div class="steps">${[1,2,3,4].map(i=>`<i class="${i<=n?'on':''}"></i>`).join('')}</div></div>`}
function scrStep1(){const p=P(),c=p.cliente;return `<div class="scr">${topStep(p,1,'Cliente')}<div class="main">
  <label class="f">Nome e cognome<input class="i" data-t="cli" data-k="nome" value="${esc(c.nome)}" autocomplete="off" placeholder="Es. Laura Bianchi"></label>
  <label class="f">Telefono<input class="i" data-t="cli" data-k="tel" value="${esc(c.tel)}" inputmode="tel" autocomplete="off"></label>
  <label class="f">Indirizzo del lavoro<input class="i" data-t="cli" data-k="indirizzo" value="${esc(c.indirizzo)}" placeholder="Via, città" autocomplete="off"></label>
  <label class="f">Data<input class="i" type="date" data-t="p" data-k="data" value="${esc(p.data)}"></label>
  <label class="f">Note per il cliente <span class="small mute" style="font-weight:400">(vanno sul preventivo)</span><textarea class="i" data-t="p" data-k="note" placeholder="Es. tempi, condizioni">${esc(p.note)}</textarea></label>
  ${proSi()?'<p class="hint">Codice fiscale e codice destinatario del cliente li chiedo solo quando prepari la fattura.</p>':''}
 </div><div class="foot"><button class="btn pri xl" data-act="step" data-v="2">Avanti: i lavori ${ic('next',20,2.4)}</button></div></div>`}
function scrStep2(){const p=P();if(!p.lavori.length)p.lavori.push(nuovoLavoro());
  return `<div class="scr">${topStep(p,2,'Lavori')}<div class="main">${p.lavori.map((g,gi)=>lavHTML(p,g,gi)).join('')}
  <button class="btn" data-act="addLav">${ic('plus',18)}Aggiungi un altro lavoro</button></div>
  <div class="foot"><button class="btn pri xl" data-act="step" data-v="3">Avanti: il materiale ${ic('next',20,2.4)}</button></div></div>`}
function lavHTML(p,g,gi){
  const open=UI.openLav[g.id]!==false,col=GC[gi%GC.length],has=t=>g.voci.some(v=>v.tipo===t);
  if(!open)return `<section class="card lav"><button class="lavh chiuso" data-act="togLav" data-gi="${gi}" aria-expanded="false"><span class="gn" style="background:${col}">${gi+1}</span><span class="sp"><b style="font-size:16px;display:block">${esc(g.titolo||'Lavoro senza titolo')}</b><span class="small mute">${g.voci.length} voci · tocca per aprire</span></span><b data-o="g${gi}">${eur0(gTot(g))}</b>${ic('down',20)}</button></section>`;
  const ord=g.voci.map((v,vi)=>[v,vi]).sort((a,b)=>(a[0].tipo?1:0)-(b[0].tipo?1:0));
  return `<section class="card lav"><div class="lavh"><span class="gn" style="background:${col}">${gi+1}</span><input class="lavt" data-t="g" data-gi="${gi}" data-k="titolo" value="${esc(g.titolo)}" placeholder="Titolo, es. Posa pavimento" aria-label="Titolo del lavoro"><b data-o="g${gi}" style="white-space:nowrap">${eur0(gTot(g))}</b><button class="ib" style="width:36px;height:36px" data-act="togLav" data-gi="${gi}" aria-label="Riduci">${ic('up',20)}</button></div>
  <div class="lb">${ord.map(([v,vi])=>voceHTML(g,gi,v,vi)).join('')||'<p class="hint" style="padding:12px 0">Nessuna voce: aggiungine una dal listino.</p>'}</div>
  <div class="lbt"><button class="btn dash" data-act="sheetVoce" data-gi="${gi}">${ic('plus',18)}Aggiungi voce dal listino</button>
   <div class="chips"><button class="chip ${has('consumo')?'bl':''}" data-act="extra" data-gi="${gi}" data-v="consumo">${has('consumo')?'✓ ':''}Materiale di consumo</button><button class="chip ${has('smalt')?'bl':''}" data-act="extra" data-gi="${gi}" data-v="smalt">${has('smalt')?'✓ ':''}Smaltimento rifiuti</button><button class="chip ${g.viaggio.on?'bl':''}" data-act="extra" data-gi="${gi}" data-v="viaggio">${g.viaggio.on?'✓ ':''}Viaggio</button></div>
   ${g.viaggio.on?`<div class="viola" style="flex-direction:column;gap:10px">
     <span class="row">${ic('eye',18)}<span>Viaggio nascosto nei prezzi: <b data-o="via${gi}">${eur(gVia(g))}</b></span></span>
     <div class="grid2"><label class="f" style="color:var(--viola)">Km da casa (andata)<input class="i" data-t="via" data-gi="${gi}" data-k="km" value="${esc(g.viaggio.km)}" inputmode="decimal" placeholder="0"></label><label class="f" style="color:var(--viola)">Quante volte vai<input class="i" data-t="via" data-gi="${gi}" data-k="viaggi" value="${esc(g.viaggio.viaggi)}" inputmode="decimal" placeholder="es. 3"></label></div>
     <div class="grid2"><label class="f" style="color:var(--viola)">€ per km<input class="i" data-t="via" data-gi="${gi}" data-k="tariffa" value="${esc(g.viaggio.tariffa)}" inputmode="decimal"></label><label class="chk" style="align-self:end"><input type="checkbox" data-t="via" data-gi="${gi}" data-k="ar" ${g.viaggio.ar?'checked':''}>Andata e ritorno</label></div></div>`:''}
   ${p.lavori.length>1?`<button class="del" data-act="delLav" data-gi="${gi}">Togli questo lavoro</button>`:''}</div></section>`}
function voceHTML(g,gi,v,vi){const u=U(v.unita),a=`data-gi="${gi}" data-vi="${vi}"`;
  if(UI.openVoce===v.id)return `<div class="vedit"><label class="f full">Voce<input class="i" data-t="v" ${a} data-k="nome" value="${esc(v.nome)}"></label>
   <label class="f">Quantità ${u[0]?'('+u[0]+')':''}<input class="i" data-t="v" ${a} data-k="qta" value="${esc(v.qta)}" inputmode="decimal" data-r="v"></label>
   <label class="f">Prezzo ${u[1]}<input class="i" data-t="v" ${a} data-k="prezzo" value="${esc(v.prezzo)}" inputmode="decimal"></label>
   <label class="f full">Si calcola<select class="i" data-t="v" ${a} data-k="unita" data-rr="1">${Object.entries(UNLAB).map(([k,l])=>`<option value="${k}" ${v.unita===k?'selected':''}>${l}</option>`).join('')}</select></label>
   <div class="full row"><button class="del" data-act="delVoce" ${a}>Togli voce</button><span class="sp"></span><button class="btn pri" data-act="chiudiVoce">Fatto</button></div></div>`;
  return `<button class="voce" data-act="apriVoce" data-id="${v.id}"><span><b>${esc(v.nome||'Voce senza nome')}</b><span class="small mute">${v.unita==='corpo'?'a corpo':`${fq(num(v.qta))} ${u[0]} × ${eur(num(v.prezzo))}${u[1].slice(1)}`}${num(v.qta)?'':' · <span class="warn">metti la quantità</span>'}</span></span><b style="font-size:15px;font-weight:600;white-space:nowrap" data-o="v${gi}_${vi}">${eur(num(v.prezzo)*num(v.qta))}</b></button>`}
function scrStep3(){const p=P();return `<div class="scr">${topStep(p,3,'Materiale')}<div class="main">
  ${p.lavori.map((g,gi)=>`<section class="card pad" style="display:flex;flex-direction:column;gap:12px">
   <div class="row"><span class="gn" style="background:${GC[gi%GC.length]}">${gi+1}</span><b class="sp" style="font-size:17px">${esc(g.titolo||'Lavoro '+(gi+1))}</b></div>
   <div class="seg" style="grid-template-columns:1fr 1fr" role="group" aria-label="Chi compra il materiale"><button class="${!g.matCliente?'on':''}" data-act="matCli" data-gi="${gi}" data-v="0">Lo compro io</button><button class="${g.matCliente?'on':''}" data-act="matCli" data-gi="${gi}" data-v="1">Lo compra il cliente</button></div>
   <div>${g.materiali.map((m,mi)=>`<div class="row" style="padding:6px 0;border-bottom:1px solid var(--line2)"><input class="i sp" data-t="m" data-gi="${gi}" data-mi="${mi}" data-k="nome" value="${esc(m.nome)}" placeholder="Es. primer, pittura" aria-label="Materiale"><input class="i" style="width:96px;text-align:right" data-t="m" data-gi="${gi}" data-mi="${mi}" data-k="prev" value="${esc(m.prev)}" inputmode="decimal" placeholder="€" aria-label="Costo previsto"><button class="ib" style="width:36px" data-act="delMat" data-gi="${gi}" data-mi="${mi}" aria-label="Togli">${ic('x',18)}</button></div>`).join('')}</div>
   <button class="btn dash" data-act="addMat" data-gi="${gi}">${ic('plus',18)}Aggiungi materiale</button>
   ${!g.matCliente?`<div class="stat3"><div><p>Lo paghi</p><b data-o="mc${gi}">${eur0(gMatCosto(g))}</b></div><div><p>Ricarico</p><b><input class="i" style="min-height:30px;width:52px;padding:0 4px;text-align:center;font-weight:700" data-t="g" data-gi="${gi}" data-k="ricarico" value="${esc(g.ricarico)}" inputmode="decimal" aria-label="Ricarico percentuale"> %</b></div><div style="background:var(--okbg)"><p class="ok">Al cliente</p><b class="ok" data-o="mp${gi}">${eur0(gMatPrev(g))}</b></div></div>`
     :`<div class="viola">${ic('eye',18)}<span>Non guadagni il ricarico (${esc(g.ricarico)}%): aggiungo <b data-o="man${gi}">${eur(gMancato(g))}</b> ai prezzi dei lavori, senza mostrarlo.</span></div>`}
  </section>`).join('')}
  <p class="hint">Scrivi il costo che pensi di spendere. Quando lo compri, nel cantiere segni quanto hai speso davvero.</p>
 </div><div class="foot"><button class="btn pri xl" data-act="step" data-v="4">Avanti: controlla e invia ${ic('next',20,2.4)}</button></div></div>`}
function scrStep4(){const p=P(),ss=sezioniCliente(p);return `<div class="scr">${topStep(p,4,'Controlla e invia')}<div class="main">
  <section class="pdfprev" aria-label="Quello che vede il cliente"><div class="row"><b class="sp">Quello che vede il cliente</b><span class="tag t-inviato">PDF</span></div>
   ${ss.map(s=>`<div class="sh">${esc(s.titolo.toUpperCase())}</div>${s.rows.map(r=>`<div class="r"><span>${esc(r.desc)}${qCli(r)?' · '+qCli(r):''}</span><span>${eur(r.tot)}</span></div>`).join('')}${s.nota?`<div class="small mute" style="font-style:italic">${esc(s.nota)}</div>`:''}`).join('')||'<p class="hint">Nessuna voce con quantità e prezzo.</p>'}
   ${pSconto(p)?`<div class="r" style="border-top:1px solid var(--line);padding-top:6px;margin-top:4px"><span>Totale lavori</span><span>${eur(totCli(ss))}</span></div><div class="r ok"><span>Sconto</span><span>− ${eur(pSconto(p))}</span></div>`:''}
   <div class="r" style="${pSconto(p)?'':'border-top:1px solid var(--line);padding-top:6px;margin-top:4px;'}font-size:16px"><b>Totale</b><b>${eur(pTotCli(p))}</b></div></section>
  <section class="card pad" style="display:flex;flex-direction:column;gap:10px">
   <label class="chk" style="font-weight:600"><input type="checkbox" data-act="arrotOn" ${p.arrot?'checked':''}>Arrotonda il totale per difetto</label>
   ${p.arrot?`<div class="chips">${['10','50','100'].map(v=>`<button class="chip ${String(p.arrot)===v?'on':''}" data-act="arrot" data-v="${v}">a ${v} €</button>`).join('')}</div>
   <p class="hint">${pSconto(p)?`Sconto di <b>${eur(pSconto(p))}</b>: il cliente paga ${eur(pTotCli(p))}. Lo sconto compare nel preventivo e poi in fattura.`:'Il totale è già tondo: nessuno sconto.'}</p>`:''}
  </section>
  <section class="card pad" style="background:var(--violabg);border-color:var(--violabg);color:#2f2160;display:flex;flex-direction:column;gap:6px">
   <div class="row"><span class="row sp small" style="font-weight:700;gap:6px">${ic('lock',16)}Solo per te</span><span class="small">Guadagno previsto</span></div>
   <div class="row"><span class="sp small">Materiale da comprare: ${eur0(sum(p.lavori,gMatCosto))}</span><b style="font-size:24px;color:var(--ok)">${eur0(pGuadPrev(p))}</b></div>
   ${pVia(p)||pMancato(p)||pRicarico(p)?`<p class="small" style="margin:0">${[pVia(p)?'viaggio '+eur0(pVia(p))+' nascosto nei prezzi':'',pRicarico(p)?'ricarico sul materiale '+eur0(pRicarico(p)):'',pMancato(p)?'ricarico perso '+eur0(pMancato(p))+' aggiunto ai prezzi':''].filter(Boolean).join(' · ')}</p>`:''}
  </section>
 </div><div class="foot"><button class="btn pri xl" data-act="inviaP">${ic('send',20)}Invia al cliente</button><div class="grid2"><button class="btn" data-act="pdfP">Salva PDF</button><button class="btn" data-act="testoP">Copia testo</button></div></div></div>`}

/* ---------- CANTIERI ---------- */
function scrCantieri(){const l=S.preventivi.filter(p=>p.stato==='accettato'),fin=S.preventivi.filter(p=>p.stato==='finito').slice(-5).reverse();
 return `<div class="scr"><div class="home-h"><h1>Cantieri</h1></div><div class="main">
 ${l.length?`<div class="card">${l.map(p=>`<button class="li" data-act="cantiere" data-id="${p.id}"><span class="sp"><b>${esc(nomeCli(p))} · ${esc(titoli(p))}</b><span class="small mute">Fatto ${eur0(pFatto(p))} su ${eur0(pTot(p))}</span></span>${ic('next',18)}</button>`).join('')}</div>`:'<div class="card empty">Nessun cantiere in corso.<br>Quando un cliente accetta un preventivo, segnalo come «Ha accettato» e lo trovi qui.</div>'}
 ${fin.length?`<h2 class="sec">Finiti di recente</h2><div class="card">${fin.map(p=>`<button class="li" data-act="cantiere" data-id="${p.id}"><span class="sp"><b>${esc(nomeCli(p))}</b><span class="small mute">${esc(titoli(p))}</span></span><span class="r small ok" style="font-weight:600">Guadagno ${eur0(pFatto(p)-pSpeso(p))}</span></button>`).join('')}</div>`:''}
 </div>${nav('cantieri')}</div>`}
function scrCantiere(){const p=P();if(!p)return scrHome();const tot=pTot(p),sp=pSpeso(p),dc=pDaComprare(p),lib=tot-sp-dc,pc=x=>tot>0?Math.max(0,Math.min(100,x/tot*100)):0;
 const fin=p.stato==='finito';
 return `<div class="scr"><div class="top"><div class="toprow"><button class="ib" data-act="back" aria-label="Indietro">${ic('back')}</button><div class="tt"><p>${esc(nomeCli(p))}${p.cliente.indirizzo?' · '+esc(p.cliente.indirizzo):''}</p><h1>${esc(titoli(p))}</h1></div>${tagP(p)}</div></div>
 <div class="main">
  <section class="card pad" style="display:flex;flex-direction:column;gap:8px">
   <div class="row small mute"><span class="sp">Preventivo ${eur0(tot)}</span><span>Guadagno attuale</span></div>
   <div class="row"><b class="sp" data-o="lib">${lib<0?'Sforato di '+eur0(-lib):'Ti resta libero '+eur0(lib)}</b><b style="font-size:22px" class="ok" data-o="gatt">${eur0(pFatto(p)-sp)}</b></div>
   <div class="bar ${lib<0?'over':''}" role="img" aria-label="Speso ${eur0(sp)}, da comprare ${eur0(dc)}"><span style="width:${pc(sp)}%;background:#c43c3c"></span><span style="width:${pc(dc)}%;background:#f0a531"></span></div>
   <div class="leg"><span><i style="background:#c43c3c"></i>Speso <span data-o="sp">${eur0(sp)}</span></span><span><i style="background:#f0a531"></i>Da comprare <span data-o="dc">${eur0(dc)}</span></span><span><i style="background:#5fb488"></i>Libero</span></div>
  </section>
  ${p.lavori.some(g=>!g.matCliente&&g.materiali.length)?`<section class="card" style="padding:10px 14px"><h2 class="sec" style="margin-bottom:4px">Lista della spesa</h2>
   ${p.lavori.map((g,gi)=>g.matCliente?'':g.materiali.map((m,mi)=>`<div class="row" style="min-height:48px;border-bottom:1px solid var(--line2)"><label class="chk sp"><input type="checkbox" data-act="compra" data-gi="${gi}" data-mi="${mi}" ${comprato(m)?'checked':''}><span style="${comprato(m)?'color:var(--mute);text-decoration:line-through':'font-weight:600'}">${esc(m.nome||'Materiale')}</span></label>${comprato(m)?`<input class="i" style="width:92px;min-height:38px;text-align:right" data-t="m" data-gi="${gi}" data-mi="${mi}" data-k="speso" value="${esc(m.speso)}" inputmode="decimal" aria-label="Speso davvero">`:`<span class="small warn">circa ${eur0(num(m.prev))}</span>`}</div>`).join('')).join('')}
   <p class="hint" style="padding-top:8px">Spunta quando compri e scrivi quanto hai speso davvero.</p></section>`:''}
  <section class="card" style="padding:12px 14px;display:flex;flex-direction:column;gap:12px"><h2 class="sec">Lavoro fatto</h2>
   ${p.lavori.map((g,gi)=>[...g.voci.map((v,vi)=>{const q=num(v.qta),f=num(v.fatto),pc2=q?Math.min(100,f/q*100):0;return `<div style="display:flex;flex-direction:column;gap:6px"><div class="row small"><span class="sp">${esc(v.nome)}</span><input class="i fat" style="width:74px;min-height:36px;text-align:right" data-t="v" data-gi="${gi}" data-vi="${vi}" data-k="fatto" value="${esc(v.fatto)}" inputmode="decimal" aria-label="Fatto"><span style="white-space:nowrap">/ ${fq(q)} ${U(v.unita)[0]}</span></div><div class="prog"><i style="width:${pc2}%"></i></div></div>`}),
     g.viaggio.on?`<div class="row small"><span class="sp">${ic('car',18)} Viaggi fatti</span><input class="i fat" style="width:74px;min-height:36px;text-align:right" data-t="via" data-gi="${gi}" data-k="fatti" value="${esc(g.viaggio.fatti)}" inputmode="decimal" aria-label="Viaggi fatti"><span>/ ${fq(num(g.viaggio.viaggi))}</span></div>`:''].join('')).join('')}
   <button class="btn" data-act="tuttoFatto">Segna tutto come fatto</button></section>
 </div>
 <div class="foot">${fin?`<button class="btn pri xl" data-act="nuovaF" data-id="${p.id}">${proSi()?'Prepara fattura':'Prepara ricevuta'}</button><button class="btn" data-act="riapri">Riapri il cantiere</button>`
   :`<div class="grid2"><button class="btn" data-act="acconto" data-id="${p.id}">${proSi()?'Fattura di acconto':'Ricevuta di acconto'}</button><button class="btn pri" data-act="finito">Lavoro finito</button></div>`}</div></div>`}

/* ---------- FATTURE ---------- */
const docName=f=>f.tipo==='ricevuta'?'Ricevuta':'Fattura';
function scrFatture(){
 const fl=UI.filtroF,anno=today().slice(0,4);
 const daInc=S.fatture.filter(f=>f.stato!=='pagata'),scad=S.fatture.filter(fScaduta),inc=S.fatture.filter(f=>f.stato==='pagata'&&(f.pagataIl||'').startsWith(anno));
 const daEm=S.preventivi.filter(p=>p.stato==='finito'&&fatturato(p)<pFatto(p)-0.5);
 let l=S.fatture.filter(f=>fl==='tutte'||(fl==='aperte'&&f.stato!=='pagata')||(fl==='scadute'&&fScaduta(f))||(fl==='pagate'&&f.stato==='pagata'));
 l.sort((a,b)=>(b.data||'').localeCompare(a.data||'')||b.numero-a.numero);
 return `<div class="scr"><div class="home-h"><h1>${proSi()?'Fatture':'Ricevute'}</h1>${S.fatture.length?'<button class="btn" data-act="csv">Per il commercialista</button>':''}</div><div class="main">
 <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px"><div class="kpi" style="padding:10px"><p class="xs">Da incassare</p><b style="font-size:17px">${eur0(sum(daInc,fTot))}</b></div><div class="kpi" style="padding:10px;background:var(--redbg);border-color:var(--redbg)"><p class="xs red">Scadute</p><b style="font-size:17px" class="red">${eur0(sum(scad,fTot))}</b></div><div class="kpi" style="padding:10px"><p class="xs">Incassato ${anno}</p><b style="font-size:17px" class="ok">${eur0(sum(inc,fTot))}</b></div></div>
 ${daEm.map(p=>`<button class="li card" style="background:var(--blue2);border-color:#b8d1f3" data-act="nuovaF" data-id="${p.id}"><span class="ico" style="background:var(--blue);color:#fff">${ic('plus',20,2.4)}</span><span class="sp"><b>Da fare: ${esc(nomeCli(p))}</b><span class="small" style="color:#3d5577">Lavoro finito · ${eur0(pFatto(p)-fatturato(p))}</span></span><span style="font-weight:700;color:var(--blue)">Prepara</span></button>`).join('')}
 <div class="seg" style="grid-template-columns:repeat(4,1fr)">${[['tutte','Tutte'],['aperte','Aperte'],['scadute','Scadute'],['pagate','Pagate']].map(([k,t])=>`<button class="${fl===k?'on':''}" data-act="filtroF" data-v="${k}">${t}</button>`).join('')}</div>
 ${l.length?`<div class="card">${l.map(f=>`<button class="li" data-act="apriF" data-fid="${f.id}"><span class="sp"><b>${docName(f)} n. ${f.numero} · ${esc(f.cliente.nome||'')} ${esc(f.cliente.cognome||'')}</b><span class="small ${fScaduta(f)?'red':f.stato==='pagata'?'mute':'warn'}" style="font-weight:600">${f.stato==='pagata'?'Pagata il '+fmtD(f.pagataIl):fScaduta(f)?'Scaduta da '+daysFrom(f.scadenza)+' giorni':f.tipo!=='ricevuta'&&f.stato==='preparata'?'Da inviare all\'Agenzia entro il '+fmtD(addDays(f.data,12)):'Scade il '+fmtD(f.scadenza)}</span></span><span class="r"><b>${eur0(fTot(f))}</b>${f.stato==='pagata'?'<br><span class="xs ok" style="font-weight:700">Pagata</span>':''}</span></button>`).join('')}</div>`:`<div class="card empty">Nessun documento ancora.<br>Si preparano dal cantiere, quando un lavoro è finito.</div>`}
 </div>${nav('fatture')}</div>`}
function nuovaFattura(p,acconto){
  const pr=S.profilo,tipo=pr.piva?'fattura':'ricevuta',anno=today().slice(0,4);
  const prev=S.fatture.filter(f=>f.prevId===p.id);
  const parts=p.cliente.nome.trim().split(/\s+/),cognome=parts.length>1?parts.pop():'',nome=parts.join(' ');
  const last=[...S.fatture].reverse().find(f=>f.cliente&&f.cliente.nome+' '+f.cliente.cognome===nome+' '+cognome)||null;
  let righe;
  if(acconto){righe=[{desc:`Acconto su preventivo n. ${p.numero} del ${fmtD(p.data)} (${titoli(p)})`,unita:'corpo',qta:1,prezzo:r2(pTot(p)*0.3),tot:r2(pTot(p)*0.3)}]}
  else{righe=[];sezioniCliente(p).forEach(s=>s.rows.forEach(r=>righe.push({...r,desc:(p.lavori.length>1?s.titolo+' – ':'')+r.desc})));const sc=pSconto(p);if(sc)righe.push({desc:'Sconto',unita:'corpo',qta:1,prezzo:-sc,tot:-sc})}
  const f={id:uid(),tipo,acconto:!!acconto,numero:(S.numF[anno]||0)+1,anno,data:today(),prevId:p.id,stato:'bozza',
   cliente:{nome,cognome,cf:last?last.cliente.cf:'',piva:last?last.cliente.piva:'',azienda:false,indirizzo:p.cliente.indirizzo,cap:last?last.cliente.cap:'',comune:last?last.cliente.comune:'',prov:last?last.cliente.prov:'',codDest:last?last.cliente.codDest:'',pec:last?last.cliente.pec:''},
   righe,acconti:acconto?[]:prev.filter(x=>x.acconto).map(x=>({numero:x.numero,data:x.data,importo:fImp(x)})),
   iva:pr.regime==='ordinario'&&pr.piva?'10':'forf',bollo:false,bolloCliente:true,scadGiorni:30,pagamento:'bonifico',scadenza:''};
  f.bollo=autoBollo(f);return f;
}
const autoBollo=f=>(f.tipo==='ricevuta'||f.iva==='forf')&&r2(sum(f.righe,r=>r.tot)-sum(f.acconti||[],a=>a.importo))>77.47;
function scrFattura(){const f=F();if(!f)return scrFatture();const c=f.cliente,ric=f.tipo==='ricevuta',bz=f.stato==='bozza';
 const dis=bz?'':'disabled';
 return `<div class="scr"><div class="top"><div class="toprow"><button class="ib" data-act="back" aria-label="Indietro">${ic('back')}</button><div class="tt"><p>${esc(c.nome)} ${esc(c.cognome)}</p><h1>${bz?'Prepara '+docName(f).toLowerCase():docName(f)} n. ${f.numero}</h1></div></div></div>
 <div class="main">
  ${!bz?`<div class="info">${ic('info',18)}<span>Documento già creato: per modificarlo crea una nota di credito con il tuo commercialista. Qui puoi riscaricare i file e segnare pagamento e invio.</span></div>`:''}
  <section class="card pad" style="display:flex;flex-direction:column;gap:6px;font-size:15px">
   ${f.righe.map((r,i)=>`<div class="row"><span class="sp">${esc(r.desc)}${qCli(r)?' · '+qCli(r):''}</span><span style="white-space:nowrap">${eur(r.tot)}</span></div>`).join('')}
   ${(f.acconti||[]).map(a=>`<div class="row mute"><span class="sp">Acconto già ${ric?'ricevuto':'fatturato'} (n. ${a.numero})</span><span>− ${eur(a.importo)}</span></div>`).join('')}
   ${fIva(f)?`<div class="row mute"><span class="sp">IVA ${fIvaPerc(f)}%</span><span>${eur(fIva(f))}</span></div>`:''}
   ${fBollo(f)?`<div class="row mute"><span class="sp">Imposta di bollo</span><span>${eur(2)}</span></div>`:''}
   <div class="row" style="border-top:1px solid var(--line);padding-top:8px"><b class="sp" style="font-size:16px">Da pagare</b><b style="font-size:20px" data-o="ftot">${eur(fTot(f))}</b></div>
  </section>
  <h2 class="sec">Cliente</h2>
  ${ric?'':`<div class="seg" style="grid-template-columns:1fr 1fr"><button class="${!c.azienda?'on':''}" data-act="fAz" data-v="0" ${dis}>Privato</button><button class="${c.azienda?'on':''}" data-act="fAz" data-v="1" ${dis}>Azienda / P.IVA</button></div>`}
  ${c.azienda?`<label class="f">Ragione sociale<input class="i" data-t="fc" data-k="nome" value="${esc(c.nome)}" ${dis}></label><label class="f">Partita IVA<input class="i" data-t="fc" data-k="piva" value="${esc(c.piva)}" inputmode="numeric" ${dis}></label>`
   :`<div class="grid2"><label class="f">Nome<input class="i" data-t="fc" data-k="nome" value="${esc(c.nome)}" ${dis}></label><label class="f">Cognome<input class="i" data-t="fc" data-k="cognome" value="${esc(c.cognome)}" ${dis}></label></div>`}
  <label class="f">Codice fiscale${ric?' (facoltativo)':''}<input class="i" data-t="fc" data-k="cf" value="${esc(c.cf)}" autocapitalize="characters" ${dis}></label>
  <label class="f">Indirizzo<input class="i" data-t="fc" data-k="indirizzo" value="${esc(c.indirizzo)}" ${dis}></label>
  <div style="display:grid;grid-template-columns:1fr 2fr 1fr;gap:8px"><label class="f">CAP<input class="i" data-t="fc" data-k="cap" value="${esc(c.cap)}" inputmode="numeric" ${dis}></label><label class="f">Comune<input class="i" data-t="fc" data-k="comune" value="${esc(c.comune)}" ${dis}></label><label class="f">Prov.<input class="i" data-t="fc" data-k="prov" value="${esc(c.prov)}" maxlength="2" autocapitalize="characters" ${dis}></label></div>
  ${!ric&&c.azienda?`<div class="grid2"><label class="f">Codice destinatario<input class="i" data-t="fc" data-k="codDest" value="${esc(c.codDest)}" maxlength="7" autocapitalize="characters" ${dis}></label><label class="f">oppure PEC<input class="i" data-t="fc" data-k="pec" value="${esc(c.pec)}" inputmode="email" ${dis}></label></div>`:''}
  ${!ric&&!c.azienda?'<p class="hint">Cliente privato: uso il codice destinatario 0000000 e il cliente trova la fattura nella sua area riservata dell\'Agenzia delle Entrate.</p>':''}
  ${ric?'':`<h2 class="sec">IVA</h2><div class="chips">${[['forf','Forfettario, senza IVA'],['10','10%'],['22','22%']].map(([k,t])=>`<button class="chip ${f.iva===k?'on':''}" data-act="fIva" data-v="${k}" ${dis}>${t}</button>`).join('')}</div>`}
  ${(ric||f.iva==='forf')?`<label class="chk"><input type="checkbox" data-t="f" data-k="bollo" data-rr="1" ${f.bollo?'checked':''} ${dis}>Imposta di bollo da 2 €</label>${f.bollo?`<label class="chk" style="padding-left:32px"><input type="checkbox" data-t="f" data-k="bolloCliente" data-rr="1" ${f.bolloCliente?'checked':''} ${dis}>La paga il cliente (la aggiungo al totale)</label>`:''}<p class="hint">Di solito serve sopra 77,47 € senza IVA: l'ho messa in automatico. Verifica con il tuo commercialista.</p>`:''}
  <div class="grid2"><label class="f">Scadenza<select class="i" data-t="f" data-k="scadGiorni" ${dis}>${[0,15,30,60].map(d=>`<option value="${d}" ${+f.scadGiorni===d?'selected':''}>${d?d+' giorni':'Subito'}</option>`).join('')}</select></label><label class="f">Pagamento<select class="i" data-t="f" data-k="pagamento" ${dis}>${[['bonifico','Bonifico'],['contanti','Contanti'],['carta','Carta/POS']].map(([k,t])=>`<option value="${k}" ${f.pagamento===k?'selected':''}>${t}</option>`).join('')}</select></label></div>
  ${!ric?`<div class="info">${ic('info',18)}<span>Creo il file XML della fattura elettronica: lo carichi su Fatture e Corrispettivi (sito dell'Agenzia delle Entrate) o lo dai al commercialista. <b>Beta: prima di usarlo per fatture vere, fallo controllare dal commercialista.</b></span></div>`:''}
  ${!bz?`<div class="grid2"><button class="btn ${f.stato==='inviata'||f.stato==='pagata'?'pri':''}" data-act="fInviata">${f.stato==='preparata'?'Segna inviata':'Inviata ✓'}</button><button class="btn ${f.stato==='pagata'?'pri':''}" data-act="fPagata">${f.stato==='pagata'?'Pagata ✓':'Segna pagata'}</button></div>`:''}
  ${bz?`<button class="del" data-act="eliminaF">Elimina la bozza</button>`:''}
 </div>
 <div class="foot">${bz?`<button class="btn pri xl" data-act="creaF">${ric?'Crea la ricevuta':'Crea la fattura XML'}</button>`
  :`${!ric?'<button class="btn pri xl" data-act="xmlF">Salva il file XML</button>':''}<button class="btn ${ric?'pri xl':''}" data-act="pdfF">${ric?'Salva o invia la ricevuta (PDF)':'Copia PDF per il cliente'}</button>`}</div></div>`}
function validaF(f){const pr=S.profilo,c=f.cliente,e=[];
 if(f.tipo!=='ricevuta'){
  if(!/^\d{11}$/.test(pr.partitaIva))e.push('la tua partita IVA (11 cifre) nel profilo');
  if(!/^[A-Z0-9]{11,16}$/i.test(pr.cf))e.push('il tuo codice fiscale nel profilo');
  if(!pr.indirizzo||!/^\d{5}$/.test(pr.cap)||!pr.comune)e.push('il tuo indirizzo completo (via, CAP, comune) nel profilo');
  if(c.azienda){if(!c.nome)e.push('la ragione sociale del cliente');if(!/^\d{11}$/.test(c.piva||''))e.push('la partita IVA del cliente')}
  else{if(!c.nome||!c.cognome)e.push('nome e cognome del cliente');if(!/^[A-Z0-9]{16}$/i.test(c.cf||''))e.push('il codice fiscale del cliente (16 caratteri)')}
  if(!c.indirizzo||!/^\d{5}$/.test(c.cap||'')||!c.comune)e.push('indirizzo, CAP e comune del cliente');
  if(f.pagamento==='bonifico'&&!pr.iban)e.push('il tuo IBAN nel profilo (per il bonifico)');
 }else{if(!c.nome)e.push('il nome del cliente');if(!pr.nome)e.push('il tuo nome nel profilo')}
 if(!f.righe.length)e.push('almeno una voce');return e}

/* ---------- LISTINO ---------- */
function scrListino(){const cats=[...new Set(S.listino.map(l=>l.cat||'Altro'))];if(UI.catL&&!cats.includes(UI.catL))UI.catL='';
 const q=UI.qL.toLowerCase(),l=S.listino.filter(x=>(!UI.catL||(x.cat||'Altro')===UI.catL)&&(!q||x.nome.toLowerCase().includes(q)));const imp=S.imp;
 return `<div class="scr"><div class="home-h"><h1>Listino</h1><button class="btn pri" data-act="nuovaL">${ic('plus',18,2.4)}Voce</button></div><div class="main">
 <label class="row card" style="padding:0 12px;min-height:46px">${ic('search',18)}<input class="i" style="border:0;min-height:44px;padding:0" placeholder="Cerca una voce" data-act="qL" value="${esc(UI.qL)}" aria-label="Cerca una voce"></label>
 <div class="chips"><button class="chip ${!UI.catL?'on':''}" data-act="catL" data-v="">Tutte</button>${cats.map(c=>`<button class="chip ${UI.catL===c?'on':''}" data-act="catL" data-v="${esc(c)}">${esc(c)}</button>`).join('')}<button class="chip" data-act="go" data-v="mestieri">+ Mestiere</button></div>
 ${UI.catL?`<button class="btn dash" data-act="nuovaL">${ic('plus',18)}Aggiungi una voce a «${esc(UI.catL)}»</button>`:''}
 ${l.length?`<div class="card">${l.map(x=>`<button class="li" data-act="editL" data-id="${x.id}"><span class="sp"><b>${esc(x.nome)}</b><span class="small mute">${UNLAB[x.unita]}${UI.catL?'':' · '+esc(x.cat||'Altro')}</span></span><b class="r ${num(x.prezzo)?'':'warn'}">${num(x.prezzo)?eur(num(x.prezzo)):'da impostare'}</b></button>`).join('')}</div>`:'<div class="card empty">Nessuna voce.</div>'}
 <section class="card pad" style="display:flex;flex-direction:column;gap:10px"><h2 class="sec">Voci con la spunta</h2><p class="hint" style="margin-top:-4px">Prezzi di partenza: nel preventivo puoi cambiarli.</p>
  <div class="grid2"><label class="f">Materiale di consumo €<input class="i" data-t="imp" data-k="consumo" value="${esc(imp.consumo)}" inputmode="decimal"></label><label class="f">Smaltimento rifiuti €<input class="i" data-t="imp" data-k="smalt" value="${esc(imp.smalt)}" inputmode="decimal"></label></div>
  <div class="grid2"><label class="f">Viaggio €/km <span class="solo">nascosto</span><input class="i" data-t="imp" data-k="kmRate" value="${esc(imp.kmRate)}" inputmode="decimal"></label><label class="f">Ricarico materiale %<input class="i" data-t="imp" data-k="ricarico" value="${esc(imp.ricarico)}" inputmode="decimal"></label></div></section>
 </div>${nav('listino')}</div>`}
function sheetL(id){const x=S.listino.find(l=>l.id===id);if(!x)return;
 openSheet(`<div class="sheeth"><b class="sp" style="font-size:17px">Modifica voce</b><button class="ib" data-act="closeSheet" aria-label="Chiudi">${ic('x')}</button></div><div class="sheetc">
  <label class="f">Nome<input class="i" data-t="l" data-id="${x.id}" data-k="nome" value="${esc(x.nome)}"></label>
  <div class="grid2"><label class="f">Prezzo €<input class="i" data-t="l" data-id="${x.id}" data-k="prezzo" value="${esc(x.prezzo)}" inputmode="decimal"></label><label class="f">Si calcola<select class="i" data-t="l" data-id="${x.id}" data-k="unita">${Object.entries(UNLAB).map(([k,l])=>`<option value="${k}" ${x.unita===k?'selected':''}>${l}</option>`).join('')}</select></label></div>
  <label class="f">Categoria<input class="i" data-t="l" data-id="${x.id}" data-k="cat" value="${esc(x.cat)}" list="cats"></label><datalist id="cats">${[...new Set(S.listino.map(l=>l.cat))].map(c=>`<option value="${esc(c)}">`).join('')}</datalist>
  <button class="btn pri xl" data-act="closeSheet">Fatto</button><button class="del" data-act="delL" data-id="${x.id}">Elimina voce</button></div>`)}
function scrMestieri(){return `<div class="scr"><div class="top"><div class="toprow"><button class="ib" data-act="back" aria-label="Indietro">${ic('back')}</button><div class="tt"><h1>Aggiungi un mestiere</h1></div></div></div><div class="main">
 <p class="hint">Aggiungo al listino le voci di partenza di quel mestiere (le voci che hai già restano).</p>
 <div class="tiles">${Object.keys(MESTIERI).map(m=>{const on=S.profilo.mestieri.includes(m);return `<button class="tile ${on?'on':''}" data-act="addMest" data-v="${esc(m)}">${on?ic('check',20,2.4):''}${esc(m)}</button>`}).join('')}</div>
 <section class="card pad" style="display:flex;flex-direction:column;gap:10px"><h2 class="sec">Un mestiere che non c'è</h2>
  <label class="f">Nome del mestiere<input class="i" id="nuovoMest" placeholder="Es. Serramentista, Giardiniere" autocomplete="off"></label>
  <button class="btn pri" data-act="creaMest">${ic('plus',18,2.4)}Crea e aggiungi le sue voci</button>
  <p class="hint">Diventa una categoria del listino: le voci che aggiungi finiscono lì e le ritrovi quando fai un preventivo.</p></section></div></div>`}

/* ---------- PROFILO ---------- */
function scrProfilo(){const pr=S.profilo;return `<div class="scr"><div class="top"><div class="toprow"><button class="ib" data-act="back" aria-label="Indietro">${ic('back')}</button><div class="tt"><h1>Profilo e impostazioni</h1></div></div></div><div class="main">
 <section class="card pad" style="display:flex;flex-direction:column;gap:12px"><h2 class="sec">I tuoi dati</h2>
  <div class="grid2"><label class="f">Nome<input class="i" data-t="prof" data-k="nome" value="${esc(pr.nome)}"></label><label class="f">Cognome<input class="i" data-t="prof" data-k="cognome" value="${esc(pr.cognome)}"></label></div>
  <label class="f">Nome della ditta <span class="small mute" style="font-weight:400">(facoltativo)</span><input class="i" data-t="prof" data-k="ditta" value="${esc(pr.ditta)}" placeholder="Es. Lavori di casa"></label>
  <div class="grid2"><label class="f">Telefono<input class="i" data-t="prof" data-k="telefono" value="${esc(pr.telefono)}" inputmode="tel"></label><label class="f">Email<input class="i" data-t="prof" data-k="email" value="${esc(pr.email)}" inputmode="email"></label></div>
  <label class="f">Indirizzo<input class="i" data-t="prof" data-k="indirizzo" value="${esc(pr.indirizzo)}"></label>
  <div style="display:grid;grid-template-columns:1fr 2fr 1fr;gap:8px"><label class="f">CAP<input class="i" data-t="prof" data-k="cap" value="${esc(pr.cap)}" inputmode="numeric"></label><label class="f">Comune<input class="i" data-t="prof" data-k="comune" value="${esc(pr.comune)}"></label><label class="f">Prov.<input class="i" data-t="prof" data-k="prov" value="${esc(pr.prov)}" maxlength="2" autocapitalize="characters"></label></div>
 </section>
 <section class="card pad" style="display:flex;flex-direction:column;gap:12px"><h2 class="sec">Documenti</h2>
  <div class="seg" style="grid-template-columns:1fr 1fr"><button class="${pr.piva?'on':''}" data-act="piva" data-v="1">Ho la partita IVA</button><button class="${pr.piva===false?'on':''}" data-act="piva" data-v="0">Lavori occasionali</button></div>
  ${pr.piva?`<div class="seg" style="grid-template-columns:1fr 1fr"><button class="${pr.regime==='forfettario'?'on':''}" data-act="regime" data-v="forfettario">Forfettario</button><button class="${pr.regime==='ordinario'?'on':''}" data-act="regime" data-v="ordinario">Ordinario, con IVA</button></div>
   <label class="f">Partita IVA<input class="i" data-t="prof" data-k="partitaIva" value="${esc(pr.partitaIva)}" inputmode="numeric" maxlength="11"></label>`:''}
  <label class="f">Codice fiscale<input class="i" data-t="prof" data-k="cf" value="${esc(pr.cf)}" autocapitalize="characters" maxlength="16"></label>
  <label class="f">IBAN (per i bonifici)<input class="i" data-t="prof" data-k="iban" value="${esc(pr.iban)}" autocapitalize="characters"></label>
 </section>
 <section class="card pad" style="display:flex;flex-direction:column;gap:10px"><h2 class="sec">Backup su ${CLOUD()}</h2>
  <p class="hint">I dati sono sul telefono. Salva ogni tanto un backup su ${CLOUD()==='iCloud'?'iCloud Drive (scegli «Salva su File»)':'Google Drive (scegli «Drive»)'}: se cambi telefono lo riapri e ritrovi tutto.${S.backup?' Ultimo backup: '+fmtD(S.backup)+'.':''}</p>
  <button class="btn pri" data-act="backup">Salva backup su ${CLOUD()}</button><label class="btn">Ripristina da un backup<input type="file" id="restore" accept=".json,application/json" hidden></label></section>
 ${!NATIVO?`<section class="card pad" style="display:flex;flex-direction:column;gap:10px"><h2 class="sec">Versione di prova <span class="beta">BETA</span></h2>
  <p class="hint">Tutto è sbloccato. Nella versione finale: ${FREE} preventivi gratis, poi Pro.</p>
  <button class="btn" data-act="go" data-v="paywall">Guarda la schermata dell'abbonamento</button>
  <button class="btn" data-act="feedback">${ic('chat',18)}Dimmi cosa non va</button></section>`
 :`<section class="card pad" style="display:flex;flex-direction:column;gap:10px"><h2 class="sec">${VENDITA()?(S.pro?'Stukko Pro attivo':'Abbonamento'):'Stukko è gratis'}</h2>
  ${VENDITA()?(S.pro?`<button class="btn" data-act="gestisciAbb">Gestisci abbonamento</button>`:`<button class="btn pri" data-act="go" data-v="paywall">Passa a Pro</button><button class="btn" data-act="ripristinaAcq">Ripristina acquisti</button>`):'<p class="hint">Tutte le funzioni sono libere. Se qualcosa non va o manca, scrivimi: è il modo migliore per migliorare Stukko.</p>'}
  <button class="btn" data-act="feedback">${ic('chat',18)}Suggerimenti e problemi</button>
  <a class="btn" href="https://kevinpistono01-arch.github.io/preventivo-facile/privacy.html" target="_blank" rel="noopener">Privacy</a></section>`}
 <p class="hint" style="text-align:center">Stukko · versione ${VER()}</p>
 </div></div>`}
/* ---------- ABBONAMENTI (solo app iPhone/Android) ----------
   PRO_ATTIVO è l'interruttore: false = app completamente gratis (lancio senza partita IVA).
   Con true: i primi FREE preventivi sono gratis, poi serve Pro.
   Gli acquisti passano solo da App Store e Google Play: nessun account, nessun server nostro. */
const PRO_ATTIVO=false;
const PROD={mese:'stukko_pro_mensile',anno:'stukko_pro_annuale',sempre:'stukko_pro_sempre'};
const PIANO={[PROD.mese]:'mensile',[PROD.anno]:'annuale'}; // base plan su Google Play
const VENDITA=()=>NATIVO&&PRO_ATTIVO;
const NP=()=>plug('NativePurchases');
const isPro=()=>!VENDITA()||!!S.pro;
const PREZZI={};
let ANDROID=false;const CLOUD=()=>(ANDROID||/android/i.test(navigator.userAgent))?'Google Drive':'iCloud';try{ANDROID=window.Capacitor&&window.Capacitor.getPlatform&&window.Capacitor.getPlatform()==='android'}catch(e){}
function valida(t){if(!t||!Object.values(PROD).includes(t.productIdentifier))return false;
  if(ANDROID)return String(t.purchaseState)==='1';
  if(t.revocationDate)return false;
  if(t.productIdentifier===PROD.sempre)return true;
  return t.isActive===true||(t.expirationDate&&new Date(t.expirationDate)>new Date())}
async function aggiornaPro(silenzioso){const np=NP();if(!VENDITA()||!np)return;
  try{const {purchases}=await np.getPurchases(ANDROID?{}:{onlyCurrentEntitlements:true});const ok=(purchases||[]).some(valida);
    if(ok!==!!S.pro){S.pro=ok;save();render()}}catch(e){if(!silenzioso)toast('Non riesco a controllare l\'abbonamento')}}
async function caricaPrezzi(){const np=NP();if(!np)return;
  try{const a=await np.getProducts({productIdentifiers:[PROD.mese,PROD.anno],productType:'subs'});(a.products||[]).forEach(x=>PREZZI[x.identifier===PIANO[PROD.mese]?PROD.mese:x.identifier===PIANO[PROD.anno]?PROD.anno:x.identifier]=x.priceString);
    const b=await np.getProducts({productIdentifiers:[PROD.sempre],productType:'inapp'});(b.products||[]).forEach(x=>PREZZI[PROD.sempre]=x.priceString);
    if(R.n==='paywall')render()}catch(e){}}
async function compra(id){const np=NP();if(!np)return;
  try{const sub=id!==PROD.sempre;const t=await np.purchaseProduct(sub?{productIdentifier:id,productType:'subs',planIdentifier:PIANO[id]}:{productIdentifier:id,productType:'inapp'});
    if(valida(t)||t){await aggiornaPro(true);if(S.pro){toast('Grazie! Stukko Pro è attivo');R={n:'home'};render(true)}}}
  catch(e){const m=String(e&&(e.message||e)).toLowerCase();if(!m.includes('cancel'))toast('Acquisto non completato')}}
async function ripristinaAcquisti(){const np=NP();if(!np)return;try{await np.restorePurchases();await aggiornaPro();toast(S.pro?'Abbonamento ritrovato':'Nessun abbonamento trovato con questo account')}catch(e){toast('Ripristino non riuscito')}}
function serveProPer(){return VENDITA()&&!S.pro&&S.preventivi.length>=FREE}
if(VENDITA()){setTimeout(()=>{aggiornaPro(true);caricaPrezzi();const np=NP();np&&np.addListener&&np.addListener('transactionUpdated',()=>aggiornaPro(true))},300);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)aggiornaPro(true)})}

function scrPaywall(){const pz=id=>PREZZI[id]||'…',vend=VENDITA();
 const piano=(id,tit,sub,evid)=>`<button class="card pad" ${vend?`data-act="compra" data-v="${id}"`:''} style="text-align:left;${evid?'border:2px solid var(--blue)':''};display:flex;flex-direction:column;gap:4px"><span class="row"><b class="sp" style="font-size:18px">${tit}</b><b>${vend?pz(id):sub.p}</b></span><span class="hint">${sub.t}</span></button>`;
 return `<div class="onb"><div style="display:flex;justify-content:flex-end"><button class="ib" data-act="back" aria-label="Chiudi">${ic('x')}</button></div>
 <h1 style="font-size:26px">${vend&&S.preventivi.length>=FREE?`Hai usato i tuoi ${FREE} preventivi gratis`:'Stukko Pro'}</h1><p class="mute" style="margin:-8px 0 0">Per fare altri preventivi passa a Pro. Quello che hai già fatto resta tuo.</p>
 <div class="card pad" style="display:flex;flex-direction:column;gap:8px">${['Preventivi senza limiti','Cantieri, lista della spesa e guadagno','Fatture, ricevute e file XML','Logo sui PDF e backup'].map(t=>`<span class="row small" style="font-size:15px;gap:8px;color:var(--blue)">${ic('check',18,2.4)}<span style="color:var(--ink)">${t}</span></span>`).join('')}</div>
 ${piano(PROD.anno,'Annuale',{p:'39,99 €',t:'Il più conveniente'},true)}
 ${piano(PROD.mese,'Mensile',{p:'3,99 €',t:'Disdici quando vuoi'})}
 ${piano(PROD.sempre,'Per sempre',{p:'199 €',t:'Paghi una volta sola'})}
 <div style="margin-top:auto;display:flex;flex-direction:column;gap:8px">
  ${vend?`<button class="btn" data-act="ripristinaAcq">Ripristina acquisti</button>`:`<button class="btn pri xl" data-act="back">Beta: continua gratis</button>`}
  <p class="hint" style="font-size:12px;text-align:center">Gli abbonamenti si rinnovano in automatico alla fine del periodo, salvo disdetta almeno 24 ore prima, dalle impostazioni ${ANDROID?'di Google Play':'del tuo ID Apple'}. Pagamento addebitato sull'account dello store alla conferma.<br><a href="https://kevinpistono01-arch.github.io/preventivo-facile/privacy.html" target="_blank" rel="noopener">Privacy</a> · <a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" target="_blank" rel="noopener">Termini d'uso</a></p></div></div>`}

/* ---------- FOGLIO: AGGIUNGI VOCE ---------- */
function openSheet(h){const s=$('#sheet');s.innerHTML=`<div class="sheetb" role="dialog" aria-modal="true">${h}</div>`;s.hidden=false}
function closeSheet(){const s=$('#sheet');s.hidden=true;s.innerHTML='';render()}
function sheetVoce(gi){UI.sheetGi=gi;UI.sq='';drawSheetVoce()}
function drawSheetVoce(){const q=UI.sq.toLowerCase(),cats=[...new Set(S.listino.map(l=>l.cat||'Altro'))];
 const list=cats.map(c=>{const it=S.listino.filter(l=>(l.cat||'Altro')===c&&(!q||l.nome.toLowerCase().includes(q)));return it.length?`<h3 class="small mute" style="margin:4px 2px 0">${esc(c)}</h3><div class="card">${it.map(l=>`<button class="li" data-act="pickVoce" data-id="${l.id}"><span class="sp"><b>${esc(l.nome)}</b><span class="small mute">${UNLAB[l.unita]}</span></span><b class="r ${num(l.prezzo)?'':'warn'}">${num(l.prezzo)?eur(num(l.prezzo)):'da impostare'}</b></button>`).join('')}</div>`:''}).join('');
 const wasFocus=document.activeElement&&document.activeElement.id==='sq';
 openSheet(`<div class="sheeth"><b class="sp" style="font-size:17px">Aggiungi voce</b><button class="ib" data-act="closeSheet" aria-label="Chiudi">${ic('x')}</button></div>
 <div class="sheetc"><input class="i" id="sq" placeholder="Cerca nel listino" value="${esc(UI.sq)}" aria-label="Cerca nel listino">${list||'<p class="hint">Nessuna voce trovata.</p>'}<button class="btn" data-act="pickLibera">${ic('plus',18)}Voce libera (non in listino)</button></div>`);
 if(wasFocus){const i=$('#sq');i.focus();i.setSelectionRange(i.value.length,i.value.length)}}

/* ---------- RENDER ---------- */
function render(scroll){
  if(!S.onb){app.innerHTML=R.n==='onb2'?scrOnb2():scrOnb1();if(scroll)scrollTo(0,0);return}
  const m={home:scrHome,prev:scrPrev,riep:scrRiep,step1:scrStep1,step2:scrStep2,step3:scrStep3,step4:scrStep4,cantieri:scrCantieri,cantiere:scrCantiere,fatture:scrFatture,fattura:scrFattura,listino:scrListino,profilo:scrProfilo,paywall:scrPaywall,mestieri:scrMestieri};
  app.innerHTML=(m[R.n]||scrHome)();if(scroll)scrollTo(0,0);
}
function outs(){/* aggiorna i numeri senza ridisegnare */
  const set=(k,v)=>document.querySelectorAll(`[data-o="${k}"]`).forEach(e=>e.textContent=v);
  const p=R.id&&P();
  if(p){set('tot',eur0(pTot(p)));p.lavori.forEach((g,gi)=>{set('g'+gi,eur0(gTot(g)));set('via'+gi,eur(gVia(g)));set('mc'+gi,eur0(gMatCosto(g)));set('mp'+gi,eur0(gMatPrev(g)));set('man'+gi,eur(gMancato(g)));g.voci.forEach((v,vi)=>set(`v${gi}_${vi}`,eur(num(v.prezzo)*num(v.qta))))});
   if(R.n==='cantiere'){const tot=pTot(p),sp=pSpeso(p),dc=pDaComprare(p),lib=tot-sp-dc;set('lib',lib<0?'Sforato di '+eur0(-lib):'Ti resta libero '+eur0(lib));set('gatt',eur0(pFatto(p)-sp));set('sp',eur0(sp));set('dc',eur0(dc))}}
  const f=R.fid&&F();if(f)set('ftot',eur(fTot(f)));
}

/* ---------- INPUT ---------- */
function target(el){const d=el.dataset,p=R.id&&P();switch(d.t){
 case 'prof':return S.profilo;case 'imp':return S.imp;case 'p':return p;case 'cli':return p.cliente;case 'g':return p.lavori[d.gi];
 case 'v':return p.lavori[d.gi].voci[d.vi];case 'via':return p.lavori[d.gi].viaggio;case 'm':return p.lavori[d.gi].materiali[d.mi];
 case 'l':return S.listino.find(x=>x.id===d.id);case 'f':return F();case 'fc':return F().cliente}}
document.addEventListener('input',e=>{const el=e.target,d=el.dataset;
  if(el.id==='sq'){UI.sq=el.value;drawSheetVoce();return}
  if(d.act==='q'){UI.q=el.value;render();const i=document.querySelector('[data-act="q"]');i.focus();i.setSelectionRange(i.value.length,i.value.length);return}
  if(d.act==='qL'){UI.qL=el.value;render();const i=document.querySelector('[data-act="qL"]');i.focus();i.setSelectionRange(i.value.length,i.value.length);return}
  if(!d.t)return;const o=target(el);if(!o)return;
  o[d.k]=el.type==='checkbox'?el.checked:el.value;
  const p=R.id&&P();if(p)p.agg=new Date().toISOString();
  if(d.t==='f'&&(d.k==='scadGiorni'))o.scadGiorni=+el.value;
  save();
  if(d.rr){if($('#sheet').hidden)render();return}
  outs();
});
document.addEventListener('change',e=>{const el=e.target;
  if(el.dataset.act==='compra'){const p=P(),m=p.lavori[el.dataset.gi].materiali[el.dataset.mi];m.speso=el.checked?String(m.prev||''):'';save();render();if(el.checked){const i=document.querySelector(`[data-t="m"][data-gi="${el.dataset.gi}"][data-mi="${el.dataset.mi}"][data-k="speso"]`);if(i){i.focus();i.select()}}return}
  if(el.dataset.act==='arrotOn'){ACT.arrotOn();return}
  if(el.id==='restore'){const fl=el.files[0];el.value='';if(fl)ripristina(fl)}
});

/* ---------- AZIONI ---------- */
function nuovoP(){S.numP=(S.numP||0)+1;const p={id:uid(),numero:S.numP,data:today(),stato:'bozza',cliente:{nome:'',tel:'',indirizzo:''},lavori:[nuovoLavoro()],note:'',agg:new Date().toISOString()};S.preventivi.push(p);save();UI.openLav={};stack.length=0;stack.push({n:'home'});R={n:'step1',id:p.id};render(true)}
const ACT={
 tab:el=>tab(el.dataset.v),back:()=>back(),go:el=>go(el.dataset.v),
 mest:el=>{const m=el.dataset.v,a=S.profilo.mestieri;a.includes(m)?a.splice(a.indexOf(m),1):a.push(m);save();render()},
 onb1:()=>{R={n:'onb1'};render(true)},onb2:()=>{if(!S.profilo.mestieri.length){toast('Scegli almeno un mestiere');return}R={n:'onb2'};render(true)},
 piva:el=>{S.profilo.piva=el.dataset.v==='1';save();render()},regime:el=>{S.profilo.regime=el.dataset.v;save();render()},
 onbFine:()=>{creaListino();S.onb=1;saveNow();R={n:'home'};render(true)},
 creaMest:()=>{const n=($('#nuovoMest').value||'').trim().replace(/\s+/g,' ');if(!n){toast('Scrivi il nome del mestiere');$('#nuovoMest').focus();return}const nome=n[0].toUpperCase()+n.slice(1);if(!S.profilo.mestieri.includes(nome))S.profilo.mestieri.push(nome);const x={id:uid(),nome:'Nuova voce',cat:nome,unita:'ora',prezzo:''};S.listino.unshift(x);UI.catL=nome;UI.qL='';save();tab('listino');sheetL(x.id);setTimeout(()=>{const i=document.querySelector('#sheet input');i&&(i.focus(),i.select())},50);toast('Mestiere creato: aggiungi le sue voci')},
 addMest:el=>{const m=el.dataset.v;if(!S.profilo.mestieri.includes(m))S.profilo.mestieri.push(m);creaListino();save();toast('Voci aggiunte al listino');render()},
 nuovoP:()=>{if(serveProPer()){R={n:'paywall'};render(true);return}nuovoP()},
 compra:el=>compra(el.dataset.v),gestisciAbb:()=>{const np=NP();np&&np.manageSubscriptions().catch(()=>{})},ripristinaAcq:()=>ripristinaAcquisti(),
 apriP:el=>apriP(el.dataset.id),cantiere:el=>{go('cantiere',{id:el.dataset.id})},
 filtroP:el=>{UI.filtroP=el.dataset.v;render()},filtroF:el=>{UI.filtroF=el.dataset.v;render()},catL:el=>{UI.catL=el.dataset.v;render()},
 step:el=>{const n=+el.dataset.v,id=R.id;if(!n){back();return}if(R.n==='riep')stack.push(R);R={n:'step'+n,id};render(true)},
 chiudiWiz:()=>{if(stack.length&&stack[stack.length-1].n==='riep'){R=stack.pop();render(true);return}const p=P();if(p&&!p.cliente.nome&&!p.lavori.some(g=>g.voci.length)){S.preventivi=S.preventivi.filter(x=>x!==p);save()}tab('home')},
 togLav:el=>{const g=P().lavori[el.dataset.gi];UI.openLav[g.id]=UI.openLav[g.id]===false;render()},
 addLav:()=>{const p=P();p.lavori.forEach(g=>{if(g.voci.length||g.titolo)UI.openLav[g.id]=false});p.lavori.push(nuovoLavoro());save();render();const t=document.querySelectorAll('.lavt');t[t.length-1]&&t[t.length-1].focus()},
 delLav:el=>{if(!confirmBox('Togliere questo lavoro e le sue voci?'))return;P().lavori.splice(+el.dataset.gi,1);save();render()},
 sheetVoce:el=>sheetVoce(+el.dataset.gi),closeSheet:()=>closeSheet(),
 pickVoce:el=>{const l=S.listino.find(x=>x.id===el.dataset.id),g=P().lavori[UI.sheetGi];const v={id:uid(),nome:l.nome,unita:l.unita,prezzo:l.prezzo||'',qta:l.unita==='corpo'?1:'',fatto:''};insVoce(g,v);UI.openVoce=v.id;save();closeSheet();focusQta()},
 pickLibera:()=>{const g=P().lavori[UI.sheetGi];const v={id:uid(),nome:'',unita:'ora',prezzo:'',qta:'',fatto:''};insVoce(g,v);UI.openVoce=v.id;save();closeSheet();const i=document.querySelector('.vedit input');i&&i.focus()},
 apriVoce:el=>{UI.openVoce=el.dataset.id;render()},chiudiVoce:()=>{UI.openVoce=null;render()},
 delVoce:el=>{P().lavori[el.dataset.gi].voci.splice(+el.dataset.vi,1);UI.openVoce=null;save();render()},
 extra:el=>{const g=P().lavori[el.dataset.gi],t=el.dataset.v;if(t==='viaggio'){g.viaggio.on=!g.viaggio.on;if(g.viaggio.tariffa==='')g.viaggio.tariffa=S.imp.kmRate}else if(g.voci.some(v=>v.tipo===t))g.voci=g.voci.filter(v=>v.tipo!==t);else g.voci.push({id:uid(),tipo:t,nome:t==='consumo'?'Materiale di consumo':'Smaltimento rifiuti e macerie',unita:'corpo',prezzo:t==='consumo'?S.imp.consumo:S.imp.smalt,qta:1,fatto:''});save();render()},
 matCli:el=>{P().lavori[el.dataset.gi].matCliente=el.dataset.v==='1';save();render()},
 addMat:el=>{const g=P().lavori[el.dataset.gi];g.materiali.push({id:uid(),nome:'',prev:'',speso:''});save();render();const i=document.querySelectorAll(`[data-t="m"][data-gi="${el.dataset.gi}"][data-k="nome"]`);i[i.length-1]&&i[i.length-1].focus()},
 delMat:el=>{P().lavori[el.dataset.gi].materiali.splice(+el.dataset.mi,1);save();render()},
 arrotOn:()=>{const p=P();p.arrot=p.arrot?'':'100';save();render()},arrot:el=>{P().arrot=el.dataset.v;save();render()},
 inviaP:()=>inviaP(),pdfP:()=>pdfPrev(false),testoP:()=>copiaTesto(),
 stato:el=>{const p=P(),s=el.dataset.v;p.stato=p.stato===s?'inviato':s;if(s==='accettato'&&p.stato==='accettato'){save();R={n:'cantiere',id:p.id};render(true);toast('Cantiere aperto');return}save();render()},
 duplica:()=>{const p=P(),c=JSON.parse(JSON.stringify(p));S.numP++;Object.assign(c,{id:uid(),numero:S.numP,data:today(),stato:'bozza',inviatoIl:'',finitoIl:'',agg:new Date().toISOString()});c.cliente={nome:'',tel:'',indirizzo:''};c.lavori.forEach(g=>{g.id=uid();g.voci.forEach(v=>{v.id=uid();v.fatto=''});g.viaggio.fatti='';g.materiali.forEach(m=>m.speso='')});S.preventivi.push(c);save();R={n:'step1',id:c.id};render(true);toast('Copia creata: scegli il cliente')},
 eliminaP:()=>{if(!confirmBox('Eliminare questo preventivo?'))return;const id=R.id;S.preventivi=S.preventivi.filter(x=>x.id!==id);save();tab('prev')},
 tuttoFatto:()=>{P().lavori.forEach(g=>{g.voci.forEach(v=>v.fatto=v.qta);if(!num(g.viaggio.fatti))g.viaggio.fatti=g.viaggio.viaggi});save();render()},
 finito:()=>{const p=P();p.stato='finito';p.finitoIl=today();save();render();toast('Lavoro finito: ora prepara '+(proSi()?'la fattura':'la ricevuta'))},
 riapri:()=>{const p=P();p.stato='accettato';save();render()},
 acconto:el=>{const p=S.preventivi.find(x=>x.id===el.dataset.id),f=nuovaFattura(p,true);S.fatture.push(f);save();go('fattura',{fid:f.id})},
 nuovaF:el=>{const p=S.preventivi.find(x=>x.id===el.dataset.id);const ex=S.fatture.find(f=>f.prevId===p.id&&f.stato==='bozza'&&!f.acconto);if(ex){go('fattura',{fid:ex.id});return}const f=nuovaFattura(p,false);S.fatture.push(f);save();go('fattura',{fid:f.id})},
 apriF:el=>go('fattura',{fid:el.dataset.fid}),
 fAz:el=>{F().cliente.azienda=el.dataset.v==='1';save();render()},fIva:el=>{const f=F();f.iva=el.dataset.v;f.bollo=autoBollo(f);save();render()},
 eliminaF:()=>{const id=R.fid;S.fatture=S.fatture.filter(f=>f.id!==id);save();back()},
 creaF:()=>creaF(),xmlF:()=>salvaXML(F()),pdfF:()=>pdfFatt(F()),
 fInviata:()=>{const f=F();if(f.stato==='preparata'){f.stato='inviata';f.inviataIl=today()}save();render()},
 fPagata:()=>{const f=F();if(f.stato==='pagata'){f.stato=f.tipo==='ricevuta'?'preparata':'inviata';f.pagataIl=''}else{f.stato='pagata';f.pagataIl=today()}save();render()},
 csv:()=>esportaCSV(),
 nuovaL:()=>{const x={id:uid(),nome:'Nuova voce',cat:UI.catL||'Varie',unita:'mq',prezzo:''};S.listino.unshift(x);save();render();sheetL(x.id);setTimeout(()=>{const i=document.querySelector('#sheet input');i&&(i.focus(),i.select())},50)},
 editL:el=>sheetL(el.dataset.id),delL:el=>{S.listino=S.listino.filter(x=>x.id!==el.dataset.id);save();closeSheet()},
 backup:()=>backup(),feedback:()=>feedback()
};
function insVoce(g,v){const i=g.voci.findIndex(x=>x.tipo);if(i<0)g.voci.push(v);else g.voci.splice(i,0,v)}
function focusQta(){setTimeout(()=>{const i=document.querySelector('.vedit [data-k="qta"]');i&&i.focus()},30)}
function confirmBox(m){return window.confirm(m)}
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el||el.tagName==='INPUT')return;const f=ACT[el.dataset.act];if(f){e.preventDefault();f(el)}});
$('#sheet').addEventListener('click',e=>{if(e.target.id==='sheet')closeSheet()});

/* ---------- FILE E CONDIVISIONE ---------- */
const b64=blob=>new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=ko;r.readAsDataURL(blob)});
/* App iPhone/Android: salva il file nella cache dell'app e apre il pannello Condividi del telefono */
async function shareNativo(name,blob,text){
  const FS=plug('Filesystem'),SH=plug('Share');if(!FS||!SH)return null;
  try{const w=await FS.writeFile({path:name,data:await b64(blob),directory:'CACHE'});
    await SH.share({title:name,text:text||undefined,files:[w.uri],dialogTitle:'Invia o salva'});return true}
  catch(e){const m=String(e&&(e.message||e)).toLowerCase();if(m.includes('cancel'))return false;alert('Non riesco a condividere il file: '+(e&&e.message||e));return false}
}
async function share(name,data,type,text){
  const blob=data instanceof Blob?data:new Blob([data],{type});
  if(NATIVO){const r=await shareNativo(name,blob,text);if(r!==null)return r}
  try{const f=new File([blob],name,{type});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:name,text:text||undefined});return true}}
  catch(e){if(e&&e.name==='AbortError')return false}
  const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);return true;
}
const safe=s=>String(s||'').replace(/[\\/:*?"<>|]/g,'').replace(/\s+/g,' ').trim();
const intest=()=>{const pr=S.profilo;return {nome:(pr.ditta||[pr.nome,pr.cognome].filter(Boolean).join(' ')),righe:[pr.ditta?[pr.nome,pr.cognome].filter(Boolean).join(' '):'',[pr.indirizzo,[pr.cap,pr.comune,pr.prov&&'('+pr.prov+')'].filter(Boolean).join(' ')].filter(Boolean).join(', '),[pr.telefono&&'Tel. '+pr.telefono,pr.email].filter(Boolean).join(' · '),pr.piva&&pr.partitaIva?'P.IVA '+pr.partitaIva+(pr.cf?' · C.F. '+pr.cf:''):''].filter(Boolean)}};
function testoP(p){const ss=sezioniCliente(p),it=intest(),o=[`PREVENTIVO n. ${p.numero} del ${fmtD(p.data)}`];if(it.nome)o.push(it.nome);o.push('');if(p.cliente.nome)o.push('Cliente: '+p.cliente.nome);if(p.cliente.indirizzo)o.push('Lavoro presso: '+p.cliente.indirizzo);
 ss.forEach(s=>{o.push('',`▸ ${s.titolo.toUpperCase()}`);s.rows.forEach(r=>o.push(r.unita==='corpo'?`• ${r.desc}: ${eur(r.tot)}`:`• ${r.desc}: ${qCli(r)} × ${pCli(r)} = ${eur(r.tot)}`));if(s.nota)o.push(`  (${s.nota})`)});
 if(pSconto(p))o.push('',`Totale lavori: ${eur(totCli(ss))}`,`Sconto: - ${eur(pSconto(p))}`);o.push(pSconto(p)?'':'',`TOTALE: ${eur(pTotCli(p))}`);if(p.note)o.push('',p.note);return o.join('\n')}
function copiaTesto(){const t=testoP(P());if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(()=>toast('Testo copiato: incollalo su WhatsApp')).catch(()=>share('preventivo.txt',t,'text/plain'));else share('preventivo.txt',t,'text/plain')}
async function inviaP(){const p=P();if(!sezioniCliente(p).length){toast('Aggiungi almeno una voce con quantità e prezzo');return}const ok=await pdfPrev(true);if(ok!==false){if(p.stato==='bozza'){p.stato='inviato';p.inviatoIl=today()}save();R={n:'riep',id:p.id};stack.length=0;stack.push({n:'home'});render(true);toast('Preventivo inviato')}}

/* ---------- PDF ---------- */
let jsp=null;
function loadPdf(){return jsp||(jsp=new Promise((res,rej)=>{const s=document.createElement('script');s.src='jspdf.umd.min.js';s.onload=()=>res(window.jspdf.jsPDF);s.onerror=()=>{jsp=null;rej(new Error('pdf'))};document.head.appendChild(s)}))}
const T=s=>String(s??'').replace(/[  ]/g,' ').replace(/m²/g,'mq').replace(/²/g,'2').replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[–—]/g,'-').replace(/▸/g,'');
async function pdfDoc(o){
  const J=await loadPdf(),doc=new J({unit:'mm',format:'a4'}),W=210,M=18;let y=20;
  const page=h=>{if(y+h>280){doc.addPage();y=20;return true}return false};
  const it=intest();
  doc.setFillColor(28,100,200);doc.roundedRect(M,y-6,12,12,2,2,'F');doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(10);
  const ini=(it.nome||'?').split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();doc.text(T(ini),M+6,y+1.5,{align:'center'});
  doc.setTextColor(19,35,58);doc.setFontSize(12);doc.text(T(it.nome||''),M+16,y-1);doc.setFont('helvetica','normal');doc.setFontSize(8.5);doc.setTextColor(90,106,128);
  it.righe.forEach((r,i)=>doc.text(T(r),M+16,y+3.5+i*3.8));
  doc.setTextColor(19,35,58);doc.setFont('helvetica','bold');doc.setFontSize(17);doc.text(T(o.titolo),W-M,y,{align:'right'});doc.setFont('helvetica','normal');doc.setFontSize(9.5);doc.text(T(o.sotto),W-M,y+5,{align:'right'});
  y+=Math.max(10,4+it.righe.length*3.8)+2;doc.setDrawColor(28,100,200);doc.setLineWidth(1);doc.line(M,y,W-M,y);y+=7;
  if(o.banner){const w=doc.splitTextToSize(T(o.banner),W-2*M-6);doc.setFillColor(230,240,252);doc.roundedRect(M,y-4,W-2*M,w.length*4+4,1.5,1.5,'F');doc.setFontSize(8.5);doc.setTextColor(31,63,107);doc.text(w,M+3,y);doc.setTextColor(19,35,58);y+=w.length*4+5}
  doc.setFontSize(8);doc.setTextColor(90,106,128);doc.setFont('helvetica','bold');doc.text('CLIENTE',M,y);if(o.lavoro)doc.text('LAVORO',W/2+4,y);doc.setFont('helvetica','normal');doc.setTextColor(19,35,58);doc.setFontSize(10);
  let y1=y+4.5,y2=y+4.5;o.cliente.forEach((r,i)=>{doc.setFont('helvetica',i?'normal':'bold');const w=doc.splitTextToSize(T(r),W/2-M-6);doc.text(w,M,y1);y1+=w.length*4.4});
  doc.setFont('helvetica','normal');(o.lavoro||[]).forEach(r=>{const w=doc.splitTextToSize(T(r),W/2-M-6);doc.text(w,W/2+4,y2);y2+=w.length*4.4});y=Math.max(y1,y2)+4;
  const head=()=>{doc.setFillColor(240,244,250);doc.rect(M,y-4.5,W-2*M,7,'F');doc.setFont('helvetica','bold');doc.setFontSize(8);doc.setTextColor(90,106,128);doc.text('DESCRIZIONE',M+2,y);doc.text('QUANTITA',128,y,{align:'right'});doc.text('PREZZO',163,y,{align:'right'});doc.text('IMPORTO',W-M-2,y,{align:'right'});doc.setTextColor(19,35,58);y+=7;doc.setFont('helvetica','normal');doc.setFontSize(9.5)};
  head();
  o.sezioni.forEach(s=>{if(s.titolo){if(page(14))head();doc.setFont('helvetica','bold');doc.setFontSize(10);doc.setTextColor(28,100,200);doc.text(T(s.titolo.toUpperCase()),M+2,y+1);doc.setTextColor(19,35,58);y+=6.5;doc.setFont('helvetica','normal');doc.setFontSize(9.5)}
    s.rows.forEach(r=>{const w=doc.splitTextToSize(T(r.desc),82),h=4.6*w.length+2.6;if(page(h))head();doc.text(w,M+(s.titolo?5:2),y);doc.text(T(qCli(r)),128,y,{align:'right'});doc.text(T(pCli(r)),163,y,{align:'right'});doc.text(T(eur(r.tot)),W-M-2,y,{align:'right'});y+=h;doc.setDrawColor(227,234,243);doc.setLineWidth(.2);doc.line(M,y-3.6,W-M,y-3.6)});
    if(s.nota){const w=doc.splitTextToSize(T(s.nota),W-2*M-8);page(4.6*w.length+2);doc.setFont('helvetica','italic');doc.setTextColor(90,106,128);doc.text(w,M+5,y);doc.setTextColor(19,35,58);doc.setFont('helvetica','normal');y+=4.6*w.length+2}
    if(o.subtot&&o.sezioni.length>1){page(7);doc.setFont('helvetica','bold');doc.text(T('Totale '+s.titolo),163,y,{align:'right'});doc.text(T(eur(s.tot)),W-M-2,y,{align:'right'});doc.setFont('helvetica','normal');y+=7}else y+=1.5});
  y+=2;page(8+o.totali.length*6);
  o.totali.forEach((t,i)=>{const last=i===o.totali.length-1;if(last){doc.setDrawColor(19,35,58);doc.setLineWidth(.5);doc.line(120,y-4.2,W-M,y-4.2);doc.setFont('helvetica','bold');doc.setFontSize(12.5)}else{doc.setFont('helvetica','normal');doc.setFontSize(10)}doc.text(T(t[0]),163,y,{align:'right'});doc.text(T(t[1]),W-M-2,y,{align:'right'});y+=last?8:5.5});
  doc.setFont('helvetica','normal');doc.setFontSize(9);
  (o.blocchi||[]).filter(Boolean).forEach(t=>{const w=doc.splitTextToSize(T(t),W-2*M);page(4.4*w.length+3);doc.text(w,M,y);y+=4.4*w.length+3});
  if(o.firma){page(24);y+=6;doc.text(T(o.firma),M,y);doc.setDrawColor(150);doc.setLineWidth(.3);doc.line(M,y+12,M+80,y+12)}
  doc.setFontSize(7.5);doc.setTextColor(130,145,165);const n=doc.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);doc.text('Creato con Stukko',W/2,292,{align:'center'})}
  return doc.output('blob');
}
async function pdfPrev(invia){const p=P(),ss=sezioniCliente(p);
  try{const blob=await pdfDoc({titolo:'PREVENTIVO',sotto:`n. ${p.numero} del ${fmtD(p.data)}`,cliente:[p.cliente.nome||'-',p.cliente.indirizzo?'Lavoro presso: '+p.cliente.indirizzo:'',p.cliente.tel?'Tel. '+p.cliente.tel:''].filter(Boolean),
    sezioni:ss,subtot:true,totali:pSconto(p)?[['Totale lavori',eur(totCli(ss))],['Sconto','- '+eur(pSconto(p))],['TOTALE',eur(pTotCli(p))]]:[['TOTALE',eur(totCli(ss))]],blocchi:[p.note],firma:'Data e firma per accettazione'});
   return await share(`Preventivo ${String(p.numero).padStart(3,'0')}${p.cliente.nome?' - '+safe(p.cliente.nome):''}.pdf`,blob,'application/pdf',invia?`Buongiorno, le invio il preventivo n. ${p.numero}.`:'')}
  catch(e){toast('Non riesco a creare il PDF, riprova');return false}}
async function pdfFatt(f){const c=f.cliente,ric=f.tipo==='ricevuta',p=S.preventivi.find(x=>x.id===f.prevId);
  const tot=[['Totale',eur(r2(sum(f.righe,r=>r.tot)))]];(f.acconti||[]).forEach(a=>tot.push([`Acconto (n. ${a.numero})`,'- '+eur(a.importo)]));if(fIva(f))tot.push([`IVA ${fIvaPerc(f)}%`,eur(fIva(f))]);if(fBollo(f))tot.push(['Imposta di bollo',eur(2)]);tot.push(['DA PAGARE',eur(fTot(f))]);
  const pag=f.pagamento==='bonifico'?`Pagamento: bonifico${f.scadenza?' entro il '+fmtD(f.scadenza):''}${S.profilo.iban?' - IBAN '+S.profilo.iban:''}`:`Pagamento: ${f.pagamento==='contanti'?'contanti':'carta/POS'}${f.scadenza?' entro il '+fmtD(f.scadenza):''}`;
  const ivaTxt=ric?'Prestazione occasionale ai sensi dell\'art. 2222 del Codice Civile, non soggetta a IVA (art. 5 DPR 633/72).'+(f.bollo?' Imposta di bollo da 2 euro.':''):f.iva==='forf'?RIF_FORF+(f.bollo?' Imposta di bollo assolta in modo virtuale.':''):'';
  try{const blob=await pdfDoc({titolo:ric?'RICEVUTA':'FATTURA',sotto:`n. ${f.numero}/${f.anno} del ${fmtD(f.data)}`,
    banner:ric?'Ricevuta per prestazione di lavoro occasionale.':'Copia di cortesia. L\'originale della fattura elettronica è disponibile nella tua area riservata del sito dell\'Agenzia delle Entrate (Fatture e Corrispettivi).',
    cliente:[[c.nome,c.cognome].filter(Boolean).join(' '),[c.indirizzo,[c.cap,c.comune,c.prov&&'('+c.prov+')'].filter(Boolean).join(' ')].filter(Boolean).join(', '),c.piva?'P.IVA '+c.piva:c.cf?'C.F. '+c.cf:''].filter(Boolean),
    lavoro:p?[`Preventivo n. ${p.numero} del ${fmtD(p.data)}`,titoli(p)]:null,
    sezioni:[{titolo:'',rows:f.righe,tot:0}],totali:tot,blocchi:[pag,ivaTxt],firma:ric?'Firma':''});
   await share(`${docName(f)} ${f.numero}-${f.anno}${c.cognome||c.nome?' - '+safe(c.cognome||c.nome):''}.pdf`,blob,'application/pdf')}
  catch(e){toast('Non riesco a creare il PDF, riprova')}}

/* ---------- FATTURA ELETTRONICA (XML FatturaPA FPR12) ---------- */
const RIF_FORF='Operazione in franchigia da IVA ai sensi dell\'art. 1, commi da 54 a 89, della Legge n. 190/2014 (regime forfettario).';
const RIF_XML='Operazione in franchigia da IVA, art. 1 c. 54-89 L. 190/2014';
const x=s=>String(s??'').normalize('NFC').replace(/[^\x20-\x7E\xA0-\xFF]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c])).trim();
const d2=n=>(Math.round((+n+Number.EPSILON)*100)/100).toFixed(2);
function progressivo(f){return (String(f.anno).slice(2)+String(f.numero).padStart(3,'0')).slice(-5)}
function fatturaXML(f){
  const pr=S.profilo,c=f.cliente,forf=f.iva==='forf',al=fIvaPerc(f);
  const lines=[];let n=0;
  f.righe.forEach(r=>{n++;lines.push({n,desc:r.desc,qta:r.unita==='corpo'?null:r.qta,um:r.unita==='corpo'?'':U(r.unita)[0].replace('²','2'),pu:r.unita==='corpo'?r.tot:r.prezzo,tot:r.tot,iva:true})});
  (f.acconti||[]).forEach(a=>{n++;lines.push({n,desc:`Acconto fattura n. ${a.numero} del ${fmtD(a.data)}`,qta:null,um:'',pu:-a.importo,tot:-a.importo,iva:true})});
  if(fBollo(f)){n++;lines.push({n,desc:'Rimborso imposta di bollo',qta:null,um:'',pu:2,tot:2,iva:false})}
  const natIva=forf?'<Natura>N2.2</Natura>':'';
  const linee=lines.map(l=>`      <DettaglioLinee>
        <NumeroLinea>${l.n}</NumeroLinea>
        <Descrizione>${x(l.desc).slice(0,1000)}</Descrizione>${l.qta!=null?`
        <Quantita>${(+l.qta).toFixed(2)}</Quantita>${l.um?`
        <UnitaMisura>${x(l.um)}</UnitaMisura>`:''}`:''}
        <PrezzoUnitario>${d2(l.pu)}</PrezzoUnitario>
        <PrezzoTotale>${d2(l.tot)}</PrezzoTotale>
        <AliquotaIVA>${l.iva?d2(al):'0.00'}</AliquotaIVA>${l.iva?natIva:'<Natura>N1</Natura>'}
      </DettaglioLinee>`).join('\n');
  const impIva=r2(sum(lines.filter(l=>l.iva),l=>l.tot));
  let riep=`      <DatiRiepilogo>
        <AliquotaIVA>${d2(al)}</AliquotaIVA>${natIva}
        <ImponibileImporto>${d2(impIva)}</ImponibileImporto>
        <Imposta>${d2(r2(impIva*al/100))}</Imposta>${forf?`
        <RiferimentoNormativo>${x(RIF_XML)}</RiferimentoNormativo>`:`
        <EsigibilitaIVA>I</EsigibilitaIVA>`}
      </DatiRiepilogo>`;
  if(fBollo(f))riep+=`
      <DatiRiepilogo>
        <AliquotaIVA>0.00</AliquotaIVA>
        <Natura>N1</Natura>
        <ImponibileImporto>2.00</ImponibileImporto>
        <Imposta>0.00</Imposta>
        <RiferimentoNormativo>Escluso art. 15 DPR 633/72</RiferimentoNormativo>
      </DatiRiepilogo>`;
  const sede=(i,cap,com,prov)=>`<Sede>
          <Indirizzo>${x(i)}</Indirizzo>
          <CAP>${x(cap)}</CAP>
          <Comune>${x(com)}</Comune>${prov?`
          <Provincia>${x(prov).toUpperCase().slice(0,2)}</Provincia>`:''}
          <Nazione>IT</Nazione>
        </Sede>`;
  const anagCed=pr.ditta?`<Denominazione>${x(pr.ditta)}</Denominazione>`:`<Nome>${x(pr.nome)}</Nome>
            <Cognome>${x(pr.cognome)}</Cognome>`;
  const anagCli=c.azienda?`<Denominazione>${x(c.nome)}</Denominazione>`:`<Nome>${x(c.nome)}</Nome>
            <Cognome>${x(c.cognome)}</Cognome>`;
  const codDest=c.azienda?(c.codDest||(c.pec?'0000000':'0000000')).toUpperCase():'0000000';
  const pag=f.pagamento==='bonifico'?'MP05':f.pagamento==='contanti'?'MP01':'MP08';
  return `<?xml version="1.0" encoding="UTF-8"?>
<p:FatturaElettronica versione="FPR12" xmlns:ds="http://www.w3.org/2000/09/xmldsig#" xmlns:p="http://ivaservizi.agenziaentrate.gov.it/docs/xsd/fatture/v1.2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://ivaservizi.agenziaentrate.gov.it/docs/xsd/fatture/v1.2 http://www.fatturapa.gov.it/export/fatturazione/sdi/fatturapa/v1.2/Schema_del_file_xml_FatturaPA_versione_1.2.xsd">
  <FatturaElettronicaHeader>
    <DatiTrasmissione>
      <IdTrasmittente>
        <IdPaese>IT</IdPaese>
        <IdCodice>${x(pr.cf).toUpperCase()}</IdCodice>
      </IdTrasmittente>
      <ProgressivoInvio>${progressivo(f)}</ProgressivoInvio>
      <FormatoTrasmissione>FPR12</FormatoTrasmissione>
      <CodiceDestinatario>${x(codDest)}</CodiceDestinatario>${c.azienda&&!c.codDest&&c.pec?`
      <PECDestinatario>${x(c.pec)}</PECDestinatario>`:''}
    </DatiTrasmissione>
    <CedentePrestatore>
      <DatiAnagrafici>
        <IdFiscaleIVA>
          <IdPaese>IT</IdPaese>
          <IdCodice>${x(pr.partitaIva)}</IdCodice>
        </IdFiscaleIVA>
        <CodiceFiscale>${x(pr.cf).toUpperCase()}</CodiceFiscale>
        <Anagrafica>
            ${anagCed}
        </Anagrafica>
        <RegimeFiscale>${forf?'RF19':'RF01'}</RegimeFiscale>
      </DatiAnagrafici>
      ${sede(pr.indirizzo,pr.cap,pr.comune,pr.prov)}
    </CedentePrestatore>
    <CessionarioCommittente>
      <DatiAnagrafici>${c.azienda?`
        <IdFiscaleIVA>
          <IdPaese>IT</IdPaese>
          <IdCodice>${x(c.piva)}</IdCodice>
        </IdFiscaleIVA>`:''}${c.cf?`
        <CodiceFiscale>${x(c.cf).toUpperCase()}</CodiceFiscale>`:''}
        <Anagrafica>
            ${anagCli}
        </Anagrafica>
      </DatiAnagrafici>
      ${sede(c.indirizzo,c.cap,c.comune,c.prov)}
    </CessionarioCommittente>
  </FatturaElettronicaHeader>
  <FatturaElettronicaBody>
    <DatiGenerali>
      <DatiGeneraliDocumento>
        <TipoDocumento>TD01</TipoDocumento>
        <Divisa>EUR</Divisa>
        <Data>${f.data}</Data>
        <Numero>${f.numero}/${f.anno}</Numero>${f.bollo?`
        <DatiBollo>
          <BolloVirtuale>SI</BolloVirtuale>
          <ImportoBollo>2.00</ImportoBollo>
        </DatiBollo>`:''}
        <ImportoTotaleDocumento>${d2(fTot(f))}</ImportoTotaleDocumento>
      </DatiGeneraliDocumento>
    </DatiGenerali>
    <DatiBeniServizi>
${linee}
${riep}
    </DatiBeniServizi>
    <DatiPagamento>
      <CondizioniPagamento>TP02</CondizioniPagamento>
      <DettaglioPagamento>
        <ModalitaPagamento>${pag}</ModalitaPagamento>${f.scadenza?`
        <DataScadenzaPagamento>${f.scadenza}</DataScadenzaPagamento>`:''}
        <ImportoPagamento>${d2(fTot(f))}</ImportoPagamento>${pag==='MP05'&&S.profilo.iban?`
        <IBAN>${x(S.profilo.iban).replace(/\s/g,'').toUpperCase()}</IBAN>`:''}
      </DettaglioPagamento>
    </DatiPagamento>
  </FatturaElettronicaBody>
</p:FatturaElettronica>
`}
const nomeXML=f=>`IT${(S.profilo.cf||'').toUpperCase()}_${progressivo(f)}.xml`;
function creaF(){const f=F(),e=validaF(f);if(e.length){alert('Per creare il documento manca:\n\n• '+e.join('\n• '));return}
  f.scadenza=+f.scadGiorni?addDays(f.data,+f.scadGiorni):f.data;f.stato='preparata';S.numF[f.anno]=Math.max(S.numF[f.anno]||0,f.numero);
  S.fatture.filter(o=>o.stato==='bozza'&&o.anno===f.anno&&o.id!==f.id&&o.numero<=f.numero).forEach(o=>o.numero=S.numF[f.anno]+1);
  save();render();toast(f.tipo==='ricevuta'?'Ricevuta creata':'Fattura creata: ora salva il file XML')}
async function salvaXML(f){const ok=await share(nomeXML(f),fatturaXML(f),'application/xml');if(ok)toast('Caricalo su Fatture e Corrispettivi entro 12 giorni')}

/* ---------- ESPORTAZIONI, BACKUP, FEEDBACK ---------- */
function esportaCSV(){const anno=today().slice(0,4),rows=[['Tipo','Numero','Data','Cliente','Codice fiscale / P.IVA','Imponibile','IVA','Bollo','Totale','Stato','Pagata il']];
 S.fatture.filter(f=>f.anno===anno&&f.stato!=='bozza').forEach(f=>rows.push([docName(f),f.numero+'/'+f.anno,fmtD(f.data),[f.cliente.nome,f.cliente.cognome].join(' ').trim(),f.cliente.piva||f.cliente.cf,d2(fImp(f)).replace('.',','),d2(fIva(f)).replace('.',','),d2(fBollo(f)).replace('.',','),d2(fTot(f)).replace('.',','),f.stato,fmtD(f.pagataIl)]));
 const csv=rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')).join('\r\n');share(`Documenti ${anno}.csv`,'﻿'+csv,'text/csv')}
async function backup(){const ok=await share(`Backup Stukko ${today()}.json`,JSON.stringify({app:'preventivo-facile',...S},null,1),'application/json');if(ok){S.backup=today();saveNow();render()}}
function ripristina(fl){fl.text().then(t=>{let d;try{d=JSON.parse(t)}catch(e){}if(!d||!Array.isArray(d.preventivi)||!d.profilo){alert('Questo file non è un backup di Stukko.');return}
  if(!confirm(`Sostituire tutti i dati con il backup (${d.preventivi.length} preventivi, ${(d.fatture||[]).length} documenti)?`))return;delete d.app;S=Object.assign(nuovoStato(),d);saveNow();tab('home');toast('Backup ripristinato')})}
const EMAIL_ASSISTENZA=''; // da impostare prima della pubblicazione
function feedback(){if(EMAIL_ASSISTENZA){location.href=`mailto:${EMAIL_ASSISTENZA}?subject=${encodeURIComponent('Stukko '+VERSIONE)}`;return}const t=`Stukko ${VERSIONE} – commento:\n\n`;if(plug('Share')){plug('Share').share({text:t}).catch(()=>{});return}if(navigator.share)navigator.share({text:t}).catch(()=>{});else location.href='mailto:?subject=Stukko%20beta&body='+encodeURIComponent(t)}

/* ---------- AVVIO ---------- */
if(S.onb)R={n:'home'};else R={n:'onb1'};
render(true);
if('serviceWorker' in navigator&&!NATIVO){
  let ricaricata=false;
  const haVecchio=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!haVecchio||ricaricata)return;ricaricata=true;saveNow();location.reload()});
  window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(reg=>{
    const controlla=()=>reg.update().catch(()=>{});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)controlla()});
    setInterval(controlla,30*60*1000);
  }).catch(()=>{}));
}
window.__PF={S:()=>S,fatturaXML,sezioniCliente};
}
