/* ===== PIXEL ART ===== every sprite is defined and drawn in code, no image files */
const HERO_MAP=[
".....HHHHHH.....",
"...HHHHHHHHHH...",
"..HHHHHHHHHHHH..",
"..HHHHHHHHHHHH..",
"..HHHSSHHSSSHH..",
"..HHSSSSSSSSSH..",
"..HHSSESSSESSH..",
"..HHSSESSSESS...",
"...HSCSSSSSCS...",
"....SSSMMSSS....",
".....SSSSSS.....",
"...TTTTLLTTTT...",
"..TTTTTTLTTTTT..",
"..TTTTTTTTTTTT..",
"..SSTTTTTTTTSS..",
"....BBBGGBBB....",
"....PPPPPPPP....",
"....PPP..PPP....",
"....PPP..PPP....",
"...OOOO..OOOO...",
"...OOOO..OOOO..."];
const SLIME=[
"......AAAA......",
"....AAAAAAAA....",
"...ALLAAAAAAA...",
"..ALLAAAAAAAAA..",
"..AAWEAAAAWEAA..",
".AAAEEAAAAEEAAA.",
".AAAAAAAAAAAAAA.",
"AAAAAAMMMMAAAAAA",
"AAAAAAAWWAAAAAAA",
"DDDDDDDDDDDDDDDD",
".DDDDDDDDDDDDDD."];
const GHOST=[
".....AAAAAA.....",
"...AAAAAAAAAA...",
"..ALLAAAAAAAAA..",
"..ALAAAAAAAAAA..",
".AAWWEAAAAWWEAA.",
".AAWEEAAAAWEEAA.",
".AAAAAAAAAAAAAA.",
".AAAAAAMMAAAAAA.",
".AAAAAMMMMAAAAA.",
".AAAAAAAAAAAAAA.",
".DAAAAAAAAAAAAD.",
".DDAADDAADDAADD.",
".D..D...D...D.D."];
const BAT=[
"D.....A..A.....D",
"DD....AAAA....DD",
"DDD..AAAAAA..DDD",
"DDDDAAWAAWAADDDD",
"DDDDAAEAAEAADDDD",
"DDDDDAAAAAADDDDD",
"DD.DDAMWWMADD.DD",
"D...D.AAAA.D...D",
"......A..A......"];
const ICONS={
 sword:["........WW","......WWW.",".....WWW..","....WWW...",".Y.WWW....",".YYWW.....","..YY......",".BBYY.....","BB........","B........."],
 scroll:[".YYYYYYYY.","YWWWWWWWWY",".WBBBBBBW.",".WWWWWWWW.",".WBBBBWWW.",".WWWWWWWW.",".WBBBBBBW.",".WWWWWWWW.","YWWWWWWWWY",".YYYYYYYY."],
 hero:["...BBBB...","..BBBBBB..","..BSSSSB..","..SESSES..","..SSSSSS..","...SSSS...",".UUUUUUUU.","UUUUYYUUUU","UU.UUUU.UU"],
 trophy:["YYYYYYYYYY","Y.YWYYYY.Y","Y.YWYYYY.Y",".YYWYYYYY.","...YYYY...","....YY....","....YY....","...YYYY...","..BBBBBB..",".BBBBBBBB."],
 book:[".RRRRRRRR.","RRRRRRRRRR","RRYYYYYYRR","RRRRRRRRRR","RRRRRRRRRR","RRYYYYRRRR","RRRRRRRRRR","RWWWWWWWWR","RWWWWWWWWR",".RRRRRRRR."],
 coin:["...YYYY...",".YYWWYYYY.",".YWYBBYYY.","YWYYBYYYYY","YWYYBYYYYY","YYYYBYYYYY","YYYYBYYYYY",".YYBBBYYY.",".YYYYYYYY.","...YYYY..."],
 flame:["....R.....","....RR....","...RRR.R..",".R.RRRRR..",".RRRYRRRR.","RRRYYYRRR.","RRYYWYYRR.","RRYWWWYRR.",".RYWWWYR..","..RRRRR..."],
 star:["....YY....","....YY....","...YWYY...","YYYWYYYYYY",".YYWYYYYY.","..YYYYYY..","..YYYYYY..",".YYY..YYY.",".YY....YY.","Y........Y"],
 shield:["UUUUUUUUUU","UWWUUUUUUU","UWUUYYUUUU","UWUUYYUUUU","UUYYYYYYUU","UUYYYYYYUU",".UUUYYUUU.",".UUUYYUUU.","..UUUUUU..","....UU...."],
 heart:[".RR....RR.","RWWR..RRRR","RWRRRRRRRR","RRRRRRRRRR","RRRRRRRRRR",".RRRRRRRR.","..RRRRRR..","...RRRR...","....RR....",".........."],
 crown:["..........","Y...YY...Y","YY..YY..YY","YYY.YY.YYY","YYYYYYYYYY","YRYYUUYYRY","YYYYYYYYYY","YYYYYYYYYY","BBBBBBBBBB",".........."],
 bolt:[".....YYY..","....YYY...","...YYY....","..YYYY....",".YYYYYYY..","....YYY...","...YYY....","..YY......",".YY.......",".Y........"],
 leaf:[".......GGG","....GGGGGG","..GGGGGWGG",".GGGGGWGGG",".GGGGWGGG.","GGGGWGGGG.","GGGWGGGG..",".GWGGGG...",".WGGG.....","W........."],
 sound:["....W.....","...WW...Y.","..WWW.Y..Y","WWWWW..Y.Y","WWWWW..Y.Y","WWWWW..Y.Y","WWWWW..Y.Y","..WWW.Y..Y","...WW...Y.","....W....."],
 mute:["....W.....","...WW.....","..WWW.....","WWWWWR...R","WWWWW.R.R.","WWWWW..R..","WWWWW.R.R.","..WWWR...R","...WW.....","....W....."],
 party:["..BB..BB..",".BSSBBSSB.",".SSSSSSSS.",".SESSSSES.","..SS..SS..",".UUUUGGGG.","UUUUUGGGGG","UUUUUGGGGG","UU.UUGG.GG",".........."],
 clock:["...WWWW...",".WWUUUUWW.",".WUUBUUUW.","WUUUBUUUUW","WUUUBUUUUW","WUUUBBBUUW","WUUUUUUUUW",".WUUUUUUW.",".WWUUUUWW.","...WWWW..."]};
const ICON_PAL={W:'#fff7e0',Y:'#ffc94d',B:'#7a4a2e',R:'#ff5d6c',U:'#4f8ff7',G:'#62e28f',S:'#f2bd94',E:'#1b1530'};
const SKINS=['#ffd9b3','#f2bd94','#d1946a','#9c6444'];
const HAIRS=['#2b2238','#7a4a2e','#e0a93e','#c8465a','#4f8ff7','#e9e6f7'];
const SHIRTS=['#4f8ff7','#e0556a','#3fae72','#8b5cf6','#f08c38','#4a4766'];
const OUTLINE='#120e26';

const spriteCache=new Map();
function sprite(map,pal,key){
  if(spriteCache.has(key))return spriteCache.get(key);
  const w=map[0].length,h=map.length,c=document.createElement('canvas');
  c.width=w+2;c.height=h+2;const g=c.getContext('2d');
  const on=(x,y)=>y>=0&&y<h&&x>=0&&x<w&&map[y][x]!=='.';
  for(let y=-1;y<=h;y++)for(let x=-1;x<=w;x++){
    if(on(x,y)){g.fillStyle=pal[map[y][x]]||'#f0f';g.fillRect(x+1,y+1,1,1);}
    else if(on(x-1,y)||on(x+1,y)||on(x,y-1)||on(x,y+1)){g.fillStyle=OUTLINE;g.fillRect(x+1,y+1,1,1);}
  }
  spriteCache.set(key,c);return c;
}
function shade(hex,f){
  const n=parseInt(hex.slice(1),16),p=v=>Math.max(0,Math.min(255,Math.round(f<0?v*(1+f):v+(255-v)*f)));
  return '#'+[n>>16,(n>>8)&255,n&255].map(v=>p(v).toString(16).padStart(2,'0')).join('');
}
function heroSprite(look,blink){
  const skin=SKINS[look.skin]||SKINS[1],hair=HAIRS[look.hair]||HAIRS[0],shirt=SHIRTS[look.shirt]||SHIRTS[0];
  return sprite(HERO_MAP,{H:hair,S:skin,E:blink?shade(skin,-.35):'#1b1530',C:shade(skin,-.12),M:'#a8434f',T:shirt,L:shade(shirt,.45),B:'#6b4326',G:'#ffc94d',P:'#37325c',O:'#7a4a2e'},'h'+look.skin+look.hair+look.shirt+(blink?'b':''));
}
function iconCanvas(cv,name){
  cv.width=12;cv.height=12;const g=cv.getContext('2d');g.clearRect(0,0,12,12);
  g.drawImage(sprite(ICONS[name]||ICONS.star,ICON_PAL,'i'+name),0,0);
}
const FOE_COLORS=['#9b6cf0','#e0627a','#46b98a','#e99a3c','#4aa6d9'];
function foeSprite(type,color){
  const map=[SLIME,GHOST,BAT][type%3];
  return sprite(map,{A:color,L:shade(color,.45),D:shade(color,-.4),W:'#fff',E:'#1b1530',M:'#3a0d22'},'f'+type+color);
}
/* the full character, including the gear unlocked by level */
function drawHero(g,x,y,look,level,t,blink,swing){
  x=Math.round(x);y=Math.round(y);
  if(level>=5){
    for(let i=0;i<11;i++){
      const wave=Math.round(Math.sin(t*4+i*.6)*(i/5));
      g.fillStyle=i%4===3?'#8f2540':'#c93a56';
      g.fillRect(x+2-Math.floor(i/2)+wave,y+12+i,8+Math.floor(i/2),1);
    }
  }
  g.drawImage(heroSprite(look,blink),x,y);
  if(level>=20){g.drawImage(sprite(ICONS.crown.slice(1,9),ICON_PAL,'crownS'),x+3,y-6);}
  const hx=x+15,hy=y+15;
  const metal=level>=10?'#cfeaff':'#b98a54',edge=level>=10?'#6fcbff':'#7a4a2e';
  const ang=swing>0?-1.4+(1-swing)*2.8:-1.15+Math.sin(t*2)*.05;
  for(let i=0;i<11;i++){
    const px=Math.round(hx+Math.cos(ang)*i),py=Math.round(hy+Math.sin(ang)*i);
    g.fillStyle=OUTLINE;g.fillRect(px-1,py,3,2);
    g.fillStyle=i<3?'#ffc94d':metal;g.fillRect(px,py,1,1);
    if(i>=3){g.fillStyle=edge;g.fillRect(px,py+1,1,1);}
  }
  if(swing>0){
    g.fillStyle='rgba(255,255,255,'+(swing*.85)+')';
    for(let a=-1.4;a<ang;a+=.12){g.fillRect(Math.round(hx+Math.cos(a)*14),Math.round(hy+Math.sin(a)*14),2,2);}
  }
}

/* ===== WORLD ===== */
const PLACES=[{min:1,id:'camp'},{min:5,id:'village'},{min:10,id:'forest'},{min:20,id:'fortress'}];
const World={
  fx:[],act:null,actStart:0,training:false,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
  init(cv){this.cv=cv;this.g=cv.getContext('2d');this.resize();new ResizeObserver(()=>this.resize()).observe(cv.parentElement);
    let last=0;const loop=ms=>{requestAnimationFrame(loop);if(ms-last>(this.reduced?200:33)){last=ms;this.draw(ms/1000);}};requestAnimationFrame(loop);},
  resize(){const r=this.cv.parentElement.getBoundingClientRect();const s=r.height>260?4:3;
    this.s=s;this.cv.width=Math.max(60,Math.ceil(r.width/s));this.cv.height=Math.max(40,Math.ceil(r.height/s));this.draw(performance.now()/1000);},
  heroX(){return Math.round(this.cv.width*.26)},
  foeX(){return Math.round(this.cv.width*.66)},
  play(name){this.act=name;this.actStart=performance.now()/1000;
    const gy=this.cv.height-14,x=this.heroX()+9;
    if(name==='train')this.burst(x,gy-14,['#ffc94d','#fff','#62e28f'],26);
    if(name==='attack')setTimeout(()=>this.burst(this.foeX()+9,gy-9,['#fff','#ff6f83','#ffc94d'],28),260);
    if(name==='hurt')setTimeout(()=>this.burst(x,gy-12,['#ff6f83','#8f2540'],16),260);
    if(name==='level'){for(let i=0;i<4;i++)setTimeout(()=>this.burst(this.cv.width*(.15+Math.random()*.7),12+Math.random()*25,['#ffc94d','#6fcbff','#ff6f83','#62e28f'],24),i*220);}
  },
  burst(x,y,colors,n){if(this.reduced)n=6;for(let i=0;i<n;i++){const a=Math.random()*6.28,v=10+Math.random()*34;
    this.fx.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-14,life:.5+Math.random()*.7,c:colors[i%colors.length],t:performance.now()/1000,sz:Math.random()<.3?2:1});}},
  draw(t){
    const g=this.g;if(!g)return;const W=this.cv.width,H=this.cv.height,gy=H-14;
    const info=this.info();const h=new Date().getHours();
    const tod=h<5||h>=19?'night':h<10?'dawn':h<16?'day':'dusk';
    const sky={night:['#14123a','#1e1a4d','#2b2563','#3b3178'],dawn:['#4c4a8f','#8a6aa8','#e08f95','#ffc59a'],day:['#4f93e6','#6db0f0','#92cdf7','#c2e8fb'],dusk:['#3d2f6e','#7a3f7c','#d0617a','#ffa267']}[tod];
    const band=gy/4;
    sky.forEach((c,i)=>{g.fillStyle=c;g.fillRect(0,Math.floor(i*band),W,Math.ceil(band)+1);
      if(i){for(let x=0;x<W;x+=2){g.fillRect(x+(0),Math.floor(i*band)-1,1,1);g.fillRect(x+1,Math.floor(i*band)-3,1,1);}}});
    if(tod==='night')for(let i=0;i<46;i++){const sx=(i*73+17)%W,sy=(i*37+5)%Math.max(8,gy-24);g.fillStyle=Math.sin(t*2+i)>.6?'#fff':'#8f86d9';g.fillRect(sx,sy,1,1);}
    const ox=Math.round(W*.8),oy=Math.round(H*.2);
    g.fillStyle=tod==='night'?'#f4f1d8':tod==='day'?'#fff3a8':'#ffe0a0';
    for(let y=-6;y<=6;y++){const w=Math.round(Math.sqrt(36-y*y));g.fillRect(ox-w,oy+y,w*2,1);}
    if(tod==='night'){g.fillStyle=sky[0];for(let y=-5;y<=4;y++){const w=Math.round(Math.sqrt(26-y*y));g.fillRect(ox+3-w,oy-2+y,w*2,1);}}
    g.fillStyle=tod==='night'?'rgba(150,140,220,.3)':'rgba(255,255,255,.75)';
    for(let i=0;i<3;i++){const cx=Math.round(((t*(2+i)+i*97)%(W+50))-30),cy=8+i*11;g.fillRect(cx,cy+3,24,3);g.fillRect(cx+4,cy,11,3);g.fillRect(cx+13,cy+1,6,2);}
    const dim=tod==='night';
    const ridge=(base,amp,f,col,off)=>{g.fillStyle=col;for(let x=0;x<W;x+=2){const y=base-Math.abs(Math.sin((x+off)*f))*amp-Math.abs(Math.sin((x+off)*f*2.7))*amp*.3;g.fillRect(x,Math.round(y),2,Math.ceil(gy-y));}};
    ridge(gy-8,Math.min(34,H*.38),.025,dim?'#2f2a66':'#6a6fb5',20);
    ridge(gy-2,Math.min(18,H*.2),.045,dim?'#25285a':'#4a7f87',90);
    const stage=info.level>=20?3:info.level>=10?2:info.level>=5?1:0;
    this.props(g,W,gy,t,stage,dim);
    const grass=['#3f9d5c','#48a566','#2f8f8a','#8d86c9'][stage],soil=['#5a3b34','#6a4636','#33305e','#58537f'][stage];
    g.fillStyle=soil;g.fillRect(0,gy,W,H-gy);g.fillStyle=grass;g.fillRect(0,gy,W,3);
    g.fillStyle=shade(grass,-.25);for(let x=0;x<W;x+=5)g.fillRect(x+(x%3),gy+3,2,1+(x%2));
    g.fillStyle=shade(soil,.18);for(let i=0;i<W/6;i++)g.fillRect((i*29)%W,gy+6+(i*5)%8,2,1);
    g.fillStyle=shade(grass,.25);for(let i=0;i<W/14;i++){const x=(i*41+7)%W;g.fillRect(x,gy-2,1,2);g.fillRect(x+2,gy-1,1,1);}

    const e=t-this.actStart,act=e<1.1?this.act:null;
    let hx=this.heroX(),hy=gy-22,swing=0;
    const bob=Math.floor(t*2)%2;hy+=bob;
    if(act==='train'){hy-=Math.round(Math.max(0,Math.sin(Math.min(1,e/.6)*Math.PI))*14);swing=e<.5?1-e*2:0;}
    if(this.training&&!act){swing=1-((t*1.4)%1);}
    const dash=Math.max(0,this.foeX()-this.heroX()-20);
    if(act==='attack'){hx+=Math.round(Math.sin(Math.min(1,e/.8)*Math.PI)*dash);if(e>.2&&e<.7)swing=Math.max(.01,1-(e-.2)*2);}
    if(act==='level')hy-=Math.round(Math.abs(Math.sin(e*8))*6);
    if(act==='level'){g.fillStyle='rgba(255,230,140,'+(.35*(1.1-e))+')';g.fillRect(hx-1,0,20,gy);}
    if(info.streak>=7){for(let i=0;i<10;i++){const p=(t*.9+i*.1)%1;g.fillStyle=p<.5?'#ffc94d':'#ff6f43';g.globalAlpha=1-p;g.fillRect(hx+((i*7)%19),gy-2-Math.round(p*22),2,2);}g.globalAlpha=1;}
    g.fillStyle='rgba(10,8,30,.35)';g.fillRect(hx+3,gy,13,2);

    const foe=info.foe;
    if(foe){
      let fx=this.foeX(),fy=gy;
      const sp=foeSprite(foe.type,foe.color);fy-=sp.height-1;
      if(foe.type%3===0)fy+=Math.floor(t*2.5)%2;else fy-=6+Math.round(Math.sin(t*3)*3);
      if(act==='hurt')fx-=Math.round(Math.sin(Math.min(1,e/.8)*Math.PI)*dash);
      const hit=act==='attack'&&e>.28&&e<.75;if(hit)fx+=Math.floor(e*30)%2?3:-1;
      g.fillStyle='rgba(10,8,30,.3)';g.fillRect(fx+3,gy,12,2);
      if(!(hit&&Math.floor(e*20)%2))g.drawImage(sp,fx,fy);
      g.fillStyle=OUTLINE;g.fillRect(fx,fy-6,18,4);g.fillStyle='#ff6f83';g.fillRect(fx+1,fy-5,Math.round(16*foe.hp/foe.max),2);
    }
    if(!(act==='hurt'&&e>.3&&e<.9&&Math.floor(e*14)%2))drawHero(g,hx,hy,info.look,info.level,t,(t%3.4)<.14||act==='hurt',swing);
    if(info.level>=3){const px=this.heroX()-11+Math.round(Math.cos(t*1.7)*2),py=gy-24+Math.round(Math.sin(t*2.6)*3);
      g.fillStyle='rgba(111,203,255,.35)';g.fillRect(px-2,py-2,8,8);g.fillStyle='#bfe9ff';g.fillRect(px,py+1,4,2);g.fillRect(px+1,py,2,4);g.fillStyle='#fff';g.fillRect(px-2,py+Math.floor(t*6)%2,2,1);g.fillRect(px+4,py+Math.floor(t*6)%2,2,1);g.fillStyle=OUTLINE;g.fillRect(px+1,py+1,1,1);g.fillRect(px+3,py+1,1,1);}
    if(dim&&!this.reduced)for(let i=0;i<9;i++){const x=(i*67+Math.sin(t*.7+i)*14+W)%W,y=gy-8-((i*13)%26)+Math.sin(t*1.3+i*2)*4;if(Math.sin(t*3+i*1.7)>0){g.fillStyle='#d8ff8a';g.fillRect(Math.round(x),Math.round(y),1,1);}}
    this.fx=this.fx.filter(p=>t-p.t<p.life);
    for(const p of this.fx){const a=Math.max(0,t-p.t);g.fillStyle=p.c;g.fillRect(Math.round(p.x+p.vx*a),Math.round(p.y+p.vy*a+30*a*a),p.sz,p.sz);}
  },
  props(g,W,gy,t,stage,dim){
    const R=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h)};
    const tree=(x,s)=>{R('#4a2f2c',x-1,gy-6,3,6);for(let i=0;i<s;i++){const w=3+(i%5)*2+Math.floor(i/5)*2;R(i%5===4?'#17493f':dim?'#1f5c4c':'#2a7655',x-w/2+.5,gy-6-s+i,w,1);}};
    if(stage===0){
      tree(W*.06,18);tree(W*.93,22);tree(W*.86,13);
      const tx=Math.round(W*.45);for(let i=0;i<17;i++){R(i%6<3?'#d98a4e':'#c4733f',tx-i,gy-17+i,i*2+1,1);}for(let i=7;i<17;i++)R('#2b1c2e',tx-Math.floor((i-7)/2),gy-17+i,Math.floor(i-7)+1,1);
      const fx=Math.round(W*.52)+6;R('#6b4326',fx-5,gy-2,11,2);
      for(let i=0;i<7;i++){const f=Math.floor(Math.abs(Math.sin(t*9+i*2.1))*5);R('#ff6f43',fx-4+i,gy-3-f-(3-Math.abs(i-3)),1,f+2+(3-Math.abs(i-3)));if(i>1&&i<5)R('#ffd45e',fx-4+i,gy-3-Math.floor(f/2),1,Math.floor(f/2)+1);}
      if(dim){g.fillStyle='rgba(255,150,60,.13)';g.fillRect(fx-12,gy-18,25,18);}
    }else if(stage===1){
      [[.05,20,'#c95a5a'],[.43,15,'#5a7ac9'],[.85,22,'#b8733f']].forEach(([p,s,roof])=>{const x=Math.round(W*p);R('#d8c3a0',x,gy-s*.7,s,Math.ceil(s*.7));
        for(let i=0;i<8;i++)R(roof,x-2+i*(s/18),gy-s*.7-i-1,Math.max(2,s+4-i*(s/9)),1);R('#6b4326',x+3,gy-7,4,7);R(dim?'#ffd45e':'#7fb9e8',x+s-7,gy-s*.5,4,4);});
      tree(W*.31,14);tree(W*.97,17);
    }else if(stage===2){
      tree(W*.04,26);tree(W*.95,28);tree(W*.38,15);
      [[.14,16],[.48,22],[.56,12],[.85,18]].forEach(([p,s],i)=>{const x=Math.round(W*p),glow=.12+.1*Math.sin(t*2+i);g.fillStyle='rgba(111,230,255,'+glow+')';g.fillRect(x-6,gy-s-4,13,s+4);
        for(let k=0;k<s;k++){const w=Math.min(7,1+Math.floor(k/1.5));R(i%2?'#b690ff':'#6fe0ff',x-w/2+.5,gy-s+k,w,1);R('#fff',x-w/2+1.5,gy-s+k,1,1);}});
    }else{
      const x=Math.round(W*.42);R('#9a93c4',x,gy-22,30,22);
      [[x-7,32],[x+28,32],[x+10,42]].forEach(([tx,s],i)=>{R('#b8b2dc',tx,gy-s,9,s);for(let k=0;k<8;k++)R('#6d4fb8',tx-1+Math.ceil((7-k)/2)+(k<2?1:0),gy-s-8+k,Math.max(1,k+3),1);
        R('#ffd45e',tx+3,gy-s+6,3,4);R('#ff6f83',tx+4+Math.round(Math.sin(t*5+i)),gy-s-12,5,3);R('#ddd',tx+4,gy-s-12,1,4);});
      for(let k=0;k<30;k+=6)R('#9a93c4',x+k,gy-25,3,3);R('#2b1c2e',x+11,gy-10,8,10);
      for(let i=0;i<3;i++){const ix=W*(.1+i*.37),iy=gy-38-i*5+Math.sin(t+i*2)*3;R('#62b98a',ix,iy,14,2);R('#58537f',ix+2,iy+2,10,2);R('#58537f',ix+5,iy+4,4,2);}
    }
  },
  info(){return{level:1,streak:0,look:{skin:1,hair:0,shirt:0},foe:null}}
};

export { World, drawHero, foeSprite, iconCanvas, SKINS, HAIRS, SHIRTS, FOE_COLORS, PLACES };
