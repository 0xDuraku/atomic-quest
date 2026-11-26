import { World, drawHero, foeSprite, iconCanvas, SKINS, HAIRS, SHIRTS, FOE_COLORS, PLACES } from './art.js';

/* ===== DATA ===== */
const ATTR={vit:{n:'Vitalitas',c:'#ff6f83',title:'Pejuang',i:'heart'},ilm:{n:'Ilmu',c:'#6fcbff',title:'Cendekia',i:'book'},fok:{n:'Fokus',c:'#ffc94d',title:'Pembidik',i:'bolt'},jiw:{n:'Jiwa',c:'#b690ff',title:'Penjaga Hati',i:'leaf'},kar:{n:'Karya',c:'#62e28f',title:'Pencipta',i:'sword'}};
const DIFF={1:{n:'Gampang',xp:10},2:{n:'Pas',xp:15},3:{n:'Menantang',xp:22}};
const FOE_MAX=7;
const STARTERS=[
 {k:'good',name:'Minum segelas air',attr:'vit',diff:1,stack:'bangun tidur',two:'Minum tiga teguk',on:true},
 {k:'good',name:'Baca buku 10 menit',attr:'ilm',diff:2,stack:'sikat gigi pagi',two:'Baca 1 halaman',on:true},
 {k:'good',name:'Olahraga 20 menit',attr:'vit',diff:3,two:'2 kali push-up',on:true},
 {k:'good',name:'Deep work 45 menit tanpa HP',attr:'fok',diff:3,two:'Buka file kerja, kerjakan 2 menit'},
 {k:'good',name:'Muhasabah / napas tenang',attr:'jiw',diff:1,two:'Fokus napas 1 menit'},
 {k:'good',name:'Bikin sesuatu (ngoding, nulis, desain)',attr:'kar',diff:2,two:'Tulis 1 baris'},
 {k:'bad',name:'Scroll medsos sebelum tidur',attr:'fok',inv:'HP dicas di luar kamar',on:true},
 {k:'bad',name:'Ngemil tengah malam',attr:'vit',inv:'Nggak nyetok camilan'},
 {k:'neutral',name:'Cek notifikasi pas bangun',attr:'fok',on:true}];

const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const key=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const toDate=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d,12)};
const addDays=(k,n)=>{const d=toDate(k);d.setDate(d.getDate()+n);return key(d)};
const fmtDate=k=>toDate(k).toLocaleDateString('id-ID',{day:'numeric',month:'short'});
const num=(n,d=2)=>n.toLocaleString('id-ID',{minimumFractionDigits:d,maximumFractionDigits:d});

const blankCore=()=>({u:0,born:Date.now(),resetAt:0,onboarded:false,name:'',identity:'',contract:'',look:{skin:1,hair:0,shirt:0},sound:true,habits:[],rewards:[],buys:[],reviews:[],seen:[]});
/* S.core = profil & kebiasaan; S.months['2026-11'] = {u, days:{tanggal:{idKebiasaan:{s,xp}}}} */
let S={core:blankCore(),months:{}};
let LS='atomic-quest-v1';
let account=null; /* diisi startGame */
function normalize(raw){
  const c=Object.assign(blankCore(),raw&&raw.core);
  ['habits','rewards','buys','reviews','seen'].forEach(f=>{if(!Array.isArray(c[f]))c[f]=[]});
  c.look=Object.assign({skin:1,hair:0,shirt:0},c.look);
  c.habits=c.habits.filter(h=>h&&/^[\w-]+$/.test(h.id)).map(h=>Object.assign(h,{k:['good','bad','neutral'].includes(h.k)?h.k:'neutral',attr:ATTR[h.attr]?h.attr:'fok',diff:DIFF[h.diff]?+h.diff:2}));
  c.rewards=c.rewards.filter(r=>r&&/^[\w-]+$/.test(r.id)).map(r=>({id:r.id,name:String(r.name),price:Math.max(0,+r.price||0)}));
  const months={};for(const[m,v]of Object.entries((raw&&raw.months)||{}))if(/^\d{4}-\d{2}$/.test(m)&&v&&v.days)months[m]={u:+v.u||0,days:v.days,t:Object.assign({},v.t)};
  return{core:c,months};
}
function loadLocal(){try{const r=localStorage.getItem(LS);if(r)S=normalize(JSON.parse(r));}catch(e){}}
function saveLocal(){try{localStorage.setItem(LS,JSON.stringify(S));}catch(e){}}

/* ===== SINKRON CLOUD (logikanya di sync.js) ===== */
let Cloud={status:'memuat',mark(){},flush:async()=>{},pull:async()=>{},stop(){},pending:()=>false};
let booted=false;
function onCloudStatus(st){
  const adaCache=S.core.onboarded;
  if(!booted){
    if(st==='cloud'||adaCache){booted=true;render();maybeOnboard();if(st==='error')toast('Lagi offline. Perubahan disimpan dulu di perangkat ini.');}
    else renderView();
  }else if(tab==='hero')renderView();
}
function onCloudData(){saveLocal();if(booted){render();if(S.core.onboarded&&modalKind==='onboard')closeModal();}}
function touchCore(){S.core.u=Date.now();saveLocal();Cloud.mark('core');}
function touchMonth(m){S.months[m].u=Date.now();saveLocal();Cloud.mark('log-'+m);}

/* ===== LOGIKA GAME ===== */
const entry=(day,id)=>S.months[day.slice(0,7)]?.days?.[day]?.[id];
const dayLog=day=>S.months[day.slice(0,7)]?.days?.[day]||{};
function allDays(){const o={};for(const m in S.months)Object.assign(o,S.months[m].days);return o;}
const activeOn=(h,day)=>h.created<=day&&(!h.archived||h.archived>day);
const live=k=>S.core.habits.filter(h=>!h.archived&&(!k||h.k===k)).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'));
const isDone=e=>e&&(e.s==='full'||e.s==='mini'||e.s==='resist');
function setLog(day,id,val){
  const m=day.slice(0,7);if(!S.months[m])S.months[m]={u:0,days:{},t:{}};
  (S.months[m].t||(S.months[m].t={}))[day+'/'+id]=Date.now();
  const d=S.months[m].days[day]||(S.months[m].days[day]={});
  if(val)d[id]=val;else delete d[id];
  if(!Object.keys(d).length)delete S.months[m].days[day];
  touchMonth(m);
}
/* rantai konsisten: bolong 1 hari masih aman, bolong 2 hari beruntun putus ("never miss twice") */
function chain(test){
  const days=Object.keys(allDays()).sort();if(!days.length)return{cur:0,best:0,comeback:false};
  const today=key();let cur=0,best=0,gap=0,comeback=false;
  for(let d=days[0],i=0;d<=today&&i<4000;d=addDays(d,1),i++){
    if(test(d)){if(gap===1&&cur>0)comeback=true;cur++;gap=0;best=Math.max(best,cur);}
    else if(d!==today){gap++;if(gap>=2)cur=0;}
  }
  return{cur,best,comeback};
}
const dayWon=d=>{const l=dayLog(d);return S.core.habits.some(h=>h.k==='good'&&isDone(l[h.id]))};
function dayScore(d){
  const l=dayLog(d);let good=0,gn=0,slip=0,bn=0;
  for(const h of S.core.habits){if(!activeOn(h,d)&&!l[h.id])continue;
    if(h.k==='good'){gn++;if(l[h.id])good+=l[h.id].s==='full'?1:.5;}
    if(h.k==='bad'){bn++;if(l[h.id]?.s==='slip')slip++;}}
  return{score:Math.max(-1,Math.min(1,(gn?good/gn:0)-(bn?slip/bn:0))),perfect:gn>=3&&S.core.habits.filter(h=>h.k==='good'&&activeOn(h,d)).every(h=>isDone(l[h.id]))};
}
function compute(){
  const days=allDays(),keys=Object.keys(days).sort(),today=key();
  const r={xp:0,gold:0,done:0,mini:0,perfect:0,perfectRun:0,attr:{vit:0,ilm:0,fok:0,jiw:0,kar:0},votes:{},foes:{},kills:0,curve:[]};
  const byId=Object.fromEntries(S.core.habits.map(h=>[h.id,h]));
  for(const h of S.core.habits)if(h.k==='bad')r.foes[h.id]={hp:FOE_MAX,kills:0};
  let power=1,run=0;
  if(keys.length){for(let d=keys[0],i=0;d<=today&&i<4000;d=addDays(d,1),i++){
    const s=dayScore(d);power*=1+.01*s.score;r.curve.push({d,p:power,score:s.score});
    if(s.perfect){r.perfect++;run++;r.perfectRun=Math.max(r.perfectRun,run);}else if(d!==today)run=0;
  }}
  for(const d of keys)for(const[id,e]of Object.entries(days[d])){
    const h=byId[id];if(!h||!e)continue;const xp=Math.max(0,Math.min(100,+e.xp||0));r.xp+=xp;r.gold+=Math.floor(xp/2);
    if(isDone(e)){r.done++;r.votes[id]=(r.votes[id]||0)+1;r.attr[h.attr]+=xp;if(e.s==='mini')r.mini++;}
    const f=r.foes[id];
    if(f){if(e.s==='resist'){f.hp--;if(f.hp<=0){f.kills++;r.kills++;f.hp=FOE_MAX;}}else if(e.s==='slip')f.hp=Math.min(FOE_MAX,f.hp+2);}
  }
  r.gold-=S.core.buys.reduce((a,b)=>a+(+b.price||0),0);
  let lv=1,rest=r.xp;while(rest>=need(lv)){rest-=need(lv);lv++;}
  r.level=lv;r.inLv=rest;r.need=need(lv);
  r.power=power;const st=chain(dayWon);r.streak=st.cur;r.best=st.best;r.comeback=st.comeback;
  let slips=0;for(let i=0;i<7;i++)slips+=Object.values(dayLog(addDays(today,-i))).filter(e=>e.s==='slip').length;
  r.hp=Math.max(10,100-slips*12);
  const top=Object.entries(r.attr).sort((a,b)=>b[1]-a[1])[0];r.title=top[1]?ATTR[top[0]].title:'Pemula';
  return r;
}
const need=lv=>50+(lv-1)*25;
const lawsOf=h=>h.k==='bad'?[['Sembunyi',h.inv],['Jelekin',h.unattr],['Persulit',h.hard],['Konsekuensi',h.cost]]:[['Jelas',h.stack||(h.time&&h.place)],['Menarik',h.bundle],['Mudah',h.two],['Puas',h.joy]];

const ACH=[
 ['first','Langkah Pertama','Selesaikan quest pertama','star',r=>r.done,1],
 ['audit','Sadar Diri','Scorecard berisi kebiasaan +, − dan =','scroll',()=>new Set(live().map(h=>h.k)).size,3],
 ['votes','Suara Identitas','Kumpulkan 25 suara identitas','shield',r=>r.done,25],
 ['s3','Api Kecil','Rantai konsisten 3 hari','flame',r=>r.best,3],
 ['s7','Api Unggun','Rantai konsisten 7 hari','flame',r=>r.best,7],
 ['s30','Api Abadi','Rantai konsisten 30 hari','flame',r=>r.best,30],
 ['back','Nggak Bolos Dua Kali','Bangkit lagi setelah bolong sehari','heart',r=>+r.comeback,1],
 ['two','Aturan 2 Menit','Pakai versi 2 menit 5 kali','clock',r=>r.mini,5],
 ['stack','Tukang Rantai','Buat 1 habit stacking','bolt',()=>live().filter(h=>h.k==='good'&&h.stack).length,1],
 ['gear','Full Equipment','Lengkapi 4 hukum di satu kebiasaan','sword',()=>Math.max(0,...live().filter(h=>h.k!=='neutral').map(h=>lawsOf(h).filter(l=>l[1]).length)),4],
 ['perfect','Hari Sempurna','Tuntaskan semua quest (minimal 3)','crown',r=>r.perfect,1],
 ['week','Minggu Sempurna','7 hari sempurna beruntun','crown',r=>r.perfectRun,7],
 ['kill','Pemburu Monster','Kalahkan 1 monster kebiasaan buruk','sword',r=>r.kills,1],
 ['review','Auditor','Tulis review mingguan pertama','book',()=>S.core.reviews.length,1],
 ['shop','Hadiah Layak','Tebus hadiah pertama','coin',()=>S.core.buys.length,1],
 ['lv5','Jubah Merah','Capai level 5','shield',r=>r.level,5],
 ['lv10','Pedang Kristal','Capai level 10','sword',r=>r.level,10],
 ['lv20','Mahkota','Capai level 20','crown',r=>r.level,20],
 ['p120','Efek Compounding','Indeks 1% tembus 1,20×','leaf',r=>Math.floor(r.power*100),120]];

/* ===== SUARA & EFEK ===== */
let AC=null;
function sfx(kind){
  if(!S.core.sound)return;
  try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();AC.resume();
    const seq={ok:[523,659,784],hit:[196,147,392],hurt:[220,165,110],level:[392,523,659,784,659,1047],coin:[988,1319],tap:[440],ach:[659,784,988,1319]}[kind]||[440];
    seq.forEach((f,i)=>{const o=AC.createOscillator(),v=AC.createGain(),t=AC.currentTime+i*.085;o.type=kind==='hurt'?'sawtooth':'square';o.frequency.value=f;
      v.gain.setValueAtTime(.05,t);v.gain.exponentialRampToValueAtTime(.001,t+.14);o.connect(v);v.connect(AC.destination);o.start(t);o.stop(t+.15);});
  }catch(e){}
}
function floatText(text,color,where){
  const el=document.createElement('span');el.className='float';el.textContent=text;el.style.color=color;
  el.style.left=((where==='foe'?World.foeX():World.heroX())+9)/World.cv.width*100+'%';el.style.top=42-$('#scene').querySelectorAll('.float').length%3*13+'%';
  $('#scene').appendChild(el);setTimeout(()=>el.remove(),1500);
}
function toast(msg){const box=$('#toasts');while(box.children.length>1)box.firstChild.remove();const el=document.createElement('div');el.className='toast';el.textContent=msg;$('#toasts').appendChild(el);setTimeout(()=>el.remove(),3600);}

/* ===== AKSI ===== */
let R=null,tab='quest',dayOffset=0,timer=null,reviewDraft={};
const viewDay=()=>addDays(key(),-dayOffset);
function afterChange(before){
  R=compute();
  const fresh=ACH.filter(a=>a[4](R)>=a[5]&&!S.core.seen.includes(a[0]));
  if(fresh.length){S.core.seen.push(...fresh.map(a=>a[0]));touchCore();setTimeout(()=>{sfx('ach');toast('Achievement kebuka: '+fresh.map(a=>a[1]).join(', '));},500);}
  render();
  if(before&&R.level>before.level){
    setTimeout(()=>{World.play('level');sfx('level');
      const gear={3:'Teman peri kecil ikut kamu.',5:'Jubah merah terpasang. Pindah ke Desa Konsisten.',10:'Pedang kristal didapat. Pindah ke Hutan Kristal.',20:'Mahkota didapat. Selamat datang di Benteng Langit.'}[R.level];
      openModal('level',`<div class="levelup" style="display:grid;gap:12px"><h2>LEVEL UP!</h2><p style="font:700 22px var(--fl)">Lv ${before.level} → ${R.level}</p><p>${gear||'Satu suara lagi untuk diri yang kamu mau jadi.'}</p><button class="btn gold" data-act="close">Lanjut grinding</button></div>`);},650);
  }
}
function complete(id,mode){
  const h=S.core.habits.find(x=>x.id===id);if(!h)return;const day=viewDay(),before=R,old=entry(day,id);
  if(old&&old.s===mode){setLog(day,id,null);sfx('tap');afterChange();return;}
  let xp=0;
  if(h.k==='good'){const bonus=1+Math.min(.5,Math.floor(chain(d=>d<day&&isDone(entry(d,id))).cur/7)*.1);xp=Math.round(DIFF[h.diff].xp*(mode==='mini'?.5:1)*bonus);}
  if(mode==='resist')xp=8;
  const kills=R.kills;
  setLog(day,id,{s:mode,xp});
  if(mode==='slip'){World.play('hurt');sfx('hurt');floatText('-12 HP','#ff6f83');if(h.cost)toast('Konsekuensi kamu: '+h.cost);else toast('Tercatat. Yang penting jujur, besok balas.');}
  else if(mode==='resist'){World.focus=id;World.play('attack');sfx('hit');setTimeout(()=>{floatText('-1 HP','#fff','foe');floatText('+'+xp+' XP','#ffc94d');},300);}
  else{World.play('train');sfx('ok');floatText('+'+xp+' XP','#ffc94d');if(h.bundle)toast('Hadiah kebuka: '+h.bundle);}
  afterChange(before);
  if(R.kills>kills)toast('Monster "'+h.name+'" tumbang! Yang baru muncul, tahan terus.');
}

/* ===== TIMER 2 MENIT ===== */
function startTimer(id){const h=S.core.habits.find(x=>x.id===id);if(!h)return;stopTimer();
  timer={id,day:viewDay(),end:Date.now()+120000};World.training=true;sfx('tap');
  $('#timerBox').innerHTML=`<div class="timer frame" role="dialog" aria-label="Timer 2 menit"><span>${esc(h.two||h.name)}</span><b id="clock">2:00</b><div class="row" style="justify-content:center"><button class="btn good sm" data-act="timerDone">Udah kelar</button><button class="btn ghost sm" data-act="timerStop">Batal</button></div></div>`;
  timer.iv=setInterval(()=>{const s=Math.max(0,Math.ceil((timer.end-Date.now())/1000));$('#clock').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');if(!s)finishTimer();},250);
}
function finishTimer(){const{id,day}=timer;stopTimer();dayOffset=day===key()?0:1;if(!isDone(entry(day,id)))complete(id,'mini');toast('2 menit kelar. Kalau masih semangat, lanjut dan pilih versi penuh.');}
function stopTimer(){if(timer)clearInterval(timer.iv);timer=null;World.training=false;$('#timerBox').innerHTML='';}

/* ===== RENDER ===== */
const TABS=[['quest','Quest','sword'],['card','Scorecard','scroll'],['hero','Hero','hero'],['ach','Trofi','trophy'],['log','Jurnal','book'],['shop','Toko','coin']];
function render(){
  R=compute();
  const c=S.core;
  $('#placeTag').textContent=PLACES.filter(p=>R.level>=p.min).pop().name;
  const foe=currentFoe();$('#foeTag').hidden=!foe;if(foe)$('#foeTag').textContent=foe.name;
  $('#hud').innerHTML=`<div class="who"><b>${esc(c.name||'Hero tanpa nama')}</b><span class="lv">LV ${R.level} ${R.title}</span></div>
  <div class="barrow"><span>XP</span><div class="bar"><i style="width:${R.inLv/R.need*100}%"></i></div><span>${R.inLv}/${R.need}</span></div>
  <div class="barrow"><span>HP</span><div class="bar" style="--c:var(--bad)"><i style="width:${R.hp}%"></i></div><span>${R.hp}/100</span></div>
  <div class="chips"><span style="color:#ff9d5c">API ${R.streak} hari</span><span style="color:var(--good)">1% ${num(R.power)}×</span><span style="color:var(--gold)">${R.gold} gold</span></div>`;
  [...$('#nav').children].forEach(b=>{if(b.dataset.tab===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  renderView();
}
function currentFoe(){
  const bad=live('bad');if(!bad.length||!R)return null;
  const h=bad.find(x=>x.id===World.focus)||bad.find(x=>!entry(key(),x.id))||bad[0];
  const i=S.core.habits.filter(x=>x.k==='bad').indexOf(h),f=R.foes[h.id]||{hp:FOE_MAX,kills:0};
  return{name:h.name,type:i+f.kills,color:FOE_COLORS[(i+f.kills)%FOE_COLORS.length],hp:f.hp,max:FOE_MAX};
}
function renderView(){
  const v=$('#view');
  if(!booted){v.innerHTML=Cloud.status==='error'?`<div class="empty frame"><p>Save kamu belum bisa dimuat. Cek koneksi internet, lalu coba lagi.</p>${btn('retry','Coba lagi','gold')}${btn('logout','Keluar','ghost')}</div>`:'<div class="empty frame">Memuat save kamu…</div>';return;}
  const keep=document.activeElement&&v.contains(document.activeElement)?document.activeElement.id:null;
  const hx=$('.heatwrap')?.scrollLeft;
  v.innerHTML=VIEWS[tab]();
  v.querySelectorAll('canvas[data-icon]').forEach(cv=>iconCanvas(cv,cv.dataset.icon));
  v.querySelectorAll('canvas[data-foe]').forEach(cv=>{const[t,col]=cv.dataset.foe.split(',');cv.width=cv.height=18;const sp=foeSprite(+t,col);cv.getContext('2d').drawImage(sp,0,18-sp.height>>1);});
  const av=$('#avatar');if(av){const g=av.getContext('2d');drawHero(g,10,8,S.core.look,R.level,0,false,0);}
  const hw=$('.heatwrap');if(hw)hw.scrollLeft=hx??hw.scrollWidth;
  if(keep)document.getElementById(keep)?.focus();
}
const btn=(act,label,cls='',id='',extra='')=>`<button type="button" class="btn ${cls}" data-act="${act}" ${id?`data-id="${esc(id)}"`:''} ${extra}>${label}</button>`;
const lawChips=h=>`<div class="laws">${lawsOf(h).map(([n,on])=>`<span class="law ${on?'on':''}" title="${on?'Terpasang':'Belum diisi'}">${n}</span>`).join('')}</div>`;
function hint(h){
  if(!activeOn(h,addDays(key(),-13)))return'';let n=0;for(let i=1;i<=14;i++)if(isDone(entry(addDays(key(),-i),h.id)))n++;
  if(n>=12&&h.diff<3)return'Udah lancar banget. Goldilocks rule: naikkan tantangannya sedikit.';
  if(n<=4)return'Masih berat? Kecilkan targetnya atau cukup lakukan versi 2 menit.';return'';
}
function questCard(h,day){
  const e=entry(day,h.id),st=chain(d=>isDone(entry(d,h.id))).cur;
  const cue=[h.stack&&'Setelah '+h.stack,h.time&&'jam '+h.time,h.place&&'di '+h.place].filter(Boolean).join(', ');
  const tip=hint(h);
  return`<article class="card frame ${e?'done':''}"><div class="top"><canvas data-icon="${ATTR[h.attr].i}"></canvas><div><h3>${esc(h.name)}</h3>
  <div class="cue">${ATTR[h.attr].n} · ${DIFF[h.diff].n}${st?' · api '+st+' hari':''}${cue?'<br>'+esc(cue):''}${h.two?'<br>Versi 2 menit: '+esc(h.two):''}</div></div>${btn('edit','Ubah','ghost sm',h.id)}</div>
  ${lawChips(h)}
  <div class="row">${btn('full',e?.s==='full'?'Selesai +'+(+e.xp)+' XP ✓':'Selesai',e?.s==='full'?'good':'gold',h.id,`aria-pressed="${e?.s==='full'}"`)}
  ${btn('mini',e?.s==='mini'?'2 menit +'+(+e.xp)+' XP ✓':'Versi 2 menit',e?.s==='mini'?'good':'',h.id,`aria-pressed="${e?.s==='mini'}"`)}
  ${!e&&day===key()?btn('timer','Timer 2:00','ghost',h.id):''}</div>
  ${isDone(e)&&h.bundle?`<div class="unlock">Hadiah kebuka: ${esc(h.bundle)}</div>`:''}${isDone(e)&&h.joy?`<div class="unlock">Rayakan: ${esc(h.joy)}</div>`:''}
  ${tip?`<div class="cue">${tip}</div>`:''}</article>`;
}
function foeCard(h,day){
  const e=entry(day,h.id),f=R.foes[h.id],i=S.core.habits.filter(x=>x.k==='bad').indexOf(h);
  const plan=[h.inv,h.unattr,h.hard].filter(Boolean);
  return`<article class="card frame ${e?(e.s==='slip'?'slip':'done'):''}"><div class="top"><canvas data-foe="${i+f.kills},${FOE_COLORS[(i+f.kills)%5]}"></canvas><div><h3>${esc(h.name)}</h3>
  <div class="cue">HP monster ${f.hp}/${FOE_MAX} · sudah tumbang ${f.kills}×${plan.length?'<br>Jurus: '+plan.map(esc).join('; '):''}</div></div>${btn('edit','Ubah','ghost sm',h.id)}</div>
  <div class="bar" style="--c:var(--bad)"><i style="width:${f.hp/FOE_MAX*100}%"></i></div>${lawChips(h)}
  <div class="row">${btn('resist',e?.s==='resist'?'Berhasil nahan ✓':'Berhasil nahan',e?.s==='resist'?'good':'gold',h.id,`aria-pressed="${e?.s==='resist'}"`)}
  ${btn('slip',e?.s==='slip'?'Kecolongan ✓':'Kecolongan',e?.s==='slip'?'bad':'',h.id,`aria-pressed="${e?.s==='slip'}"`)}</div></article>`;
}
const VIEWS={
quest(){
  const day=viewDay(),good=S.core.habits.filter(h=>h.k==='good'&&activeOn(h,day)&&!h.archived),bad=S.core.habits.filter(h=>h.k==='bad'&&activeOn(h,day)&&!h.archived);
  const n=good.filter(h=>isDone(entry(day,h.id))).length,s=dayScore(day).score;
  return`<div class="head"><div><h2>Quest ${dayOffset?'kemarin':'hari ini'}</h2><p class="sub">${fmtDate(day)} · ${n}/${good.length} tuntas · progres ${s>=0?'+':''}${num(s)}%</p></div>
  <div class="seg">${btn('day','Hari ini','sm','0',`aria-pressed="${!dayOffset}"`)}${btn('day','Kemarin','sm','1',`aria-pressed="${!!dayOffset}"`)}</div></div>
  <div class="bar" style="--c:var(--good)" role="progressbar" aria-valuenow="${n}" aria-valuemax="${good.length}"><i style="width:${good.length?n/good.length*100:0}%"></i></div>
  ${good.length?`<div class="list">${good.map(h=>questCard(h,day)).join('')}</div>`:`<div class="empty frame"><p>${dayOffset?'Belum ada quest yang aktif kemarin.':'Belum ada quest. Tambah satu kebiasaan baik, mulai dari yang kecil.'}</p>${dayOffset?'':btn('add','Tambah quest','gold','good')}</div>`}
  ${bad.length?`<div><h2>Monster</h2><p class="sub">Kebiasaan buruk. Setiap kali berhasil nahan, HP monsternya berkurang.</p></div><div class="list">${bad.map(h=>foeCard(h,day)).join('')}</div>`:''}
  <div class="row">${btn('add','+ Quest baru','','good')}${btn('add','+ Monster baru','ghost','bad')}</div>`;
},
card(){
  const hs=live(),count=k=>hs.filter(h=>h.k===k).length,sym={good:['+','p'],bad:['−','m'],neutral:['=','n']};
  return`<div class="head"><div><h2>Habit Scorecard</h2><p class="sub">Tulis semua yang kamu lakukan seharian, lalu nilai jujur.</p></div>${btn('add','+ Catat','gold sm','neutral')}</div>
  <div class="sc"><div class="frame"><b style="color:var(--good)">${count('good')}</b><span>BAIK +</span></div><div class="frame"><b style="color:var(--bad)">${count('bad')}</b><span>BURUK −</span></div><div class="frame"><b>${count('neutral')}</b><span>NETRAL =</span></div></div>
  ${hs.length?`<div class="stack">${hs.map(h=>`<div class="line"><button type="button" class="mark ${sym[h.k][1]}" data-act="cycle" data-id="${esc(h.id)}" aria-label="Ganti nilai ${esc(h.name)}, sekarang ${sym[h.k][0]}">${sym[h.k][0]}</button><div class="name">${esc(h.name)}${h.time?`<div class="cue">${esc(h.time)}</div>`:''}</div>${btn('edit','Ubah','ghost sm',h.id)}</div>`).join('')}</div>`:'<div class="empty frame">Scorecard masih kosong. Mulai dari hal pertama yang kamu lakukan setelah bangun.</div>'}
  <p class="sub">Ketuk tanda + − = buat ganti nilai. Tanda + otomatis jadi Quest, tanda − jadi Monster. Patokannya: apakah kebiasaan ini mendekatkan kamu ke sosok yang kamu mau jadi?</p>`;
},
hero(){
  const c=S.core,max=Math.max(60,...Object.values(R.attr));
  const sw=(part,list,label)=>`<div class="swatches"><span>${label}</span>${list.map((col,i)=>`<button type="button" class="sw" style="background:${col}" data-act="look" data-id="${part}:${i}" aria-pressed="${c.look[part]===i}" aria-label="${label} warna ${i+1}"></button>`).join('')}</div>`;
  const votes=live('good').concat(live('bad'));
  const cloud={cloud:'Tersimpan di cloud, bisa dibuka lintas perangkat.',error:'Belum tersambung ke cloud. Data aman di perangkat ini dan dikirim otomatis saat online.'}[Cloud.status]||'Menyambungkan ke cloud…';
  return`<div class="head"><h2>Profil Hero</h2>${btn('profile','Edit identitas','sm')}</div>
  <div class="card frame"><canvas id="avatar" class="avatar" width="40" height="42"></canvas><h3 style="text-align:center">${esc(c.name||'Hero')} · ${R.title}</h3>
  <p style="text-align:center">“Aku adalah ${esc(c.identity||'orang yang 1% lebih baik tiap hari')}.”</p><p class="sub" style="text-align:center">${R.done} suara sudah masuk buat identitas ini. Rantai terbaik ${R.best} hari.</p></div>
  <div class="card frame"><h3>Atribut</h3><div class="stats">${Object.entries(ATTR).map(([k,a])=>`<div class="stat"><span>${a.n}</span><div class="bar" style="--c:${a.c}"><i style="width:${R.attr[k]/max*100}%"></i></div><span>${R.attr[k]}</span></div>`).join('')}</div></div>
  ${votes.length?`<div class="card frame"><h3>Suara per kebiasaan</h3>${votes.map(h=>`<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><span style="min-width:0;overflow-wrap:anywhere">${esc(h.name)}</span><b style="font-family:var(--fl)">${R.votes[h.id]||0}</b></div>`).join('')}</div>`:''}
  <div class="card frame"><h3>Tampilan</h3>${sw('skin',SKINS,'Kulit')}${sw('hair',HAIRS,'Rambut')}${sw('shirt',SHIRTS,'Baju')}<p class="sub">Lv 3 teman peri, Lv 5 jubah, Lv 10 pedang kristal, Lv 20 mahkota.</p></div>
  <div class="card frame"><h3>Kontrak & partner</h3><p style="white-space:pre-wrap;overflow-wrap:anywhere">${c.contract?esc(c.contract):'<span class="sub">Belum ada kontrak. Tulis janji, nama partner, dan konsekuensinya lewat Edit identitas.</span>'}</p><div class="row">${btn('report','Salin laporan mingguan','gold sm')}</div></div>
  <div class="card frame"><h3>Akun</h3><p style="overflow-wrap:anywhere">${esc(account.email)}</p><div class="row">${btn('logout','Keluar','sm')}${btn('delAccount','Hapus akun','ghost sm')}</div><p class="sub"><a href="/privacy.html" style="color:var(--xp)">Kebijakan privasi</a></p></div>
  <div class="card frame"><h3>Pengaturan</h3><p class="sub">${cloud}</p><div class="row">${btn('sound','Suara: '+(c.sound?'nyala':'mati'),'sm')}${btn('export','Backup data','sm')}${btn('import','Pulihkan backup','sm')}${btn('guide','Cara main','ghost sm')}${btn('reset','Hapus semua data','ghost sm')}</div></div>`;
},
ach(){
  const got=ACH.filter(a=>a[4](R)>=a[5]||S.core.seen.includes(a[0])).length;
  return`<div><h2>Trofi</h2><p class="sub">${got} dari ${ACH.length} kebuka</p></div><div class="badges">${ACH.map(([id,n,d,ic,f,goal])=>{const val=f(R),on=val>=goal||S.core.seen.includes(id),base=id==='p120'?100:0;
    return`<div class="badge frame ${on?'':'locked'}"><canvas data-icon="${ic}"></canvas><b>${n}</b><small>${d}</small>${on?'<small style="color:var(--gold)">Kebuka</small>':`<div class="bar" style="--c:var(--gold)"><i style="width:${Math.max(0,Math.min(1,(val-base)/(goal-base)))*100}%"></i></div>`}</div>`}).join('')}</div>`;
},
log(){
  const pts=R.curve.slice(-90),today=key();
  let chart='<div class="empty frame">Grafik muncul setelah kamu mencatat quest pertama.</div>';
  if(pts.length){
    const all=R.curve,startIdx=all.length-pts.length,series=[{p:1}].concat(pts);series[0].p=startIdx?all[startIdx-1].p:1;
    const n=series.length-1,ideal=series.map((_,i)=>series[0].p*Math.pow(1.01,i));
    const hi=Math.max(...ideal,...series.map(s=>s.p),1.02),lo=Math.min(...series.map(s=>s.p),.99);
    const X=i=>44+i/n*306,Y=v=>12+(hi-v)/(hi-lo)*126;
    const path=a=>a.map((v,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)).join('');
    const avg=all.reduce((a,b)=>a+b.score,0)/all.length;
    chart=`<div class="card frame"><h3>Kurva 1%</h3><svg class="chart" viewBox="0 0 360 160" role="img" aria-label="Indeks kamu ${num(series[n].p)} kali dibanding jalur ideal ${num(ideal[n])} kali">
    ${[lo,(lo+hi)/2,hi].map(v=>`<line x1="44" x2="350" y1="${Y(v)}" y2="${Y(v)}" stroke="#2f2a5e"/><text x="4" y="${Y(v)+3}">${num(v)}×</text>`).join('')}
    <path d="${path(ideal)}" fill="none" stroke="#8f86d9" stroke-width="2" stroke-dasharray="4 4"/><path d="${path(series.map(s=>s.p))}" fill="none" stroke="#62e28f" stroke-width="3"/>
    <rect x="${X(n)-4}" y="${Y(series[n].p)-4}" width="8" height="8" fill="#ffc94d"/><text x="44" y="154">${fmtDate(pts[0].d)}</text><text x="350" y="154" text-anchor="end">${fmtDate(pts[pts.length-1].d)}</text></svg>
    <div class="row" style="font:11px var(--fl)"><span style="color:var(--good)">━ kamu ${num(series[n].p)}×</span><span style="color:#b3acdb">┅ ideal +1%/hari ${num(ideal[n])}×</span></div>
    <p class="sub">Kalau ritme rata-rata ini bertahan 365 hari: ${num(Math.pow(1+.01*avg,365),1)}× (maksimal 37,8×). Ini model skor buat motivasi: semua quest tuntas = +1%, kecolongan mengurangi.</p></div>`;
  }
  const dow=(toDate(today).getDay()+6)%7,start=addDays(today,-dow-77);let cells='';
  for(let i=0;i<84;i++){const d=addDays(start,i);if(d>today){cells+='<i class="f"></i>';continue;}
    const s=dayScore(d),l=dayLog(d),slip=Object.values(l).some(e=>e.s==='slip'),won=dayWon(d);
    cells+=`<i class="${won?(s.score>=.8?'l3':s.score>=.4?'l2':'l1'):''} ${slip?'s':''}" title="${fmtDate(d)}: ${Math.round(s.score*100)}%"></i>`;}
  const Q=[['q1','Masih on track? Apa yang jalan?'],['q2','Ada kebiasaan baru yang muncul tanpa sadar?'],['q3','Gesekan apa yang perlu dihilangkan?'],['q4','Godaan apa yang perlu disembunyikan atau dipersulit?']];
  const week=weekStats();
  return`<h2>Jurnal</h2>${chart}
  <div class="card frame"><h3>Habit tracker 12 minggu</h3><div class="heatwrap"><div class="heat">${cells}</div></div><p class="sub">Makin terang makin banyak quest tuntas. Bingkai merah berarti ada yang kecolongan.</p></div>
  <div class="card frame"><h3>Review mingguan</h3><p class="sub">7 hari terakhir: ${week.done} quest tuntas, ${week.slip} kecolongan, ${week.won} hari aktif.</p>
  <form data-form="review">${Q.map(([k,l])=>`<label>${l}<textarea id="${k}" name="${k}" maxlength="600" data-draft="1">${esc(reviewDraft[k]||'')}</textarea></label>`).join('')}<button class="btn gold">Simpan review</button></form></div>
  ${S.core.reviews.slice().reverse().slice(0,8).map(r=>`<div class="card frame"><h3>${fmtDate(String(r.d))}</h3>${Q.filter(([k])=>r[k]).map(([k,l])=>`<p style="overflow-wrap:anywhere"><span class="sub">${l}</span><br>${esc(r[k])}</p>`).join('')}</div>`).join('')}`;
},
shop(){
  const c=S.core;
  return`<div class="head"><div><h2>Toko Hadiah</h2><p class="sub">Hadiah nyata, kamu yang tentukan. Pilih yang nggak merusak progres.</p></div><span class="lv" style="font-size:16px">${R.gold} GOLD</span></div>
  ${c.rewards.length?`<div class="list">${c.rewards.map(r=>`<div class="card frame"><div class="top"><canvas data-icon="coin"></canvas><div><h3>${esc(r.name)}</h3><div class="cue">${r.price} gold${R.gold<r.price?' · kurang '+(r.price-R.gold):''}</div></div></div><div class="row">${btn('buy','Tebus','gold sm',r.id,R.gold<r.price?'disabled':'')}${btn('delReward','Hapus','ghost sm',r.id)}</div></div>`).join('')}</div>`:'<div class="empty frame">Belum ada hadiah. Contoh: pijat refleksi, buku baru, atau nonton satu episode.</div>'}
  <div class="card frame"><h3>Tambah hadiah</h3><form data-form="reward"><label>Nama hadiah<input id="rwName" name="name" required maxlength="60" placeholder="Beli buku baru"></label><label>Harga (gold)<input id="rwPrice" name="price" type="number" min="1" max="100000" required value="100"><small>Satu quest ukuran Pas kira-kira 7 gold.</small></label><button class="btn gold">Tambah</button></form></div>
  ${c.buys.length?`<div class="card frame"><h3>Riwayat tebusan</h3>${c.buys.slice().reverse().slice(0,10).map(b=>`<p>${fmtDate(String(b.d))} · ${esc(b.name)} <span class="sub">(${+b.price} gold)</span></p>`).join('')}</div>`:''}`;
}};
function weekStats(){let done=0,slip=0,won=0;for(let i=0;i<7;i++){const d=addDays(key(),-i),l=Object.values(dayLog(d));done+=l.filter(e=>e.s==='full'||e.s==='mini').length;slip+=l.filter(e=>e.s==='slip').length;if(dayWon(d))won++;}return{done,slip,won};}

/* ===== MODAL ===== */
let modalKind=null,lastFocus=null,confirmFn=null;
function openModal(kind,html){if(!modalKind)lastFocus=document.activeElement;modalKind=kind;
  $('#modalBox').innerHTML=`<div class="veil"><div class="modal frame" role="dialog" aria-modal="true">${html}</div></div>`;
  $('#modalBox').querySelector('input:not([type=hidden]):not([type=checkbox]),button')?.focus({preventScroll:true});}
function closeModal(){modalKind=null;confirmFn=null;$('#modalBox').innerHTML='';lastFocus?.isConnected&&lastFocus.focus();}
function ask(text,yes,fn){openModal('confirm',`<p>${esc(text)}</p><div class="row">${btn('yes',yes,'gold')}${btn('close','Batal','ghost')}</div>`);confirmFn=fn;}
const field=(name,label,val,ph,note='')=>`<label>${label}<input id="f_${name}" name="${name}" maxlength="90" value="${esc(val||'')}" placeholder="${ph}">${note?`<small>${note}</small>`:''}</label>`;
function habitForm(h){
  const opt=(o,cur)=>Object.entries(o).map(([k,v])=>`<option value="${k}" ${String(cur)===k?'selected':''}>${v.n}</option>`).join('');
  openModal('habit',`<h2>${h.id?'Ubah kebiasaan':'Kebiasaan baru'}</h2><form data-form="habit" data-id="${h.id||''}">
  <label>Kebiasaannya apa?<input id="f_name" name="name" required maxlength="70" value="${esc(h.name||'')}" placeholder="Baca buku 10 menit"></label>
  <label>Nilai scorecard<select id="f_k" name="k"><option value="good" ${h.k==='good'?'selected':''}>+ Baik (jadi Quest)</option><option value="bad" ${h.k==='bad'?'selected':''}>− Buruk (jadi Monster)</option><option value="neutral" ${h.k==='neutral'?'selected':''}>= Netral (dicatat saja)</option></select></label>
  <label>Jam<input id="f_time" name="time" type="time" value="${esc(h.time||'')}"></label>
  <div data-for="good bad"><label>Atribut<select id="f_attr" name="attr">${opt(ATTR,h.attr||'fok')}</select></label></div>
  <fieldset data-for="good"><legend>4 HUKUM</legend>
  <label>Tingkat tantangan<select id="f_diff" name="diff">${opt(DIFF,h.diff||2)}</select></label>
  ${field('stack','Jelas: setelah apa?',h.stack,'sikat gigi pagi','Atau isi jam dan tempat.')}${field('place','Jelas: di mana?',h.place,'meja kerja')}
  ${field('bundle','Menarik: hadiah setelahnya',h.bundle,'boleh nonton 1 episode')}${field('two','Mudah: versi 2 menit',h.two,'baca 1 halaman')}${field('joy','Puas: cara merayakan',h.joy,'kirim centang ke partner')}</fieldset>
  <fieldset data-for="bad"><legend>BALIK 4 HUKUM</legend>${field('inv','Sembunyikan pemicunya',h.inv,'hapus app dari home screen')}${field('unattr','Bikin nggak menarik',h.unattr,'ingat: bikin tidur berantakan')}${field('hard','Persulit',h.hard,'logout tiap selesai pakai')}${field('cost','Konsekuensi kalau kecolongan',h.cost,'push-up 20 kali')}</fieldset>
  <div class="row"><button class="btn gold">Simpan</button>${btn('close','Batal','ghost')}${h.id?btn('archive','Hapus','ghost',h.id):''}</div></form>`);
  syncForm();
}
function syncForm(){const k=$('#f_k')?.value;$('#modalBox').querySelectorAll('[data-for]').forEach(el=>el.hidden=!el.dataset.for.includes(k));}
function profileForm(){const c=S.core;openModal('profile',`<h2>Identitas</h2><form data-form="profile">
  <label>Nama hero<input id="f_pname" name="name" required maxlength="24" value="${esc(c.name)}"></label>
  <label>Aku adalah…<input id="f_identity" name="identity" maxlength="100" value="${esc(c.identity)}" placeholder="orang yang menjaga badannya"><small>Tulis sosok yang kamu mau jadi, bukan target angka.</small></label>
  <label>Kontrak kebiasaan<textarea id="f_contract" name="contract" maxlength="600" placeholder="Partner: … Kalau aku bolong 2 hari beruntun, aku …">${esc(c.contract)}</textarea></label>
  <div class="row"><button class="btn gold">Simpan</button>${btn('close','Batal','ghost')}</div></form>`);}
function onboard(){
  openModal('onboard',`<h2>Buat main character</h2><p class="sub">Tiap kebiasaan yang kamu ulang adalah satu suara buat sosok yang kamu mau jadi.</p><form data-form="onboard">
  <label>Nama hero<input id="o_name" name="name" required maxlength="24" placeholder="Nama kamu" value="${esc(account.firstName)}"></label>
  <label>Aku mau jadi…<input id="o_identity" name="identity" required maxlength="100" placeholder="pembelajar yang konsisten"></label>
  <fieldset><legend>SCORECARD AWAL</legend><p class="sub">Centang yang cocok. Semua bisa diubah nanti.</p><div class="picks">${STARTERS.map((s,i)=>`<label class="pick"><input type="checkbox" id="st${i}" name="st${i}" ${s.on?'checked':''}><span>${{good:'+',bad:'−',neutral:'='}[s.k]} ${s.name}</span></label>`).join('')}</div></fieldset>
  <button class="btn gold">Mulai petualangan</button><div class="row">${btn('import','Punya file backup?','ghost sm')}${btn('logout','Ganti akun','ghost sm')}</div></form>`);
}
function maybeOnboard(){if(!S.core.onboarded)onboard();}
function guide(){openModal('guide',`<h2>Cara main</h2>
  <p><b>1. Scorecard.</b> Catat kebiasaan harian, nilai + − =.</p><p><b>2. Quest.</b> Centang kebiasaan baik buat XP dan gold. Lagi berat? Versi 2 menit tetap dihitung, XP-nya setengah.</p><p><b>3. Monster.</b> Kebiasaan buruk punya 7 HP. Tahan sehari = 1 serangan. Kecolongan memulihkan 2 HP monster dan melukai kamu.</p><p><b>4. Api.</b> Bolong sehari masih aman, bolong dua hari beruntun memadamkan api. Tiap 7 hari rantai per quest memberi bonus XP 10%, sampai 50%.</p><p><b>5. Review.</b> Seminggu sekali buka Jurnal dan perbaiki sistemnya.</p>${btn('close','Siap','gold')}`);}

/* ===== BACKUP ===== */
function clearCache(){try{localStorage.removeItem(LS);}catch(e){}}
async function logout(){
  await Cloud.flush();
  const keluar=async()=>{const aman=!Cloud.pending();Cloud.stop();if(aman)clearCache();await account.signOut();};
  if(Cloud.pending())ask('Ada progres yang belum terkirim ke cloud. Datanya tetap disimpan di perangkat ini sampai kamu masuk lagi. Keluar sekarang?','Keluar',keluar);else await keluar();
}
async function removeAccount(){
  try{await account.deleteAccount();Cloud.stop();clearCache();await account.signOut();}
  catch(e){toast('Akun belum terhapus. Cek koneksi, lalu coba lagi.');}
}
function exportData(){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S,null,1)],{type:'application/json'}));
  a.download='atomic-quest-'+key()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function importData(){openModal('import',`<h2>Pulihkan backup</h2><p class="sub">File backup akan menimpa data yang sekarang.</p><input id="bkFile" type="file" accept=".json,application/json">${btn('close','Batal','ghost')}`);}
function applyBackup(text){
  try{const raw=JSON.parse(text);if(!raw||!raw.core||!Array.isArray(raw.core.habits))throw 0;
    const now=Date.now(),old=Object.keys(S.months),next=normalize(raw);
    next.core.born=now;next.core.resetAt=now;next.core.u=now;S=next;
    for(const m in S.months){const x=S.months[m];x.u=now+1;x.t={};for(const[d,l]of Object.entries(x.days))for(const id in l)x.t[d+'/'+id]=now+1;Cloud.mark('log-'+m);}old.filter(m=>!S.months[m]).forEach(m=>Cloud.mark('log-'+m));
    saveLocal();Cloud.mark('core');closeModal();render();toast('Backup dipulihkan.');
  }catch(e){toast('File itu bukan backup Atomic Quest. Pilih file .json hasil Backup data.');}
}
function report(){
  const w=weekStats();
  const text=`Laporan Atomic Quest (${fmtDate(addDays(key(),-6))} - ${fmtDate(key())})\n${S.core.name}: aku adalah ${S.core.identity}\nLevel ${R.level} · api ${R.streak} hari · indeks ${num(R.power)}x\nQuest tuntas ${w.done} · kecolongan ${w.slip} · hari aktif ${w.won}/7`;
  const fallback=()=>{openModal('report',`<h2>Laporan</h2><textarea id="rp" rows="6" readonly>${esc(text)}</textarea>${btn('close','Tutup','gold')}`);$('#rp').select();};
  if(navigator.clipboard)navigator.clipboard.writeText(text).then(()=>toast('Laporan disalin. Kirim ke partner kamu.'),fallback);else fallback();
}

/* ===== EVENT ===== */
document.addEventListener('click',ev=>{
  if(!account)return;
  const t=ev.target.closest('[data-tab]');if(t){tab=t.dataset.tab;sfx('tap');render();if(innerWidth<900)scrollTo(0,0);return;}
  const b=ev.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,id=b.dataset.id,c=S.core;
  if(['full','mini','resist','slip'].includes(a))complete(id,a);
  else if(a==='day'){dayOffset=+id;render();}
  else if(a==='timer')startTimer(id);
  else if(a==='timerDone')finishTimer();
  else if(a==='timerStop')stopTimer();
  else if(a==='add')habitForm({k:id});
  else if(a==='edit'){const h=c.habits.find(x=>x.id===id);if(h)habitForm(h);}
  else if(a==='cycle'){const h=c.habits.find(x=>x.id===id);if(!h)return;
    const next={neutral:'good',good:'bad',bad:'neutral'}[h.k];
    if(Object.keys(allDays()).some(d=>entry(d,id))){
      /* riwayat lama tetap di entri lama supaya XP nggak berubah */
      h.archived=key();c.habits.push(Object.assign({},h,{id:uid(),k:next,created:key(),archived:null}));
    }else h.k=next;
    touchCore();sfx('tap');afterChange();}
  else if(a==='archive')ask('Hapus kebiasaan ini dari daftar? XP yang sudah didapat tetap aman.','Hapus',()=>{const h=c.habits.find(x=>x.id===id);if(h){h.archived=key();touchCore();afterChange();}});
  else if(a==='close'){closeModal();if(!c.onboarded)onboard();}
  else if(a==='retry')Cloud.pull();
  else if(a==='logout')logout();
  else if(a==='delAccount')ask('Akun dan semua datamu dihapus permanen dari server. Nggak bisa dibatalkan. Backup dulu kalau masih butuh.','Hapus akun',removeAccount);
  else if(a==='yes'){const f=confirmFn;closeModal();f&&f();}
  else if(a==='profile')profileForm();
  else if(a==='look'){const[p,i]=id.split(':');c.look[p]=+i;touchCore();sfx('tap');renderView();}
  else if(a==='sound'){c.sound=!c.sound;touchCore();sfx('ok');renderView();}
  else if(a==='guide')guide();
  else if(a==='report')report();
  else if(a==='export')exportData();
  else if(a==='import')importData();
  else if(a==='reset')ask('Semua karakter, kebiasaan, dan riwayat akan dihapus permanen. Lanjut?','Hapus semua',()=>{const old=Object.keys(S.months);S={core:blankCore(),months:{}};S.core.resetAt=Date.now();touchCore();old.forEach(m=>Cloud.mark('log-'+m));tab='quest';render();onboard();});
  else if(a==='buy'){const r=c.rewards.find(x=>x.id===id);if(r&&R.gold>=r.price)ask('Tebus "'+r.name+'" seharga '+r.price+' gold?','Tebus',()=>{c.buys.push({d:key(),name:r.name,price:r.price});touchCore();sfx('coin');toast('Selamat menikmati: '+r.name);afterChange();});}
  else if(a==='delReward')ask('Hapus hadiah ini dari toko?','Hapus',()=>{c.rewards=c.rewards.filter(x=>x.id!==id);touchCore();renderView();});
});
document.addEventListener('submit',ev=>{
  ev.preventDefault();const f=ev.target,kind=f.dataset.form,d=Object.fromEntries(new FormData(f)),c=S.core;
  for(const k in d)d[k]=String(d[k]).trim();
  if(kind==='onboard'){
    if(!d.name||!d.identity)return toast('Isi nama dan identitas dulu.');
    c.name=d.name;c.identity=d.identity;c.onboarded=true;
    STARTERS.forEach((s,i)=>{if(d['st'+i]){const h=Object.assign({diff:2},s,{id:uid()+i,created:key()});delete h.on;c.habits.push(h);}});
    touchCore();closeModal();tab='quest';sfx('level');World.play('level');afterChange();toast('Petualangan dimulai. Tuntaskan satu quest sekarang.');
  }else if(kind==='habit'){
    if(!d.name)return toast('Nama kebiasaannya masih kosong.');d.diff=+d.diff;
    const old=c.habits.find(x=>x.id===f.dataset.id);
    if(old&&old.k!==d.k&&Object.keys(allDays()).some(x=>entry(x,old.id))){old.archived=key();c.habits.push(Object.assign({},old,d,{id:uid(),created:key(),archived:null}));}
    else if(old)Object.assign(old,d);else c.habits.push(Object.assign(d,{id:uid(),created:key()}));
    touchCore();closeModal();sfx('ok');afterChange();
  }else if(kind==='profile'){Object.assign(c,{name:d.name,identity:d.identity,contract:d.contract});touchCore();closeModal();render();}
  else if(kind==='reward'){if(!d.name)return;c.rewards.push({id:uid(),name:d.name,price:Math.max(1,Math.round(+d.price||1))});touchCore();f.reset();document.activeElement.blur();renderView();}
  else if(kind==='review'){if(!Object.values(d).some(Boolean))return toast('Isi minimal satu jawaban dulu.');c.reviews.push(Object.assign({d:key()},d));if(c.reviews.length>60)c.reviews.shift();reviewDraft={};touchCore();sfx('ok');toast('Review tersimpan.');document.activeElement.blur();afterChange();}
});
document.addEventListener('input',ev=>{if(ev.target.dataset.draft)reviewDraft[ev.target.name]=ev.target.value;});
document.addEventListener('change',ev=>{
  if(ev.target.id==='f_k')syncForm();
  if(ev.target.id==='bkFile'&&ev.target.files[0]){const r=new FileReader();r.onload=()=>applyBackup(String(r.result));r.readAsText(ev.target.files[0]);}
});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&modalKind&&modalKind!=='onboard'){closeModal();if(!S.core.onboarded)onboard();}});

/* ===== MULAI ===== */
export function startGame(opts){
  account=opts.account;LS='atomic-quest-v1:'+account.id;
  $('#game').hidden=false;
  $('#nav').innerHTML=TABS.map(([id,n,i])=>`<button type="button" data-tab="${id}"><canvas data-icon="${i}"></canvas>${n}</button>`).join('');
  $('#nav').querySelectorAll('canvas').forEach(c=>iconCanvas(c,c.dataset.icon));
  loadLocal();
  World.info=()=>({level:R?R.level:1,streak:R?R.streak:0,look:S.core.look,foe:currentFoe()});
  R=compute();World.init($('#world'));
  Cloud=opts.createSync({getState:()=>S,normalize,onChange:onCloudData,onStatus:onCloudStatus});
  render();
  Cloud.pull();
  addEventListener('online',()=>Cloud.pull());
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')Cloud.pull();else Cloud.flush();});
  let shownDay=key();setInterval(()=>{if(key()!==shownDay){shownDay=key();dayOffset=0;render();}},30000);
}
