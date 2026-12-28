{
const $=id=>document.getElementById(id);
// iPhone Safari ignores user-scalable=no: block pinch zoom directly
for(const g of ['gesturestart','gesturechange'])document.addEventListener(g,e=>e.preventDefault(),{passive:false});
// Menu tabs: Game (phone and sideways only), Look, Sound, Rules; all but Rules fit the screen without scrolling
const thEl=document.getElementById('th'),thSheet=thEl.querySelector('.sheet');
{const bar=document.createElement('div');bar.className='thtabs';bar.setAttribute('role','tablist');
  bar.innerHTML=[['game','Game'],['look','Look'],['sound','Sound'],['rules','Rules']].map(([k,n])=>`<button class="key" role="tab" data-tab="${k}">${n}</button>`).join('');
  thSheet.querySelector('.shead').append(bar);bar.onclick=e=>{const b=e.target.closest('[data-tab]');if(b)setThTab(b.dataset.tab)}}
let thTab='look';
// each tab takes the roomiest of its four layouts that fits the screen without scrolling (0 roomy ... 3 tightest; css/fit.css)
function fitTab(){if(!thEl.classList.contains('show'))return;for(let i=0;i<4;i++)for(let room=2;room>=0;room--){thEl.dataset.fit=i;thEl.dataset.room=room;if(thTab==='rules'||thSheet.scrollHeight<=thSheet.clientHeight)return}}   // first the room around the buttons goes, then content
addEventListener('resize',()=>requestAnimationFrame(fitTab));
function setThTab(k){thTab=k;thEl.dataset.tab=k;thSheet.scrollTop=0;if(k==='rules')renderRules();thEl.querySelectorAll('.thtabs [data-tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===k));if(k==='game'&&grid)renderGame();fitTab()}
// no paragraph in a sheet ends with one word alone on its last line: the last two words stay together
document.querySelectorAll('.sheet p,.sheet li').forEach(el=>{const tw=document.createTreeWalker(el,4);let last=null;
  for(let n;(n=tw.nextNode());)if(n.data.trim())last=n;
  if(last){const t=last.data.replace(/\s+$/,''),i=t.lastIndexOf(' ');if(i>0)last.data=t.slice(0,i)+'\u00a0'+t.slice(i+1)+last.data.slice(t.length)}});
const BETS=[1,2,4,5,10,20,40,50,100];
// best: the biggest single spin; bestFrom: how many spins were played before it was kept
const newStats=()=>({spins:0,bet:0,won:0,best:0,bestFrom:0});
const JPS=['GRAND','MAJOR','MINOR','MINI'];
const cellH=()=>parseFloat(machine.style.getPropertyValue('--ch'))||100; // cell height in machine pixels
const fmt=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
// the line bet is a 40th of the bet: 0.025 at a bet of 1, so two decimals would show a sum that doesn't add up
const fmtLine=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:3});
let turbo=false;
// waits can be cut short: a START tap during a win or the bonus speeds everything up
let rush=false,stage=null;const sleepers=new Set();
const sleep=ms=>new Promise(r=>{const t={r};t.id=setTimeout(()=>{sleepers.delete(t);r()},rush?ms/5:(turbo?ms/3:ms));sleepers.add(t)});
const wake=()=>{for(const t of sleepers){clearTimeout(t.id);t.r()}sleepers.clear()};
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- fit the whole machine to the window ----------
const machine=$('machine'),stageEl=$('stage');
function fit(){
  const cs=getComputedStyle(stageEl);
  const W=stageEl.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)-12;
  // height: the padding keeps clear of the phone's bars by the rule every game shares (css/safe-zone.css)
  const H=stageEl.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom);
  // up and down: centre between the phone's bars, not on the whole screen, because the status bar is often taller than
  // the gesture bar. Side to side the padding is equal (--safe-side), so the game sits in the middle of the screen
  machine.style.top=`calc(50% + ${(parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom))/2}px)`;
  // which layout: judged on the room between the bars themselves less 12px, whatever the gaps are
  const bar=k=>parseFloat(cs.getPropertyValue('--bar-'+k))||0,HM=stageEl.clientHeight-bar('top')-bar('bottom')-12,WM=stageEl.clientWidth-bar('left')-bar('right')-12;
  const narrow=WM/HM<.82,wide=!narrow&&WM/HM>1.02,short=wide&&HM<=720;
  // short: phones on their side and short laptop or tablet screens get their own three-column layout
  machine.classList.toggle('narrow',narrow);machine.classList.toggle('wide',wide);machine.classList.toggle('short',short);document.documentElement.classList.toggle('phone',narrow);
  const menu=narrow||short;document.getElementById('th').classList.toggle('hasGame',menu);
  // phone: the utility keys and the free-play / reset strip are hidden; the Menu's Game tab has them
  if(!menu&&thTab==='game')setThTab('look');
  // phone: Credit and Win sit in the control bar beside the bet stepper
  const deckEl=document.querySelector('.deck'),metersEl=document.querySelector('.meters'),cm=document.getElementById('credit').parentNode,wb=document.getElementById('winBox');
  cm.classList.add('mcr');
  if(narrow&&cm.parentNode!==deckEl){deckEl.append(cm,wb)}
  else if(!narrow&&cm.parentNode===deckEl){metersEl.prepend(cm);metersEl.append(wb)}
  machine.style.transform='translate(-50%,-50%)';
  if(narrow||wide){
    // fill the width, then give any spare height to the reels
    // phone: START's gold ring is drawn 4px outside it, so the gap above the navigation bar is counted from the ring
    const W2=narrow?W+12:W,H2=narrow?H-4:H,base=narrow?85:short?60:100,max=narrow?130:175;
    let ch=base;
    if(wide){
      // reels fill the height of the info column beside them
      machine.style.setProperty('--ch','60px');
      const rw=machine.querySelector('.reelwrap'),inner=rw.clientHeight-(rw.querySelector('.win-area').offsetHeight-$('reels').offsetHeight)-16;
      ch=Math.min(max,Math.max(base,inner/4));
      machine.style.setProperty('--ch',ch.toFixed(1)+'px');
      const spare=H/(W/machine.offsetWidth)-machine.offsetHeight;if(spare>0)ch=Math.min(max,ch+spare/4);
    }else{
      // phone: one spacing system around the reels. Gaps between blocks are all --g.
      // Spare height goes first to the reels (up to a gently tall cell), then the logo, then evenly wider gaps;
      // whatever is still left is split equally above and below (the column is centred).
      const DH=72,DHMAX=108;
      machine.style.setProperty('--dh',DH+'px');machine.style.setProperty('--kh','64px');machine.style.setProperty('--g','12px');
      machine.classList.remove('tall');machine.style.height='';
      const avail=()=>H2/(W2/machine.offsetWidth)-machine.offsetHeight;
      const cap=Math.min(max,$('reels').clientWidth/5*1.45);
      for(let i=0;i<4;i++){machine.style.setProperty('--ch',ch.toFixed(1)+'px');const spare=avail();if(Math.abs(spare)<2)break;ch=Math.max(60,Math.min(cap,ch+spare/4))}
      machine.style.setProperty('--ch',ch.toFixed(1)+'px');
      // then the banner grows, then the gaps widen evenly; the rest is split above and below
      let left=avail();if(left>0){const dh=Math.min(DHMAX,DH+left);machine.style.setProperty('--dh',dh.toFixed(0)+'px');left-=dh-DH}
      if(left>0)machine.style.setProperty('--g',Math.min(20,12+left/3).toFixed(1)+'px');
    }
    machine.style.setProperty('--ch',ch.toFixed(1)+'px');
    let s=Math.min(W2/machine.offsetWidth,H2/machine.offsetHeight);
    // phone: stretch the column to the real screen height so header sits at the top and controls at the bottom
    if(narrow){machine.style.height='';const full=H2/s;if(full>machine.offsetHeight)machine.style.height=full.toFixed(1)+'px'}else machine.style.height='';
    machine.style.transform=narrow?`translate(-50%,calc(-50% - 2px)) scale(${s})`:`translate(-50%,-50%) scale(${s})`;placeHalo();return;
  }
  machine.style.removeProperty('--ch');machine.style.height='';
  const s=Math.min(W/machine.offsetWidth,H/machine.offsetHeight);
  machine.style.transform=`translate(-50%,-50%) scale(${s})`;placeHalo();
}
// ----- steps: what moves for as long as the game is open moves 30 times a second, everything at the same moments -----
// Any movement at all makes a phone put the screen together again, so on a 120 Hz screen this is a quarter of the work.
// Each value below is the state at a given frame of 1/30 s; css names them with step-end and a length of whole frames.
const STEP=1000/30;
{const bez=(x1,y1,x2,y2)=>x=>{let a=0,b=1,t=x;const f=(p,q,t)=>3*p*t*(1-t)**2+3*q*t*t*(1-t)+t**3;for(let i=0;i<24;i++){t=(a+b)/2;f(x1,x2,t)<x?a=t:b=t}return x<=0?0:x>=1?1:f(y1,y2,t)};
  const ease=bez(.25,.1,.25,1),inOut=bez(.42,0,.58,1),line=x=>x,num=x=>+x.toFixed(4);
  // the value at frame i between points [frame, value], each stretch along the curve e
  const at=(pts,e,i)=>{let k=1;while(k<pts.length-1&&i>pts[k][0])k++;const [a,v]=pts[k-1],[b,w]=pts[k];return num(v+(w-v)*e((i-a)/(b-a)))};
  const kf=(name,n,css)=>{let s='',was='';for(let i=0;i<=n;i++){const c=css(i);if(c!==was||i===n)s+=num(i/n*100)+'%{'+c+'}';was=c}return '@keyframes '+name+'{'+s+'}'};
  const turn=(a,b)=>i=>'transform:rotate('+at([[0,a],[39,b],[78,a]],inOut,i)+'deg)',op=(p,e)=>i=>'opacity:'+at(p,e,i);
  document.head.append(Object.assign(document.createElement('style'),{textContent:[
    kf('swingL',78,turn(-16,14)),kf('swingR',78,turn(16,-14)),
    kf('twinkle',78,i=>'opacity:'+at([[0,0],[35,1],[47,.8],[78,0]],inOut,i)+';transform:scale('+at([[0,.4],[35,1.15],[78,.4]],inOut,i)+')'),
    kf('sheen',135,i=>'transform:translateX('+at([[0,-120],[74,-120],[115,120],[135,120]],inOut,i)+'%)'),
    kf('glow',48,op([[0,0],[24,1],[48,0]],ease)),
    // START's gold glow: how bright the first version, a growing shadow, was just outside START, measured every 50 ms
    kf('halo',48,op([[0,0],[4.5,0],[6,.04],[7.5,.125],[9,.25],[1.5,.42],[12,.54],[13.5,.67],[15,.75],[16.5,.83],[18,.92],[19.5,.96],[21,1],[24,1],[25.5,.875],[27,.67],[28.5,.42],[30,.21],[31.5,.083],[33,.04],[34.5,0],[48,0]],line)),
    kf('logoShine',90,op([[0,0],[90,1]],inOut)),kf('beat',30,i=>'transform:scale('+at([[0,1],[15,1.18],[30,1]],inOut,i)+')'),
    kf('pulse',15,i=>'transform:scale('+at([[0,1],[15,1.08]],ease,i)+')'),
    kf('hit',14,i=>'transform:scale('+at([[0,1],[14,1.06]],ease,i)+');filter:brightness('+at([[0,1],[14,1.3]],ease,i)+')')].join('\n')}))}
// the same moments for all: every loop's start is moved to a whole step of the page's clock (at most 17 ms); not the win screen's
const inStep=()=>{for(const a of document.getAnimations())if(a.startTime!=null&&!a.effect.target.closest('#cel')&&a.effect.getTiming().iterations===Infinity){const t=Math.round(a.startTime/STEP)*STEP;if(Math.abs(t-a.startTime)>.01)a.startTime=t}};
let stepT=0;const stepSoon=()=>{if(!stepT)stepT=requestAnimationFrame(()=>{stepT=0;inStep()})};
document.addEventListener('animationstart',stepSoon);
// START's glow (css #spinHalo) is its own layer right after START, kept on START's spot whenever the layout may have moved it
const halo=document.createElement('i');halo.id='spinHalo';halo.setAttribute('aria-hidden','true');$('spin').after(halo);
// START's brightening (css #spinLit): a brighter copy of the button over it, label and all, that only fades
const lit=document.createElement('i'),litBtn=document.createElement('i');lit.id='spinLit';lit.setAttribute('aria-hidden','true');litBtn.className='start';lit.append(litBtn);halo.after(lit);
function placeHalo(){const s=$('spin'),p=s.offsetParent;if(!p)return;
  // offsetLeft and offsetTop are rounded; the brighter copy's label must lie exactly on START's (while START is pressed it is moved: rounded will do)
  const a=s.getBoundingClientRect(),b=p.getBoundingClientRect(),k=b.width/p.offsetWidth,exact=(n,o)=>Math.abs(n-o)<=.51?+n.toFixed(3):o;
  const v=[exact((a.left-b.left)/k-p.clientLeft,s.offsetLeft),exact((a.top-b.top)/k-p.clientTop,s.offsetTop),s.offsetWidth,s.offsetHeight].map(n=>n+'px');
  for(const st of [halo.style,lit.style]){
  if(st.left!==v[0])st.left=v[0];if(st.top!==v[1])st.top=v[1];if(st.width!==v[2])st.width=v[2];if(st.height!==v[3])st.height=v[3]}}
addEventListener('resize',fit);
new ResizeObserver(()=>machine.classList.contains('narrow')&&fit()).observe(document.getElementById('disp'));
new ResizeObserver(fit).observe(document.documentElement);

// marquee lights around the topper
{
  const L=$('lights'),pts=[],n=44;
  for(let i=0;i<n;i++){
    const t=i/n;let x,y;
    if(t<.35){x=t/.35*100;y=0}else if(t<.5){x=100;y=(t-.35)/.15*100}else if(t<.85){x=100-(t-.5)/.35*100;y=100}else{x=0;y=100-(t-.85)/.15*100}
    pts.push(`<i style="left:${x}%;top:${y}%"></i>`);
  }
  L.innerHTML=pts.join('');
}

// ---------- sprites ----------
const SV=b=>`<svg viewBox="0 0 100 100" aria-hidden="true">${b}</svg>`;
const ART={
C:SV('<path d="M34 66C38 40 52 22 70 14M66 68C66 46 68 30 70 14" stroke="#2f7d12" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M70 14c10-6 22-2 24 6-10 6-20 4-24-6z" fill="#3fb31a"/><circle cx="32" cy="70" r="19" fill="url(#gR)"/><circle cx="66" cy="72" r="19" fill="url(#gR)"/><circle cx="25" cy="63" r="5" fill="#fff8"/><circle cx="59" cy="65" r="5" fill="#fff8"/>'),
L:SV('<ellipse cx="50" cy="54" rx="40" ry="29" fill="url(#gY)"/><ellipse cx="9" cy="54" rx="6" ry="5" fill="#e6c000"/><ellipse cx="91" cy="54" rx="6" ry="5" fill="#e6c000"/><ellipse cx="38" cy="42" rx="12" ry="5" fill="#fff9"/>'),
O:SV('<circle cx="50" cy="56" r="36" fill="url(#gO)"/><path d="M50 22c6-12 20-14 28-8-6 10-18 12-28 8z" fill="#3fb31a"/><circle cx="50" cy="22" r="3" fill="#5b3"/><ellipse cx="38" cy="42" rx="10" ry="6" fill="#fff7"/>'),
P:SV('<ellipse cx="50" cy="56" rx="32" ry="37" fill="url(#gP)" transform="rotate(-12 50 56)"/><path d="M54 22c-4 20-2 46 6 70" stroke="#2a033d" stroke-width="2" fill="none" opacity=".5"/><path d="M52 20c2-8 8-12 14-12" stroke="#5a3a10" stroke-width="4" fill="none"/><ellipse cx="38" cy="40" rx="8" ry="12" fill="#fff5"/>'),
G:SV('<path d="M50 8v12" stroke="#5a3a10" stroke-width="5"/><path d="M52 14c10-8 26-6 30 2-12 6-24 4-30-2z" fill="#3fb31a"/>'+[[38,30],[62,30],[26,48],[50,48],[74,48],[38,66],[62,66],[50,84]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="13" fill="url(#gG)"/><circle cx="${x-4}" cy="${y-4}" r="3" fill="#fff8"/>`).join('')),
M:SV('<path d="M6 40a44 44 0 0 0 88 0z" fill="#1d7a10"/><path d="M12 40a38 38 0 0 0 76 0z" fill="#e9ffd0"/><path d="M16 40a34 34 0 0 0 68 0z" fill="#ff3348"/>'+[[30,50],[44,56],[58,56],[72,50],[40,68],[60,68],[50,46]].map(([x,y])=>`<ellipse cx="${x}" cy="${y}" rx="2.5" ry="4" fill="#200"/>`).join('')),
S:SV('<text x="50" y="86" text-anchor="middle" font-family="Bungee,sans-serif" font-size="92" fill="url(#gR)" stroke="#fff" stroke-width="4" paint-order="stroke">7</text>'),
W:SV('<polygon points="50,4 62,36 96,38 69,58 79,92 50,72 21,92 31,58 4,38 38,36" fill="url(#gGold)" stroke="#fff" stroke-width="3"/><text x="50" y="62" text-anchor="middle" font-family="Bungee,sans-serif" font-size="19" fill="#a00" stroke="#fff" stroke-width="3" paint-order="stroke">WILD</text>'),
D:SV('<circle cx="50" cy="50" r="42" fill="url(#gGold)" stroke="#fff" stroke-width="3"/><circle cx="50" cy="50" r="32" fill="none" stroke="#b85d00" stroke-width="3"/><text x="50" y="68" text-anchor="middle" font-family="Bungee,sans-serif" font-size="50" fill="#1e8a24" stroke="#fff" stroke-width="3" paint-order="stroke">$</text>'),
};
const bellSvg=jp=>SV(`<path d="M50 8c5 0 7 3 7 7 16 4 24 18 24 36 0 14 4 22 14 28v6H5v-6c10-6 14-14 14-28 0-18 8-32 24-36 0-4 2-7 7-7z" fill="url(#${jp?'gBell'+jp:'gGold'})" stroke="#fff6" stroke-width="2"/><circle cx="50" cy="92" r="7" fill="url(#${jp?'gBell'+jp:'gGold'})"/><ellipse cx="36" cy="40" rx="6" ry="14" fill="#fff6"/>`);

// ---------- state ----------
setThTab('look');
let S={credit:5000,betIdx:4,extra:{MAJOR:0,GRAND:0},mute:false,stats:newStats()};
let owed=0,phase='idle',auto=false,grid=null,lineTimer=null,gstep=0,ghist=[];
// pend: the rest of this spin's win, settled the moment the bet is taken and paid into owed as the reels show it;
// pendReset: the Major/Grand meters this spin's Bell Rush wins. Both are saved, so closing the page mid-spin,
// mid-Bell Rush or during a celebration never loses a win (nor wins the same jackpot meter twice).
let pend=0,pendReset=[],got=0;   // got: what this spin has paid so far
const bet=()=>BETS[S.betIdx];
const saved=()=>{const extra={...S.extra};for(const k of pendReset)extra[k]=0;return {...S,extra,credit:S.credit+owed+pend,stats:{...S.stats,won:S.stats.won+pend,best:Math.max(S.stats.best,got+pend)}}};
const save=()=>{try{localStorage.setItem('chimeRush40',JSON.stringify(saved()))}catch{}};

// ---------- personal themes (saved per browser) ----------
const VIS={
  ruby:{name:'Ruby neon',v:{neon:'#ff2d55',side:'#19e3c1',top1:'#8a1238',top2:'#3a0716',top3:'#1c040c',cab1:'#3a0d1c',cab2:'#1a0510',cab3:'#12040b',disp1:'#6a1236',disp2:'#1a0410',reel1:'#7a1a30',reel2:'#3a0814',dot1:'#7a1530',dot2:'#1d3a8a',sky:'#14040d',wall:'#2a0a1a',floor:'#3a0c1e',floor2:'#1a0610'}},
  midnight:{name:'Midnight',v:{neon:'#5a7bff',side:'#ff4fd8',top1:'#1d2a8a',top2:'#0b1240',top3:'#05081c',cab1:'#121a4a',cab2:'#080d2a',cab3:'#050818',disp1:'#22307a',disp2:'#070b24',reel1:'#1c2a6e',reel2:'#0a1036',dot1:'#3a2a8a',dot2:'#0a6a7a',sky:'#05061a',wall:'#0a0c2a',floor:'#141850',floor2:'#0a0c24'}},
  emerald:{name:'Emerald',v:{neon:'#2ee07a',side:'#ffd24a',top1:'#0e6a3a',top2:'#05361c',top3:'#021a0d',cab1:'#0c3a22',cab2:'#062012',cab3:'#03140b',disp1:'#12623a',disp2:'#04200f',reel1:'#146a3e',reel2:'#063018',dot1:'#0e5a30',dot2:'#7a5a10',sky:'#020d06',wall:'#062012',floor:'#0c3a22',floor2:'#03140b'}},
  noir:{name:'Black & gold',v:{neon:'#ffc83a',side:'#fff4d0',top1:'#3a3326',top2:'#17130c',top3:'#0a0806',cab1:'#26221a',cab2:'#14110c',cab3:'#0b0907',disp1:'#3a321e',disp2:'#0e0b06',reel1:'#3a3122',reel2:'#15110a',dot1:'#5a4410',dot2:'#2a2a2a',sky:'#080604',wall:'#121008',floor:'#1e1a10',floor2:'#0d0b07'}},
  candy:{name:'Candy',v:{neon:'#ff5ecf',side:'#4ff0ff',top1:'#8a1e7a',top2:'#401040',top3:'#1e0620',cab1:'#4a1450',cab2:'#26082a',cab3:'#16041a',disp1:'#7a1e7a',disp2:'#220626',reel1:'#8a2a86',reel2:'#3a0c3c',dot1:'#b02a8a',dot2:'#1e8aa0',sky:'#16041a',wall:'#2a0a2e',floor:'#4a1050',floor2:'#200628'}},
};
const SND={
  arcade:{name:'Casino',d:'Warm chimes with a little echo',map:{},vol:1,pitch:1,decay:1,verb:.28,cut:7500,noise:1},
  classic:{name:'Classic chimes',d:'Bigger hall, bell-heavy',map:{sawtooth:'triangle'},vol:1,pitch:.9,decay:1.4,verb:.45,cut:6000,noise:.6},
  retro:{name:'Retro 8-bit',d:'Chiptune beeps',map:{sine:'square',triangle:'square',sawtooth:'square'},vol:.45,pitch:1,decay:.7,verb:.05,cut:9000,noise:0,chip:true},
  soft:{name:'Soft & quiet',d:'Mellow, low volume',map:{sawtooth:'sine',triangle:'sine',square:'sine'},vol:.55,pitch:1,decay:1.2,verb:.35,cut:4000,noise:.4},
};
let P={vis:'ruby',snd:'arcade',vol:80};
try{P={...P,...JSON.parse(localStorage.getItem('chimeRush40prefs')||'{}')}}catch{}
if(!VIS[P.vis])P.vis='ruby';if(!SND[P.snd])P.snd='arcade';
const savePrefs=()=>{try{localStorage.setItem('chimeRush40prefs',JSON.stringify(P))}catch{}};
function applyVis(){const v=VIS[P.vis].v,st=document.documentElement.style;for(const k in v)st.setProperty('--'+k,v[k]);barNow()}
// the phone's status bar: the colour at the very top of the page (the cabinet's), or black while a big win dims the screen
function statusBar(c){document.querySelector('meta[name=theme-color]')?.setAttribute('content',c);document.documentElement.style.setProperty('--bar',c)}
// a layer over the whole page: the status bar takes the colour at the layer's top while it is open
// (popups dim the page with #000 at 80%: the cabinet colour darkened by the same amount; the big-win screen: black)
const dim=(hex,a)=>{const n=parseInt(hex.slice(1,7),16);return '#'+[16,8,0].map(k=>Math.round(((n>>k)&255)*(1-a)).toString(16).padStart(2,'0')).join('')};
// on an upright phone the Menu covers the whole screen, so the status bar takes the Menu's own top colour
const fullMenu=matchMedia('(max-width:600px) and (orientation:portrait)');
function barNow(){const c=VIS[P.vis].v.cab1,cel=document.getElementById('cel'),th=document.getElementById('th');
  document.documentElement.classList.toggle('menuopen',th.classList.contains('show'));
  setTimeout(stepSoon,60);   // after the Menu everything moves on from where it stood, not at the shared moments
  document.documentElement.classList.toggle('menufull',th.classList.contains('show')&&fullMenu.matches);
  statusBar(cel&&cel.classList.contains('show')?'#000000':th.classList.contains('show')&&fullMenu.matches?'#1d0610':document.querySelector('.ov.show')?dim(c,.8):c)}
fullMenu.addEventListener('change',barNow);
// Back goes one step back: it does what the player could do to what is on top. False = nothing is open, so back may leave.
// The Android app asks this directly; in a browser one extra history entry stands for "something is open".
const onTop=()=>document.querySelector('#cel.show')||document.querySelector('.ov.show')||document.getElementById('gbox');
function backStep(){const o=onTop();if(!o)return false;
  if(o.id==='cel')dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape'}));   // like a tap: speeds the count up, closes once the amount has been shown
  else if(o.id==='gbox'){if(owed>0)endGamble()}   // takes the win, like Collect; a lost card goes away by itself
  else o.classList.remove('show');
  return true}
window.backStep=backStep;
let stepping=false;   // our own history.back() is on its way: it must not close what opened meanwhile
function backNow(){const open=!!onTop(),there=!!(history.state&&history.state.step);if(stepping)return;
  if(open&&!there)history.pushState({step:1},'');else if(!open&&there){stepping=true;history.back()}}
addEventListener('popstate',()=>{if(stepping)stepping=false;else backStep();backNow()});
document.querySelectorAll('.ov').forEach(o=>new MutationObserver(()=>{barNow();backNow()}).observe(o,{attributes:true,attributeFilter:['class']}));
applyVis();

// ---------- sound: synthesised live through a warm filter and a small reverb; audio unlocks on first touch so nothing lags ----------
let ac=null,bus=null,lp=null,wet=null,noiseBuf=null;
const hall=(r,sec,decay)=>[0,1].map(()=>{const n=Math.floor(r*sec),d=new Float32Array(n);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,decay);return d});
const hiss=r=>{const d=new Float32Array(r);for(let i=0;i<r;i++)d[i]=Math.random()*2-1;return d};
// made ahead while the page is idle, for the usual 48,000 samples a second; another rate makes its own on the first tap
let ahead=null;
setTimeout(()=>(window.requestIdleCallback||setTimeout)(()=>{if(!ac)ahead={r:48000,hall:hall(48000,1.8,2.6),hiss:hiss(48000)}}),1200);
function impulse(sec,decay){
  const r=ac.sampleRate,l=ahead&&ahead.r===r?ahead.hall:hall(r,sec,decay),b=ac.createBuffer(2,l[0].length,r);
  l.forEach((d,ch)=>b.copyToChannel(d,ch));return b;
}
function applySnd(){
  if(!ac)return;const T=SND[P.snd];
  lp.frequency.setTargetAtTime(T.cut,ac.currentTime,.02);
  wet.gain.setTargetAtTime(T.verb,ac.currentTime,.02);
  bus.gain.setTargetAtTime(1.3*T.vol*P.vol/80,ac.currentTime,.02);
}
// quiet as soon as the game is out of sight: another tab, another app, the screen off
document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });

function unlock(){
  try{
    if(!ac){
      ac=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
      const comp=ac.createDynamicsCompressor();comp.threshold.value=-16;comp.knee.value=12;comp.ratio.value=3;comp.attack.value=.003;comp.release.value=.2;
      bus=ac.createGain();lp=ac.createBiquadFilter();lp.type='lowpass';lp.Q.value=.4;
      const dry=ac.createGain(),conv=ac.createConvolver();wet=ac.createGain();conv.buffer=impulse(1.8,2.6);
      bus.connect(lp);lp.connect(dry).connect(comp);lp.connect(conv).connect(wet).connect(comp);comp.connect(ac.destination);
      noiseBuf=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);noiseBuf.copyToChannel(ahead&&ahead.r===ac.sampleRate?ahead.hiss:hiss(ac.sampleRate),0);ahead=null;
      applySnd();loadClips();loadJingles();
      const b=ac.createBufferSource();b.buffer=ac.createBuffer(1,1,22050);b.connect(ac.destination);b.start(0); // wakes iOS output
    }
    if(ac.state!=='running')ac.resume();
  }catch{}
}
addEventListener('pointerdown',unlock,true);addEventListener('keydown',unlock,true);
const live=()=>ac&&ac.state==='running'&&!S.mute;
function env(g,t0,v,a,d){a=Math.max(a,.008);d=Math.max(d,a+.04);g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(v,t0+a);g.gain.exponentialRampToValueAtTime(.0001,t0+d)}
// plain voice
function tone(f,{type='sine',t=0,d=.3,v=.2,a=.008,f2=0,det=0}={}){
  if(!live())return;const T=SND[P.snd];
  type=T.map[type]||type;f*=T.pitch;if(f2)f2*=T.pitch;d*=T.decay;
  const t0=ac.currentTime+t,o=ac.createOscillator(),g=ac.createGain();
  o.type=type;o.detune.value=det;o.frequency.setValueAtTime(f,t0);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t0+d*.8);
  env(g,t0,v,a,d);o.connect(g).connect(bus);o.start(t0);o.stop(t0+d+.05);
}
// FM bell: a sine carrier bent by a decaying modulator gives a glassy chime
function chime(f,{t=0,d=1.5,v=.15,ratio=3.5,idx=2}={}){
  if(!live())return;const T=SND[P.snd];
  if(T.chip){tone(f,{type:'square',t,d:.22,v:v*.6,a:.002});tone(f*2,{type:'square',t:t+.06,d:.16,v:v*.35,a:.002});return}
  f*=T.pitch;d*=T.decay;
  const t0=ac.currentTime+t,c=ac.createOscillator(),m=ac.createOscillator(),mg=ac.createGain(),g=ac.createGain();
  c.frequency.value=f;m.frequency.value=f*ratio;
  mg.gain.setValueAtTime(f*idx,t0);mg.gain.exponentialRampToValueAtTime(f*.05,t0+d*.6);
  m.connect(mg).connect(c.frequency);env(g,t0,v,.003,d);c.connect(g).connect(bus);
  c.start(t0);m.start(t0);c.stop(t0+d+.05);m.stop(t0+d+.05);
}
// soft brass: sawtooth through an opening filter
function brass(f,{t=0,d=.5,v=.08}={}){
  if(!live())return;const T=SND[P.snd];
  const type=T.map.sawtooth||'sawtooth';f*=T.pitch;d*=T.decay;
  const t0=ac.currentTime+t,fl=ac.createBiquadFilter(),g=ac.createGain();fl.type='lowpass';fl.Q.value=2;
  fl.frequency.setValueAtTime(300,t0);fl.frequency.linearRampToValueAtTime(2600,t0+.07);fl.frequency.exponentialRampToValueAtTime(900,t0+d);
  env(g,t0,v,.03,d);fl.connect(g).connect(bus);
  for(const det of [-7,7]){const o=ac.createOscillator();o.type=type;o.frequency.value=f;o.detune.value=det;o.connect(fl);o.start(t0);o.stop(t0+d+.05)}
}
function noise({t=0,d=.1,v=.2,freq=2000,q=1,type='bandpass',f2=0}={}){
  if(!live())return;const T=SND[P.snd];if(!T.noise)return;v*=T.noise;
  const t0=ac.currentTime+t,s=ac.createBufferSource(),fl=ac.createBiquadFilter(),g=ac.createGain();
  s.buffer=noiseBuf;fl.type=type;fl.frequency.setValueAtTime(freq,t0);if(f2)fl.frequency.exponentialRampToValueAtTime(f2,t0+d);fl.Q.value=q;
  env(g,t0,v,.03,d);s.connect(fl).connect(g).connect(bus);s.start(t0,Math.random()*.5);s.stop(t0+d+.05);
}
// low whirr while the reels turn; returns a stop function
function hum(){
  if(!live())return ()=>{};const T=SND[P.snd];
  if(!T.noise)return ()=>{};
  const t0=ac.currentTime,s=ac.createBufferSource(),fl=ac.createBiquadFilter(),g=ac.createGain();
  s.buffer=noiseBuf;s.loop=true;fl.type='lowpass';fl.frequency.value=380;fl.Q.value=.7;
  g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(.12*T.noise,t0+.15);
  s.connect(fl).connect(g).connect(bus);s.start(t0);
  return ()=>{try{const t=ac.currentTime;g.gain.cancelScheduledValues(t);g.gain.setValueAtTime(g.gain.value,t);g.gain.linearRampToValueAtTime(0,t+.18);s.stop(t+.2)}catch{}};
}
// recorded clips (Kenney Casino Audio, CC0) — the synth stands in if a clip can't load or decode
const SAMPLES={collect:['chips-handle-1'],card:['card-place-1','card-place-2'],fan:['card-fan-1']};
// win and bonus jingles (Kenney Music Jingles, CC0): one instrument per sound theme
const JSET=(f,m)=>({win:[f+m[0],f+m[1]],big:[f+m[2]],bonus:[f+m[3]],lose:[f+m[4]]});
const JINGLES={arcade:JSET('STEEL',['08','10','02','13','01']),classic:JSET('SAX',['08','10','02','13','01']),soft:JSET('PIZZI',['08','10','02','13','01']),retro:JSET('NES',['09','03','08','16','10'])};
const clips={};let clipsLoading=false;const jLoaded={};
function loadJingles(){
  if(!ac||jLoaded[P.snd])return;jLoaded[P.snd]=1;
  for(const n of new Set(Object.values(JINGLES[P.snd]).flat()))
    fetch('sounds/jingles_'+n+'.ogg').then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>new Promise((ok,no)=>ac.decodeAudioData(b,ok,no))).then(d=>{clips['j'+n]=d}).catch(()=>{});
}
function jingle(kind,v=.8){
  if(!live())return false;const l=JINGLES[P.snd][kind],b=clips['j'+l[Math.random()*l.length|0]];if(!b)return false;
  const t0=ac.currentTime,src=ac.createBufferSource(),g=ac.createGain();src.buffer=b;g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(v,t0+.01);src.connect(g).connect(bus);src.start(t0);return true;
}
function loadClips(){
  if(clipsLoading||!ac)return;clipsLoading=true;
  for(const n of new Set(Object.values(SAMPLES).flat()))
    fetch('sounds/'+n+'.ogg').then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>new Promise((ok,no)=>ac.decodeAudioData(b,ok,no))).then(d=>{clips[n]=d}).catch(()=>{});
}
function play(kind,{t=0,v=1,rate=1}={}){
  if(!live()||SND[P.snd].chip)return false;
  const l=SAMPLES[kind],b=clips[l[Math.random()*l.length|0]];if(!b)return false;
  const t0=ac.currentTime+t,src=ac.createBufferSource(),g=ac.createGain();
  src.buffer=b;src.playbackRate.value=rate;g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(v,t0+.01);src.connect(g).connect(bus);src.start(t0);return true;
}
const C=[261.63,293.66,329.63,392,440,523.25,587.33,659.25,783.99,880,1046.5,1174.7,1318.5,1568,1760,2093];
const SFX={
  click(){},
  start(){noise({d:.4,v:.08,freq:250,f2:900,type:'lowpass',q:.5})},
  tick(){},
  stop(){tone(92,{d:.24,v:.26,f2:58,a:.01})},
  bell(t=0,f=1046.5){chime(f,{t,v:.11,idx:1.4})},
  coin(){chime(1568*(1+Math.random()*.25),{d:.6,v:.03,ratio:2,idx:.5})},
  collect(){play('collect',{v:.45})||SFX.coin()},
  fan(){play('fan',{v:.8})},
  win(big){
    if(jingle(big?'big':'win'))return;
    const n=big?[5,7,8,10,12,13,15]:[5,7,8,10];
    n.forEach((k,i)=>chime(C[k],{t:i*.09,d:1.1,v:.1,ratio:2,idx:1.2}));
    const at=n.length*.09;[0,2,3].forEach(k=>tone(C[k]*2,{type:'triangle',t:at,d:big?1.8:1.1,v:.045,a:.06,det:k*3}));
  },
  fanfare(){
    if(jingle('bonus',.9)){[0,.15,.3].forEach((t,i)=>chime(C[10+i],{t:1+t,v:.08}));return}
    [[392,493.9,587.3],[440,554.4,659.3],[523.25,659.25,783.99]].forEach((ch,i)=>ch.forEach(f=>brass(f,{t:i*.2,d:i===2?.9:.3,v:.05})));
    [0,.12,.24,.36].forEach((t,i)=>chime(C[10+i],{t:.7+t,v:.1}));
  },
  lose(){if(jingle('lose',.7))return;[392,329.6,261.6].forEach((f,i)=>tone(f,{t:i*.16,d:.3,v:.12,a:.01}))},
  jackpot(){for(let i=0;i<10;i++)chime(C[8+(i%6)],{t:i*.09,v:.1,d:1.2});SFX.win(true)},
  respin(){tone(440,{type:'triangle',d:.16,v:.08,f2:660})},
  card(){play('card',{v:.9})||noise({d:.09,v:.18,freq:2500,q:.6,f2:6000})},
  hum,
};

// ---------- render ----------
const reelsEl=$('reels');
reelsEl.innerHTML=[0,1,2,3,4].map(c=>`<div class="reel"><div class="strip" id="s${c}"></div></div>`).join('');
const strips=[0,1,2,3,4].map(c=>$('s'+c));

function cellHTML(x){
  if(x.s==='X')return `<div class="cell X">${x.under?ART[x.under]:''}</div>`;
  if(x.s==='B')return `<div class="cell B">${sym('B'+(x.jp||''))}<span class="v">${x.jp?x.jp:fmt(x.v*bet())}</span></div>`;
  return `<div class="cell">${sym(x.s)}</div>`;
}
const drawGrid=g=>strips.forEach((s,c)=>{s.style.transition='none';s.style.transform='none';s.innerHTML=g[c].map(cellHTML).join('')});
const cellEl=(c,r)=>strips[c].children[r];
// ----- ready-made pictures of the symbols: drawn once for this screen, so a turning reel copies pictures instead of drawing shapes -----
let picsOn=false,picKey='',picT=0;
const sym=k=>picsOn?'<i class="pic pic-'+k+'"></i>':k[0]==='B'?bellSvg(k.slice(1)):ART[k];
const picStyle=document.head.appendChild(document.createElement('style'));
const picsSoon=()=>{clearTimeout(picT);picT=setTimeout(makePics,400)};
async function makePics(){
  const cell=strips[0].children[0];
  if(!cell||!('filter' in CanvasRenderingContext2D.prototype)||!document.fonts?.check('92px Bungee','7WILD$'))return;
  if(phase!=='idle')return picsSoon();
  // room for the shadow and the blur: 6 px around and 9 below
  const M=6,cs=getComputedStyle(cell),k=machine.getBoundingClientRect().width/machine.offsetWidth*(devicePixelRatio||1),w=parseFloat(cs.width)*.84,h=parseFloat(cs.height)*.84;
  const key=[w,h,k].map(x=>x.toFixed(2)).join();if(!(w>0&&h>0)||key===picKey)return;picKey=key;
  const W=Math.round((w+2*M)*k),H=Math.round((h+M+9)*k),s=Math.min(w,h)/100;
  const board=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return [c,c.getContext('2d')]};
  // the symbol's own 100 x 100 space, centred in its box
  const place=x=>{x.setTransform(k,0,0,k,0,0);x.translate(M+(w-100*s)/2,M+(h-100*s)/2);x.scale(s,s)};
  const rest=()=>new Promise(r=>window.requestIdleCallback?requestIdleCallback(r,{timeout:100}):setTimeout(r,30));
  const rules=[];
  try{for(const name of [...Object.keys(ART),'B',...JPS.map(j=>'B'+j)]){
    await rest();if(picKey!==key)throw 0;   // the screen changed meanwhile: a newer run is on its way
    // the letters are read from a live copy, then drawn with the page's own font (an SVG used as an image can't use it)
    const live=document.createElement('div');live.style.cssText='position:absolute;width:100px;height:100px;visibility:hidden';live.innerHTML=name[0]==='B'?bellSvg(name.slice(1)):ART[name];machine.append(live);
    const svg=live.firstChild,texts=[...svg.querySelectorAll('text')].map(t=>{const b=t.getBBox(),a=n=>t.getAttribute(n);
      return {b,str:t.textContent,x:+a('x'),y:+a('y'),font:getComputedStyle(t).fontWeight+' '+a('font-size')+'px '+a('font-family'),fill:a('fill'),stroke:a('stroke'),sw:+a('stroke-width')}});
    svg.querySelectorAll('text').forEach(t=>t.remove());const inner=svg.innerHTML;live.remove();
    const defs=[...new Set([...inner.matchAll(/url\(#(\w+)\)/g)].map(m=>m[1]))].map(id=>$(id).outerHTML).join('');
    const img=new Image(),px=Math.ceil(140*s*k);
    img.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 140 140" width="'+px+'" height="'+px+'"><defs>'+defs+'</defs>'+inner+'</svg>');
    await img.decode();
    const [base,x]=board();x.save();x.beginPath();x.rect(M*k,M*k,w*k,h*k);x.clip();place(x);x.drawImage(img,-20,-20,140,140);   // an SVG never paints outside its box
    for(const t of texts){
      const set=c=>{c.font=t.font;c.textAlign='center';c.miterLimit=4};
      set(x);if(t.stroke){x.strokeStyle=t.stroke;x.lineWidth=t.sw;x.strokeText(t.str,t.x,t.y)}
      const g=/url\(#(\w+)\)/.exec(t.fill);
      if(!g){x.fillStyle=t.fill;x.fillText(t.str,t.x,t.y);continue}
      // letters filled with one of the round gradients, which stretches over the letters' own box
      const [lc,l]=board();place(l);set(l);l.fillText(t.str,t.x,t.y);l.globalCompositeOperation='source-in';
      l.translate(t.b.x,t.b.y);l.scale(t.b.width,t.b.height);const e=$(g[1]),cx=+e.getAttribute('cx'),cy=+e.getAttribute('cy'),f=l.createRadialGradient(cx,cy,0,cx,cy,.5);
      for(const o of e.children)f.addColorStop(+o.getAttribute('offset'),o.getAttribute('stop-color'));
      l.fillStyle=f;l.fillRect(-9,-9,19,19);x.save();x.setTransform(1,0,0,1,0,0);x.drawImage(lc,0,0);x.restore();
    }
    x.restore();
    for(const [sel,filter] of [['.pic-'+name+'::before','drop-shadow(0 '+3*k+'px '+2*k+'px #0009)'],['.strip.blur .pic-'+name+'::before','blur('+1.6*k+'px)']]){
      const [c,y]=board();y.filter=filter;y.drawImage(base,0,0);
      const url=c.toDataURL();   // not toBlob: that waits for spare time, and all 28 took over 10 s
      const ready=new Image();ready.src=url;await ready.decode();rules.push(sel+'{background-image:url('+url+')}');
    }
  }}catch(e){if(e!==0)console.warn('symbol pictures',e);return}
  if(picKey!==key)return;
  picStyle.textContent=rules.join('\n');picsOn=true;
}
addEventListener('resize',picsSoon);document.fonts?.ready.then(picsSoon);document.fonts?.addEventListener?.('loadingdone',picsSoon);

const cap=k=>k[0]+k.slice(1).toLowerCase();
// amounts shrink to fit their space (long credit, big jackpots) instead of running into each other
// ----- amounts -----
// Each amount keeps its exact value in data-v. On phones the row is symmetric: Credit | bet pill | Win,
// Credit and Win in mirrored equal columns at one shared size. Numbers are always shown in full; above 10,000 the
// cents may be dropped (rounded down, never showing more than you have) and tapping Credit shows the exact figure.
// If a number still doesn't fit, the font shrinks. Elsewhere amounts show in full and only shrink if they overflow.
function setAmt(id,v){const e=$(id);e.dataset.v=v;e.textContent=fmt(v)}
const floorTo=(v,d)=>Math.floor(v*10**d+1e-9)/10**d;
// text width in layout pixels (the game is scaled to the screen, and ranges report on-screen pixels)
const textW=el=>{const r=document.createRange();r.selectNodeContents(el);const k=el.getBoundingClientRect().width;return k?r.getBoundingClientRect().width*el.offsetWidth/k:0};
// The phone's text size setting: the system multiplies every font size by it, also one set here, and reports the multiplied one back.
// So a measured size is divided by it (textK) before it is set. Text in places with no room to grow stays at its normal size (--tc in the styles).
let textK=1;
function readTextSize(){const e=document.createElement('i');e.style.cssText='position:absolute;visibility:hidden';e.style.fontSize='100px';document.body.append(e);textK=parseFloat(getComputedStyle(e).fontSize)/100||1;e.remove();
  document.documentElement.style.setProperty('--tc',Math.min(1,1/textK).toFixed(4))}
const setFont=(e,px)=>e.style.fontSize=(px/textK).toFixed(1)+'px';
function shrinkToFit(el,fill){el.style.fontSize='';const w=el.clientWidth;if(!w)return;const tw=textW(el);
  if(tw>w*fill+.5){const f=parseFloat(getComputedStyle(el).fontSize);setFont(el,Math.max(9,f*w*fill/tw))}
  // the estimate can be a pixel or two off from what the browser draws (other fonts, other systems): check the real width
  for(let i=0;i<8&&el.scrollWidth>el.clientWidth;i++){const f=parseFloat(getComputedStyle(el).fontSize);if(f<=9)break;setFont(el,Math.max(9,f*.97))}}
const PHONE={credit:{fill:.94,min:11},win:{fill:.94,min:11}};
function fitAmt(el,cfg){const v=+el.dataset.v||0;el.style.fontSize='';const w=el.clientWidth;if(!w)return;
  const opts=[fmt(v)]; // always the exact amount with cents; the font shrinks if it doesn't fit
  for(const o of opts){el.textContent=o;if(textW(el)<=w*cfg.fill){done();return}}
  // even the short form is too wide: shrink it, but not below the minimum size
  const f=parseFloat(getComputedStyle(el).fontSize),tw=textW(el);setFont(el,Math.max(cfg.min,f*w*cfg.fill/tw));done();
  function done(){const ab=el.textContent!==fmt(v);el.classList.toggle('abbr',ab);el.closest('.m')?.setAttribute('title',ab?'Exact: '+fmt(v):'')}}
function fitNums(){
  const narrow=machine.classList.contains('narrow');
  for(const id of ['credit','win']){const e=$(id);if(narrow)fitAmt(e,PHONE[id]);else{e.textContent=fmt(+e.dataset.v||0);e.classList.remove('abbr');shrinkToFit(e,1)}}
  // symmetric row: Credit and Win share the smaller of their two sizes
  if(narrow){const c=$('credit'),w=$('win'),m=Math.min(parseFloat(getComputedStyle(c).fontSize),parseFloat(getComputedStyle(w).fontSize));setFont(c,m);setFont(w,m)}
  const b=$('bet'),bv=+b.dataset.v||0;b.textContent=narrow&&Number.isInteger(bv)?bv.toLocaleString('en-US'):fmt(bv);shrinkToFit(b,1);
  shrinkToFit($('bet2'),1);document.querySelectorAll('.jp span:last-child').forEach(e=>shrinkToFit(e,1));placeHalo();
}
// the Win amount while it counts: all digits are equally wide, so its size can only change when it gets longer
function countWin(v){const e=$('win'),t=fmt(v);if(t.length===e.textContent.length){e.dataset.v=v;e.textContent=t}else{setAmt('win',v);fitNums()}}
addEventListener('resize',()=>requestAnimationFrame(()=>{readTextSize();fitNums()}));
function renderJps(n){
  $('jps').innerHTML=JPS.map(k=>{const need=Engine.NEED[k],got=n?Math.min(n[k],need):0;
    return `<div class="jp ${k}${n&&got>=need?' done':''}" id="jp${k}"><span class="jb">${bellSvg(k)}<em>${n?got+'/'+need:need+'&times;'}</em></span><b>${cap(k)}</b><span>${fmt(Engine.jpValue(k,bet(),S.extra))}</span></div>`}).join('');
}
function renderBar(win){
  setAmt('credit',S.credit);setAmt('bet',bet());$('bet2').textContent=fmt(bet());
  setAmt('win',win??owed);fitNums();
  $('winBox').classList.toggle('has',lastWin.length>0);
  const st=S.stats;
  $('stats').textContent=st.spins?`${st.spins.toLocaleString('en-US')} ${st.spins===1?'spin':'spins'} \u00b7 returned ${(st.won/st.bet*100).toFixed(1)}% of ${fmt(st.bet)} bet since the last reset`:'';
  const busy=phase!=='idle';
  $('betDn').disabled=$('betUp').disabled=$('max').disabled=busy;
  renderSwitches();if(thTab==='game'&&thEl.classList.contains('show'))renderGame();
  $('gam').disabled=!(phase==='idle'&&owed>0&&!auto);
  const sp=$('spin'),col=!stage&&(phase==='gamble'||(owed>0&&phase==='idle'&&!auto));
  const [lab,hint]=stage==='reels'?['Stop','tap = quick stop']:stage?[rush?'Fast':'Skip','tap = speed up']
    :col?['Collect',phase==='gamble'?'take the win':'tap again = spin']:auto?['Auto',holding?'release = stop':'tap = stop auto']:['Start','hold = auto spin'];
  sp.textContent=lab;sp.title=hint.charAt(0).toUpperCase()+hint.slice(1);sp.setAttribute('aria-description',hint);sp.classList.toggle('collect',col);sp.classList.toggle('busy',!!stage);
  if(litBtn.textContent!==lab)litBtn.textContent=lab;litBtn.classList.toggle('collect',col);
  $('auto').classList.toggle('on',auto);$('turbo').classList.toggle('on',turbo);
  $('sndTxt').textContent=S.mute?'Muted':'Sound';$('sndWave').style.display=S.mute?'none':'';$('sndX').style.display=S.mute?'':'none';
}
const disp=(h,cls='')=>{const d=$('disp'),n=document.createElement('div');n.className='pop '+cls;n.innerHTML=h;const p=d.querySelector('.pop');if(p&&p.className===n.className&&p.innerHTML===n.innerHTML)return;p?p.replaceWith(n):d.append(n)};
// banner art behind the message (phones): glow, two swinging bells, twinkling sparkles
{const deco=document.createElement('div');deco.className='deco';deco.setAttribute('aria-hidden','true');
  deco.innerHTML='<span class="bl">'+bellSvg()+'</span><span class="br">'+bellSvg()+'</span>'+
    [[8,22],[20,70],[31,30],[44,80],[57,18],[69,64],[81,28],[92,74],[15,46],[86,50]].map(([x,y],i)=>`<b style="left:${x}%;top:${y}%;animation-delay:${(Math.round((i*.37)%2.6*30)/30).toFixed(4)}s"></b>`).join('');
  $('disp').prepend(deco)}
// idle message: "Good luck!" with a light shimmer (phones show just this line)
// every banner state is two lines: a heading (same size as the title) and one line under it
const say=(head,sub,cls='',id='')=>disp(`<div class="hd"${id?` id="${id}"`:''}>${head}</div><div class="sub">${sub}</div>`,cls);
const logo=()=>{gambleBox(null);disp('<div class="hd blogo">Chime Rush 40</div><div class="sub">Good luck!</div>','idle')};

function countUp(el,to,ms){
  return new Promise(res=>{
    if(reduce||ms<=0){if(el.id==='win'){setAmt('win',to);fitNums()}else el.textContent=fmt(to);return res()}
    const st=performance.now();let last=0;
    const f=now=>{const p=rush?1:Math.min(1,(now-st)/ms);if(el.id==='win')countWin(to*p);else el.textContent=fmt(to*p);
      if(now-last>220){SFX.coin();last=now}
      p<1?requestAnimationFrame(f):res()};
    requestAnimationFrame(f);
  });
}

function clearLines(){clearInterval(lineTimer);lineTimer=null;$('lines').innerHTML='';document.querySelectorAll('.cell.hit,.cell.dim').forEach(e=>e.classList.remove('hit','dim'))}
const COLORS=['#ffe14d','#19e3c1','#ff5ecf','#7cf25a','#ff8a2a','#5ab8ff'];
const poly=l=>`<polyline points="${Engine.LINES[l].map((r,c)=>`${c*100+50},${r*100+50}`).join(' ')}" fill="none" stroke="${COLORS[l%6]}" stroke-width="5" vector-effect="non-scaling-stroke" stroke-linejoin="round" opacity=".95"/>`;
function showWins(res){
  const list=[...res.wins.map(w=>({cells:w.cells,line:w.line,txt:`Line ${w.line+1}: ${w.n} &times; ${Engine.NAMES[w.sym]} pays ${fmt(w.pay)}`})),
    ...(res.scatter?[{cells:res.scatter.cells,txt:`${res.scatter.n} &times; scatter pays ${fmt(res.scatter.pay)}`}]:[])];
  clearInterval(lineTimer);lineTimer=null; // never leave an older cycle running
  if(!list.length)return;
  const all=()=>{document.querySelectorAll('.strip .cell').forEach(e=>{e.classList.add('dim');e.classList.remove('hit')})};
  all();
  list.forEach(w=>w.cells.forEach(([c,r])=>{const e=cellEl(c,r);e.classList.remove('dim');e.classList.add('hit')}));
  $('lines').innerHTML=list.filter(w=>w.line!=null).map(w=>poly(w.line)).join('');
  let i=-1;
  lineTimer=setInterval(()=>{if(document.hidden||document.documentElement.classList.contains('menufull'))return; // nobody can see it
    i=(i+1)%list.length;const w=list[i];all();
    w.cells.forEach(([c,r])=>{const e=cellEl(c,r);e.classList.remove('dim');e.classList.add('hit')});
    $('lines').innerHTML=w.line!=null?poly(w.line):'';
    if(phase==='idle'&&owed>0)say(fmt(owed),w.txt);
  },1500);
}

// ---------- reels ----------
function animateReels(g){
  const base=turbo||reduce?[5,6,7,8,9]:[14,18,22,26,30];
  SFX.start();
  let ticking=setInterval(()=>SFX.tick(),turbo?70:95);const stopHum=SFX.hum();
  let stopped=0;reelStops=[];
  return Promise.all(strips.map((s,c)=>new Promise(res=>{
    const N=base[c],filler=Array.from({length:N},()=>Engine.randomCell(c,Math.random));
    s.innerHTML=[...g[c],...filler,...grid[c]].map(cellHTML).join('');
    s.classList.add('blur');
    s.style.transition='none';s.style.transform=`translateY(${-(N+4)*cellH()}px)`;s.offsetHeight;
    const dur=reduce?120:(turbo?240+c*80:620+c*220);
    s.style.transition=`transform ${dur}ms cubic-bezier(.25,.1,.3,1.06)`;s.style.transform='translateY(0)';
    let done=false;
    const finish=()=>{if(done)return;done=true;
      s.classList.remove('blur');s.style.transition='none';s.style.transform='none';s.innerHTML=g[c].map(cellHTML).join('');
      SFX.stop();if(g[c].some(x=>x.s==='B'))SFX.bell(.02,1046+c*90);
      if(++stopped===5){clearInterval(ticking);stopHum()}
      res();};
    const tid=setTimeout(finish,dur);
    // quick stop: slam this reel to its result in 110 ms
    reelStops[c]=delay=>{if(done)return;clearTimeout(tid);setTimeout(()=>{if(done)return;
      s.style.transition='transform 110ms cubic-bezier(.2,.7,.3,1.15)';s.style.transform='translateY(0)';setTimeout(finish,110)},delay)};
  })));
}

let reelStops=[];
function quickStop(){reelStops.forEach((f,c)=>f&&f(c*45))}
const setStage=x=>{stage=x;renderBar()};
// ---------- game flow ----------
function collect(){if(owed>0){S.credit+=owed;owed=0;save()}}
// a win shown on screen moves from the settled rest of the spin into the win meter
function pay(w){owed+=w;S.stats.won+=w;got+=w;S.stats.best=Math.max(S.stats.best,got);pend=Math.max(0,pend-w)}
// ---------- win celebration: full-screen overlay for big wins and jackpots ----------
const cel=document.createElement('div');cel.id='cel';cel.setAttribute('role','dialog');cel.setAttribute('aria-live','assertive');
cel.innerHTML='<div class="rays"></div><canvas></canvas><div class="box"><div class="tier"></div><div class="sub"></div><div class="amt">0.00</div><div class="hint">Tap to continue</div></div>';
document.body.append(cel);new MutationObserver(backNow).observe(cel,{attributes:true,attributeFilter:['class']});
const TIERS=[[50,'Epic win','#ff5ad1'],[25,'Mega win','#5ad1ff'],[10,'Big win','#ffc83a']];
let lastFeatureJp=[];
function celebrate(amount,b,jp=[]){
  return new Promise(done=>{
    const ratio=amount/b,tier=TIERS.find(x=>ratio>=x[0]);
    const isJp=jp.length>0,name=isJp?jp.slice().sort((a,c)=>Engine.JP[c]-Engine.JP[a])[0]:null;
    const col=isJp?{GRAND:'#ff3b4a',MAJOR:'#22c24a',MINOR:'#3d73ff',MINI:'#b14cf0'}[name]:tier[2];
    cel.style.setProperty('--rc',col);
    const tEl=cel.querySelector('.tier'),sEl=cel.querySelector('.sub'),aEl=cel.querySelector('.amt');
    tEl.className='tier'+(isJp?' jp':'');tEl.textContent=isJp?cap(name)+' jackpot':tier[1];
    sEl.textContent=isJp?(jp.length>1?'+ '+jp.filter(k=>k!==name).map(cap).join(' + ')+' jackpot':'Bell Rush'):(Math.floor(ratio)+'x your bet');
    aEl.textContent=fmt(0);
    warmEnd();cel.classList.add('show');barNow();isJp?SFX.jackpot():SFX.win(true);
    // falling coins on a canvas
    const cv=cel.querySelector('canvas'),ctx=cv.getContext('2d'),dpr=Math.min(2,devicePixelRatio||1);
    const W=cv.width=innerWidth*dpr,H=cv.height=innerHeight*dpr;
    const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const area=Math.min(1,innerWidth*innerHeight/(1100*800)),N=calm?14:Math.round((isJp?120:tier[0]>=50?100:tier[0]>=25?75:50)*(.35+.65*area)),cs=Math.min(1,Math.max(.55,innerWidth/900));
    const coins=Array.from({length:N},()=>({x:Math.random()*W,y:-Math.random()*H*1.2,vx:(Math.random()-.5)*2*dpr,vy:(2+Math.random()*4)*dpr,r:(8+Math.random()*8)*cs*dpr,a:Math.random()*6.28,va:.05+Math.random()*.15}));
    // each coin's shading is made once: it is drawn in the coin's own space, so the same gradient serves every frame
    for(const c of coins){const g=ctx.createRadialGradient(-c.r*.3,-c.r*.3,c.r*.1,0,0,c.r);g.addColorStop(0,'#fff6b8');g.addColorStop(.5,'#ffc21a');g.addColorStop(1,'#a85a00');c.g=g}
    let raf=0,alive=true;
    let prevT=0;
    // moved by time: the same speed on a 60, 90 or 120 Hz screen, the one it has at 60 (a long stall counts as at most 3 frames)
    const draw=now=>{if(!alive)return;const dt=prevT&&now?Math.min(3,(now-prevT)*60/1000):1;prevT=now||0;ctx.clearRect(0,0,W,H);
      for(const c of coins){c.vy+=.12*dpr*dt;c.x+=c.vx*dt;c.y+=c.vy*dt;c.a+=c.va*dt;if(c.y-c.r>H){c.y=-c.r*2;c.vy=(2+Math.random()*3)*dpr;c.x=Math.random()*W}
        const sx=Math.abs(Math.cos(c.a))*.9+.1;ctx.save();ctx.translate(c.x,c.y);ctx.scale(sx,1);
        ctx.fillStyle=c.g;ctx.beginPath();ctx.arc(0,0,c.r,0,6.283);ctx.fill();ctx.strokeStyle='#7a3f00';ctx.lineWidth=1.5*dpr;ctx.stroke();
        ctx.beginPath();ctx.arc(0,0,c.r*.62,0,6.283);ctx.strokeStyle='#ffe58a';ctx.lineWidth=1.2*dpr;ctx.stroke();ctx.restore()}
      raf=requestAnimationFrame(draw)};
    draw();
    // count up all the way, then hold. A tap during the count speeds it up (never skips it);
    // the screen can only close once the full amount has been on screen for a moment.
    const ms=isJp?4200:Math.min(5000,1800+ratio*45),HOLD=1000;let counting=true,lastCoin=0,closeT=0,pos=0,rate=1/ms,last=performance.now(),shownAt=0;
    const step=now=>{if(!counting)return;pos=Math.min(1,pos+(now-last)*rate);last=now;aEl.textContent=fmt(amount*(1-Math.pow(1-pos,3)));
      if(now-lastCoin>240){SFX.coin();lastCoin=now}
      if(pos<1)requestAnimationFrame(step);else finish()};
    const hurry=()=>{rate=Math.max(rate,(1-pos)/700)};
    const finish=()=>{if(!counting)return;counting=false;aEl.textContent=fmt(amount);shownAt=performance.now();cel.classList.remove('pulse');void cel.offsetWidth;cel.classList.add('pulse');closeT=setTimeout(close,auto?1600:3500)};
    const close=()=>{clearTimeout(closeT);alive=false;cancelAnimationFrame(raf);cel.classList.remove('show','pulse');barNow();cel.onpointerdown=null;removeEventListener('keydown',key,true);done()};
    const tap=()=>{if(counting)hurry();else if(performance.now()-shownAt>=HOLD)close()};
    const key=e=>{if(e.code==='Space'||e.code==='Enter'||e.code==='Escape'){e.preventDefault();e.stopPropagation();tap()}};
    cel.onpointerdown=e=>{e.preventDefault();tap()};addEventListener('keydown',key,true);
    requestAnimationFrame(step);
  });
}

// the win screen's effects, drawn once ahead at 1% while the game waits: the browser prepares them then, not as the first big win opens
let warmT=0;
const warmEnd=()=>{clearTimeout(warmT);if(!cel.classList.contains('warm'))return;cel.classList.remove('warm');cel.removeAttribute('aria-hidden');cel.querySelector('.tier').textContent='';cel.querySelector('.amt').textContent=fmt(0)};
function warmWin(tries=20){
  if(phase!=='idle'||document.hidden||document.querySelector('.ov.show')){if(tries)setTimeout(warmWin,1000,tries-1);return}
  const cv=cel.querySelector('canvas'),x=cv.getContext('2d'),dpr=Math.min(2,devicePixelRatio||1);
  cel.style.setProperty('--rc','#ffc83a');cel.querySelector('.tier').textContent='Big win';cel.setAttribute('aria-hidden','true');
  cv.width=innerWidth*dpr;cv.height=innerHeight*dpr;cel.classList.add('warm');
  let n=0;const draw=()=>{if(!cel.classList.contains('warm'))return;x.clearRect(0,0,cv.width,cv.height);
    for(let i=0;i<8;i++){const r=(6+i)*dpr,g=x.createRadialGradient(-r*.3,-r*.3,r*.1,0,0,r);g.addColorStop(0,'#fff6b8');g.addColorStop(.5,'#ffc21a');g.addColorStop(1,'#a85a00');
      x.save();x.translate((i+1)*40*dpr,(60+n*3)*dpr);x.scale(.2+i*.1,1);x.fillStyle=g;x.beginPath();x.arc(0,0,r,0,6.283);x.fill();x.strokeStyle='#7a3f00';x.lineWidth=1.5*dpr;x.stroke();
      x.beginPath();x.arc(0,0,r*.62,0,6.283);x.strokeStyle='#ffe58a';x.lineWidth=1.2*dpr;x.stroke();x.restore()}
    cel.querySelector('.amt').textContent=fmt(n+++.5);requestAnimationFrame(draw)};
  draw();warmT=setTimeout(warmEnd,450);
}
document.fonts?.ready.then(()=>setTimeout(warmWin,1300));

async function spin(){
  warmEnd();
  if(phase==='gamble'){endGamble();return}
  if(phase!=='idle')return;
  if(owed>0&&!auto){SFX.collect();collect();clearLines();logo();renderBar();return}
  collect();clearLines();
  const b=bet();
  if(S.credit<b){auto=false;const where=$('th').classList.contains('hasGame')?' in the Menu':'';
    S.credit<BETS[0]?say('Out of credit',`Not enough for any bet: reset to 5,000${where}`):say('Low credit',`Not enough for this bet: lower it or reset to 5,000${where}`);renderBar();return}
  S.credit-=b;got=0;S.stats.spins++;S.stats.bet+=b;
  S.extra.MAJOR+=b*.004;S.extra.GRAND+=b*.002;
  phase='spinning';rush=false;stage='reels';renderJps();renderBar(0);logo();
  const g=Engine.spinGrid(Math.random);
  // settle the whole spin now, Bell Rush included (its respins are played out here and replayed on screen)
  let fx=null;
  if(Engine.bellCount(g)>=Engine.TRIGGER){const seq=[],end=Engine.featureRun(g,()=>{const x=Math.random();seq.push(x);return x});fx={seq,ft:Engine.featureTotal(end,b,S.extra)}}
  pend=Engine.evaluate(g,b).total+(fx?fx.ft.total:0);pendReset=fx?fx.ft.won.filter(k=>k==='MAJOR'||k==='GRAND'):[];save();
  await animateReels(g);grid=g;reelStops=[];setStage(null);
  const res=Engine.evaluate(g,b),lb=b/40;
  let win=res.total;
  lastWin=[...res.wins.map(w=>({line:w.line,n:w.n,what:`Line ${w.line+1}: ${w.n} &times; ${Engine.NAMES[w.sym]}${w.cells.some(([c,r])=>g[c][r].s==='W')?' (wild helped)':''}`,calc:`${Engine.PAY[w.sym][w.n]} &times; line bet ${fmtLine(lb)}`,amt:w.pay})),
    ...(res.scatter?[{what:`${res.scatter.n} &times; Dollar scatter, anywhere`,calc:`${Engine.SCAT[Math.min(res.scatter.n,5)]} &times; total bet ${fmt(b)}`,amt:res.scatter.pay}]:[])];
  lastBet=b;
  if(Engine.bellCount(g)>=Engine.TRIGGER){
    setStage('feature');
    if(win){pay(win);SFX.win(false);renderBar();say(fmt(win),'Line win: Bell Rush next');showWins(res);await sleep(1600);clearLines();win=0}
    win+=await feature(g,b,fx);
    if(win>0)pay(win);
    if(lastFeatureJp.length||win>=b*10){await celebrate(win,b,lastFeatureJp);renderBar()}
  }else if(win>0){
    pay(win);
    const big=win>=b*10;
    showWins(res);if(big){await celebrate(win,b);rush=true}else SFX.win(false);
    say('0.00',big?'Big win!':'Win',big?'bigwin':'','cnt');
    const ms=Math.min(2200,250+win/b*60);setStage('count');
    await Promise.all([countUp($('cnt'),owed,ms),countUp($('win'),owed,ms)]);
  }
  if(!win&&!owed&&Engine.bellCount(g)===Engine.TRIGGER-1)say(`${Engine.TRIGGER-1} bells`,`Bell Rush needs ${Engine.TRIGGER}: one more would have started it`);
  if(!win&&!owed&&Engine.bellCount(g)<Engine.TRIGGER-1)logo();
  phase='idle';stage=null;rush=false;pend=0;pendReset=[];save();renderBar();
  if(auto)setTimeout(()=>{if(auto&&phase==='idle')spin()},win>=b*20?2600:win?1300:350);
}

async function feature(g,b,fx){
  let k=0;const rng=()=>k<fx.seq.length?fx.seq[k++]:Math.random(); // the respins settled when the spin started
  phase='feature';renderBar();
  const cells=Engine.featureStart(g);
  // spots without a bell keep showing the symbol from the triggering spin
  cells.forEach((col,c)=>col.forEach((x,r)=>{if(x.s==='X')x.under=g[c][r].s}));
  for(let c=0;c<5;c++)for(let r=0;r<4;r++)if(cells[c][r].s==='B')cellEl(c,r).classList.add('hit');
  SFX.fanfare();say('Bell Rush!','3 respins: every new bell resets them','bigwin');
  await sleep(1900);
  reelsEl.classList.add('feat');
  drawGrid(cells);markHeld(cells);renderJps(Engine.jpCount(cells));
  let spins=3;
  const show=()=>say(`${Engine.bellCount(cells)} bells`,`${spins} ${spins===1?'respin':'respins'} left &middot; held bells stay`);
  show();await sleep(700);
  while(spins>0&&Engine.bellCount(cells)<20){
    spins--;show();SFX.respin();
    // every empty spot spins; locked bells stay put
    const FR=['C','L','O','P','G','M','S'],rnd=()=>ART[FR[Math.random()*FR.length|0]];
    const empties=[];cells.forEach((col,c)=>col.forEach((x,r)=>{if(x.s==='X'){empties.push([c,r]);const e=cellEl(c,r);e.classList.add('spin');e.innerHTML=rnd()}}));
    // spinning spots flick through symbols; the locked bells stay put
    const spinTick=setInterval(()=>empties.forEach(([c,r])=>{const e=cellEl(c,r);if(e.classList.contains('spin'))e.innerHTML=rnd()}),140);
    const add=Engine.respinStep(cells,rng);
    await sleep(500);
    for(let c=0;c<5;c++){
      const inCol=empties.filter(p=>p[0]===c);if(!inCol.length)continue;
      await sleep(170);
      for(const [,r] of inCol){
        const x=cells[c][r];
        strips[c].children[r].outerHTML=cellHTML(x);
        if(x.s==='B'){const e=cellEl(c,r);e.classList.add('held','new');lockCell(e);SFX.bell(0,x.jp?1568:1046+r*130);if(x.jp)renderJps(Engine.jpCount(cells))}
      }
      SFX.stop();
    }
    clearInterval(spinTick);
    if(add.length)spins=3;
    show();await sleep(add.length?700:500);
  }
  const ft=fx.ft;
  let sum=0;const before=owed;
  say('0.00','Collecting the bells','','cnt');
  for(const it of ft.items){
    if(it.c!=null)cellEl(it.c,it.r).classList.add('hit');
    if(it.jp){$('jp'+it.jp)?.classList.add('flash');SFX.jackpot()}else if(it.jpBell)SFX.click();else SFX.coin();
    sum+=it.amt;const el=$('cnt');if(el)el.textContent=fmt(sum);
    countWin(before+sum);
    await sleep(it.jp?1000:170);
  }
  const won=ft.won;
  // breakdown: value bells grouped by value, then jackpots, then coloured bells that fell short
  const byV={};ft.items.filter(i=>i.c!=null&&!i.jpBell).forEach(i=>{byV[i.amt]=(byV[i.amt]||0)+1});
  Object.keys(byV).map(Number).sort((a,b)=>b-a).forEach(v=>lastWin.push({what:`${byV[v]} &times; bell ${fmt(v)}`,calc:`${v/b} &times; bet each`,amt:v*byV[v]}));
  ft.items.filter(i=>i.jp).forEach(i=>lastWin.push({what:`${cap(i.jp)} jackpot`,calc:ft.full&&i.jp==='GRAND'&&ft.count.GRAND<Engine.NEED.GRAND?'all 20 spots filled':`${Math.max(ft.count[i.jp],Engine.NEED[i.jp])>Engine.NEED[i.jp]?ft.count[i.jp]:Engine.NEED[i.jp]} of ${Engine.NEED[i.jp]} ${cap(i.jp)} bells`,amt:i.amt}));
  Object.keys(Engine.NEED).filter(k=>ft.count[k]&&!won.includes(k)).forEach(k=>lastWin.push({what:`${ft.count[k]} of ${Engine.NEED[k]} ${cap(k)} bells`,calc:'not enough for the jackpot',amt:0}));
  if(won.includes('MAJOR'))S.extra.MAJOR=0;
  if(won.includes('GRAND'))S.extra.GRAND=0;
  pendReset=[];
  renderJps();SFX.win(true);
  say(fmt(ft.total),`${ft.full?'Full screen':`${ft.items.length} bells`} &middot; ${won.length?'Jackpots: '+won.map(k=>k[0]+k.slice(1).toLowerCase()).join(', '):'Bell Rush complete'}`,'bigwin');
  await sleep(2400);
  reelsEl.classList.remove('feat');
  lastFeatureJp=ft.won.slice();
  return ft.total;
}
const LOCK='<svg class="lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="2" fill="#ffd24a" stroke="#6a3500" stroke-width="1.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="#ffd24a" stroke-width="3"/></svg>';
function lockCell(e){e.classList.add('held');if(!e.querySelector('.lock'))e.insertAdjacentHTML('beforeend',LOCK)}
function markHeld(cells){cells.forEach((col,c)=>col.forEach((x,r)=>x.s==='B'&&lockCell(cellEl(c,r))))}

// ---------- gamble ----------
function startGamble(){
  if(phase!=='idle'||owed<=0||auto)return;
  phase='gamble';gstep=0;clearLines();SFX.fan();renderGamble();renderBar();
}
// the gamble sits on the reels, which blur behind it; the banner above only says what to do
function gambleBox(h){
  const wa=document.querySelector('.win-area');let g=$('gbox');
  if(h==null){if(g)g.remove();wa.classList.remove('gambling');backNow();return}
  if(!g){g=document.createElement('div');g.id='gbox';g.setAttribute('role','dialog');g.setAttribute('aria-label','Gamble');wa.append(g)}
  wa.classList.add('gambling');g.innerHTML=h;backNow();
}
function renderGamble(card,res){
  const cd=card?`<div class="card face" style="color:${card.red?'#d00':'#111'}">${card.s}</div>`:'<div class="card"></div>';
  say('Gamble','Red or black: double it or lose it');
  const verdict=!res?`${fmt(owed)} &rarr; ${fmt(owed*2)}`:res.won?`Right! ${fmt(owed)}`:`Wrong colour: ${fmt(res.amt)} lost`;
  gambleBox(`${cd}<div class="lbl${res?(res.won?' won':' lost'):''}">${verdict}</div>
  <div class="gbtns"><button class="key red" id="gRed">Red</button><button class="key" id="gBlk" style="--c1:#555;--c2:#111;--edge:#000">Black</button></div>
  <div class="hist">${ghist.map(h=>`<i style="color:${h.red?'#d00':'#111'}">${h.s}</i>`).join('')}</div>`);
  $('gRed').onclick=()=>guess(true);$('gBlk').onclick=()=>guess(false);
}
async function guess(red){
  if(phase!=='gamble'||$('gRed').disabled)return;
  const suits=[['\u2665',1],['\u2666',1],['\u2660',0],['\u2663',0]],s=suits[Math.random()*4|0],card={s:s[0],red:!!s[1]};
  ghist=[card,...ghist].slice(0,6);
  const before=owed;SFX.card();
  if(card.red===red){owed*=2;gstep++;S.stats.won+=before;SFX.win(false);lastWin.push({what:'Gamble: right colour',calc:'win &times; 2',amt:before})}else{S.stats.won-=before;owed=0;SFX.lose();lastWin.push({what:'Gamble: wrong colour',calc:'win lost',amt:-before})}
  renderGamble(card,{won:owed>0,amt:before});renderBar();save();
  $('gRed').disabled=$('gBlk').disabled=true;
  const box=$('gbox');await sleep(900);if($('gbox')!==box)return;   // the win was taken meanwhile: this gamble is over
  if(owed===0){phase='idle';gambleBox(null);say('Lost','The card was '+card.s);renderBar();return}
  if(gstep>=5){endGamble();return}
  renderGamble(card);
}
function endGamble(){phase='idle';gambleBox(null);SFX.collect();collect();logo();renderBar()}

// ---------- payline diagrams ----------
// small 5x4 grid: the line's positions filled, the first n (the paying ones) brighter
function lineSvg(l,n=5){
  const ln=Engine.LINES[l],col=COLORS[l%6];let cells='';
  for(let c=0;c<5;c++)for(let r=0;r<4;r++){const on=ln[c]===r;cells+=`<rect x="${c*12+1}" y="${r*12+1}" width="10" height="10" rx="2" fill="${on?(c<n?col:col+'66'):'#ffffff14'}"/>`}
  return `<svg class="ls" viewBox="0 0 60 48" aria-hidden="true">${cells}<polyline points="${ln.map((r,c)=>`${c*12+6},${r*12+6}`).join(' ')}" fill="none" stroke="#fff" stroke-width="1.2" opacity=".7"/></svg>`;
}

// ---------- win details ----------
let lastWin=[],lastBet=0;
function openWd(){
  if(!lastWin.length)return;
  const tot=lastWin.reduce((a,x)=>a+x.amt,0);
  $('wdList').innerHTML=lastWin.map(x=>`<tr><td>${x.line!=null?lineSvg(x.line,x.n):''}${x.what}</td><td>${x.calc}</td><td>${x.amt<0?'&minus;'+fmt(-x.amt):fmt(x.amt)}</td></tr>`).join('')+`<tr class="tot"><td>Total</td><td></td><td>${fmt(tot)}</td></tr>`;
  $('wdBet').textContent=`Total bet ${fmt(lastBet)} · line bet ${fmtLine(lastBet/40)} (total bet ÷ 40 lines)`;
  $('wd').classList.add('show');$('wdClose').focus();
}
$('winBox').onclick=openWd;$('wdClose').onclick=()=>$('wd').classList.remove('show');
$('wd').onclick=e=>{if(e.target.id==='wd')$('wd').classList.remove('show')};

// ---------- rules (a tab in the Menu): prizes follow the current bet ----------
// 96.2% (give or take 0.2) in the simulation, which pays Major and Grand at their starting value. The 0.6% of every bet that spin() adds to
// their meters comes on top of it. Neither the size of the bet nor Gamble (an even chance to double) changes it.
const RTP='96% of total bet over the long run, plus the 0.6% of every bet that feeds the Major and Grand meters';
function renderRules(){
  const b=bet(),lb=b/40;$('ptBet').textContent=fmt(b);
  const row=(n,f,a)=>`<tr><td class="n">${n}</td><td class="f">${f}</td><td class="a">${a}</td></tr>`;
  $('pt').innerHTML=['S','G','M','C','L','O','P'].map(k=>`<div>${ART[k]}<table>${[5,4,3].map(n=>row(n+'&times;',Engine.PAY[k][n]+' &times; '+fmtLine(lb),fmt(lb*Engine.PAY[k][n]))).join('')}</table></div>`).join('')
   +`<div>${ART.D}<table>${[5,4,3].map(n=>row(n+(n===5?'+':'')+'&times;',Engine.SCAT[n]+' &times; bet',fmt(b*Engine.SCAT[n]))).join('')}<tr><td colspan="3" class="f">anywhere on the reels</td></tr></table></div>`
   +`<div>${ART.W}<span class="tx">Reels 2&ndash;4 only. Substitutes for fruits and 7s.</span></div>`
   +`<div>${bellSvg()}<span class="tx">${fmt(b)} to ${fmt(b*25)} each, or a jackpot. Pays only in Bell Rush (6+ bells).</span></div>`;
  $('plines').innerHTML=Engine.LINES.map((_,l)=>`<figure>${lineSvg(l)}<figcaption>Line ${l+1}</figcaption></figure>`).join('');
  $('rtp').textContent=`Estimated return to player: about ${RTP}, from a 104,000,000-spin simulation of this game's maths (an estimate, not a guarantee; short sessions vary widely).`;
}

// ---------- themes sheet ----------
function renderThemes(){
  $('getApp').hidden=!!window.Capacitor;   // the Android app doesn't offer itself
  $('visOpts').innerHTML=Object.entries(VIS).map(([k,t])=>`<button class="opt" data-vis="${k}" aria-pressed="${P.vis===k}"><span class="pv" aria-hidden="true" style="background:linear-gradient(${t.v.cab1},${t.v.cab2});--pn:${t.v.neon};--ps:${t.v.side};--pr:${t.v.reel1};--pq:${t.v.reel2}"><i></i><i></i><i></i><i></i><i></i></span><span class="sw">${[t.v.neon,t.v.side,t.v.top1].map(c=>`<i style="background:${c}"></i>`).join('')}</span><span>${t.name}</span></button>`).join('');
  $('sndOpts').innerHTML=Object.entries(SND).map(([k,t])=>`<button class="opt" data-snd="${k}" aria-pressed="${P.snd===k}"><span>${t.name}<small>${t.d}</small></span></button>`).join('');
  $('vol').value=P.vol;$('volOut').textContent=P.vol+'%';
}
const sample=()=>{SFX.stop();setTimeout(()=>SFX.bell(0,1046),120);setTimeout(()=>SFX.win(false),450)};
$('themes').onclick=()=>{SFX.click();setThTab('look');renderThemes();$('th').classList.add('show');fitTab();$('th').querySelector('.sheet').scrollTop=0;$('thX').focus({preventScroll:true})};
$('thX').onclick=()=>$('thClose').click();
$('thClose').onclick=()=>$('th').classList.remove('show');
$('th').onclick=e=>{
  if(e.target.id==='th'){$('th').classList.remove('show');return}
  const b=e.target.closest('.opt');if(!b)return;
  if(b.dataset.vis){P.vis=b.dataset.vis;applyVis();SFX.click()}
  if(b.dataset.snd){P.snd=b.dataset.snd;applySnd();loadJingles();setTimeout(sample,250)}
  savePrefs();renderThemes();fitTab();
};
$('vol').oninput=e=>{P.vol=+e.target.value;applySnd();$('volOut').textContent=P.vol+'%';savePrefs()};
$('vol').onchange=()=>SFX.win(false);
$('thTest').onclick=sample;
const goFull=async()=>{SFX.click();try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen()}catch{$('fs').textContent='Not here';$('fsHelp').textContent='Not available here'}};
$('fs').onclick=goFull;
addEventListener('fullscreenchange',()=>{if(grid)renderBar()});

// ---------- the Menu's Game tab: what is being played, the numbers since the last reset, quick settings ----------
// a tile's number shrinks with its length (--n) so any amount fits
const tile=(v,l,c='')=>`<div class="tile ${c}"><b style="--n:${v.length}">${v}</b><small>${l}</small></div>`;
function renderGame(){
  const st=S.stats,b=bet(),none='\u2013',busy=phase!=='idle',top=S.betIdx===BETS.length-1,net=Math.round((st.won-st.bet)*100)/100;
  $('nowTiles').innerHTML=tile(fmt(S.credit),'Credit')+tile(fmt(b),'Bet a spin')+tile(fmt(owed),'Win');
  $('playTiles').innerHTML=tile(st.spins.toLocaleString('en-US'),st.spins===1?'Spin':'Spins')+tile(fmt(st.bet),'Total bet')+tile(fmt(st.won),'Total won')
    +tile(st.bet?(st.won/st.bet*100).toFixed(1)+'%':none,'Returned')+tile(st.spins>st.bestFrom?fmt(st.best):none,'Biggest win')+tile(st.spins?fmt(Math.abs(net)):none,!st.spins?'Ahead or behind':net>0?'Ahead':net<0?'Behind':'Even');
  // saves from before the biggest win was kept: say from which spin it counts
  $('playNote').textContent=st.bestFrom?`Since your last reset; biggest win from spin ${(st.bestFrom+1).toLocaleString('en-US')} on, before any\u00a0gamble`:'Since your last reset; biggest win before any\u00a0gamble';
  $('maxHelp').textContent=top?`${fmt(b)} a spin, the highest`:`${fmt(b)} a spin, up to ${fmt(BETS[BETS.length-1])}`;
  $('gMax').disabled=busy||top;$('gReset').disabled=busy&&phase!=='gamble';
}
function renderSwitches(){
  const on={turbo,snd:!S.mute,fs:!!document.fullscreenElement};
  thEl.querySelectorAll('[data-set]').forEach(e=>{e.setAttribute('aria-checked',on[e.dataset.set]);if(e.dataset.set==='fs')e.hidden=!document.fullscreenEnabled});
}
$('gMax').onclick=()=>$('max').click();$('gReset').onclick=()=>$('refill').click();
thEl.querySelectorAll('[data-set]').forEach(e=>e.onclick=()=>e.dataset.set==='fs'?goFull():$(e.dataset.set).click());

// ---------- controls ----------
const setBet=i=>{if(phase!=='idle')return;collect();clearLines();S.betIdx=Math.max(0,Math.min(BETS.length-1,i));renderJps();drawGrid(grid);renderBar();save();SFX.click()};
// START: tap acts at once (spin / quick stop / skip / collect); holding it keeps spinning until released
let holding=false,holdTimer=null,pressed=false;
function press(){
  if(pressed)return;pressed=true;unlock();
  if(stage==='reels')quickStop();
  else if(stage){rush=true;wake();renderBar()}
  else if(phase==='gamble')endGamble();
  else if(auto){auto=false;renderBar()}
  else spin();
  clearTimeout(holdTimer);
  holdTimer=setTimeout(()=>{if(!pressed)return;holding=true;auto=true;renderBar();if(phase==='idle'&&!stage)spin()},650);
}
function release(){
  if(!pressed)return;pressed=false;clearTimeout(holdTimer);
  if(holding){holding=false;auto=false;renderBar()}
}
const sb=$('spin');
sb.addEventListener('pointerdown',e=>{if(e.button)return;e.preventDefault();try{sb.setPointerCapture(e.pointerId)}catch{}press()});
sb.addEventListener('pointerup',release);sb.addEventListener('pointercancel',release);sb.addEventListener('lostpointercapture',release);
sb.addEventListener('contextmenu',e=>e.preventDefault());
// Space/Enter act like holding START: the release can happen anywhere, so listen on the window
addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter')release()});
{const cm=$('credit').closest('.m');let tipT=0;
  cm.addEventListener('click',()=>{if(!$('credit').classList.contains('abbr'))return;let t=cm.querySelector('.tip');
    if(!t){t=document.createElement('span');t.className='tip';cm.append(t)}t.textContent=fmt(+$('credit').dataset.v);t.classList.add('show');
    clearTimeout(tipT);tipT=setTimeout(()=>t.classList.remove('show'),2200)})}
$('betUp').onclick=()=>setBet(S.betIdx+1);
$('betDn').onclick=()=>setBet(S.betIdx-1);
$('max').onclick=()=>setBet(BETS.length-1);
$('auto').onclick=()=>{SFX.click();auto=!auto;renderBar();if(auto&&phase==='idle')spin()};
$('turbo').onclick=()=>{SFX.click();turbo=!turbo;S.turbo=turbo;save();renderBar()};
$('gam').onclick=()=>{SFX.click();startGamble()};
$('info').onclick=()=>{$('themes').onclick();setThTab('rules')};   // desktop: the Rules button outside the Menu
$('more').onclick=()=>{$('themes').onclick();setThTab('game')};
$('snd').onclick=()=>{S.mute=!S.mute;renderBar();save();SFX.click()};
$('refill').onclick=()=>{if(phase!=='idle'&&phase!=='gamble')return;SFX.click();auto=false;phase='idle';owed=0;S.credit=5000;S.stats=newStats();clearLines();logo();renderBar();save()};
addEventListener('keydown',e=>{
  if($('th').classList.contains('show')||$('wd').classList.contains('show')){if(e.key==='Escape')['th','wd'].forEach(i=>$(i).classList.remove('show'));return}
  if(e.target.tagName==='BUTTON'&&e.target.id!=='spin'&&(e.key===' '||e.key==='Enter'))return;
  if(e.key===' '||e.key==='Enter'){e.preventDefault();if(!e.repeat)press()}
  else if(e.key==='ArrowUp')$('betUp').click();else if(e.key==='ArrowDown')$('betDn').click();
  else if(e.key==='g'||e.key==='G')startGamble();
  else if(phase==='gamble'&&(e.key==='r'||e.key==='R'))guess(true);
  else if(phase==='gamble'&&(e.key==='b'||e.key==='B'))guess(false);
});

// ---------- boot ----------
function start(d){
  let saved=d&&d.credit!=null?d:null;
  if(!saved)try{saved=JSON.parse(localStorage.getItem('chimeRush40'))}catch{}
  if(saved&&typeof saved.credit==='number')S={...S,...saved,extra:{...S.extra,...saved.extra},stats:{...S.stats,...saved.stats}};
  // an old or damaged save must not break the game: anything out of range falls back to a sensible value
  const n=(v,d)=>typeof v==='number'&&isFinite(v)?Math.max(0,v):d;
  S.credit=n(S.credit,5000);if(!(Number.isInteger(S.betIdx)&&BETS[S.betIdx]))S.betIdx=4;S.mute=S.mute===true;S.turbo=S.turbo===true;
  S.extra={MAJOR:n(S.extra.MAJOR,0),GRAND:n(S.extra.GRAND,0)};S.stats={spins:n(S.stats.spins,0),bet:n(S.stats.bet,0),won:n(S.stats.won,0),best:n(S.stats.best,0),bestFrom:n(S.stats.bestFrom,0)};
  // an older save has spins but no biggest win: it can only be kept from here on
  if(S.stats.spins&&!(saved&&saved.stats&&typeof saved.stats.best==='number'))S.stats.bestFrom=S.stats.spins;
  turbo=S.turbo;
  grid=Engine.spinGrid(Math.random);
  while(Engine.bellCount(grid)>=Engine.TRIGGER)grid=Engine.spinGrid(Math.random);
  readTextSize();renderJps();drawGrid(grid);logo();renderBar();fit();fitNums();
}
window.claude?.hot?.snapshot?.(saved);
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data??{});
document.fonts?.ready.then(()=>{fit();fitNums();fitTab()});
// web fonts can arrive after 'ready'; amounts are measured with the real font, so refit when any font finishes loading
document.fonts?.addEventListener?.('loadingdone',()=>requestAnimationFrame(fitNums));
// automated tests (tests/ui.html) open the page with ?test and read game state through this; off otherwise
if(/[?&]test\b/.test(location.search))window.__game=src=>eval(src);
// installable app: works when hosted on your own https site (blocked inside the claude.ai viewer)
try{if('serviceWorker' in navigator&&!window.Capacitor&&(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1'))navigator.serviceWorker.register('sw.js').catch(()=>{})}catch{}
}

showVersion(document.getElementById('ver'));
