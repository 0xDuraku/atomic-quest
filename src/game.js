/** Game rules, screens and input handling. All UI text comes from the dictionaries in ./lang/. */
import { World } from './stage/world.js';
import { SKINS, HAIRS, SHIRTS, FOE_TYPES, FOE_COLORS, iconCanvas, paintHero, paintFoe } from './stage/sprites.js';
import { placeOf } from './stage/mood.js';
import { t, locale, getLang, onLangChange, LANGS } from './i18n.js';
import { configureAudio, unlockAudio, play, duration } from './audio.js';
import {
  ENTRY_VERSION, MINI_TYPES, activeOn, addHabit, canRecord, dayMaximum, dayReward, diffOn, editHabit, effectiveDay,
  entryXp, hasMini, miniFields, miniText, recordedElsewhere, removeHabit, rootOf, startOf,
} from './rules.js';
import { ATTR_KEYS, RANKS, auraOf, checkInExtras, health, nextUpgrade, perksOf, rankOf, rankProgress, shieldsUsed, strike, goldBonus } from './attrs.js';
import { ATTACKS, GENDERS, ITEMS, SLOTS, WEAPONS, bestLook, canWear, itemsIn, keyOf, normalizeLook, statsOf, unlisted, unlocked } from './items.js';
import { createPartner } from './partner.js';
import { createTour } from './tour.js';
import { addFeats } from './share.js';
import { DIFF_QUESTIONS, LOOKBACK, observed, suggestAttr, suggestDiff } from './quest-help.js';
import { RELEASE_LABEL } from './version.js';

/* ===== DATA ===== */
const ATTR={vit:{c:'#e2606a',i:'heart'},ilm:{c:'#69b7e8',i:'book'},fok:{c:'#e8b95a',i:'bolt'},jiw:{c:'#b99ae6',i:'leaf'},kar:{c:'#9fd68a',i:'sword'}};
const DIFF={1:{xp:10},2:{xp:15},3:{xp:22}};
const FOE_MAX=7;
/* the "as made" swatch comes first, then blue, then the rest */
const SHIRT_ORDER=[0,6,1,2,3,4,5];
/* `text` lists the fields that are filled in from the dictionary, in the language used at onboarding */
const STARTERS=[
 {id:'water',k:'good',attr:'vit',diff:1,text:['name','stack','miniUnit'],mini:{miniType:'qty',miniQty:3},on:true},
 {id:'read',k:'good',attr:'ilm',diff:2,text:['name','stack','miniUnit'],mini:{miniType:'qty',miniQty:1},on:true},
 {id:'workout',k:'good',attr:'vit',diff:3,text:['name','miniUnit'],mini:{miniType:'qty',miniQty:2},on:true},
 {id:'deep',k:'good',attr:'fok',diff:3,text:['name','two']},
 {id:'calm',k:'good',attr:'jiw',diff:1,text:['name','two'],mini:{miniType:'time',miniMin:1}},
 {id:'make',k:'good',attr:'kar',diff:2,text:['name','miniUnit'],mini:{miniType:'qty',miniQty:1}},
 {id:'scroll',k:'bad',attr:'fok',text:['name','inv'],on:true},
 {id:'snack',k:'bad',attr:'vit',text:['name','inv']},
 {id:'notif',k:'neutral',attr:'fok',text:['name'],on:true}];
const MARK={good:'+',bad:'−',neutral:'='};

const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const key=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const toDate=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d,12)};
const addDays=(k,n)=>{const d=toDate(k);d.setDate(d.getDate()+n);return key(d)};
const fmtDate=k=>toDate(k).toLocaleDateString(locale(),{day:'numeric',month:'short'});
const num=(n,d=2)=>n.toLocaleString(locale(),{minimumFractionDigits:d,maximumFractionDigits:d});

const blankCore=()=>({u:0,born:Date.now(),resetAt:0,onboarded:false,start:'',name:'',identity:'',contract:'',look:{skin:1,hair:0,shirt:0},sound:true,volume:2,habits:[],rewards:[],buys:[],reviews:[],seen:[],owned:[],feats:[],showFeats:true,featsFrom:0,featsAt:0,toured:0});
/* S.core = profile and habits; S.months['2026-11'] = {u, days:{date:{habitId:{s,xp,v}}}} */
let S={core:blankCore(),months:{}};
let LS='atomic-quest-v1';
let previewName='';
let account=null,partner=null,tour=null; /* set by startGame */
function normalize(raw){
  const c=Object.assign(blankCore(),raw&&raw.core);
  ['habits','rewards','buys','reviews','seen','owned','feats'].forEach(f=>{if(!Array.isArray(c[f]))c[f]=[]});
  c.look=Object.assign({skin:1,hair:0,shirt:0},c.look);
  c.feats=c.feats.filter(f=>f&&typeof f.k==='string'&&typeof f.ref==='string');
  c.volume=[1,2,3].includes(c.volume)?c.volume:2;
  c.habits=c.habits.filter(h=>h&&/^[\w-]+$/.test(h.id)).map(h=>Object.assign(h,{k:['good','bad','neutral'].includes(h.k)?h.k:'neutral',attr:ATTR[h.attr]?h.attr:'fok',diff:DIFF[h.diff]?+h.diff:2},miniFields(h),{past:Array.isArray(h.past)?h.past.filter(p=>p&&DIFF[p.diff]):undefined}));
  c.rewards=c.rewards.filter(r=>r&&/^[\w-]+$/.test(r.id)).map(r=>({id:r.id,name:String(r.name),price:Math.max(0,+r.price||0)}));
  const months={};for(const[m,v]of Object.entries((raw&&raw.months)||{}))if(/^\d{4}-\d{2}$/.test(m)&&v&&v.days)months[m]={u:+v.u||0,days:v.days,t:Object.assign({},v.t)};
  return{core:c,months};
}
function loadLocal(){try{const r=localStorage.getItem(LS);if(r)S=normalize(JSON.parse(r));}catch(e){}}
function saveLocal(){try{localStorage.setItem(LS,JSON.stringify(S));}catch(e){}}

/* ===== CLOUD SYNC (the logic lives in sync.js) ===== */
let Cloud={status:'loading',mark(){},flush:async()=>{},pull:async()=>{},stop(){},pending:()=>false};
let booted=false;
function onCloudStatus(st){
  const hasCache=S.core.onboarded;
  if(st==='cloud')partner?.refresh();
  if(!booted){
    if(st==='cloud'||hasCache){booted=true;render();maybeOnboard();maybeTour();previewFx();if(st==='error')toast(t('toast.offline'));}
    else renderView();
  }else if(tab==='hero')renderView();
}
function onCloudData(){saveLocal();
  if(booted){render();
    /* the character may have been made on another device in the meantime */
    if((modalKind==='onboard'&&S.core.onboarded)||(modalKind==='character'&&S.core.look.g))closeModal();
    /* the tour may already have been seen on another device */
    if(tour.isFirstVisit()&&S.core.toured)tour.end(false,false);
    if(!modalKind&&!tour.isOpen()){maybeOnboard();maybeTour();}}
  partner?.changed();}
function touchCore(){S.core.u=Date.now();saveLocal();Cloud.mark('core');partner?.changed();}
function touchMonth(m){S.months[m].u=Date.now();saveLocal();Cloud.mark('log-'+m);partner?.changed();}

/* ===== GAME RULES ===== */
const entry=(day,id)=>S.months[day.slice(0,7)]?.days?.[day]?.[id];
const dayLog=day=>S.months[day.slice(0,7)]?.days?.[day]||{};
function allDays(){const o={};for(const m in S.months)Object.assign(o,S.months[m].days);return o;}
/* the day on which a change to the list takes effect */
const startDay=()=>effectiveDay(S.core.start,key());
const minutes=n=>t('mini.minutes',{n});
const miniOf=h=>miniText(h,minutes);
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
/* streak: missing one day is safe, missing two in a row breaks it ("never miss twice") */
function chain(test){
  const days=Object.keys(allDays()).sort();if(!days.length)return{cur:0,best:0,comeback:false};
  const today=key();let cur=0,best=0,gap=0,comeback=false;
  for(let d=days[0],i=0;d<=today&&i<4000;d=addDays(d,1),i++){
    if(test(d)){if(gap===1&&cur>0)comeback=true;cur++;gap=0;best=Math.max(best,cur);}
    else if(d!==today){gap++;if(gap>=2)cur=0;}
  }
  return{cur,best,comeback};
}
const superseded=(h,l)=>!l[h.id]&&recordedElsewhere(S.core.habits,l,h);
const dayWon=d=>{const l=dayLog(d);return S.core.habits.some(h=>h.k==='good'&&isDone(l[h.id]))};
function dayScore(d){
  const l=dayLog(d);let good=0,gn=0,slip=0,bn=0;
  for(const h of S.core.habits){if((!activeOn(h,d)&&!l[h.id])||superseded(h,l))continue;
    if(h.k==='good'){gn++;if(l[h.id])good+=l[h.id].s==='full'?1:.5;}
    if(h.k==='bad'){bn++;if(l[h.id]?.s==='slip')slip++;}}
  return{score:Math.max(-1,Math.min(1,(gn?good/gn:0)-(bn?slip/bn:0))),perfect:gn>=3&&S.core.habits.filter(h=>h.k==='good'&&activeOn(h,d)&&!superseded(h,l)).every(h=>isDone(l[h.id]))};
}
const entriesOf=log=>{const ids=new Set(S.core.habits.map(h=>h.id));return Object.entries(log).filter(([id,e])=>ids.has(id)&&e).map(([,e])=>e);};
/* what a day has earned so far, and the most its list can be worth */
function dayTotals(d,percent){
  const log=dayLog(d),got=dayReward(entriesOf(log));
  const max=dayMaximum(S.core.habits,log,d,h=>xpFor(h,h.k==='bad'?'resist':'full',d),coins=>goldBonus(coins,percent));
  return{xp:got.xp,gold:got.gold,maxXp:Math.max(max.xp,got.xp),maxGold:Math.max(max.gold,got.gold)};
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
  for(const d of keys){
    for(const[id,e]of Object.entries(days[d])){
      const h=byId[id];if(!h||!e)continue;const xp=entryXp(e);
      if(isDone(e)){r.done++;r.votes[id]=(r.votes[id]||0)+1;r.attr[h.attr]+=xp;if(e.s==='mini')r.mini++;}
      const f=r.foes[id];
      if(f){const hit=strike(f.hp,e,FOE_MAX);f.hp=hit.hp;if(hit.killed){f.kills++;r.kills++;}}
    }
    const reward=dayReward(entriesOf(days[d]));r.xp+=reward.xp;r.gold+=reward.gold;
  }
  r.gold-=S.core.buys.reduce((a,b)=>a+(+b.price||0),0);
  let lv=1,rest=r.xp;while(rest>=need(lv)){rest-=need(lv);lv++;}
  r.level=lv;r.inLv=rest;r.need=need(lv);
  r.power=power;const st=chain(dayWon);r.streak=st.cur;r.best=st.best;r.comeback=st.comeback;
  let slips=0;for(let i=0;i<7;i++)slips+=Object.values(dayLog(addDays(today,-i))).filter(e=>e.s==='slip'&&!e.sh).length;
  r.perks=perksOf(r.attr);r.aura=auraOf(r.attr);
  Object.assign(r,health(r.perks.maxHp,slips));
  r.shields=Math.max(0,r.perks.shields-shieldsUsed(dayLog,today));
  const top=Object.entries(r.attr).sort((a,b)=>b[1]-a[1])[0];r.title=top[1]?top[0]:'none';
  return r;
}
const need=lv=>50+(lv-1)*25;
const lawsOf=h=>h.k==='bad'?[['hide',h.inv],['dull',h.unattr],['hard',h.hard],['cost',h.cost]]:[['clear',h.stack||(h.time&&h.place)],['attractive',h.bundle],['easy',hasMini(h)],['satisfying',h.joy]];

/* [id, icon, progress, goal]; names and descriptions are in the dictionaries */
const ACH=[
 ['first','star',r=>r.done,1],
 ['audit','scroll',()=>new Set(live().map(h=>h.k)).size,3],
 ['votes','shield',r=>r.done,25],
 ['s3','flame',r=>r.best,3],
 ['s7','flame',r=>r.best,7],
 ['s30','flame',r=>r.best,30],
 ['back','heart',r=>+r.comeback,1],
 ['two','clock',r=>r.mini,5],
 ['stack','bolt',()=>live().filter(h=>h.k==='good'&&h.stack).length,1],
 ['gear','sword',()=>Math.max(0,...live().filter(h=>h.k!=='neutral').map(h=>lawsOf(h).filter(l=>l[1]).length)),4],
 ['perfect','crown',r=>r.perfect,1],
 ['week','crown',r=>r.perfectRun,7],
 ['kill','sword',r=>r.kills,1],
 ['review','book',()=>S.core.reviews.length,1],
 ['shop','coin',()=>S.core.buys.length,1],
 ['lv5','shield',r=>r.level,5],
 ['lv10','sword',r=>r.level,10],
 ['lv20','crown',r=>r.level,20],
 ['p120','leaf',r=>Math.floor(r.power*100),120]];

/* a milestone (see share.js) in words, for the timeline */
function featText(f){
  if(f.kind==='level')return t('feat.level',{level:f.level});
  if(f.kind==='trophy')return ACH.some(a=>a[0]===f.id)?t('feat.trophy',{name:t(`ach.${f.id}.name`)}):'';
  if(f.kind==='item')return t(f.slot==='t'?'feat.weapon':'feat.item',{name:partName(f.slot,f.value)});
  return t('feat.rank',{attr:t('attr.'+f.attr),rank:RANKS[f.rank]});
}

/* ===== EFFECTS ===== */
/* open the game with ?fx=level (or train, hurt, guard) to watch a scene effect: it changes no data */
function previewFx(){
  const fx=previewName;
  if(!['level','train','hurt','guard'].includes(fx))return;
  setTimeout(()=>World.play(fx),1500);
}
function floatText(text,color,where,cls=''){
  const el=document.createElement('span');el.className=('float '+cls).trim();el.textContent=text;el.style.color=color;if(/XP$/.test(text))el.classList.add('xp');
  const at=World.spot(where==='foe'?'foe':'hero');el.style.left=at.x+'%';el.style.top=Math.max(14,at.y-$('#scene').querySelectorAll('.float').length%3*11)+'%';
  $('#scene').appendChild(el);setTimeout(()=>el.remove(),1500);
}
/* the name of a skill or of the shield, shown large across the scene */
function banner(text,cls,delay=0){
  setTimeout(()=>{const el=document.createElement('div');el.className='banner '+cls;el.textContent=text;
    $('#scene').querySelector('.banner.'+cls)?.remove();$('#scene').appendChild(el);setTimeout(()=>el.remove(),1500);},delay*1000);
}
function toast(msg){const box=$('#toasts');while(box.children.length>1)box.firstChild.remove();const el=document.createElement('div');el.className='toast';el.textContent=msg;$('#toasts').appendChild(el);setTimeout(()=>el.remove(),3600);}

/* ===== ACTIONS ===== */
let xpSeen={lv:null,pct:null};
let R=null,tab='quest',dayOffset=0,timer=null,reviewDraft={};
const viewDay=()=>addDays(key(),-dayOffset);
/* cosmetics: what the player may wear, and what was earned since the save last listed it */
const owned=()=>unlocked(statsOf(R,S.core),S.core.owned);
function claimItems(){
  const fresh=unlisted(statsOf(R,S.core),S.core.owned);
  S.core.owned.push(...fresh.map(i=>i.key));
  return fresh;
}
/* what the celebration window still has to show */
let reward=null,celebration=null;
function celebrate(){
  if(!reward)return;
  /* it waits if another window is open, so it never swallows a question */
  if((modalKind&&modalKind!=='level')||tour?.isOpen()){celebration=setTimeout(celebrate,500);return;}
  const{from,items}=reward,up=from!==null;
  if(up)World.play('level');
  openModal('level',`<div class="levelup"><h2>${t(up?'level.title':'item.title')}</h2>
  ${up?`<p class="jump">Lv ${from} → ${R.level}</p><p>${t([3,5,10,20].includes(R.level)?`gear.${R.level}`:'level.default')}</p>`:''}
  ${items.length?`${up?`<p><b>${t('item.new')}</b></p>`:''}<div class="items loot">${items.map(i=>itemTile(i.slot,i.id)).join('')}</div><p class="sub">${t('item.hint')}</p>`:''}
  <button class="btn gold" data-act="close">${t('level.continue')}</button></div>`);
  paintLooks($('#modalBox'));
}
/* `busy` is how long (in seconds) the sound of the current action lasts, so fanfares do not talk over it */
function afterChange(before,busy=0){
  R=compute();
  const fresh=ACH.filter(a=>a[2](R)>=a[3]&&!S.core.seen.includes(a[0]));
  const ranked=before?ATTR_KEYS.filter(k=>rankOf(R.attr[k])>rankOf(before.attr[k])):[];
  const levelUp=!!before&&R.level>before.level,levelAt=Math.max(.65,busy+.05);
  /* players who have not made their character yet get their items when they do */
  const items=S.core.look.g?claimItems():[];
  S.core.seen.push(...fresh.map(a=>a[0]));
  const noted=addFeats(S.core,[...(levelUp?[['level',R.level]]:[]),...ranked.map(k=>['rank',`${k}:${rankOf(R.attr[k])}`]),
    ...fresh.map(a=>['trophy',a[0]]),...items.map(i=>['item',i.key])],key());
  if(fresh.length||items.length||noted)touchCore();
  if(fresh.length)setTimeout(()=>toast(t('toast.achievement',{names:fresh.map(a=>t(`ach.${a[0]}.name`)).join(', ')})),500);
  if(fresh.length||items.length)play('trophy',levelUp?levelAt+duration('level')+.1:Math.max(.5,busy+.08));
  render();
  ranked.forEach(k=>toast(t('toast.rank',{attr:t('attr.'+k),rank:RANKS[rankOf(R.attr[k])],perk:perkText(k,R.perks[PERK_OF[k]])})));
  if(levelUp)play('level',levelAt);
  if(levelUp||items.length){
    reward||={from:null,items:[]};
    if(levelUp)reward.from??=before.level;
    reward.items.push(...items);
    /* without a level up, the action gets time to play out first */
    clearTimeout(celebration);celebration=setTimeout(celebrate,levelUp?650:Math.max(1500,busy*1000+200));
  }
}
/* XP a check-in is worth, including the streak bonus of that habit */
function xpFor(h,mode,day){
  if(mode==='resist')return 8;
  if(h.k!=='good'||mode==='slip')return 0;
  const bonus=1+Math.min(.5,Math.floor(chain(d=>d<day&&isDone(entry(d,h.id))).cur/7)*.1);
  return Math.round(DIFF[diffOn(h,day)].xp*(mode==='mini'?.5:1)*bonus);
}
const recordable=(id,mode,day)=>{const h=S.core.habits.find(x=>x.id===id);return h&&canRecord(S.core.habits,dayLog(day),h,mode,day)?h:null;};
const seenByPartners=h=>partner.active()&&!!h.share;
const sharedNote=h=>seenByPartners(h)?' '+t('ask.shared'):'';
/* the effect a check-in would get right now */
const shieldReady=day=>shieldsUsed(dayLog,day)<R.perks.shields;
/* check-ins are final, so each one is confirmed first */
function askRecord(id,mode){
  const day=viewDay(),h=recordable(id,mode,day);if(!h)return;
  const change=mode==='slip'&&entry(day,id)?.s==='resist';
  const note=t(change?'ask.changeNote':mode==='resist'?'ask.resistNote':'ask.final')+(mode==='slip'&&shieldReady(day)?' '+t('ask.shield'):'')+sharedNote(h);
  ask(t(`ask.${mode}`,{name:h.name,xp:xpFor(h,mode,day)}),t('ask.yes'),()=>complete(id,mode,day),note);
}
function askMini(id){
  const day=viewDay(),h=recordable(id,'mini',day);if(!h)return;const timed=h.miniType==='time'&&day===key(),target=miniOf(h);
  openModal('mini',`<h2>${t('mini.title')}</h2><p class="target"><b>${esc(target||h.name)}</b>${target?`<span class="sub">${esc(h.name)}</span>`:''}</p>
  ${target?'':`<p class="sub">${t('mini.none')}</p>`}<p class="sub">${t(timed?'mini.helpTime':'mini.help',{xp:xpFor(h,'mini',day)})} ${t('ask.final')}${sharedNote(h)}</p>
  <div class="row">${timed?btn('timer',t('mini.start',{time:clockOf(h.miniMin*60)}),'gold',id):''}${btn('yes',t('mini.did'),timed?'':'gold')}${btn('close',t('btn.cancel'),'ghost')}</div>`);
  confirmFn=()=>complete(id,'mini',day);
}
function complete(id,mode,day){
  if(timer?.id===id)stopTimer();
  const h=recordable(id,mode,day);if(!h){play('error');render();return;}
  const before=R=compute(),xp=xpFor(h,mode,day);
  /* critical hit, shield and bonus gold are decided now and written on the entry */
  const extra=checkInExtras(mode,xp,before.perks,{used:shieldsUsed(dayLog,day)});
  setLog(day,id,{s:mode,xp,v:ENTRY_VERSION,...extra});
  const after=compute(),gained=after.xp-before.xp,gain=()=>{if(gained>0)floatText('+'+gained+' XP','#ffe2a0');};
  const look=normalizeLook(S.core.look),weapon=ATTACKS[look.w];
  const sound=mode==='resist'?weapon.sound:extra.sh?'guard':{full:'quest',mini:'mini',slip:'hurt'}[mode];
  play(sound);let busy=duration(sound);
  if(extra.sh){World.focus=id;World.play('guard');banner(t('fx.shield'),'shield',.4);toast(t('toast.shield'));}
  else if(mode==='slip'){World.focus=id;World.play('hurt');if(before.hp>after.hp)floatText(`-${before.hp-after.hp} HP`,'#ff8a92');toast(h.cost?t('toast.cost',{text:h.cost}):t('toast.slip'));}
  else if(mode==='resist'){
    const skill=before.perks.skill,crit=!!extra.c;
    World.focus=id;World.play('attack',{skill,crit});
    setTimeout(()=>{floatText(crit?t('fx.crit')+'\n-2 HP':'-1 HP',crit?'#ffd25e':'#fff','foe',crit?'crit':'');gain();},weapon.hit*1000-120);
    if(crit){play('crit',weapon.hit);busy=Math.max(busy,weapon.hit+duration('crit'));}
    if(skill){play('skill',weapon.skillAt);banner(t(`skill.${look.w}.${skill}`),'skill',weapon.skillAt);busy=Math.max(busy,weapon.skillAt+duration('skill'));}
  }
  else{World.play('train');gain();if(h.bundle)toast(t('toast.reward',{text:h.bundle}));}
  const killed=after.kills>before.kills;
  if(killed){play('defeat',busy+.05);busy+=.05+duration('defeat');}
  afterChange(before,busy);
  if(killed)toast(t('toast.defeated',{name:h.name}));
}

/* ===== MINI TIMER ===== when it ends, the player chooses what to record */
const clockOf=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
const clockText=()=>{const s=Math.max(0,Math.ceil((timer.end-Date.now())/1000));return[s,clockOf(s)]};
function renderTimer(){const h=recordable(timer.id,'mini',timer.day);if(!h)return stopTimer();
  const choice=(mode,label,cls)=>btn('record',t(label,{xp:xpFor(h,mode,timer.day)}),cls,mode);
  const body=timer.done?`<p>${t('timer.finished')} ${t('ask.final')}${sharedNote(h)}</p><div class="row">${choice('mini','timer.mini','good sm')}${choice('full','timer.full','gold sm')}${btn('timerStop',t('timer.skip'),'ghost sm')}</div>`
    :`<b id="clock">${clockText()[1]}</b><div class="row">${btn('timerDone',t('timer.done'),'good sm')}${btn('timerStop',t('timer.cancel'),'ghost sm')}</div>`;
  $('#timerBox').innerHTML=`<div class="timer frame" role="dialog" aria-label="${t('timer.label')}"><span>${esc(miniOf(h)||h.name)}</span>${body}</div>`;
}
function startTimer(id){const day=viewDay(),h=recordable(id,'mini',day);if(!h)return;stopTimer();
  timer={id,day,end:Date.now()+miniFields(h).miniMin*60000};World.training=true;play('timer');renderTimer();
  timer.iv=setInterval(()=>{const[s,text]=clockText();const clock=$('#clock');if(clock)clock.textContent=text;
    if(s&&s<=3&&s!==timer.tick){timer.tick=s;play('tick');}
    if(!s)finishTimer();},250);
}
function finishTimer(){clearInterval(timer.iv);timer.done=true;World.training=false;play('timer');renderTimer();}
function stopTimer(){if(timer)clearInterval(timer.iv);timer=null;World.training=false;$('#timerBox').innerHTML='';}

/* ===== RENDER ===== */
const TABS=[['quest','sword'],['card','scroll'],['hero','hero'],['partner','party'],['ach','trophy'],['log','book'],['shop','coin']];
const paintIcons=root=>root.querySelectorAll('canvas[data-icon]').forEach(cv=>iconCanvas(cv,cv.dataset.icon));
function renderNav(){
  $('#nav').innerHTML=TABS.map(([id,i])=>`<button type="button" data-tab="${id}"${id===tab?' aria-current="page"':''}><canvas data-icon="${i}"></canvas>${t('tab.'+id)}${id==='partner'&&partner.pending()?`<i class="dot">${partner.pending()}</i>`:''}</button>`).join('');
  paintIcons($('#nav'));
}
const langSwitch=()=>`<div class="seg lang" role="group" aria-label="${t('lang.label')}">${LANGS.map(l=>`<button type="button" class="btn sm" lang="${l}" data-lang="${l}" aria-pressed="${getLang()===l}">${l.toUpperCase()}</button>`).join('')}</div>`;
const helpButton=()=>`<button type="button" class="tool help" id="helpBtn" data-act="tour" aria-label="${t('tour.openLabel')}" title="${t('tour.openLabel')}"><b aria-hidden="true">?</b><span aria-hidden="true">${t('tour.open')}</span></button>`;
const soundToggle=()=>{const label=t(S.core.sound?'sound.mute':'sound.unmute');return`<button type="button" class="tool" data-act="sound" aria-label="${label}" title="${label}"><canvas data-icon="${S.core.sound?'sound':'mute'}"></canvas></button>`};
function render(){
  R=compute();
  const c=S.core,hud=$('#hud');
  const xpTo=R.inLv/R.need*100,xpFrom=xpSeen.lv===R.level&&xpSeen.pct!==null?xpSeen.pct:xpTo;
  configureAudio(c.sound,c.volume);
  $('#placeTag').textContent=t('place.'+placeOf(R.level));
  const foe=currentFoe();$('#foeTag').hidden=!foe;if(foe)$('#foeTag').innerHTML=`<b>${esc(foe.name)}</b><span class="pips" aria-hidden="true">${Array.from({length:foe.max},(_,i)=>`<i class="${i<foe.hp?'on':''}"></i>`).join('')}</span>`;
  const tools=$('#tools'),held=tools.contains(document.activeElement)?document.activeElement:null;
  hud.innerHTML=`<div class="who"><b>${esc(c.name||t('hud.noName'))}</b><span class="lv">LV ${R.level} ${t('title.'+R.title)}</span></div>
  <div class="barrow"><span>XP</span><div class="bar xp"><i style="width:${xpFrom}%"></i></div><span>${R.inLv}/${R.need}</span></div>
  <div class="barrow"><span>HP</span><div class="bar" style="--c:var(--bad)"><i style="width:${R.hp/R.perks.maxHp*100}%"></i></div><span>${R.hp}/${R.perks.maxHp}</span></div>
  <div class="chips">${R.tired?`<span class="tired">${t('hud.tired')}</span>`:''}${R.perks.shields?`<span class="guard">${t('hud.shield',{n:R.shields,max:R.perks.shields})}</span>`:''}<span class="streak">${t('hud.streak',{n:R.streak})}</span><span class="power">1% ${num(R.power)}×</span><span class="gold">${R.gold} gold</span></div>`;
  if(xpFrom!==xpTo||xpSeen.lv!==R.level){const bar=hud.querySelector('.bar.xp'),fill=bar?.firstElementChild;
    if(fill){const up=xpSeen.lv!==null&&(xpTo>xpFrom||xpSeen.lv!==R.level);const go=()=>{fill.style.width=xpTo+'%';if(up&&!matchMedia('(prefers-reduced-motion: reduce)').matches){bar.classList.remove('shine');void bar.offsetWidth;bar.classList.add('shine');}};
      if(xpSeen.lv!==R.level&&xpSeen.pct!==null){fill.style.width='0%';}requestAnimationFrame(()=>requestAnimationFrame(go));}}
  xpSeen={lv:R.level,pct:xpTo};
  tools.innerHTML=helpButton()+soundToggle()+langSwitch();paintIcons(tools);
  if(held)tools.querySelector(held.dataset.lang?`[data-lang="${held.dataset.lang}"]`:`[data-act="${held.dataset.act}"]`)?.focus({preventScroll:true});
  [...$('#nav').children].forEach(b=>{if(b.dataset.tab===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  renderView();
}
function currentFoe(){
  const bad=S.core.habits.filter(h=>h.k==='bad'&&activeOn(h,key()));if(!bad.length||!R)return null;
  const h=bad.find(x=>x.id===World.focus)||bad.find(x=>!entry(key(),x.id))||bad[0];
  const i=S.core.habits.filter(x=>x.k==='bad').indexOf(h),f=R.foes[h.id]||{hp:FOE_MAX,kills:0};
  const[type,color]=foeArt(i+f.kills);
  return{id:h.id,name:h.name,type,color,hp:f.hp,max:FOE_MAX};
}
/* every defeat brings a different monster: body and colour step through their own lists */
const foeArt=n=>[n%FOE_TYPES,(n+Math.floor(n/FOE_COLORS.length))%FOE_COLORS.length]; /* the first five monsters keep their colours */
function renderView(){
  const v=$('#view');
  if(!booted){v.innerHTML=Cloud.status==='error'?`<div class="empty frame"><p>${t('load.failed')}</p>${btn('retry',t('btn.retry'),'gold')}${btn('logout',t('btn.logout'),'ghost')}</div>`:`<div class="empty frame">${t('load.busy')}</div>`;return;}
  const active=document.activeElement&&v.contains(document.activeElement)?document.activeElement:null,keep=active?.id,caret=active?.selectionStart;
  const hx=$('.heatwrap')?.scrollLeft;
  v.innerHTML=VIEWS[tab]();
  paintIcons(v);
  v.querySelectorAll('canvas[data-foe]').forEach(cv=>{const[type,color]=cv.dataset.foe.split(',');paintFoe(cv,+type,+color);});
  if(tab==='partner')partner.paint(v);
  const av=$('#avatar');if(av)paintHero(av,S.core.look,R.tired?'tired':'');
  paintLooks(v);
  const hw=$('.heatwrap');if(hw)hw.scrollLeft=hx??hw.scrollWidth;
  if(keep){const el=document.getElementById(keep);el?.focus();if(caret!=null)el?.setSelectionRange?.(caret,caret);}
}
const btn=(act,label,cls='',id='',extra='')=>`<button type="button" class="btn ${cls}" data-act="${act}" ${id?`data-id="${esc(id)}"`:''} ${extra}>${label}</button>`;
const lawChips=h=>`<div class="laws">${lawsOf(h).map(([n,on])=>`<span class="law ${on?'on':''}" title="${t(on?'law.on':'law.off')}">${t('law.'+n)}</span>`).join('')}</div>`;
/* how often a quest was done in the last full days, once it has been on the list that long */
function recent(h){
  if(!activeOn(h,addDays(key(),-LOOKBACK)))return null;let n=0;for(let i=1;i<=LOOKBACK;i++)if(isDone(entry(addDays(key(),-i),h.id)))n++;
  return n;
}
function hint(h){
  const n=recent(h);if(n===null)return'';const now=observed(n);
  return now==='right'?'':t(now==='easy'?'hint.raise':'hint.shrink',{done:n,days:LOOKBACK});
}
const sharedCue=h=>seenByPartners(h)?`<br><span class="shared">${t('card.shared')}</span>`:'';
/* a record that leaves the list tonight cannot be edited; say what happens to it instead */
const replaced=h=>S.core.habits.some(x=>x!==h&&!x.archived&&rootOf(x)===rootOf(h));
const cardTools=h=>h.archived?'':btn('edit',t('btn.edit'),'ghost sm',h.id);
const leavingCue=(h,day)=>h.archived&&day===key()?`<br><span class="soon">${t(replaced(h)?'card.changing':'card.leaving')}</span>`:'';
const diffCue=(h,day)=>{const now=diffOn(h,day);return t('diff.'+now)+(day===key()&&h.diff!==now?' · '+t('quest.diffNext',{diff:t('diff.'+h.diff)}):'');};
/* shown instead of the buttons once the day is decided */
const lockNote=(day,text,cls,note=day===key()?'lock.today':'lock.past')=>`<div class="status ${cls}"><b>${text}</b><span>${t(note)}</span></div>`;
function questCard(h,day){
  const e=entry(day,h.id),st=chain(d=>isDone(entry(d,h.id))).cur;
  const cue=[h.stack&&t('cue.after',{text:h.stack}),h.time&&t('cue.time',{text:h.time}),h.place&&t('cue.place',{text:h.place})].filter(Boolean).join(', ');
  const tip=hint(h);
  const actions=e?lockNote(day,'✓ '+t(e.s==='mini'?'quest.miniXp':'quest.doneXp',{xp:+e.xp}),'good')
    :superseded(h,dayLog(day))?lockNote(day,t('lock.renamed'),'')
    :`<div class="row">${btn('full',t('quest.done',{xp:xpFor(h,'full',day)}),'gold',h.id)}${btn('mini',t('quest.mini',{xp:xpFor(h,'mini',day)}),'',h.id)}</div>`;
  return`<article class="card frame ${e?'done':''}" data-card="quest"><div class="top"><canvas data-icon="${ATTR[h.attr].i}"></canvas><div><h3>${esc(h.name)}</h3>
  <div class="cue">${t('attr.'+h.attr)} · ${diffCue(h,day)}${st?' · '+t('quest.streak',{n:st}):''}${cue?'<br>'+esc(cue):''}${hasMini(h)?'<br>'+t('quest.two',{text:esc(miniOf(h))}):''}${sharedCue(h)}${leavingCue(h,day)}</div></div>${cardTools(h)}</div>
  ${lawChips(h)}
  ${actions}
  ${isDone(e)&&h.bundle?`<div class="unlock">${t('toast.reward',{text:esc(h.bundle)})}</div>`:''}${isDone(e)&&h.joy?`<div class="unlock">${t('quest.celebrate',{text:esc(h.joy)})}</div>`:''}
  ${tip?`<div class="cue">${tip}</div>`:''}</article>`;
}
function foeCard(h,day){
  const e=entry(day,h.id),f=R.foes[h.id],i=S.core.habits.filter(x=>x.k==='bad').indexOf(h);
  const plan=[h.inv,h.unattr,h.hard].filter(Boolean);
  const actions=e?.s==='resist'?lockNote(day,'✓ '+t('foe.resisted',{xp:+e.xp}),'good','lock.resist')+`<div class="row">${btn('slip',t('foe.slipAfter'),'ghost sm',h.id)}</div>`
    :e?(e.sh?lockNote(day,'⛨ '+t('foe.shielded'),'shield'):lockNote(day,'✕ '+t('foe.slip'),'bad'))
    :superseded(h,dayLog(day))?lockNote(day,t('lock.renamed'),'')
    :`<div class="row">${btn('resist',t('foe.resist'),'gold',h.id)}${btn('slip',t('foe.slip'),'',h.id)}</div>`;
  return`<article class="card frame ${e?(e.s==='slip'?(e.sh?'':'slip'):'done'):''}" data-card="foe"><div class="top"><canvas class="beast" data-foe="${foeArt(i+f.kills)}"></canvas><div><h3>${esc(h.name)}</h3>
  <div class="cue">${t('foe.status',{hp:f.hp,max:FOE_MAX,kills:f.kills})}${plan.length?'<br>'+t('foe.moves',{text:plan.map(esc).join('; ')}):''}${sharedCue(h)}${leavingCue(h,day)}</div></div>${cardTools(h)}</div>
  <div class="bar" style="--c:var(--bad)"><i style="width:${f.hp/FOE_MAX*100}%"></i></div>${lawChips(h)}
  ${actions}</article>`;
}
/* ===== CHARACTER AND INVENTORY ===== a "part" is written as slot:value, like o:tunic or w:bow */
const partOf=text=>{const[slot,id]=text.split(':');return{slot,value:slot==='t'?+id:id};};
const partName=(slot,id)=>id===''?t('item.none'):t(slot==='g'?'gender.'+id:slot==='w'?'weapon.'+id:'item.'+keyOf(slot,id));
/* each preview is the current character wearing that one part */
function paintLooks(root,base=normalizeLook(S.core.look)){
  root.querySelectorAll('canvas[data-wear]').forEach(cv=>{const{slot,value}=partOf(cv.dataset.wear);paintHero(cv,{...base,[slot]:value});});
}
const preview=(slot,id)=>`<canvas data-wear="${keyOf(slot,id)}" width="64" height="68" aria-hidden="true"></canvas><b>${partName(slot,id)}</b>`;
function itemTile(slot,id,dom=''){
  const on=normalizeLook(S.core.look)[slot]===(slot==='t'?+id:id),open=slot==='g'||slot==='w'||canWear(owned(),slot,id);
  const item=open?null:ITEMS.find(i=>i.key===keyOf(slot,id)),have=item&&Math.min(statsOf(R,S.core)[item.stat],item.goal);
  return`<button type="button"${dom?` id="${dom}"`:''} class="item${open?'':' locked'}" data-act="wear" data-id="${keyOf(slot,id)}" aria-pressed="${on}"${open?'':' disabled'}>${preview(slot,id)}${item?`<small>${t('req.'+item.stat,{n:item.goal})}</small><small class="count">${have}/${item.goal}</small>`:''}</button>`;
}
const shelf=(slot,tiles)=>`<div class="shelf" role="group" aria-label="${t('slot.'+slot)}"><span>${t('slot.'+slot)}</span><div class="items">${tiles}</div></div>`;
const choicesIn=slot=>slot==='w'?WEAPONS:(slot==='b'||slot==='h'?['']:[]).concat(itemsIn(slot).map(i=>i.id));
/* the inventory shows one kind of item at a time */
const INV_TABS=['w',...SLOTS];
let invSlot='w';
function inventory(){
  const have=owned(),got=ITEMS.filter(i=>have.has(i.key)).length;
  const tab=slot=>`<button type="button" role="tab" id="inv_${slot}" data-act="inv" data-id="${slot}" aria-controls="invPanel" aria-selected="${slot===invSlot}" tabindex="${slot===invSlot?0:-1}">${t('slot.'+slot)}</button>`;
  return`<div class="card frame" data-card="inventory"><div class="head"><h3>${t('hero.inventory')}</h3><span class="sub">${t('item.count',{got,total:ITEMS.length})}</span></div>
  <div class="invtabs" role="tablist" aria-label="${t('hero.inventory')}">${INV_TABS.map(tab).join('')}</div>
  <div class="items" id="invPanel" role="tabpanel" aria-labelledby="inv_${invSlot}">${choicesIn(invSlot).map(id=>itemTile(invSlot,id,`it_${invSlot}_${id||'none'}`)).join('')}</div>
  <p class="sub">${t('item.help')}</p></div>`;
}
function openInventory(slot){invSlot=slot;play('cursor');renderView();}
/* which effect each attribute drives, and its description with the value filled in */
const PERK_OF={vit:'maxHp',ilm:'skill',fok:'crit',jiw:'shields',kar:'gold'};
function perkText(k,value){
  const skill=k==='ilm'&&value?t(`skill.${normalizeLook(S.core.look).w}.${value}`):'';
  return t('perk.'+k,{n:value,skill});
}
function attributes(){
  const row=k=>{const xp=R.attr[k],rank=RANKS[rankOf(xp)],next=nextUpgrade(k,xp),aura=R.aura?.key===k;
    return`<div class="attr" style="--c:${ATTR[k].c}"><b class="rank${aura?' aura':''}" title="${t('attr.rank',{rank})}" aria-label="${t('attr.rank',{rank})}">${rank}</b>
    <div><div class="attr-head"><span>${t('attr.'+k)}${aura?` <em>✦ ${t('attr.aura')}</em>`:''}</span><small>${xp} XP</small></div>
    <div class="bar"><i style="width:${rankProgress(xp)*100}%"></i></div><p class="perk">${perkText(k,R.perks[PERK_OF[k]])}</p>
    <p class="next">${next?t('attr.next',{rank:RANKS[next.rank],left:next.left,perk:perkText(k,next.value)}):t('attr.max')}</p></div></div>`;};
  return`<div class="card frame" data-card="attributes"><h3>${t('hero.attributes')}</h3><p class="sub">${t('attr.help')}</p>${ATTR_KEYS.map(row).join('')}</div>`;
}
const VIEWS={
quest(){
  const day=viewDay(),good=S.core.habits.filter(h=>h.k==='good'&&activeOn(h,day)),bad=S.core.habits.filter(h=>h.k==='bad'&&activeOn(h,day));
  const soon=dayOffset?[]:live().filter(h=>h.k!=='neutral'&&startOf(h)>day),total=dayTotals(day,R.perks.gold);
  const counted=good.filter(h=>!superseded(h,dayLog(day))),n=counted.filter(h=>isDone(entry(day,h.id))).length,s=dayScore(day).score;
  return`<div class="head"><div><h2>${t(dayOffset?'view.yesterday':'view.today')}</h2><p class="sub">${t('view.progress',{date:fmtDate(day),done:n,total:counted.length,score:(s>=0?'+':'')+num(s)})}<br>${t('view.xpToday',{xp:total.xp,max:total.maxXp,gold:total.gold,maxGold:total.maxGold})}</p></div>
  <div class="seg">${btn('day',t('day.today'),'sm','0',`aria-pressed="${!dayOffset}"`)}${btn('day',t('day.yesterday'),'sm','1',`aria-pressed="${!!dayOffset}"`)}</div></div>
  <div class="bar" style="--c:var(--good)" role="progressbar" aria-valuenow="${n}" aria-valuemax="${counted.length}"><i style="width:${counted.length?n/counted.length*100:0}%"></i></div>
  ${good.length?`<div class="list">${good.map(h=>questCard(h,day)).join('')}</div>`:`<div class="empty frame"><p>${t(dayOffset?'view.noneYesterday':soon.some(h=>h.k==='good')?'view.startsTomorrow':'view.none')}</p>${dayOffset?'':btn('add',t('view.addQuest'),'gold','good')}</div>`}
  ${bad.length?`<div><h2>${t('view.monsters')}</h2><p class="sub">${t('view.monstersSub')}</p></div><div class="list">${bad.map(h=>foeCard(h,day)).join('')}</div>`:''}
  ${soon.length?`<div><h2>${t('view.upcoming')}</h2><p class="sub">${t('view.upcomingSub')}</p></div><div class="stack">${soon.map(h=>`<div class="line"><span class="mark ${h.k==='good'?'p':'m'}">${MARK[h.k]}</span><div class="name">${esc(h.name)}</div>${btn('edit',t('btn.edit'),'ghost sm',h.id)}</div>`).join('')}</div>`:''}
  <div class="row">${btn('add',t('view.newQuest'),'','good')}${btn('add',t('view.newMonster'),'ghost','bad')}</div>`;
},
card(){
  const hs=live(),count=k=>hs.filter(h=>h.k===k).length,sym={good:['+','p'],bad:['−','m'],neutral:['=','n']};
  return`<div class="head"><div><h2>Habit Scorecard</h2><p class="sub">${t('card.sub')}</p></div>${btn('add',t('card.add'),'gold sm','neutral')}</div>
  <div class="sc"><div class="frame"><b style="color:var(--good)">${count('good')}</b><span>${t('card.good')}</span></div><div class="frame"><b style="color:var(--bad)">${count('bad')}</b><span>${t('card.bad')}</span></div><div class="frame"><b>${count('neutral')}</b><span>${t('card.neutral')}</span></div></div>
  ${hs.length?`<div class="stack">${hs.map(h=>`<div class="line"><button type="button" class="mark ${sym[h.k][1]}" data-act="cycle" data-id="${esc(h.id)}" aria-label="${t('card.cycle',{name:esc(h.name),mark:sym[h.k][0]})}">${sym[h.k][0]}</button><div class="name">${esc(h.name)}${h.time?`<div class="cue">${esc(h.time)}</div>`:''}${startOf(h)>key()&&h.k!=='neutral'?`<div class="soon">${t('card.tomorrow')}</div>`:''}</div>${btn('edit',t('btn.edit'),'ghost sm',h.id)}</div>`).join('')}</div>`:`<div class="empty frame">${t('card.empty')}</div>`}
  <p class="sub">${t('card.help')}</p>`;
},
hero(){
  const c=S.core;
  const sw=(part,list,order=list.map((_,i)=>i))=>{const label=t('hero.'+part);return`<div class="swatches"><span>${label}</span>${order.map((i,n)=>{
    const natural=part==='shirt'&&!i,name=natural?t('hero.natural'):t('hero.color',{part:label,n:n+1});
    return`<button type="button" id="sw_${part}_${i}" class="sw${natural?' natural':''}"${natural?'':` style="background:${list[i]}"`} data-act="look" data-id="${part}:${i}" aria-pressed="${c.look[part]===i}" aria-label="${name}" title="${name}"></button>`;}).join('')}</div>`};
  const votes=live('good').concat(live('bad'));
  const setting=(label,control)=>`<div class="setting"><span>${label}</span>${control}</div>`;
  const volumes=[1,2,3].map(v=>btn('volume',t('set.vol'+v),'sm',String(v),`aria-pressed="${c.volume===v}"${c.sound?'':' disabled'}`)).join('');
  return`<div class="head"><h2>${t('hero.title')}</h2>${btn('profile',t('hero.editId'),'sm')}</div>
  <div class="card frame" data-card="identity"><canvas id="avatar" class="avatar" width="64" height="68"${R.aura?` style="--aura:${ATTR[R.aura.key].c}"`:''}></canvas><h3 style="text-align:center">${esc(c.name||'Hero')} · ${t('title.'+R.title)}</h3>
  <p style="text-align:center">${t('hero.iam',{identity:esc(c.identity||t('hero.defaultId'))})}</p><p class="sub" style="text-align:center">${t('hero.votes',{done:R.done,best:R.best})}</p>
  ${partner.active()?`<div class="row" style="justify-content:center"><b class="pid">${t('hero.playerId',{id:esc(partner.playerId())})}</b>${btn('p-copy',t('partner.copy'),'ghost sm')}</div>`:`<p class="sub" style="text-align:center">${t('hero.noId')}</p>`}</div>
  ${inventory()}
  <div class="card frame"><h3>${t('hero.look')}</h3>${shelf('g',GENDERS.map(id=>itemTile('g',id)).join(''))}${sw('skin',SKINS)}${sw('hair',HAIRS)}${sw('shirt',SHIRTS,SHIRT_ORDER)}<p class="sub">${t('hero.shirtHelp')}</p></div>
  ${attributes()}
  ${votes.length?`<div class="card frame"><h3>${t('hero.perHabit')}</h3>${votes.map(h=>`<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><span style="min-width:0;overflow-wrap:anywhere">${esc(h.name)}</span><b style="font-family:var(--fl)">${R.votes[h.id]||0}</b></div>`).join('')}</div>`:''}
  <div class="card frame"><h3>${t('hero.contract')}</h3><p style="white-space:pre-wrap;overflow-wrap:anywhere">${c.contract?esc(c.contract):`<span class="sub">${t('hero.noContract')}</span>`}</p><div class="row">${btn('p-open',t('hero.openPartner'),'gold sm')}</div></div>
  <div class="card frame"><h3>${t('hero.settings')}</h3>${setting(t('lang.label'),langSwitch())}${setting(t('set.graphics'),`<div class="seg">${['full','light'].map(q=>btn('gfx',t('set.gfx.'+q),'sm',q,`aria-pressed="${World.lite()===(q==='light')}"`)).join('')}</div>`)}${setting(t('set.sound'),`<div class="seg">${btn('sound',t(c.sound?'set.on':'set.off'),'sm','',`aria-pressed="${c.sound}"`)}</div>`)}${setting(t('set.volume'),`<div class="seg">${volumes}</div>`)}
  <p class="sub">${t('sync.'+Cloud.status)}</p><div class="row">${btn('export',t('set.export'),'sm')}${btn('import',t('set.import'),'sm')}${btn('tour',t('set.guide'),'ghost sm')}${btn('reset',t('set.reset'),'ghost sm')}</div></div>
  <div class="card frame"><h3>${t('hero.account')}</h3><p style="overflow-wrap:anywhere">${esc(account.email)}</p><div class="row">${btn('logout',t('btn.logout'),'sm')}${btn('delAccount',t('hero.delAccount'),'ghost sm')}</div><p class="sub"><a href="/privacy.html" style="color:var(--xp)">${t('hero.privacy')}</a></p></div>
  <div class="card frame"><h3>${t('credit.title')}</h3><p class="credit"><span>${t('credit.story')}</span> <a href="https://x.com/0xDuraku" target="_blank" rel="noopener noreferrer">${t('credit.follow')}</a></p><p class="version">${RELEASE_LABEL}</p><p class="sub">${t('login.credit')}</p></div>`;
},
ach(){
  const got=ACH.filter(a=>a[2](R)>=a[3]||S.core.seen.includes(a[0])).length;
  return`<div><h2>${t('ach.title')}</h2><p class="sub">${t('ach.count',{got,total:ACH.length})}</p></div><div class="badges">${ACH.map(([id,ic,f,goal])=>{const val=f(R),on=val>=goal||S.core.seen.includes(id),base=id==='p120'?100:0;
    return`<div class="badge frame ${on?'':'locked'}"><canvas data-icon="${ic}"></canvas><b>${t(`ach.${id}.name`)}</b><small>${t(`ach.${id}.desc`)}</small>${on?`<small style="color:var(--gold)">${t('ach.unlocked')}</small>`:`<div class="bar" style="--c:var(--gold)"><i style="width:${Math.max(0,Math.min(1,(val-base)/(goal-base)))*100}%"></i></div>`}</div>`}).join('')}</div>`;
},
log(){
  const pts=R.curve.slice(-90),today=key();
  let chart=`<div class="empty frame">${t('log.empty')}</div>`;
  if(pts.length){
    const all=R.curve,startIdx=all.length-pts.length,series=[{p:1}].concat(pts);series[0].p=startIdx?all[startIdx-1].p:1;
    const n=series.length-1,ideal=series.map((_,i)=>series[0].p*Math.pow(1.01,i));
    const hi=Math.max(...ideal,...series.map(s=>s.p),1.02),lo=Math.min(...series.map(s=>s.p),.99);
    const X=i=>44+i/n*306,Y=v=>12+(hi-v)/(hi-lo)*126;
    const path=a=>a.map((v,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)).join('');
    const avg=all.reduce((a,b)=>a+b.score,0)/all.length;
    chart=`<div class="card frame"><h3>${t('log.curve')}</h3><svg class="chart" viewBox="0 0 360 160" role="img" aria-label="${t('log.curveAria',{you:num(series[n].p),ideal:num(ideal[n])})}">
    ${[lo,(lo+hi)/2,hi].map(v=>`<line x1="44" x2="350" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="4" y="${Y(v)+3}">${num(v)}×</text>`).join('')}
    <path d="${path(ideal)}" class="ideal"/><path d="${path(series.map(s=>s.p))}" class="you"/>
    <rect x="${X(n)-4}" y="${Y(series[n].p)-4}" width="8" height="8" class="now"/><text x="44" y="154">${fmtDate(pts[0].d)}</text><text x="350" y="154" text-anchor="end">${fmtDate(pts[pts.length-1].d)}</text></svg>
    <div class="row legend"><span style="color:var(--good)">${t('log.you',{value:num(series[n].p)})}</span><span style="color:var(--mute)">${t('log.ideal',{value:num(ideal[n])})}</span></div>
    <p class="sub">${t('log.projection',{value:num(Math.pow(1+.01*avg,365),1)})}</p></div>`;
  }
  const dow=(toDate(today).getDay()+6)%7,start=addDays(today,-dow-77);let cells='';
  for(let i=0;i<84;i++){const d=addDays(start,i);if(d>today){cells+='<i class="f"></i>';continue;}
    const s=dayScore(d),l=dayLog(d),slip=Object.values(l).some(e=>e.s==='slip'),won=dayWon(d);
    cells+=`<i class="${won?(s.score>=.8?'l3':s.score>=.4?'l2':'l1'):''} ${slip?'s':''}" title="${fmtDate(d)}: ${Math.round(s.score*100)}%"></i>`;}
  const Q=['q1','q2','q3','q4'];
  const week=weekStats();
  return`<h2>${t('log.title')}</h2>${chart}
  <div class="card frame"><h3>${t('log.tracker')}</h3><div class="heatwrap"><div class="heat">${cells}</div></div><p class="sub">${t('log.trackerHelp')}</p></div>
  <div class="card frame"><h3>${t('log.review')}</h3><p class="sub">${t('log.week',week)}</p>
  ${partner.active()?`<p class="sub shared">${t('log.reviewShared')}</p>`:''}
  <form data-form="review">${Q.map(k=>`<label>${t('log.'+k)}<textarea id="${k}" name="${k}" maxlength="600" data-draft="1">${esc(reviewDraft[k]||'')}</textarea></label>`).join('')}<button class="btn gold">${t('log.saveReview')}</button></form></div>
  ${S.core.reviews.slice().reverse().slice(0,8).map(r=>`<div class="card frame"><h3>${fmtDate(String(r.d))}</h3>${r.rid&&partner.active()?`<span class="cue shared">${t('log.shared')}</span>`:''}${Q.filter(k=>r[k]).map(k=>`<p style="overflow-wrap:anywhere"><span class="sub">${t('log.'+k)}</span><br>${esc(r[k])}</p>`).join('')}</div>`).join('')}`;
},
partner(){return partner.view();},
shop(){
  const c=S.core;
  return`<div class="head"><div><h2>${t('shop.title')}</h2><p class="sub">${t('shop.sub')}</p></div><span class="lv" style="font-size:16px">${R.gold} GOLD</span></div>
  ${c.rewards.length?`<div class="list">${c.rewards.map(r=>`<div class="card frame"><div class="top"><canvas data-icon="coin"></canvas><div><h3>${esc(r.name)}</h3><div class="cue">${r.price} gold${R.gold<r.price?' · '+t('shop.short',{n:r.price-R.gold}):''}</div></div></div><div class="row">${btn('buy',t('shop.redeem'),'gold sm',r.id,R.gold<r.price?'disabled':'')}${btn('delReward',t('btn.delete'),'ghost sm',r.id)}</div></div>`).join('')}</div>`:`<div class="empty frame">${t('shop.empty')}</div>`}
  <div class="card frame"><h3>${t('shop.addTitle')}</h3><form data-form="reward"><label>${t('shop.name')}<input id="rwName" name="name" required maxlength="60" placeholder="${t('shop.namePh')}"></label><label>${t('shop.price')}<input id="rwPrice" name="price" type="number" min="1" max="100000" required value="100"><small>${t('shop.priceHelp')}</small></label><button class="btn gold">${t('btn.add')}</button></form></div>
  ${c.buys.length?`<div class="card frame"><h3>${t('shop.history')}</h3>${c.buys.slice().reverse().slice(0,10).map(b=>`<p>${fmtDate(String(b.d))} · ${esc(b.name)} <span class="sub">(${+b.price} gold)</span></p>`).join('')}</div>`:''}`;
}};
function weekStats(){let done=0,slip=0,won=0;for(let i=0;i<7;i++){const d=addDays(key(),-i),l=Object.values(dayLog(d));done+=l.filter(e=>e.s==='full'||e.s==='mini').length;slip+=l.filter(e=>e.s==='slip').length;if(dayWon(d))won++;}return{done,slip,won};}

/* ===== MODAL ===== */
let modalKind=null,lastFocus=null,confirmFn=null;
function openModal(kind,html){if(!modalKind)lastFocus=document.activeElement;modalKind=kind;
  if(kind!=='level'&&kind!=='onboard')play('open');
  $('#modalBox').innerHTML=`<div class="veil"><div class="modal frame ${kind}" role="dialog" aria-modal="true">${html}</div></div>`;
  $('#modalBox').querySelector('input:not([type=hidden]):not([type=checkbox]),button:not([data-lang])')?.focus({preventScroll:true});}
function closeModal(){if(modalKind==='level')reward=null;modalKind=null;confirmFn=null;$('#modalBox').innerHTML='';lastFocus?.isConnected&&lastFocus.focus();}
function ask(text,yes,fn,note=''){openModal('confirm',`<p style="overflow-wrap:anywhere">${esc(text)}</p>${note?`<p class="sub">${esc(note)}</p>`:''}<div class="row">${btn('yes',yes,'gold')}${btn('close',t('btn.cancel'),'ghost')}</div>`);confirmFn=fn;}
/* keep what the user already typed when a screen is re-rendered in another language */
function keepFields(root,rerender){
  const ticked=el=>el.type==='checkbox'||el.type==='radio';
  const fields=[...root.querySelectorAll('input[id]:not([type=file]),textarea[id],select[id]')].map(el=>[el.id,ticked(el)?el.checked:el.value]);
  rerender();
  for(const[id,value]of fields){const el=document.getElementById(id);if(el){if(ticked(el))el.checked=value;else el.value=value;}}
}
const field=(name,val,note='')=>`<label>${t('habit.'+name)}<input id="f_${name}" name="${name}" maxlength="90" value="${esc(val||'')}" placeholder="${t(`habit.${name}Ph`)}">${note?`<small>${note}</small>`:''}</label>`;
function habitForm(h){
  const opt=(o,prefix,cur)=>Object.keys(o).map(k=>`<option value="${k}" ${String(cur)===k?'selected':''}>${t(prefix+k)}</option>`).join('');
  openModal('habit',`<h2>${t(h.id?'habit.editTitle':'habit.newTitle')}</h2><form data-form="habit" data-id="${h.id||''}">
  <label>${t('habit.name')}<input id="f_name" name="name" required maxlength="70" value="${esc(h.name||'')}" placeholder="${t('habit.namePh')}"></label>
  <label>${t('habit.rating')}<select id="f_k" name="k">${Object.keys(MARK).map(k=>`<option value="${k}" ${h.k===k?'selected':''}>${t('habit.'+k)}</option>`).join('')}</select></label>
  <label>${t('habit.when')}<select id="f_when" name="when"><option value="any">${t('habit.whenAny')}</option><option value="set" ${h.time?'selected':''}>${t('habit.whenSet')}</option></select></label>
  <label data-when="set">${t('habit.time')}<input id="f_time" name="time" type="time" value="${esc(h.time||'')}"></label>
  ${attrPicker(h)}
  <div data-for="good bad" class="sharebox"><label class="pick"><input type="checkbox" id="f_share" name="share" ${h.share?'checked':''}><span>${t('habit.share')}</span></label><p class="sub">${t(partner.active()?'habit.shareHelp':'habit.shareOff')}</p></div>
  ${startDay()===key()?'':`<p class="sub">${t(h.id?'habit.tomorrowEdit':'habit.tomorrowNew')}</p>`}
  <fieldset data-for="good"><legend>${t('habit.laws')}</legend>
  <label>${t('habit.diff')}<select id="f_diff" name="diff">${opt(DIFF,'diff.',h.diff||2)}</select><small>${t('habit.diffHelp',{a:DIFF[1].xp,b:DIFF[2].xp,c:DIFF[3].xp})}</small></label>
  ${difficultyHelp(h)}
  ${field('stack',h.stack,t('habit.stackHelp'))}${field('place',h.place)}
  ${field('bundle',h.bundle)}
  <label>${t('habit.miniType')}<select id="f_miniType" name="miniType">${MINI_TYPES.map(m=>`<option value="${m}" ${miniFields(h).miniType===m?'selected':''}>${t('habit.miniType.'+m)}</option>`).join('')}</select><small>${t('habit.miniHelp')}</small></label>
  <div data-mini="act time">${field('two',h.two)}</div>
  <div data-mini="qty" class="pair"><label>${t('habit.miniQty')}<input id="f_miniQty" name="miniQty" type="number" min="1" max="9999" inputmode="numeric" value="${miniFields(h).miniQty}"></label>
  <label>${t('habit.miniUnit')}<input id="f_miniUnit" name="miniUnit" maxlength="24" value="${esc(h.miniUnit||'')}" placeholder="${t('habit.miniUnitPh')}"></label></div>
  <label data-mini="time">${t('habit.miniMin')}<input id="f_miniMin" name="miniMin" type="number" min="1" max="30" inputmode="numeric" value="${miniFields(h).miniMin}"></label>
  ${field('joy',h.joy)}</fieldset>
  <fieldset data-for="bad"><legend>${t('habit.inverse')}</legend>${field('inv',h.inv)}${field('unattr',h.unattr)}${field('hard',h.hard)}${field('cost',h.cost)}</fieldset>
  <div class="row"><button class="btn gold">${t('btn.save')}</button>${btn('close',t('btn.cancel'),'ghost')}${h.id?btn('archive',t('btn.delete'),'ghost',h.id):''}</div></form>`);
  paintIcons($('#modalBox'));
  /* a new habit follows the name until the player picks an attribute */
  const form=$('#modalBox form');if(h.id)form.dataset.picked='1';
  syncForm();showAttr();
}
/* ===== HELP WITH THE TWO HARD CHOICES ===== which attribute, and how challenging */
function attrPicker(h){
  const cur=ATTR[h.attr]?h.attr:'fok';
  return`<fieldset class="attrpick" data-for="good bad"><legend>${t('habit.attr')}</legend>
  <p class="sub"><span data-for="good">${t('habit.attrAsk')}</span><span data-for="bad">${t('habit.attrAskBad')}</span></p>
  <div class="attrs">${ATTR_KEYS.map(k=>`<label style="--c:${ATTR[k].c}"><input type="radio" id="f_attr_${k}" name="attr" value="${k}"${cur===k?' checked':''}><canvas data-icon="${ATTR[k].i}"></canvas><span>${t('attr.'+k)}</span></label>`).join('')}</div>
  <p class="sub" id="attrAbout" aria-live="polite"></p><p class="guess" id="attrGuess" hidden></p></fieldset>`;
}
function showAttr(){
  const about=$('#attrAbout'),k=$('#modalBox input[name="attr"]:checked')?.value;if(about&&k)about.textContent=t('attrHelp.'+k);
}
function guessAttr(){
  const form=$('#modalBox form[data-form="habit"]');if(!form||form.dataset.picked)return;
  const k=suggestAttr($('#f_name').value),note=$('#attrGuess');
  $('#f_attr_'+(k||'fok')).checked=true;note.hidden=!k;if(k)note.textContent=t('habit.attrGuess',{name:t('attr.'+k)});
  showAttr();
}
function difficultyHelp(h){
  const n=h.id?recent(h):null;
  const question=q=>`<label>${t('fit.'+q)}<select id="f_fit_${q}" data-fit="${q}"><option value="">${t('fit.pick')}</option>${[0,1,2].map(v=>`<option value="${v}">${t(`fit.${q}.${v}`)}</option>`).join('')}</select></label>`;
  return`${n===null?'':`<p class="fitdata">${t('fit.data.'+observed(n),{done:n,days:LOOKBACK})}</p>`}
  <details class="fit"><summary>${t('fit.open')}</summary><div><p class="sub">${t('fit.intro')}</p>${DIFF_QUESTIONS.map(question).join('')}
  <p class="guess" id="fitResult" aria-live="polite" hidden></p>${btn('fitUse',t('fit.use'),'gold sm','','id="fitUse" hidden')}</div></details>`;
}
const fitAnswer=()=>suggestDiff(Object.fromEntries(DIFF_QUESTIONS.map(q=>[q,$('#f_fit_'+q).value])));
function showFit(){
  const result=fitAnswer();
  $('#fitResult').hidden=$('#fitUse').hidden=!result;
  if(result)$('#fitResult').textContent=t(result.shrink?'fit.shrink':'fit.result',{name:t('diff.'+result.diff),xp:DIFF[result.diff].xp});
}
function useFit(){
  const result=fitAnswer();if(!result)return;
  $('#f_diff').value=result.diff;play('confirm');$('#fitResult').textContent=t('fit.used',{name:t('diff.'+result.diff)});$('#fitUse').hidden=true;
}
function syncForm(){const k=$('#f_k')?.value,when=$('#f_when')?.value,mini=$('#f_miniType')?.value;
  $('#modalBox').querySelectorAll('[data-mini]').forEach(el=>el.hidden=!el.dataset.mini.split(' ').includes(mini));
  $('#modalBox').querySelectorAll('[data-for]').forEach(el=>el.hidden=!el.dataset.for.includes(k));
  $('#modalBox').querySelectorAll('[data-when]').forEach(el=>el.hidden=el.dataset.when!==when);}
function profileForm(){const c=S.core;openModal('profile',`<h2>${t('profile.title')}</h2><form data-form="profile">
  <label>${t('profile.name')}<input id="f_pname" name="name" required maxlength="24" value="${esc(c.name)}"></label>
  <label>${t('profile.iam')}<input id="f_identity" name="identity" maxlength="100" value="${esc(c.identity)}" placeholder="${t('profile.iamPh')}"><small>${t('profile.iamHelp')}</small></label>
  <label>${t('profile.contract')}<textarea id="f_contract" name="contract" maxlength="600" placeholder="${t('profile.contractPh')}">${esc(c.contract)}</textarea></label>
  <div class="row"><button class="btn gold">${t('btn.save')}</button>${btn('close',t('btn.cancel'),'ghost')}</div></form>`);}
function onboard(){
  openModal('onboard',`${langSwitch()}<h2>${t('onboard.title')}</h2><p class="sub">${t('onboard.sub')}</p><form data-form="onboard">
  <label>${t('profile.name')}<input id="o_name" name="name" required maxlength="24" placeholder="${t('onboard.namePh')}" value="${esc(partner.name()||account.firstName)}"></label>
  <label>${t('onboard.want')}<input id="o_identity" name="identity" required maxlength="100" placeholder="${t('onboard.wantPh')}"></label>
  ${characterFields(normalizeLook(S.core.look),['g','o','w'])}
  <fieldset><legend>${t('onboard.starters')}</legend><p class="sub">${t('onboard.startersSub')}</p><div class="picks">${STARTERS.map((s,i)=>`<label class="pick"><input type="checkbox" id="st${i}" name="st${i}" ${s.on?'checked':''}><span>${MARK[s.k]} ${t(`starter.${s.id}.name`)}</span></label>`).join('')}</div></fieldset>
  <button class="btn gold">${t('onboard.go')}</button><div class="row">${btn('import',t('onboard.hasBackup'),'ghost sm')}${btn('logout',t('onboard.switch'),'ghost sm')}</div></form>`);
  paintPicker();
}
/* choosing a character: new players start with plain clothes, earlier players get the best they have earned */
const STARTER_CHOICES={g:GENDERS,o:['leaf','rags'],w:WEAPONS};
function characterFields(look,slots){
  const choice=(slot,id)=>`<label class="item"><input type="radio" id="ch_${slot}_${id}" name="${slot}" value="${id}"${look[slot]===id?' checked':''}>${preview(slot,id)}</label>`;
  return slots.map(slot=>shelf(slot,STARTER_CHOICES[slot].map(id=>choice(slot,id)).join(''))).join('');
}
/* the previews follow the other choices in the form */
function paintPicker(){
  const form=$('#modalBox form');if(!form)return;
  const base=modalKind==='character'?bestLook(S.core.look,owned()):normalizeLook(S.core.look);
  form.querySelectorAll('input[type=radio]:checked').forEach(el=>{base[el.name]=el.value;});
  paintLooks(form,base);
}
function characterForm(){
  const have=owned(),got=ITEMS.filter(i=>have.has(i.key)).length;
  openModal('character',`${langSwitch()}<h2>${t('character.title')}</h2><p class="sub">${t('character.sub',{got,total:ITEMS.length})}</p>
  <form data-form="character">${characterFields(normalizeLook(S.core.look),['g','w'])}<button class="btn gold">${t('character.go')}</button></form>`);
  paintPicker();
}
const normalizeChoice=d=>{const look=normalizeLook(d);return{g:look.g,w:look.w};};
function maybeOnboard(){if(!S.core.onboarded)onboard();else if(!S.core.look.g)characterForm();}

/* ===== TUTORIAL ===== (the steps live in tour.js) */
/* the first visit gets it once; the player can come back to it with the button in the scene */
let tourOffered=false;
function maybeTour(){
  if(tourOffered||modalKind||!booted||!S.core.onboarded||!S.core.look.g||S.core.toured)return;
  tourOffered=true;tour.start();
}
const tourRows=rows=>`<ul class="tour-rows">${rows.map(([mark,name,text])=>`<li>${mark}<div><b>${name}</b><span>${text}</span></div></li>`).join('')}</ul>`;
function tourExtra(id){
  if(id==='laws')return tourRows(['clear','attractive','easy','satisfying'].map((law,i)=>[`<i>${i+1}</i>`,t('law.'+law),t('tour.law.'+law)]));
  if(id==='book')return`<div class="tour-book"><canvas data-icon="book"></canvas><div><b>Atomic Habits</b><span>James Clear</span></div></div>`;
  if(id==='difficulty')return tourRows([1,2,3].map(d=>[`<i>${DIFF[d].xp}</i>`,t('diff.'+d),t('tour.diff.'+d)]));
  if(id==='attribute')return tourRows(ATTR_KEYS.map(k=>[`<canvas data-icon="${ATTR[k].i}"></canvas>`,t('attr.'+k),t('attrHelp.'+k)]));
  return'';
}

/* ===== BACKUP ===== */
function clearCache(){try{localStorage.removeItem(LS);}catch(e){}}
async function logout(){
  await Cloud.flush();
  const finish=async()=>{const safe=!Cloud.pending();Cloud.stop();if(safe)clearCache();await account.signOut();};
  if(Cloud.pending())ask(t('confirm.logoutPending'),t('btn.logout'),finish);else await finish();
}
async function removeAccount(){
  try{await account.deleteAccount();Cloud.stop();clearCache();await account.signOut();}
  catch(e){play('error');toast(t('toast.deleteFailed'));}
}
function exportData(){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S,null,1)],{type:'application/json'}));
  a.download='atomic-quest-'+key()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);play('confirm');
}
function importData(){openModal('import',`<h2>${t('import.title')}</h2><p class="sub">${t('import.warn')}</p><input id="bkFile" type="file" accept=".json,application/json">${btn('close',t('btn.cancel'),'ghost')}`);}
function applyBackup(text){
  try{const raw=JSON.parse(text);if(!raw||!raw.core||!Array.isArray(raw.core.habits))throw 0;
    const now=Date.now(),old=Object.keys(S.months),next=normalize(raw);
    next.core.born=now;next.core.resetAt=now;next.core.u=now;S=next;
    for(const m in S.months){const x=S.months[m];x.u=now+1;x.t={};for(const[d,l]of Object.entries(x.days))for(const id in l)x.t[d+'/'+id]=now+1;Cloud.mark('log-'+m);}old.filter(m=>!S.months[m]).forEach(m=>Cloud.mark('log-'+m));
    saveLocal();Cloud.mark('core');closeModal();render();play('confirm');toast(t('import.ok'));maybeOnboard();
  }catch(e){play('error');toast(t('import.bad'));}
}
/* ===== EVENTS ===== */
function openTab(id){const changed=id!==tab;tab=id;play('cursor');if(tab==='partner')partner.refresh();render();scrollTo(0,0);
  if(changed&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const v=$('#view');v.classList.remove('enter');void v.offsetWidth;v.classList.add('enter');}}
const hasHistory=id=>Object.keys(allDays()).some(d=>entry(d,id));
const changeContext=id=>({id:uid(),today:key(),start:startDay(),hasHistory:!!id&&hasHistory(id)});
/* once partners are on, the hero name is the unique player name and the server decides whether it is free */
async function takeName(d){
  if(!partner.name()||d.name===partner.name())return true;
  if(!await partner.rename(d.name))return false;
  d.name=partner.name();return true;
}
document.addEventListener('click',ev=>{
  if(!account)return;
  const nav=ev.target.closest('[data-tab]');if(nav){openTab(nav.dataset.tab);return;}
  const b=ev.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,id=b.dataset.id,c=S.core;
  if(a==='p-open')openTab('partner');
  else if(a.startsWith('p-'))partner.act(a,id);
  else if(['full','resist','slip'].includes(a))askRecord(id,a);
  else if(a==='mini')askMini(id);
  else if(a==='record'){if(timer)complete(timer.id,id,timer.day);}
  else if(a==='day'){dayOffset=+id;play('cursor');render();}
  else if(a==='timer'){closeModal();startTimer(id);}
  else if(a==='timerDone')finishTimer();
  else if(a==='timerStop'){play('cancel');stopTimer();}
  else if(a==='add')habitForm({k:id});
  else if(a==='edit'){const h=c.habits.find(x=>x.id===id);if(h)habitForm(h);}
  else if(a==='cycle'){const h=c.habits.find(x=>x.id===id);if(!h)return;
    const k={neutral:'good',good:'bad',bad:'neutral'}[h.k];
    const saved=editHabit(c.habits,h,{k},changeContext(id));
    touchCore();play('cursor');if(startOf(saved)>key())toast(t('toast.tomorrow'));afterChange();}
  else if(a==='archive'){const staysToday=h=>h&&startDay()!==key()&&activeOn(h,key());
    ask(t(staysToday(c.habits.find(x=>x.id===id))?'confirm.archive':'confirm.archiveNow'),t('btn.delete'),()=>{const h=S.core.habits.find(x=>x.id===id);if(h){removeHabit(h,{today:key(),start:startDay()});touchCore();play('cancel');afterChange();}});}
  else if(a==='close'){play('cancel');closeModal();if(!c.onboarded)onboard();}
  else if(a==='retry')Cloud.pull();
  else if(a==='logout')logout();
  else if(a==='delAccount')ask(t('confirm.delAccount'),t('hero.delAccount'),removeAccount);
  else if(a==='yes'){const f=confirmFn;closeModal();f&&f();}
  else if(a==='profile')profileForm();
  else if(a==='look'){const[p,i]=id.split(':');c.look[p]=+i;touchCore();play('cursor');renderView();}
  else if(a==='inv')openInventory(id);
  else if(a==='wear'){const{slot,value}=partOf(id);if(slot!=='g'&&slot!=='w'&&!canWear(owned(),slot,value))return;
    c.look={...normalizeLook(c.look),[slot]:value};if(INV_TABS.includes(slot))invSlot=slot;touchCore();play('confirm');renderView();
    $('#modalBox').querySelectorAll('[data-act="wear"]').forEach(el=>{const p=partOf(el.dataset.id);el.setAttribute('aria-pressed',normalizeLook(c.look)[p.slot]===p.value);});}
  else if(a==='sound'){c.sound=!c.sound;touchCore();render();play('confirm');}
  else if(a==='volume'){c.volume=+id;touchCore();render();play('confirm');}
  else if(a==='gfx'){World.setQuality(id);play('confirm');renderView();}
  else if(a==='tour'){tour.menu();play('open');}
  else if(a==='fitUse')useFit();
  else if(a==='export')exportData();
  else if(a==='import')importData();
  else if(a==='reset')ask(t('confirm.reset'),t('confirm.resetYes'),async()=>{
    try{await partner.clear();}catch(e){play('error');toast(t('partner.failed'));return;}
    play('cancel');reward=null;tourOffered=false;const old=Object.keys(S.months);S={core:blankCore(),months:{}};S.core.resetAt=Date.now();touchCore();old.forEach(m=>Cloud.mark('log-'+m));tab='quest';render();onboard();});
  else if(a==='buy'){const r=c.rewards.find(x=>x.id===id);if(r&&R.gold>=r.price)ask(t('confirm.buy',{name:r.name,price:r.price}),t('shop.redeem'),()=>{S.core.buys.push({d:key(),name:r.name,price:r.price});touchCore();play('coin');toast(t('toast.enjoy',{name:r.name}));afterChange(null,duration('coin'));});}
  else if(a==='delReward')ask(t('confirm.delReward'),t('btn.delete'),()=>{S.core.rewards=S.core.rewards.filter(x=>x.id!==id);touchCore();play('cancel');renderView();});
});
document.addEventListener('submit',async ev=>{
  ev.preventDefault();const f=ev.target,kind=f.dataset.form,d=Object.fromEntries(new FormData(f)),c=S.core;
  for(const k in d)d[k]=String(d[k]).trim();
  if(kind.startsWith('p-')){partner.submit(kind,d);return;}
  const reject=message=>{play('error');toast(t(message));};
  const saved=()=>{play('confirm');return duration('confirm');};
  if(kind==='onboard'){
    if(!d.name||!d.identity)return reject('toast.needIdentity');
    if(!await takeName(d))return;
    const c=S.core;c.name=d.name;c.identity=d.identity;c.onboarded=true;c.start=key();
    c.look=normalizeLook({...c.look,g:d.g,o:d.o,w:d.w});
    STARTERS.forEach((s,i)=>{if(d['st'+i])addHabit(c.habits,{k:s.k,attr:s.attr,diff:s.diff||2,...miniFields(s.mini||{}),...Object.fromEntries(s.text.map(x=>[x,t(`starter.${s.id}.${x}`)]))},{id:uid()+i,today:key(),start:key()});});
    touchCore();closeModal();tab='quest';play('start');World.play('level');afterChange(null,duration('start'));
    if(c.toured)toast(t('toast.started'));else maybeTour();
  }else if(kind==='character'){
    c.look={...bestLook(c.look,owned()),...normalizeChoice(d)};claimItems();touchCore();closeModal();play('start');World.play('level');render();maybeTour();
  }else if(kind==='habit'){
    if(!d.name)return reject('toast.noName');d.diff=+d.diff;if(d.when!=='set')d.time='';delete d.when;
    const old=c.habits.find(x=>x.id===f.dataset.id);
    /* the date sharing was switched on: partners see check-ins from that day */
    d.share=d.share&&d.k!=='neutral'?old?.share||key():'';
    if(d.share!==(old?.share||''))d.shareAt=Date.now();
    Object.assign(d,miniFields(d));
    const next=old?editHabit(c.habits,old,d,changeContext(old.id)):addHabit(c.habits,d,changeContext());
    if(d.k!=='neutral'&&(startOf(next)>key()||diffOn(next,key())!==next.diff))toast(t('toast.tomorrow'));
    touchCore();closeModal();afterChange(null,saved());
  }else if(kind==='profile'){if(!await takeName(d))return;Object.assign(S.core,{name:d.name,identity:d.identity,contract:d.contract});touchCore();closeModal();saved();render();}
  else if(kind==='reward'){if(!d.name)return reject('toast.noName');c.rewards.push({id:uid(),name:d.name,price:Math.max(1,Math.round(+d.price||1))});touchCore();saved();f.reset();document.activeElement.blur();renderView();}
  else if(kind==='review'){if(!Object.values(d).some(Boolean))return reject('toast.needAnswer');c.reviews.push(Object.assign({d:key()},partner.active()?{rid:uid()}:{},d));if(c.reviews.length>60)c.reviews.shift();reviewDraft={};touchCore();toast(t('toast.reviewSaved'));document.activeElement.blur();afterChange(null,saved());}
});
document.addEventListener('input',ev=>{
  if(ev.target.dataset.draft)reviewDraft[ev.target.name]=ev.target.value;
  if(ev.target.dataset.pdraft)partner.draft(ev.target.dataset.pdraft,ev.target.value);
  if(ev.target.id==='f_name')guessAttr();
});
document.addEventListener('change',ev=>{
  if(['f_k','f_when','f_miniType'].includes(ev.target.id))syncForm();
  if(ev.target.name==='attr'){ev.target.form.dataset.picked='1';$('#attrGuess').hidden=true;showAttr();}
  else if(ev.target.type==='radio')paintPicker();
  if(ev.target.dataset.fit)showFit();
  if(ev.target.id==='bkFile'&&ev.target.files[0]){const r=new FileReader();r.onload=()=>applyBackup(String(r.result));r.readAsText(ev.target.files[0]);}
});
/* arrow keys move between the inventory tabs */
document.addEventListener('keydown',ev=>{
  const step={ArrowLeft:-1,ArrowRight:1}[ev.key];if(!step||!ev.target.matches?.('.invtabs [role=tab]'))return;
  ev.preventDefault();const next=INV_TABS[(INV_TABS.indexOf(invSlot)+step+INV_TABS.length)%INV_TABS.length];
  openInventory(next);$('#inv_'+next)?.focus();
});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&modalKind&&modalKind!=='onboard'&&modalKind!=='character'){play('cancel');closeModal();if(!S.core.onboarded)onboard();}});

/* ===== START ===== */
function changeLanguage(){
  play('cursor');renderNav();keepFields($('#view'),render);
  if(modalKind==='onboard')keepFields($('#modalBox'),onboard);
  if(modalKind==='character')keepFields($('#modalBox'),characterForm);
  if(modalKind==='onboard'||modalKind==='character')paintPicker();
  if(timer)renderTimer();
  tour.refresh();
}
export function startGame(opts){
  account=opts.account;previewName=opts.fx||'';LS='atomic-quest-v1:'+account.id;
  $('#game').hidden=false;
  partner=createPartner({social:opts.social,ui:{esc,btn,fmtDate,toast,ask},game:{
    core:()=>S.core,months:()=>S.months,today:()=>key(),level:()=>R?R.level:1,
    ready:()=>booted&&Cloud.status==='cloud'&&S.core.onboarded,
    async sync(){await Cloud.pull();await Cloud.flush();},
    changed(){if(!booted)return;renderNav();if(tab==='partner'||tab==='hero')renderView();},
    adoptName(name){if(S.core.onboarded&&S.core.name!==name){S.core.name=name;touchCore();render();}},
    featText,num,
    startFeats(){S.core.featsFrom=Date.now();touchCore();},
    setFeats(on){S.core.showFeats=on;S.core.featsAt=Date.now();if(on)S.core.featsFrom=S.core.featsAt;touchCore();renderView();},
    stopSharing(root){S.core.habits.filter(h=>rootOf(h)===root).forEach(h=>Object.assign(h,{share:'',shareAt:Date.now()}));touchCore();render();}
  }});
  tour=createTour({t,game:{
    tab:()=>tab,openTab(id){tab=id;if(id==='partner')partner.refresh();render();scrollTo(0,0);},
    extra:tourExtra,paint:paintIcons,langSwitch,name:()=>esc(S.core.name||'Hero'),play,
    onEnd(){if(!S.core.toured){S.core.toured=1;touchCore();}}
  }});
  renderNav();
  onLangChange(changeLanguage);
  addEventListener('pointerdown',unlockAudio);addEventListener('keydown',unlockAudio);
  loadLocal();
  World.info=()=>({level:R?R.level:1,streak:R?R.streak:0,look:S.core.look,foe:currentFoe(),tired:!!R?.tired,
    aura:R?.aura?{color:ATTR[R.aura.key].c,rank:R.aura.rank}:null});
  /* on wide screens the menu floats over the right side of the scene */
  World.cover=()=>innerWidth>=900?$('.right').offsetWidth:0;
  World.onSlow=()=>{toast(t('toast.gfxLight'));if(tab==='hero')renderView();};
  R=compute();World.init($('#world'));
  Cloud=opts.createSync({getState:()=>S,normalize,onChange:onCloudData,onStatus:onCloudStatus});
  render();
  Cloud.pull();
  addEventListener('online',()=>{Cloud.pull();partner.refresh();});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){Cloud.pull();partner.refresh();}else Cloud.flush();});
  /* new requests and reactions arrive without reloading the page */
  setInterval(()=>{if(booted&&document.visibilityState==='visible')partner.refresh();},45000);
  let shownDay=key();setInterval(()=>{if(key()!==shownDay){shownDay=key();dayOffset=0;render();}},30000);
}
