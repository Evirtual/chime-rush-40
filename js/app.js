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
function setThTab(k){thTab=k;thEl.dataset.tab=k;if(k==='rules')renderRules();thEl.querySelectorAll('.thtabs [data-tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===k));if(k==='game'&&grid)renderGame();fitTab();thSheet.scrollTop=0}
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
// the line bet is a 40th of the bet: 0.025 at a bet of 1, so two decimals would show a sum that doesn't add up (nor would 25 of them, 0.625)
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
  fitV++;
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
      // Spare height goes first to the reels (up to a gently tall cell), then the message area (a little),
      // then evenly wider gaps. What a tall phone still has left is shared (--big, 0 to 1, says how much there is): the fruit grows
      // a touch, 40% goes to the jackpots (up to 8px each row, whole even pixels) and around the words, 60% between the amounts and START (--sg).
      const DH=72,DHMAX=79;
      machine.style.setProperty('--dh',DH+'px');machine.style.setProperty('--cut','0px');machine.style.setProperty('--kh','64px');machine.style.setProperty('--g','12px');machine.style.setProperty('--sg','0px');machine.style.setProperty('--big','0');machine.style.setProperty('--jr','0px');machine.style.setProperty('--jq','0px');machine.style.setProperty('--lift','0px');
      machine.classList.remove('tall');machine.style.height='';
      const avail=()=>H2/(W2/machine.offsetWidth)-machine.offsetHeight;
      const cap=Math.min(max,$('reels').clientWidth/5*1.3);
      for(let i=0;i<4;i++){machine.style.setProperty('--ch',ch.toFixed(1)+'px');const spare=avail();if(Math.abs(spare)<2)break;ch=Math.max(60,Math.min(cap,ch+spare/4))}
      machine.style.setProperty('--ch',ch.toFixed(1)+'px');
      // then the banner grows, then the gaps widen evenly
      let left=avail();
      // START's glow reaches 25px below it: without a navigation bar there, the bottom row stands a little higher so the screen's edge doesn't cut it
      if(left>0){const up=Math.min(left,Math.max(0,12-bar('bottom'))*machine.offsetWidth/W2);machine.style.setProperty('--lift',up.toFixed(1)+'px');left-=up}
      if(left>0){const dh=Math.min(DHMAX,DH+left);machine.style.setProperty('--dh',dh.toFixed(0)+'px');left-=dh-DH}
      if(left>0)machine.style.setProperty('--g',Math.min(18,12+left/3).toFixed(1)+'px');
      left=avail();if(left>0){const big=Math.min(1,left/60);const jr=2*Math.round(4*big);machine.style.setProperty('--big',big.toFixed(3));machine.style.setProperty('--jr',jr+'px');machine.style.setProperty('--jq',(jr>=4?2:0)+'px');
        machine.style.setProperty('--sg',(left*.6).toFixed(1)+'px');machine.style.setProperty('--dh',(DHMAX+left*.4-2*jr).toFixed(1)+'px')}
      // the strip with the bells, from the jackpots to the frame, is in balance with the room above START: lower by --cut, half above and half
      // below, and the frame moves up by it. Never under 89px (a message of two lines), never higher than before. --sq makes the bells smaller with it
      {const v=k=>parseFloat(machine.style.getPropertyValue(k)),strip=v('--dh')+2*v('--g'),low=Math.min(strip,Math.max(89,18+.6*(strip+v('--g')+v('--sg'))));
        machine.style.setProperty('--cut',(strip-low).toFixed(1)+'px');machine.style.setProperty('--sq',(low/strip).toFixed(3));machine.style.setProperty('--sg',(v('--sg')+strip-low).toFixed(1)+'px')}
    }
    machine.style.setProperty('--ch',ch.toFixed(1)+'px');
    let s=Math.min(W2/machine.offsetWidth,H2/machine.offsetHeight);
    // phone: stretch the column to the real screen height so header sits at the top and controls at the bottom
    if(narrow){machine.style.height='';const full=H2/s;if(full>machine.offsetHeight)machine.style.height=full.toFixed(1)+'px'}else machine.style.height='';
    machine.style.transform=narrow?`translate(-50%,calc(-50% - 2px)) scale(${s})`:`translate(-50%,-50%) scale(${s})`;placeHalo();if($('jps').firstChild)drawLabels();return;
  }
  machine.style.removeProperty('--ch');machine.style.height='';
  const s=Math.min(W/machine.offsetWidth,H/machine.offsetHeight);
  machine.style.transform=`translate(-50%,-50%) scale(${s})`;placeHalo();if($('jps').firstChild)drawLabels();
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
    kf('halo',48,op([[0,0],[4.5,0],[6,.04],[7.5,.125],[9,.25],[10.5,.42],[12,.54],[13.5,.67],[15,.75],[16.5,.83],[18,.92],[19.5,.96],[21,1],[24,1],[25.5,.875],[27,.67],[28.5,.42],[30,.21],[31.5,.083],[33,.04],[34.5,0],[48,0]],line)),
    kf('logoShine',90,op([[0,0],[90,1]],inOut)),kf('beat',30,i=>'transform:scale('+at([[0,1],[15,1.18],[30,1]],inOut,i)+')'),
    kf('pulse',15,i=>'transform:scale('+at([[0,1],[15,1.08]],ease,i)+')'),
    kf('hit',14,i=>'transform:scale('+at([[0,1],[14,1.1]],ease,i)+')'),
    // the clapper of a banner bell comes a quarter of a swing after its bell
    kf('clapL',78,i=>'transform:rotate('+num(9*Math.cos((i-20)/78*2*Math.PI))+'deg)'),kf('clapR',78,i=>'transform:rotate('+num(-9*Math.cos((i-20)/78*2*Math.PI))+'deg)')].join('\n')}))}
// the same moments for all: every loop's start is moved to a whole step of the page's clock (at most 17 ms); not the win screen's
const inStep=()=>{for(const a of document.getAnimations())if(a.startTime!=null&&a.animationName&&!a.effect.target.closest('#cel')&&a.effect.getTiming().iterations===Infinity){const t=Math.round(a.startTime/STEP)*STEP;if(Math.abs(t-a.startTime)>.01)a.startTime=t}};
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
let haloT=0;const haloSoon=()=>{if(!haloT)haloT=requestAnimationFrame(()=>{haloT=0;placeHalo()})};
addEventListener('resize',fit);
new ResizeObserver(()=>machine.classList.contains('narrow')&&fit()).observe(document.getElementById('disp'));
new ResizeObserver(fit).observe(document.documentElement);

// ---------- sprites ----------
const SV=b=>`<svg viewBox="0 0 100 100" aria-hidden="true">${b}</svg>`;
// the star's ten sides, light where they face the upper left
const STAR=(p=>p.map(([x,y],i)=>{const [u,v]=p[(i+1)%10],a=Math.atan2((y+v)/2-51,(x+u)/2-50)+(i%2?.55:-.55),l=Math.max(0,Math.min(1,.5-.5*Math.cos(a-.79)));
  return `<path d="M50 51L${x} ${y}L${u} ${v}z" fill="${['#c26a00','#e08a08','#ffb41a','#ffd24a','#fff0a0'][Math.round(l*4)]}" stroke="#ffd95a" stroke-width=".5"/>`}).join(''))([[50,4],[62,36],[96,38],[69,58],[79,92],[50,72],[21,92],[31,58],[4,38],[38,36]]);
const ART={
C:SV('<path d="M34 66C38 40 52 22 70 14M66 68C66 46 68 30 70 14" stroke="#2f7d12" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M70 14c10-6 22-2 24 6-10 6-20 4-24-6z" fill="#3fb31a"/><circle cx="32" cy="70" r="19" fill="url(#gR)"/><circle cx="66" cy="72" r="19" fill="url(#gR)"/><circle cx="25" cy="63" r="5" fill="#fff8"/><circle cx="59" cy="65" r="5" fill="#fff8"/>'),
L:SV('<path d="M5 54C10 51 14 48 19 42C27 31 38 25 50 25C62 25 73 31 81 42C86 48 90 51 95 54C90 57 86 60 81 66C73 77 62 83 50 83C38 83 27 77 19 66C14 60 10 57 5 54Z" fill="url(#gY)"/><ellipse cx="38" cy="41" rx="12" ry="5" fill="#fff9"/>'),
O:SV('<circle cx="50" cy="56" r="36" fill="url(#gO)"/><path d="M50 22c6-12 20-14 28-8-6 10-18 12-28 8z" fill="#3fb31a"/><circle cx="50" cy="22" r="3" fill="#5b3"/><ellipse cx="38" cy="42" rx="10" ry="6" fill="#fff7"/>'),
P:SV('<ellipse cx="50" cy="56" rx="32" ry="37" fill="url(#gP)" transform="rotate(-12 50 56)"/><path d="M54 22c-4 20-2 46 6 70" stroke="#2a033d" stroke-width="2" fill="none" opacity=".5"/><path d="M52 20c2-8 8-12 14-12" stroke="#5a3a10" stroke-width="4" fill="none"/><ellipse cx="38" cy="40" rx="8" ry="12" fill="#fff5"/>'),
G:SV('<path d="M50 8v12" stroke="#5a3a10" stroke-width="5"/><path d="M52 14c10-8 26-6 30 2-12 6-24 4-30-2z" fill="#3fb31a"/>'+[[38,30],[62,30],[26,48],[50,48],[74,48],[38,66],[62,66],[50,84]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="13" fill="url(#gG)"/><circle cx="${x-4}" cy="${y-4}" r="3" fill="#fff8"/>`).join('')),
M:SV('<path d="M6 40a44 44 0 0 0 88 0z" fill="url(#gG)"/><path d="M12 40a38 38 0 0 0 76 0z" fill="#e9ffd0"/><path d="M16 40a34 34 0 0 0 68 0z" fill="url(#gM)"/>'+[[30,50],[44,56],[58,56],[72,50],[40,68],[60,68],[50,46]].map(([x,y])=>`<ellipse cx="${x}" cy="${y}" rx="2.5" ry="4" fill="#200"/>`).join('')+'<path d="M16 40h68" stroke="#ffc0c4" stroke-width="2.5" stroke-linecap="round"/>'),
// 7, star and coin are thick: their side shows to the lower right, the light comes from the upper left as on the fruit
S:SV([5,4,3,2,1].map(d=>`<text x="${50+d*.8}" y="${84+d}" text-anchor="middle" font-family="Bungee,sans-serif" font-size="92" fill="${d>3?'#3a0004':'#7d0410'}">7</text>`).join('')+'<text x="50" y="84" text-anchor="middle" font-family="Bungee,sans-serif" font-size="92" fill="url(#gR)" stroke="#ff8d8d" stroke-width="1.6">7</text>'),
W:SV('<path d="M52 8l12 32 34 2-27 21 10 34-29-20-29 20 10-34L6 42l34-2z" fill="#8a4a00"/>'+STAR+'<text x="50" y="62" text-anchor="middle" font-family="Bungee,sans-serif" font-size="19" fill="#a00000" stroke="#fff3c4" stroke-width="3.4" paint-order="stroke">WILD</text>'),
D:SV('<circle cx="52" cy="54" r="42" fill="#7d4300"/><circle cx="50" cy="50" r="42" fill="url(#gC)"/><circle cx="50" cy="50" r="40.5" fill="none" stroke="#fff0a8" stroke-width="1.6" opacity=".8"/><circle cx="51" cy="51.5" r="31" fill="none" stroke="#fff0a8" stroke-width="2" opacity=".7"/><circle cx="50" cy="50" r="31" fill="none" stroke="#a35400" stroke-width="2.6"/><text x="51.6" y="70" text-anchor="middle" font-family="Bungee,sans-serif" font-size="50" fill="#0b4a10">$</text><text x="50" y="68" text-anchor="middle" font-family="Bungee,sans-serif" font-size="50" fill="#23952a" stroke="#d9ffb0" stroke-width="1.4">$</text>'),
};
// a bell is two parts, so the clapper can swing by itself: K the clapper (behind), then the bell; rim: a light edge, for a bell on its own colour
const BODY='M50 8c5 0 7 3 7 7 16 4 24 18 24 36 0 14 4 22 14 28v6H5v-6c10-6 14-14 14-28 0-18 8-32 24-36 0-4 2-7 7-7z';
const CLAP='<path d="M50 34v54" stroke="#a35400" stroke-width="4"/><circle cx="50" cy="91" r="7.5" fill="url(#gGold)"/>';
const body=(jp='')=>`<path d="${BODY}" fill="url(#${jp?'gBell'+jp:'gGold'})" stroke="#fff6" stroke-width="2"/><path d="M6 80h88" stroke="#0003" stroke-width="3"/><ellipse cx="36" cy="40" rx="6" ry="14" fill="#fff6"/>`;
const bellSvg=(jp,rim)=>SV((rim?`<circle cx="50" cy="91" r="11" fill="#fff0b8"/><path d="${BODY}" fill="none" stroke="#fff0b8" stroke-width="11" stroke-linejoin="round"/>`:'')+CLAP+body(jp));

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
  ruby:{name:'Ruby neon',v:{sheet:'#1d0610',neon:'#ff2d55',side:'#19e3c1',top1:'#8a1238',cab1:'#3a0d1c',cab2:'#1a0510',reel1:'#7a1a30',reel2:'#3a0814'}},
  midnight:{name:'Midnight',v:{sheet:'#0a1034',neon:'#5a7bff',side:'#ff4fd8',top1:'#1d2a8a',cab1:'#121a4a',cab2:'#080d2a',reel1:'#1c2a6e',reel2:'#0a1036'}},
  emerald:{name:'Emerald',v:{sheet:'#062414',neon:'#2ee07a',side:'#ffd24a',top1:'#0e6a3a',cab1:'#0c3a22',cab2:'#062012',reel1:'#146a3e',reel2:'#063018'}},
  noir:{name:'Black & gold',v:{sheet:'#1c180f',neon:'#ffc83a',side:'#fff4d0',top1:'#3a3326',cab1:'#26221a',cab2:'#14110c',reel1:'#3a3122',reel2:'#15110a'}},
  candy:{name:'Candy',v:{sheet:'#2a0a30',neon:'#ff5ecf',side:'#4ff0ff',top1:'#8a1e7a',cab1:'#4a1450',cab2:'#26082a',reel1:'#8a2a86',reel2:'#3a0c3c'}},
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
function applyVis(){const v=VIS[P.vis].v,cab=[v.cab1,v.cab2];if(''+P.cab!==''+cab){P.cab=cab;savePrefs()}   // index.html paints the background with these before this file is here
  const st=document.documentElement.style;for(const k in v)st.setProperty('--'+k,v[k]);barNow()}
// the phone's status bar: the colour at the very top of the page (the cabinet's), or black while a big win dims the screen
let barC='';function statusBar(c){if(c===barC)return;barC=c;document.querySelector('meta[name=theme-color]')?.setAttribute('content',c);document.documentElement.style.setProperty('--bar',c)}
// a layer over the whole page: the status bar takes the colour at the layer's top while it is open
// (popups dim the page with #000 at 80%: the cabinet colour darkened by the same amount; the big-win screen: black)
const dim=(hex,a)=>{const n=parseInt(hex.slice(1,7),16);return '#'+[16,8,0].map(k=>Math.round(((n>>k)&255)*(1-a)).toString(16).padStart(2,'0')).join('')};
// on an upright phone the Menu covers the whole screen, so the status bar takes the Menu's own top colour
const fullMenu=matchMedia('(max-width:600px) and (orientation:portrait)');
function barNow(){const c=VIS[P.vis].v.cab1,cel=document.getElementById('cel'),th=document.getElementById('th');
  document.documentElement.classList.toggle('menuopen',th.classList.contains('show'));
  setTimeout(stepSoon,60);   // after the Menu everything moves on from where it stood, not at the shared moments
  document.documentElement.classList.toggle('menufull',th.classList.contains('show')&&fullMenu.matches);
  statusBar(cel&&cel.classList.contains('show')?'#000000':th.classList.contains('show')&&fullMenu.matches?VIS[P.vis].v.sheet:document.querySelector('.ov.show')?dim(c,.8):c)}
fullMenu.addEventListener('change',barNow);
// Back goes one step back: it does what the player could do to what is on top. False = nothing is open, so back may leave.
// The Android app asks this directly; in a browser one extra history entry stands for "something is open".
const onTop=()=>document.querySelector('#cel.show')||document.querySelector('.ov.show')||document.getElementById('gbox');
function backStep(){const o=onTop();if(!o)return false;
  if(o.id==='cel')dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape'}));   // like a tap: speeds the count up, closes once the amount has been shown
  else if(o.id==='gbox')leaveGamble();   // takes the win, like Collect, or puts a lost card away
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
  bus.gain.setTargetAtTime(S.mute?0:1.3*T.vol*P.vol/80,ac.currentTime,.02);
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
  start(){noise({d:.4,v:.08,freq:250,f2:900,type:'lowpass',q:.5})},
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
  peal(){for(let i=0;i<10;i++)chime(C[8+(i%6)],{t:i*.09,v:.1,d:1.2})},
  jackpot(){SFX.peal();SFX.win(true)},
  respin(){tone(440,{type:'triangle',d:.16,v:.08,f2:660})},
  card(){play('card',{v:.9})||noise({d:.09,v:.18,freq:2500,q:.6,f2:6000})},
  hum,
};

// ---------- render ----------
const reelsEl=$('reels');
reelsEl.innerHTML=[0,1,2,3,4].map(c=>`<div class="reel"><div class="strip" id="s${c}"></div></div>`).join('');
const strips=[0,1,2,3,4].map(c=>$('s'+c));

// what a bell pays; whole amounts from 1,000 on without cents, so they stay on the bell
const bellAmt=v=>v>=1000&&Number.isInteger(v)?v.toLocaleString('en-US'):fmt(v);
const bellHTML=x=>`<i class="bell">${picsOn?sym('K')+sym('B'+(x.jp||'')):SV(CLAP)+SV(body(x.jp))}<span class="v">${x.jp?x.jp:bellAmt(x.v*bet())}</span></i>`;
// fast: a symbol that only passes by, drawn as the eye sees it in motion
function cellHTML(x,fast=false){
  if(x.s==='X')return `<div class="cell X"><div class="mini"><div class="mc">${x.under?sym(x.under):''}</div></div></div>`;   // Bell Rush: an empty place is a small reel of its own
  if(x.s==='B'){const v=`<span class="v">${x.jp?x.jp:bellAmt(x.v*bet())}</span>`,k='B'+(x.jp||'');
    return fast?`<div class="cell B fast">${picsOn?sym(k):bellSvg(x.jp)}${v}</div>`:`<div class="cell B${x.held?' held':''}">${bellHTML(x)}</div>`}
  return `<div class="cell${fast?' fast':''}">${sym(x.s)}</div>`;
}
const drawGrid=g=>strips.forEach((s,c)=>{s.style.transition='none';s.style.transform='none';s.innerHTML=g[c].map(x=>cellHTML(x)).join('')});
const cellEl=(c,r)=>strips[c].children[r];
// ----- ready-made pictures of the symbols: drawn once for this screen, so a turning reel copies pictures instead of drawing shapes -----
let picsOn=false,picKey='',picT=0,picURL='';
const sym=k=>picsOn?'<i class="pic pic-'+k+'"></i>':ART[k];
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
  // one sheet for all: a sharp row of pictures and one drawn out up and down, for reels at speed
  const names=['K',...Object.keys(ART),'B',...JPS.map(j=>'B'+j)],COLS=6,all=names.length*2-1,ROWS=Math.ceil(all/COLS),sheet=document.createElement('canvas'),sh=sheet.getContext('2d');
  sheet.width=W*COLS;sheet.height=H*ROWS;let at=0,clapper=null;const rules=[],put=(sel,c)=>{sh.drawImage(c,at%COLS*W,(at/COLS|0)*H);rules.push(`${sel}::before{background-position:${at%COLS/(COLS-1)*100}% ${(at/COLS|0)/(ROWS-1)*100}%}`);at++};
  try{for(const name of names){
    await rest();if(picKey!==key)throw 0;   // the screen changed meanwhile: a newer run is on its way
    // the letters are read from a live copy, then drawn with the page's own font (an SVG used as an image can't use it)
    const live=document.createElement('div');live.style.cssText='position:absolute;width:100px;height:100px;visibility:hidden';live.innerHTML=name==='K'?SV(CLAP):name[0]==='B'?SV(body(name.slice(1))):ART[name];machine.append(live);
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
    {const [c,y]=board();y.filter='drop-shadow(0 '+3*k+'px '+2*k+'px #0009)';y.drawImage(base,0,0);put('.pic-'+name,c)}
    if(name==='K'){clapper=base;continue}
    // at speed: many faint copies, one above the other, add up to a smear that is only up and down
    {const [c,y]=board(),n=13;y.globalCompositeOperation='lighter';y.globalAlpha=1/n;for(let i=0;i<n;i++){const dy=(i/(n-1)-.5)*13*k;if(name[0]==='B')y.drawImage(clapper,0,dy);y.drawImage(base,0,dy)}put('.fast .pic-'+name,c)}
  }
  const blob=await new Promise(r=>sheet.toBlob(r)),url=URL.createObjectURL(blob),ready=new Image();ready.src=url;await ready.decode();
  if(picKey!==key){URL.revokeObjectURL(url);return}
  const old=picURL;picURL=url;picStyle.textContent='.pic::before{background-image:url('+url+');background-size:'+COLS*100+'% '+ROWS*100+'%}\n'+rules.join('\n');picsOn=true;if(old)setTimeout(()=>URL.revokeObjectURL(old),1000);
  }catch(e){if(e!==0)console.warn('symbol pictures',e)}
}
addEventListener('resize',picsSoon);document.fonts?.ready.then(picsSoon);document.fonts?.addEventListener?.('loadingdone',picsSoon);

const cap=k=>k[0]+k.slice(1).toLowerCase();
// amounts shrink to fit their space (long credit, big jackpots) instead of running into each other
// ----- amounts -----
// Each amount keeps its exact value in data-v. On phones the row is symmetric: Credit | bet pill | Win,
// Credit and Win in mirrored equal columns at one shared size. Numbers are always shown in full, with cents;
// the font shrinks where they don't fit. Measuring makes the browser lay the page out, so it is done only for a number
// that changed, or when the layout may have (fitV).
const put=(e,t)=>{if(e.textContent!==t)e.textContent=t};
function setAmt(id,v){const e=$(id);e.dataset.v=v;put(e,fmt(v))}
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
let fitV=0;
const fitted=new WeakMap(),asFitted=(e,k='')=>{k=fitV+'|'+k+'|'+e.textContent;if(fitted.get(e)===k)return true;fitted.set(e,k);return false};
function fitNums(){
  const narrow=machine.classList.contains('narrow'),c=$('credit'),w=$('win'),both=[asFitted(c,narrow),asFitted(w,narrow)];
  if(!both[0]||!both[1]){
    if(narrow){for(const e of [c,w]){e.style.fontSize='';const room=e.clientWidth*.94,tw=textW(e);if(room&&tw>room)setFont(e,Math.max(11,parseFloat(getComputedStyle(e).fontSize)*room/tw))}
      // symmetric row: Credit and Win share the smaller of their two sizes
      const m=Math.min(parseFloat(getComputedStyle(c).fontSize),parseFloat(getComputedStyle(w).fontSize));setFont(c,m);setFont(w,m)}
    else{shrinkToFit(c,1);shrinkToFit(w,1)}}
  const b=$('bet'),bv=+b.dataset.v||0,bt=narrow&&Number.isInteger(bv)?bv.toLocaleString('en-US'):fmt(bv);put(b,bt);
  for(const e of [b,$('bet2'),...document.querySelectorAll('.jp span:last-child')])if(!asFitted(e,narrow))shrinkToFit(e,1);
  haloSoon();
}
// an amount while it counts: all digits are equally wide, so its size can only change when it gets longer
function countAmt(id,v){const e=$(id),t=fmt(v);if(t.length===e.textContent.length){e.dataset.v=v;e.textContent=t}else{setAmt(id,v);fitNums()}}
const countWin=v=>countAmt('win',v);
addEventListener('resize',()=>requestAnimationFrame(()=>{fitV++;readTextSize();fitNums()}));
// The jackpots' labels: bell, badge with its figure, and word, drawn as one small picture. As text the browser rounds each part to its own pixel, up to a
// pixel apart; drawn, the middle of the capitals, of the figure, of the badge and of the whole bell (with its clapper) are one line at every size.
// The outlines are Rubik ExtraBold (SIL Open Font License), 1000 units to the size: [width, outline]; capitals and figures are 700 high
const OUTLINE={"0":[699,"M349-10Q275-10 220 10Q165 30 129 65Q92 100 72 148Q52 195 49 250Q47 277 47 314Q46 351 47 389Q47 426 49 454Q52 509 73 556Q93 602 131 637Q169 671 223 691Q277 710 349 710Q420 710 475 691Q529 671 567 637Q604 602 625 556Q645 509 649 454Q651 426 651 389Q651 351 651 314Q651 277 649 250Q645 195 626 148Q606 100 569 65Q532 30 477 10Q422-10 349-10ZM349 161Q389 161 407 187Q425 213 426 255Q428 284 428 318Q428 352 428 387Q428 421 426 448Q425 488 408 515Q390 541 349 542Q308 541 291 515Q274 488 272 448Q271 421 271 387Q270 352 271 318Q271 284 272 255Q274 213 292 187Q309 161 349 161Z"],"1":[527,"M278 0Q267 0 260 8Q252 15 252 26L252 466L127 370Q117 364 108 366Q98 368 90 378L17 473Q12 482 14 493Q15 504 25 510L261 693Q266 697 271 699Q276 700 283 700L440 700Q451 700 459 693Q467 685 467 674L467 26Q467 15 459 8Q451 0 440 0Z"],"2":[677,"M64 0Q53 0 46 8Q38 15 38 26L38 113Q38 120 42 136Q45 152 63 165L121 220Q213 289 274 336Q335 383 366 418Q396 453 396 483Q396 507 385 525Q373 542 339 542Q314 542 299 531Q284 520 277 504Q269 488 265 474Q261 460 251 456Q241 451 228 451L72 451Q62 451 56 457Q50 463 50 472Q51 525 73 569Q94 612 132 645Q170 678 223 696Q275 713 338 713Q426 713 489 686Q552 659 586 610Q620 561 620 493Q620 441 596 397Q572 352 528 311Q484 270 424 227L375 179L609 179Q620 179 628 171Q635 163 635 152L635 26Q635 15 628 8Q620 0 609 0Z"],"3":[684,"M336-10Q253-10 195 10Q136 30 100 61Q63 91 46 126Q29 161 28 191Q28 200 34 207Q40 213 49 213L215 213Q228 213 235 209Q242 204 248 195Q255 183 267 175Q279 166 296 163Q313 159 337 159Q380 159 402 179Q424 198 424 230Q424 262 402 277Q380 291 339 291L221 291Q210 291 203 299Q195 307 195 317L195 386Q195 400 201 410Q206 419 213 423L364 530L94 530Q83 530 76 538Q68 546 68 556L68 674Q68 685 76 693Q83 700 94 700L580 700Q591 700 599 693Q606 685 606 674L606 568Q606 555 601 546Q596 537 589 532L454 422L458 420Q511 410 554 387Q597 363 622 321Q647 279 647 215Q647 147 607 97Q566 46 497 18Q427-10 336-10Z"],"G":[736,"M367-10Q268-10 197 21Q126 51 86 112Q46 173 43 263Q42 305 42 354Q42 402 43 445Q46 532 87 591Q127 650 199 680Q271 710 367 710Q444 710 504 692Q564 674 607 643Q649 612 672 574Q694 535 695 494Q695 485 689 479Q682 473 673 473L489 473Q479 473 473 476Q467 479 462 485Q457 495 447 508Q436 521 417 531Q398 540 367 540Q320 540 294 516Q268 492 266 440Q263 356 266 268Q268 211 296 186Q323 160 370 160Q401 160 426 170Q450 180 464 202Q478 223 478 257L478 267L407 267Q396 267 389 275Q381 283 381 293L381 386Q381 397 389 405Q396 412 407 412L670 412Q681 412 689 405Q697 397 697 386L697 264Q697 176 655 115Q613 54 539 22Q465-10 367-10Z"],"R":[707,"M88 0Q78 0 70 8Q62 15 62 26L62 674Q62 685 70 693Q78 700 88 700L373 700Q509 700 587 638Q664 576 664 465Q664 395 632 346Q600 297 548 269L678 33Q681 27 681 22Q681 13 675 7Q669 0 660 0L491 0Q472 0 462 10Q452 19 449 27L349 233L277 233L277 26Q277 15 270 8Q262 0 251 0ZM277 398L372 398Q407 398 424 418Q441 437 441 466Q441 496 425 517Q408 538 372 538L277 538Z"],"A":[735,"M26 0Q17 0 11 7Q5 13 5 22Q5 26 6 29L234 669Q238 680 248 690Q258 700 276 700L459 700Q478 700 488 690Q498 680 501 669L730 29Q731 26 731 22Q731 13 725 7Q718 0 709 0L555 0Q538 0 530 8Q522 16 519 23L488 107L247 107L216 23Q213 16 206 8Q198 0 180 0ZM293 276L442 276L367 501Z"],"N":[730,"M88 0Q78 0 70 8Q62 15 62 26L62 674Q62 685 70 693Q78 700 88 700L221 700Q239 700 247 692Q255 684 258 679L464 348L464 674Q464 685 472 693Q480 700 491 700L641 700Q652 700 660 693Q667 685 667 674L667 26Q667 15 660 8Q652 0 641 0L509 0Q491 0 483 9Q474 17 471 21L265 334L265 26Q265 15 258 8Q250 0 239 0Z"],"D":[728,"M88 0Q78 0 70 8Q62 15 62 26L62 674Q62 685 70 693Q78 700 88 700L362 700Q459 700 530 669Q601 637 642 576Q683 515 686 426Q688 383 688 350Q688 317 686 275Q682 181 644 120Q605 59 535 30Q465 0 367 0ZM277 170L362 170Q395 170 418 181Q441 192 454 216Q467 239 468 276Q469 305 470 328Q470 351 470 374Q469 397 468 425Q466 480 437 505Q407 530 357 530L277 530Z"],"M":[842,"M89 0Q78 0 70 8Q62 15 62 26L62 674Q62 685 70 693Q78 700 89 700L222 700Q240 700 249 690Q258 680 261 676L421 398L581 676Q584 680 593 690Q602 700 620 700L753 700Q764 700 772 693Q779 685 779 674L779 26Q779 15 772 8Q764 0 753 0L603 0Q592 0 585 8Q577 15 577 26L577 350L487 192Q482 184 474 176Q466 168 451 168L390 168Q376 168 368 176Q360 184 355 192L265 350L265 26Q265 15 258 8Q250 0 239 0Z"],"J":[686,"M320-10Q260-10 206 6Q152 21 110 51Q67 81 43 125Q18 169 17 227Q17 236 23 243Q29 249 38 249L208 249Q224 249 232 242Q239 235 245 219Q252 199 263 186Q273 172 289 166Q305 160 326 160Q365 160 387 185Q408 210 408 264L408 524L97 524Q86 524 79 532Q71 539 71 550L71 674Q71 685 79 693Q86 700 97 700L604 700Q615 700 623 693Q630 685 630 674L630 257Q630 168 590 109Q549 49 479 20Q408-10 320-10Z"],"O":[727,"M364-10Q268-10 198 20Q127 50 87 111Q46 171 43 261Q42 303 42 348Q42 392 43 436Q46 525 87 586Q127 647 198 679Q269 710 364 710Q458 710 529 679Q600 647 641 586Q682 525 684 436Q686 392 686 348Q686 303 684 261Q681 171 641 111Q600 50 530 20Q459-10 364-10ZM364 160Q406 160 433 186Q460 211 461 267Q463 310 463 351Q463 391 461 433Q460 470 448 494Q435 518 414 529Q392 540 364 540Q336 540 314 529Q292 518 280 494Q267 470 266 433Q265 391 265 351Q265 310 266 267Q268 211 295 186Q321 160 364 160Z"],"I":[346,"M88 0Q78 0 70 8Q62 15 62 26L62 674Q62 685 70 693Q78 700 88 700L258 700Q269 700 277 693Q284 685 284 674L284 26Q284 15 277 8Q269 0 258 0Z"],"x":[621,"M147 35L47 135Q40 143 40 154Q40 164 47 172L174 299L47 426Q40 434 40 445Q40 455 47 463L147 562Q155 570 166 570Q176 570 184 562L311 435L437 562Q445 569 456 569Q466 569 474 562L573 462Q581 455 581 444Q581 433 573 425L447 299L573 173Q581 165 581 155Q581 144 573 136L474 36Q466 29 456 29Q445 29 437 36L311 162L184 35Q176 28 166 28Q155 28 147 35Z"],"/":[557,"M44-84Q35-84 29-77Q22-71 22-62Q22-58 24-53L361 759Q365 769 375 778Q384 786 401 786L513 786Q522 786 529 780Q535 773 535 764Q535 760 532 755L193-57Q190-66 181-75Q172-84 153-84Z"]};
const drawText=(s,size,gap,x,mid,fill)=>{let d='';for(const c of s){const [w,p]=OUTLINE[c];d+=`<path transform="translate(${x.toFixed(2)} ${(mid+size*.35).toFixed(3)}) scale(${size/1000} ${-size/1000})" d="${p}"/>`;x+=w*size/1000+gap}return [`<g fill="${fill}">${d}</g>`,x-gap]};
function drawLabels(){
  const up=machine.classList.contains('narrow'),short=machine.classList.contains('short'),vw=innerWidth;
  // small phones: larger figures and words, so they stay readable once the game is scaled down
  const [sf,sw,sl]=vw<=300?[14.5,13,0]:vw<=330?[12.5,12,.3]:vw<=370?[10.5,11.5,.8]:[9.5,10.5,1.5];
  for(const k of JPS){const e=$('jp'+k).firstElementChild,txt=e.dataset.t,key=[txt,up,short,up&&sf].join();if(e.dataset.k===key)continue;e.dataset.k=key;
    // bell, room, figure, room at the badge's sides, room, word and the room between its letters; height
    const [bell,g1,fig,pad,g2,word,ls,h]=short?[19,3,13,3,3.4,12.6,0,19]:!up?[28,5.5,13,5,8,14,.8,28]:k==='GRAND'?[16,4,sf,4.4,5,vw<=300?13:12,vw<=300?2:3,16]:[14,4,sf,4.4,5,sw,sl,15],m=h/2,bh=Math.round(fig*1.4+2);
    let x=bell+g1;const [f,fx]=drawText(txt.replace('\u00d7','x'),fig,0,x+pad,m,'#fff'),bw=fx+pad-x,[w,wx]=drawText(k,word,ls,x+bw+g2,m,'currentColor');
    e.innerHTML=`<svg role="img" aria-label="${cap(k)} ${txt}" width="${wx.toFixed(2)}" height="${h}" viewBox="0 0 ${wx.toFixed(2)} ${h}"><g class="bl"><g transform="translate(0 ${(m-bell*.522).toFixed(3)}) scale(${bell/100})">${bellSvg(k,true).replace(/^<svg[^>]*>|<\/svg>$/g,'')}</g></g><rect class="bg" x="${(x+.5).toFixed(2)}" y="${(m-bh/2+.5).toFixed(2)}" width="${(bw-1).toFixed(2)}" height="${bh-1}" rx="${up?3.5:5.5}" fill="#000b" stroke="#fff6"/><g class="fg">${f}</g><g class="wd">${w}</g></svg>`}
}
function renderJps(n){
  const box=$('jps');
  if(!box.firstChild)box.innerHTML=JPS.map(k=>`<div class="jp ${k}" id="jp${k}"><span class="jb"></span><span></span></div>`).join('');
  for(const k of JPS){const e=$('jp'+k),need=Engine.NEED[k],got=n?Math.min(n[k],need):0,set=put;
    e.firstElementChild.dataset.t=n?got+'/'+need:need+'\u00d7';set(e.lastElementChild,fmt(Engine.jpValue(k,bet(),S.extra)));
    e.classList.toggle('done',!!n&&got>=need);e.classList.remove('flash')}
  drawLabels();
}
let creditRaf=0;
function renderBar(win){
  cancelAnimationFrame(creditRaf);
  setAmt('credit',S.credit);$('bet').dataset.v=bet();put($('bet2'),fmt(bet()));
  setAmt('win',win??owed);fitNums();
  $('winBox').classList.toggle('has',lastWin.length>0);
  const st=S.stats;
  $('stats').textContent=st.spins?`${st.spins.toLocaleString('en-US')} ${st.spins===1?'spin':'spins'} \u00b7 returned ${(st.won/st.bet*100).toFixed(1)}% of ${fmt(st.bet)} bet since the last reset`:'';
  const busy=phase!=='idle';
  $('betDn').disabled=busy||S.betIdx===0;$('betUp').disabled=$('max').disabled=busy||S.betIdx===BETS.length-1;$('refill').disabled=busy&&phase!=='gamble';
  renderSwitches();if(thTab==='game'&&thEl.classList.contains('show'))renderGame();
  $('gam').disabled=!(phase==='idle'&&owed>0&&!auto);
  const sp=$('spin'),col=!stage&&owed>0&&(phase==='gamble'||(phase==='idle'&&!auto));
  const [lab,hint]=stage==='reels'?['Stop','tap = quick stop']:stage?[rush?'Fast':'Skip','tap = speed up']
    :col?['Collect',phase==='gamble'?'take the win':'tap again = spin']:auto?['Auto',holding?'release = stop':'tap = stop auto']:['Start','hold = auto spin'];
  put(sp,lab);sp.title=hint.charAt(0).toUpperCase()+hint.slice(1);sp.setAttribute('aria-description',hint);sp.classList.toggle('collect',col);sp.classList.toggle('busy',!!stage);
  if(litBtn.textContent!==lab)litBtn.textContent=lab;litBtn.classList.toggle('collect',col);
  $('auto').classList.toggle('on',auto);$('turbo').classList.toggle('on',turbo);
  put($('sndTxt'),S.mute?'Muted':'Sound');$('sndWave').style.display=S.mute?'none':'';$('sndX').style.display=S.mute?'':'none';
}
// a message of the same kind changes only the line that is new; another kind of message comes in as a whole
const disp=(h,cls='')=>{const d=$('disp'),n=document.createElement('div');n.className='pop '+cls;n.innerHTML=h;const p=d.querySelector('.pop');
  if(p&&p.className===n.className){if(p.innerHTML===n.innerHTML)return;
    const a=[...p.children],b=[...n.children];if(a.length===2&&b.length===2&&b.every((e,i)=>e.classList[0]===a[i].classList[0])){b.forEach((e,i)=>{if(e.outerHTML!==a[i].outerHTML){a[i].id=e.id;a[i].innerHTML=e.innerHTML}});return}}
  p?p.replaceWith(n):d.append(n)};
// banner art behind the message: glow, two swinging bells, twinkling sparkles
{const deco=document.createElement('div');deco.className='deco';deco.setAttribute('aria-hidden','true');
  const bell='<i class="clap">'+SV(CLAP)+'</i>'+SV(body());
  // the sparkles stay around the bells: over the words they look like spots on the letters
  deco.innerHTML='<span class="bl">'+bell+'</span><span class="br">'+bell+'</span>'+
    [[3,20],[17,13],[2,70],[14,88],[97,24],[83,12],[98,72],[86,89]].map(([x,y],i)=>`<b style="left:${x}%;top:${y}%;animation-delay:${(Math.round((i*.37)%2.6*30)/30).toFixed(4)}s"></b>`).join('');
  $('disp').prepend(deco)}
// every banner state is two lines: a heading (same size as the title) and one line under it
const show2=(head,sub,cls='',id='')=>disp(`<div class="hd"${id?` id="${id}"`:''}>${head}</div><div class="sub">${sub}</div>`,cls);
const say=(head,sub,cls,id)=>{show2(head,sub,cls,id);if(id!=='cnt')hear(head+'. '+sub)};
// for a screen reader: the last thing said, once it has stood for a moment (a running count is left out, its end is told)
const said=document.createElement('div');said.id='said';said.setAttribute('role','status');document.body.append(said);let saidT=0;
const hear=h=>{clearTimeout(saidT);saidT=setTimeout(()=>{said.innerHTML=h},400)};
const logo=()=>{gambleBox(null);disp('<div class="hd blogo">Chime Rush 40</div><div class="sub">Good luck!</div>','idle')};

function countUp(el,to,ms,quiet){
  return new Promise(res=>{
    if(reduce||ms<=0){if(el.id==='win'){setAmt('win',to);fitNums()}else el.textContent=fmt(to);return res()}
    const st=performance.now();let last=0;
    const f=now=>{const p=rush?1:Math.min(1,(now-st)/ms);if(el.id==='win')countWin(to*p);else el.textContent=fmt(to*p);
      if(!quiet&&now-last>220){SFX.coin();last=now}
      p<1?requestAnimationFrame(f):res()};
    requestAnimationFrame(f);
  });
}

// ---------- money and lights that travel ----------
// Only a show on its own layer: the amounts are settled and saved before it, nothing waits for it, and a tap anywhere goes through it.
const fx=document.createElement('div');fx.id='fx';fx.setAttribute('aria-hidden','true');document.body.append(fx);
const noFly=()=>fx.replaceChildren();
function fly(cls,html,from,to,ms,{delay=0,size=.3,end=.7,dx=0}={}){
  if(reduce||rush||document.hidden||!from||!to)return;
  const a=from.getBoundingClientRect(),b=to.getBoundingClientRect();if(!a.width||!b.width)return;
  const e=document.createElement('i'),x=b.left+b.width/2-a.left-a.width/2,y=b.top+b.height/2-a.top-a.height/2,up=Math.min(60,Math.hypot(x,y)*.18),n=[];
  e.className=cls;e.innerHTML=html;e.style.cssText=`left:${a.left+a.width/2+dx}px;top:${a.top+a.height/2}px;font-size:${Math.max(11,a.height*size).toFixed(1)}px`;fx.append(e);
  // thrown: along a low arc, slow to leave and quick to arrive
  for(let i=0;i<=8;i++){const u=i/8,p=u*u*(1.6-.6*u);n.push({offset:u,transform:`translate(-50%,-50%) translate(${((x-dx)*p).toFixed(1)}px,${(y*p-up*4*p*(1-p)).toFixed(1)}px) scale(${(1+.25*Math.sin(Math.PI*u)-(1-end)*u).toFixed(3)})`,opacity:u===1?.2:1})}
  const an=e.animate(n,{duration:ms,delay,fill:'backwards'});if(delay){e.style.visibility='hidden';setTimeout(()=>e.style.visibility='',delay)}
  an.onfinish=()=>e.remove();
}
const bump=e=>{if(!reduce&&!rush&&e)e.animate([{transform:'scale(1)'},{transform:'scale(1.12)'},{transform:'scale(1)'}],180)};
// the win goes to the credit: a few coins, and Credit counts up from what it was; the next tap shows the exact credit at once
function toCredit(was){
  const now=S.credit,coins=Math.min(7,3+Math.floor(Math.log10(Math.max(1,now-was))*1.5));if(!(now>was)||reduce||document.hidden)return;
  for(let i=0;i<coins;i++)fly('fcoin','',$('win'),$('credit'),420,{delay:i*45,end:.8,dx:(i%3-1)*9});
  const t0=performance.now()+300,f=t=>{const p=Math.max(0,Math.min(1,(t-t0)/(coins*45+120)));countAmt('credit',was+(now-was)*p);if(p<1)creditRaf=requestAnimationFrame(f);else bump($('credit'))};
  countAmt('credit',was);creditRaf=requestAnimationFrame(f);
}

const setLines=(h,draw)=>{const l=$('lines');l.classList.remove('run');l.innerHTML=h;if(h&&draw&&!reduce){void l.clientWidth;l.classList.add('run')}};   // drawn from left to right the first time only: later turns just show it, which costs a waiting phone nothing
function clearLines(){clearInterval(lineTimer);lineTimer=null;$('lines').innerHTML='';document.querySelectorAll('.cell.hit,.cell.dim').forEach(e=>e.classList.remove('hit','dim'))}
const COLORS=['#ffe14d','#19e3c1','#ff5ecf','#7cf25a','#ff8a2a','#5ab8ff'];
// a lit tube behind the symbols, from edge to edge: bright up to the last symbol it pays, faint after it. Lines shown together lie side by side
const poly=(w,i=0,n=1)=>{const d=(i-(n-1)/2)*Math.min(11,56/n),p=Engine.LINES[w.line].map((r,c)=>[c*100+50,r*100+50+d]),col=COLORS[w.line%6],
  pts=a=>a.map(q=>q.join()).join(' '),on='M'+pts([[0,p[0][1]],...p.slice(0,w.n)]).replaceAll(' ','L'),
  off=[...p.slice(w.n-1),[500,p[4][1]]].map((q,i,a)=>{const z=a[i+1];if(!z)return '';const l=Math.hypot(z[0]-q[0],z[1]-q[1]),cut=m=>[q[0]+(z[0]-q[0])*m/l,q[1]+(z[1]-q[1])*m/l].map(v=>v.toFixed(1)).join();return `M${cut(i?26:0)}L${cut(i<a.length-2?l-26:l)}`}).join(''),
  tube=(a,o,x='')=>`<g opacity="${o}">${[['#000a',n>4?6:10],[col,n>4?3.5:6],['#fff',n>4?0:1.6]].map(([s,b])=>b?`<path d="${a}" fill="none" stroke="${s}" stroke-width="${b}" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/>`:'').join('')}</g>`;
  return tube(off,w.n<5?.28:1)+tube(on,1)};
function showWins(res){
  const list=[...res.wins.map(w=>({cells:w.cells,line:w.line,n:w.n,txt:`Line ${w.line+1}: ${w.n} &times; ${Engine.NAMES[w.sym]} pays ${fmt(w.pay)}`})),
    ...(res.scatter?[{cells:res.scatter.cells,txt:`${res.scatter.n} &times; scatter pays ${fmt(res.scatter.pay)}`}]:[])];
  clearInterval(lineTimer);lineTimer=null; // never leave an older cycle running
  if(!list.length)return;
  const all=()=>{document.querySelectorAll('.strip .cell').forEach(e=>{e.classList.add('dim');e.classList.remove('hit')})};
  all();
  list.forEach(w=>w.cells.forEach(([c,r])=>{const e=cellEl(c,r);e.classList.remove('dim');e.classList.add('hit');e.style.removeProperty('--lc')}));
  const lines=list.filter(w=>w.line!=null);setLines(lines.length>8?'':lines.map((w,i)=>poly(w,i,lines.length)).join(''),true);   // more than 8 at once are a tangle: the lit symbols first, then line by line
  if(list.length===1&&lines.length)list[0].cells.forEach(([c,r])=>cellEl(c,r).style.setProperty('--lc',COLORS[list[0].line%6]));
  let i=-1,turn=-1;
  lineTimer=setInterval(()=>{if(document.hidden||document.documentElement.classList.contains('menufull'))return; // nobody can see it
    turn++;i=(i+1)%list.length;const w=list[i];all();
    w.cells.forEach(([c,r])=>{const e=cellEl(c,r);e.classList.remove('dim');e.classList.add('hit');e.style.setProperty('--lc',w.line!=null?COLORS[w.line%6]:'#ffd24a')});
    if(list.length>1)setLines(w.line!=null?poly(w):'',lines.length>8&&turn<list.length);   // one line alone just stays
    if(phase==='idle'&&owed>0)show2(fmt(owed),w.txt);
  },1500);
}

// ---------- reels ----------
// How a reel turns, in symbols: a small pull back, up to speed, even speed, a short braking, a little past the stop and back.
// D: how far; dur: until it stands still; delay: it starts later but stops at the same time. Moves by transform alone.
function roll(el,D,dur,{delay=0,pull=true}={}){
  dur=Math.max(40,dur);const h=cellH(),a=pull?Math.min(80,dur*.1):0,b=pull?Math.min(130,dur*.2):0,d=Math.min(90,dur*.24),e=Math.min(36,dur*.12),f=Math.min(90,dur*.24),c=dur-delay-a-b-d-e-f,P=pull?.16:0,O=.11,v=(D+P)/(b/2+c+.65*d),K=[];
  const key=(t,x)=>K.push({offset:Math.min(1,t/dur),transform:`translateY(${((x-D)*h).toFixed(2)}px)`}),part=(t0,len,n,x)=>{if(len>0)for(let i=1;i<=n;i++)key(t0+len*i/n,x(i/n))};
  key(0,0);if(delay)key(delay,0);let t=delay,x0=0;
  part(t,a,4,u=>-P*Math.sin(u*Math.PI/2));t+=a;x0=-P;
  part(t,b,6,u=>x0+v*b*u*u/2);t+=b;x0+=v*b/2;
  key(t+c,x0+v*c);t+=c;x0+=v*c;
  part(t,d,5,u=>x0+v*d*(u-.35*u*u));t+=d;
  part(t,e,3,u=>D+O*(1-(1-u)*(1-u)));t+=e;
  part(t,f,6,u=>D+O*(1+Math.cos(u*Math.PI))/2);
  return el.animate(K,{duration:dur,fill:'both'});
}
// the symbol just outside the window, seen for a moment as the reel pulls back or runs a little past its stop
const near=(c,cls='')=>`<div class="cell${cls}">${sym(['C','L','O','P','G','M'][Math.random()*6|0])}</div>`;
// a bell swings once, at the moment it sounds
const ring=e=>{e=e&&(e.classList.contains('bell')?e:e.querySelector('.bell'));if(reduce||!e)return;if(e.classList.contains('ring')){e.classList.remove('ring');void e.offsetWidth}e.classList.add('ring')};
function animateReels(g){
  SFX.start();const stopHum=SFX.hum();
  let stopped=0;reelStops=[];
  return Promise.all(strips.map((s,c)=>new Promise(res=>{
    const dur=reduce?120:(turbo?240+c*80:620+c*220),N=turbo?2+c*2:[8,14,19,25,30][c];
    let done=false,an=null,hitT=0;
    // it hits the stop a moment before it stands still: that is when it sounds
    const hit=()=>{SFX.stop();let bell=false;g[c].forEach((x,r)=>{if(x.s==='B'){bell=true;ring(cellEl(c,r))}});if(bell)SFX.bell(.02,1046+c*90)};
    const finish=()=>{if(done)return;done=true;clearTimeout(hitT);
      if(reduce){s.innerHTML=g[c].map(x=>cellHTML(x)).join('');hit()}else{const r=document.createRange();r.setStartBefore(s.children[4]);r.setEndAfter(s.lastChild);r.deleteContents();an.cancel()}
      if(++stopped===5)stopHum();
      res()};
    const go=(D,ms,o)=>{if(an)an.cancel();an=roll(s,D,ms,o);clearTimeout(hitT);hitT=setTimeout(hit,ms-Math.min(110,ms*.3));return setTimeout(finish,ms)};
    let tid;
    if(reduce)tid=setTimeout(finish,dur);
    else{
      s.style.transform='none';
      s.innerHTML=[...g[c].map(x=>cellHTML(x)),...Array.from({length:N},()=>cellHTML(Engine.randomCell(c,Math.random),true)),...grid[c].map(x=>cellHTML(x)),near(c),near(c,' above')].join('');
      tid=go(N+4,dur,{delay:c*(turbo?12:32)});
    }
    // quick stop: the last few symbols go by at once, then the same firm stop
    reelStops[c]=delay=>{if(done)return;clearTimeout(tid);setTimeout(()=>{if(done)return;
      if(reduce)return finish();
      go(3,140,{pull:false})},delay)};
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
// a coin turning over, in pictures made once: it has a thickness, and its side shows as it turns; light from the upper left
const COIN_N=24;let coinPics=null;
function makeCoins(){
  if(coinPics)return coinPics;
  const dpr=Math.min(2,devicePixelRatio||1),R=Math.ceil(16*dpr),Z=R*2+4,cv=document.createElement('canvas'),x=cv.getContext('2d'),bell=new Path2D(BODY);cv.width=Z*COIN_N;cv.height=Z;
  const side=x.createLinearGradient(0,-R,0,R);side.addColorStop(0,'#e0981c');side.addColorStop(.5,'#9a5a08');side.addColorStop(1,'#5a2c00');
  const face=x.createLinearGradient(-R*.7,-R,R*.7,R);face.addColorStop(0,'#fff6c0');face.addColorStop(.45,'#ffc83a');face.addColorStop(1,'#b86a00');
  for(let i=0;i<COIN_N;i++){const a=(i+.5)/COIN_N*Math.PI,w=Math.abs(Math.cos(a))*(R-1),h=R*.13*Math.sin(a),d=i<COIN_N/2?1:-1;
    x.save();x.translate(i*Z+Z/2,Z/2);
    x.fillStyle=side;x.beginPath();x.ellipse(d*h,0,w,R-1,0,0,7);x.rect(-h,1-R,2*h,2*R-2);x.fill();x.beginPath();x.ellipse(-d*h,0,w,R-1,0,0,7);x.fill();
    if(w>1){x.translate(-d*h,0);x.scale(w/R,1);x.fillStyle=face;x.beginPath();x.arc(0,0,R-1,0,7);x.fill();
      x.lineWidth=R*.07;x.strokeStyle='#a35a00';x.beginPath();x.arc(0,0,R*.74,0,7);x.stroke();x.strokeStyle='#fff3b8';x.beginPath();x.arc(R*.03,R*.04,R*.7,.2,1.9);x.stroke();
      x.scale(R*.0095,R*.0095);x.translate(-50,-47);x.fillStyle='#fff0a8';x.translate(2,3);x.fill(bell);x.translate(-2,-3);x.fillStyle='#b06a08';x.fill(bell)}
    x.restore()}
  return coinPics={cv,Z};
}
const drawCoin=(ctx,c,r,a,tilt,x,y)=>{const i=Math.floor(((a%Math.PI)+Math.PI)%Math.PI/Math.PI*COIN_N)%COIN_N,q=Math.cos(tilt),s=Math.sin(tilt);ctx.setTransform(q,s,-s,q,x,y);ctx.drawImage(c.cv,i*c.Z,0,c.Z,c.Z,-r,-r,2*r,2*r)};
// full: the amount has already been counted in front of the player (Bell Rush), so it stands there at once
function celebrate(amount,b,jp=[],full=false){
  return new Promise(done=>{
    warmEnd();
    const ratio=amount/b,tier=TIERS.find(x=>ratio>=x[0]);
    const isJp=jp.length>0,name=isJp?jp.slice().sort((a,c)=>Engine.JP[c]-Engine.JP[a])[0]:null;
    const col=isJp?{GRAND:'#ff3b4a',MAJOR:'#22c24a',MINOR:'#3d73ff',MINI:'#b14cf0'}[name]:tier[2];
    cel.style.setProperty('--rc',col);
    const tEl=cel.querySelector('.tier'),sEl=cel.querySelector('.sub'),aEl=cel.querySelector('.amt');
    tEl.className='tier'+(isJp?' jp':'');tEl.textContent=isJp?cap(name)+' jackpot':tier[1];
    sEl.textContent=isJp?(jp.length>1?'+ '+jp.filter(k=>k!==name).map(cap).join(' + ')+(jp.length>2?' jackpots':' jackpot'):'Bell Rush'):(Math.floor(ratio).toLocaleString('en-US')+'\u00d7 your bet');
    aEl.textContent=fmt(full?amount:0);noFly();
    cel.classList.remove('ready');cel.classList.add('show');barNow();isJp?SFX.jackpot():SFX.win(true);
    // falling coins on a canvas
    const cv=cel.querySelector('canvas'),ctx=cv.getContext('2d'),dpr=Math.min(2,devicePixelRatio||1);
    let W,H;const size=()=>{W=cv.width=innerWidth*dpr;H=cv.height=innerHeight*dpr};size();addEventListener('resize',size);   // a phone turned meanwhile: the coins stay round
    const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const area=Math.min(1,innerWidth*innerHeight/(1100*800)),N=calm?14:Math.round((isJp?120:tier[0]>=50?100:tier[0]>=25?75:50)*(.35+.65*area)),cs=Math.min(1,Math.max(.55,innerWidth/900));
    const coins=Array.from({length:N},()=>({x:Math.random()*W,y:-Math.random()*H*1.2,vx:(Math.random()-.5)*2*dpr,vy:(2+Math.random()*4)*dpr,r:(8+Math.random()*8)*cs*dpr,t:Math.random()-.5,a:Math.random()*6.28,va:.05+Math.random()*.15}));
    const pics=makeCoins();
    let raf=0,alive=true,raining=true;if(full)setTimeout(()=>raining=false,1800);
    let prevT=0;
    // moved by time: the same speed on a 60, 90 or 120 Hz screen, the one it has at 60 (a long stall counts as at most 3 frames)
    // the coins fall for as long as the amount counts; then the last ones fall out of the picture
    const draw=now=>{if(!alive)return;const dt=prevT&&now?Math.min(3,(now-prevT)*60/1000):1;prevT=now||0;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H);let n=0;
      for(const c of coins){if(c.y-c.r>H){if(!raining)continue;c.y=-c.r*2;c.vy=(2+Math.random()*3)*dpr;c.x=Math.random()*W}
        n++;c.vy+=.12*dpr*dt;c.x+=c.vx*dt;c.y+=c.vy*dt;c.a+=c.va*dt;if(c.y>-c.r)drawCoin(ctx,pics,c.r,c.a,c.t,c.x,c.y)}
      raf=n?requestAnimationFrame(draw):0};
    draw();
    // count up all the way, then hold. A tap during the count speeds it up (never skips it);
    // the screen can only close once the full amount has been on screen for a moment.
    // The count starts as the amount comes into view, so it is seen from 0.00 on; that wait is part of the same total time.
    const seen=calm?0:350,ms=(isJp?4200:Math.min(5000,1800+ratio*45))-seen,HOLD=1000;let counting=true,lastCoin=0,closeT=0,pos=0,rate=1/ms,last=performance.now()+seen,shownAt=0;
    const step=now=>{if(!counting)return;pos=Math.min(1,pos+Math.max(0,now-last)*rate);last=Math.max(last,now);aEl.textContent=fmt(amount*(1-Math.pow(1-pos,3)));
      if(pos&&now-lastCoin>240){SFX.coin();lastCoin=now}
      if(pos<1)requestAnimationFrame(step);else finish()};
    const hurry=()=>{rate=Math.max(rate,(1-pos)/700)};
    const finish=()=>{if(!counting)return;counting=false;aEl.textContent=fmt(amount);shownAt=performance.now();if(!full)raining=false;setTimeout(()=>cel.classList.add('ready'),HOLD);cel.classList.remove('pulse');void cel.offsetWidth;cel.classList.add('pulse');closeT=setTimeout(close,auto?1600:3500)};
    const close=()=>{clearTimeout(closeT);alive=false;cancelAnimationFrame(raf);cel.classList.remove('show','pulse','ready');barNow();cel.onpointerdown=null;removeEventListener('resize',size);removeEventListener('keydown',key,true);done()};
    const tap=()=>{if(counting)hurry();else if(performance.now()-shownAt>=HOLD)close()};
    const key=e=>{if(e.code==='Space'||e.code==='Enter'||e.code==='Escape'){e.preventDefault();e.stopPropagation();tap()}};
    cel.onpointerdown=e=>{e.preventDefault();tap()};addEventListener('keydown',key,true);
    full?finish():requestAnimationFrame(step);
  });
}

// the win screen's effects, drawn once ahead at 1% while the game waits: the browser prepares them then, not as the first big win opens
let warmT=0;
const warmEnd=()=>{clearTimeout(warmT);if(!cel.classList.contains('warm'))return;cel.classList.remove('warm');cel.removeAttribute('aria-hidden');cel.querySelector('.tier').textContent='';cel.querySelector('.amt').textContent=fmt(0)};
function warmWin(tries=20){
  if(phase!=='idle'||document.hidden||document.querySelector('.ov.show,#cel.show')){if(tries)setTimeout(warmWin,1000,tries-1);return}
  const cv=cel.querySelector('canvas'),x=cv.getContext('2d'),dpr=Math.min(2,devicePixelRatio||1);
  cel.style.setProperty('--rc','#ffc83a');cel.querySelector('.tier').textContent='Big win';cel.setAttribute('aria-hidden','true');
  cv.width=innerWidth*dpr;cv.height=innerHeight*dpr;cel.classList.add('warm');
  const pics=makeCoins();let n=0;const draw=()=>{if(!cel.classList.contains('warm'))return;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,cv.width,cv.height);
    for(let i=0;i<8;i++)drawCoin(x,pics,(6+i)*dpr,i*.4,i*.1,(i+1)*40*dpr,(60+n*3)*dpr);
    cel.querySelector('.amt').textContent=fmt(n+++.5);requestAnimationFrame(draw)};
  draw();warmT=setTimeout(warmEnd,450);
}
document.fonts?.ready.then(()=>setTimeout(warmWin,1300));

// coloured bells that came against those a jackpot needs: '1 of 2 Major bells', and '2 Mini bells, 1 needed' where more came
const jpBells=(k,n)=>{const need=Engine.NEED[k],w=n=>`${cap(k)} bell${n===1?'':'s'}`;return n>need?`${n} ${w(n)}, ${need} needed`:`${n} of ${need} ${w(need)}`};
const times=n=>n.toLocaleString('en-US');
async function spin(){
  warmEnd();
  if(phase!=='idle')return;
  if(owed>0&&!auto){const was=S.credit;SFX.collect();collect();clearLines();logo();renderBar();toCredit(was);return}
  noFly();collect();clearLines();
  const b=bet();
  if(S.credit<b){auto=false;const where=$('th').classList.contains('hasGame')?' in the Menu':'';
    S.credit<BETS[0]?say('Out of credit',`Not enough for any bet: reset to 5,000${where}`):say('Low credit',`Not enough for this bet: lower it or reset to 5,000${where}`);renderBar();return}
  S.credit-=b;got=0;lastWin=[];S.stats.spins++;S.stats.bet+=b;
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
  lastWin=[...res.wins.map(w=>({line:w.line,n:w.n,what:`Line&nbsp;${w.line+1}: ${w.n}&nbsp;&times;&nbsp;${Engine.NAMES[w.sym]}${w.cells.some(([c,r])=>g[c][r].s==='W')?' (wild helped)':''}`,calc:`${times(Engine.PAY[w.sym][w.n])}&nbsp;&times;&nbsp;${fmtLine(lb)}`,amt:w.pay})),
    ...(res.scatter?[{what:`${res.scatter.n} &times; Dollar scatter, anywhere`,calc:`${Engine.SCAT[Math.min(res.scatter.n,5)]}&nbsp;&times;&nbsp;${fmt(b)}`,amt:res.scatter.pay}]:[])];
  lastBet=b;
  if(Engine.bellCount(g)>=Engine.TRIGGER){
    setStage('feature');
    const line=win;
    if(win){pay(win);if(win>=b)SFX.win(false);renderBar();say(fmt(win),'Line win: Bell Rush next');showWins(res);await sleep(1600);clearLines();win=0}
    win+=await feature(g,b,fx);
    if(win>0)pay(win);
    if(lastFeatureJp.length||win>=b*10){await celebrate(win,b,lastFeatureJp,true);renderBar()}
    if(line)say(fmt(owed),`Bell Rush ${fmt(win)} + lines ${fmt(line)}`,'bigwin');
  }else if(win>0){
    pay(win);
    const big=win>=b*10,quiet=win<b;   // less than the bet came back: it is counted, not celebrated
    showWins(res);
    // first the symbols that won, then the win screen over them
    if(big){stage='show';renderBar(0);await sleep(800);await celebrate(win,b);rush=true}else if(!quiet)SFX.win(false);
    say('0.00',big?'Big win!':'Win',big?'bigwin':'','cnt');
    const ms=Math.min(2200,250+win/b*60);setStage('count');
    await Promise.all([countUp($('cnt'),owed,ms,quiet),countUp($('win'),owed,ms,quiet)]);
    hear(`Win ${fmt(owed)}`);
  }
  if(!win&&!owed){if(Engine.bellCount(g)===Engine.TRIGGER-1)say(`${Engine.TRIGGER-1} bells`,`Bell Rush needs ${Engine.TRIGGER}`);
    else{if(Engine.bellCount(g)<Engine.TRIGGER)logo();hear('No win')}}
  phase='idle';stage=null;rush=false;pend=0;pendReset=[];save();renderBar();
  if(auto)setTimeout(()=>{if(auto&&phase==='idle')spin()},win>=b*20?2600:win?1300:350);
}

// One place's own reel: it turns, slows down and stops on x, a bell or a symbol that pays nothing. hit: at the moment it stops
const FRUIT=['C','L','O','P','G','M','S'],mcHTML=x=>x.s==='B'?bellHTML(x):sym(x.s);
function turnPlace(c,r,x,ms,pull,hit){
  const e=cellEl(c,r),m=e.firstElementChild,steps=Math.max(3,Math.round(ms/75)),was=m.innerHTML;let an=null,hitT=0,endT=0,over=null;
  const rest=()=>{while(m.children.length>1)m.lastChild.remove();an.cancel();e.classList.remove('turning');over()};
  const go=(D,t,o)=>{if(an)an.cancel();an=roll(m,D,t,o);clearTimeout(hitT);clearTimeout(endT);hitT=setTimeout(()=>{hitT=0;if(x.s==='B'){e.className='cell B held turning';ring(m.querySelector('.bell'))}hit(e)},t-Math.min(110,t*.3));endT=setTimeout(rest,t)};
  const mc=(h,cls='')=>`<div class="mc${cls}">${h}</div>`,any=()=>sym(FRUIT[Math.random()*7|0]);
  m.innerHTML=mc(mcHTML(x))+Array.from({length:steps-1},()=>mc(any(),' fast')).join('')+was+mc(any())+mc(any(),' above');
  const done=new Promise(res=>over=res),at=performance.now();go(steps,ms,{pull});
  // told to stop early (a tap, or Turbo switched on meanwhile): the last two go by, then the same stop
  return {done,stop(){if(hitT&&ms-(performance.now()-at)>150)go(2,110,{pull:false})}};
}
async function feature(g,b,fx){
  let k=0;const rng=()=>k<fx.seq.length?fx.seq[k++]:Math.random(); // the respins settled when the spin started
  phase='feature';renderBar();
  const cells=Engine.featureStart(g),wa=reelsEl.parentNode,bells=()=>cells.flatMap((col,c)=>col.flatMap((x,r)=>x.s==='B'?[[c,r,x]]:[]));
  // places without a bell keep showing the symbol from the triggering spin
  cells.forEach((col,c)=>col.forEach((x,r)=>{if(x.s==='X')x.under=g[c][r].s}));
  // a coloured bell sends a light to its jackpot, whose count goes up as it arrives
  const light=(c,r,jp)=>{const ms=rush?0:turbo?160:420;fly('spark '+jp,'',cellEl(c,r),$('jp'+jp).querySelector('.bl'),ms,{end:.5});setTimeout(()=>{if(phase==='feature'&&counting){renderJps(Engine.jpCount(cells));bump($('jp'+jp).querySelector('.jb'))}},ms)};
  let counting=true;
  for(const [c,r] of bells()){cellEl(c,r).classList.add('hit');ring(cellEl(c,r))}
  SFX.fanfare();say('Bell Rush!','3 respins: every new bell resets them','bigwin');
  await sleep(1900);
  reelsEl.classList.add('feat');wa.classList.add('feat');
  drawGrid(cells.map(col=>col.map(x=>x.s==='B'?{...x,held:true}:x)));renderJps(Engine.jpCount(cells));
  for(const [c,r,x] of bells())if(x.jp)light(c,r,x.jp);
  let spins=3;
  const show=()=>say(`${Engine.bellCount(cells)} bells`,`${spins} ${spins===1?'respin':'respins'} left &middot; held bells stay`);
  show();await sleep(700);
  while(spins>0&&Engine.bellCount(cells)<20){
    spins--;show();SFX.respin();
    const empties=[];cells.forEach((col,c)=>col.forEach((x,r)=>{if(x.s==='X')empties.push([c,r])}));
    const add=Engine.respinStep(cells,rng),f=rush?.2:turbo?1/3:1,cols=[...new Set(empties.map(p=>p[0]))],turns=[];
    if(!reduce)for(const [c,r] of empties){const x=cells[c][r],i=cols.indexOf(c);
      // what it stops on without a bell pays nothing: reel 1 and reel 2 never show the same symbol, so no line can seem to win
      if(x.s==='X')x.under=(c===0?['C','L','O','P']:c===1?['G','M','S']:FRUIT)[Math.random()*(c===0?4:c===1?3:7)|0];
      turns.push([c,turnPlace(c,r,x.s==='B'?x:{s:x.under},(500+170*(i+1))*f,!rush,()=>landed(c,r,x))])}
    const landed=(c,r,x)=>{if(x.s==='B'){SFX.bell(0,x.jp?1568:1046+r*130);if(x.jp)light(c,r,x.jp)}};
    await sleep(500);
    for(const c of cols){
      await sleep(170);
      if(reduce)for(const [,r] of empties.filter(p=>p[0]===c)){const x=cells[c][r];if(x.s==='B'){strips[c].children[r].outerHTML=cellHTML({...x,held:true});landed(c,r,x)}}
      for(const [k,t] of turns)if(k===c)t.stop();
      SFX.stop();
    }
    await Promise.all(turns.map(t=>t[1].done));
    if(add.length)spins=3;
    show();await sleep(add.length?700:500);
  }
  counting=false;renderJps(Engine.jpCount(cells));
  const ft=fx.ft,won=ft.won,screen=won.length>0||ft.total>=b*10;   // screen: the win screen follows and brings the music
  let sum=0,late=0;const before=owed;
  say('0.00','Collecting the bells','','cnt');
  // each amount leaves its bell or its jackpot and is added as it arrives
  for(const it of ft.items){
    const e=it.c!=null?cellEl(it.c,it.r):$('jp'+it.jp),ms=it.jp?600:turbo?90:240,quick=reduce||rush||it.jpBell||document.hidden,add=()=>{sum+=it.amt;const el=$('cnt');if(el)el.textContent=fmt(sum);countWin(before+sum)};
    if(it.c!=null){ring(e);e.classList.add('paid')}
    if(it.jp){e.classList.add('flash');SFX.peal()}else if(!it.jpBell)SFX.coin();
    if(quick)add();else{fly('fv',it.jp?fmt(it.amt):bellAmt(it.amt),it.jp?e.lastElementChild:e.querySelector('.v'),$('win'),ms,{size:it.jp?.9:.95});late=Math.max(late,performance.now()+ms);setTimeout(add,ms)}
    await sleep(it.jp?1000:170);
  }
  // the last amounts are still on their way; their time comes off the pause below
  const wait=Math.max(0,late-performance.now());if(wait){await new Promise(r=>setTimeout(r,wait+20))}
  // breakdown: value bells grouped by value, then jackpots, then coloured bells that fell short
  const byV={};ft.items.filter(i=>i.c!=null&&!i.jpBell).forEach(i=>{byV[i.amt]=(byV[i.amt]||0)+1});
  Object.keys(byV).map(Number).sort((a,b)=>b-a).forEach(v=>lastWin.push({what:`${byV[v]} &times; bell ${fmt(v)}`,calc:`${v/b}&nbsp;&times;&nbsp;bet${byV[v]>1?' each':''}`,amt:v*byV[v]}));
  ft.items.filter(i=>i.jp).forEach(i=>lastWin.push({what:`${cap(i.jp)} jackpot`,calc:ft.full&&i.jp==='GRAND'&&ft.count.GRAND<Engine.NEED.GRAND?'all 20 spots filled':jpBells(i.jp,ft.count[i.jp]),amt:i.amt}));
  Object.keys(Engine.NEED).filter(k=>ft.count[k]&&!won.includes(k)).forEach(k=>lastWin.push({what:jpBells(k,ft.count[k]),calc:'not enough for the jackpot',amt:0}));
  if(won.includes('MAJOR'))S.extra.MAJOR=0;
  if(won.includes('GRAND'))S.extra.GRAND=0;
  pendReset=[];
  renderJps();screen?SFX.collect():SFX.win(true);
  say(fmt(ft.total),`${ft.full?'Full screen':`${Engine.bellCount(cells)} bells`} &middot; ${won.length?(won.length>1?'Jackpots: ':'Jackpot: ')+won.map(cap).join(', '):'Bell Rush complete'}`,'bigwin');
  await sleep(2400-wait);
  reelsEl.classList.remove('feat');wa.classList.remove('feat');
  // what stands there at the end is what the next spin starts from
  grid=cells.map(col=>col.map(x=>x.s==='B'?x:{s:x.under}));drawGrid(grid);
  lastFeatureJp=ft.won.slice();
  return ft.total;
}

// ---------- gamble ----------
function startGamble(){
  if(phase!=='idle'||owed<=0||auto)return;
  noFly();phase='gamble';gstep=0;clearLines();SFX.fan();renderGamble();renderBar();
}
// the gamble sits on the reels, which blur behind it; the banner above only says what to do
function gambleBox(h){
  const wa=document.querySelector('.win-area');let g=$('gbox');
  if(h==null){lostEnd=null;if(g){g.id='';g.className='gout';setTimeout(()=>g.remove(),220)}wa.classList.remove('gambling');backNow();return}
  if(!g){g=document.createElement('div');g.id='gbox';g.setAttribute('role','dialog');g.setAttribute('aria-label','Gamble');wa.append(g)}
  wa.classList.add('gambling');g.innerHTML=h;backNow();
}
// the four suits, drawn: letters for them are missing in the game's font
const SUIT={'\u2665':['Hearts','M50 88C22 66 8 50 8 32C8 18 18 9 30 9C39 9 46 14 50 22C54 14 61 9 70 9C82 9 92 18 92 32C92 50 78 66 50 88z'],'\u2666':['Diamonds','M50 6L84 50L50 94L16 50z'],
  '\u2660':['Spades','M50 6C66 28 90 42 90 60C90 72 81 80 70 80C64 80 58 77 54 72C55 82 59 89 66 94H34C41 89 45 82 46 72C42 77 36 80 30 80C19 80 10 72 10 60C10 42 34 28 50 6z'],
  '\u2663':['Clubs','M50 6C62 6 71 15 71 27C71 32 69 37 66 41C68 40 71 40 73 40C85 40 94 49 94 60C94 72 85 80 73 80C65 80 58 76 54 70C55 81 59 89 66 94H34C41 89 45 81 46 70C42 76 35 80 27 80C15 80 6 72 6 60C6 49 15 40 27 40C29 40 32 40 34 41C31 37 29 32 29 27C29 15 38 6 50 6z']};
const RANKS=['A','2','3','4','5','6','7','8','9','10','J','Q','K'],rankName=r=>({A:'Ace',J:'Jack',Q:'Queen',K:'King'})[r]||r;
const suitSvg=s=>`<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${SUIT[s][1]}" fill="currentColor"/></svg>`;
const cardFace=h=>{const k=`<b>${h.rank||''}</b>${suitSvg(h.s)}`;return `<span class="ix">${k}</span><span class="pip">${suitSvg(h.s)}</span><span class="ix low">${k}</span>`};
const histHTML=()=>ghist.map(h=>`<i class="${h.red?'r':''}"><b>${h.rank||''}</b>${suitSvg(h.s)}</i>`).join('');
const stake=()=>`${fmt(owed)} &rarr; ${fmt(owed*2)}`;
// a pack lies face down; the card to guess is its top one
function renderGamble(){
  say('Gamble','Red or black: double it or lose it');
  gambleBox(`<div class="pack"><div class="card"><span class="back"></span><span class="front"></span></div></div><div class="lbl">${stake()}</div>
  <div class="gbtns"><button class="key red" id="gRed">Red</button><button class="key" id="gBlk">Black</button></div>
  <div class="hist">${histHTML()}</div>`);
  $('gRed').onclick=()=>guess(true);$('gBlk').onclick=()=>guess(false);
}
async function guess(red){
  if(phase!=='gamble'||$('gRed').disabled)return;
  const suits=[['\u2665',1],['\u2666',1],['\u2660',0],['\u2663',0]],s=suits[Math.random()*4|0],card={s:s[0],red:!!s[1],rank:RANKS[Math.random()*13|0]};   // the value is only for the picture
  ghist=[card,...ghist].slice(0,6);
  const before=owed,won=card.red===red,box=$('gbox'),q=x=>box.querySelector(x),here=()=>$('gbox')===box;   // not here: the win was taken meanwhile, this gamble is over
  if(won){owed*=2;gstep++;S.stats.won+=before;lastWin.push({what:'Gamble: right colour',calc:'win &times; 2',amt:before})}else{S.stats.won-=before;owed=0;lastWin.push({what:'Gamble: wrong colour',calc:'win lost',amt:-before})}
  save();
  // settled and saved; now the card turns over, and only then the numbers say what it was
  $('gRed').disabled=$('gBlk').disabled=true;SFX.card();
  const el=q('.card');q('.front').innerHTML=cardFace(card);q('.front').classList.toggle('r',card.red);el.classList.add('face');
  const t0=performance.now(),until=ms=>new Promise(r=>setTimeout(r,(turbo?ms/3:ms)-(performance.now()-t0)));
  await until(reduce?0:190);if(!here())return;
  won?owed<lastBet?SFX.bell():SFX.win(false):SFX.lose();
  const l=q('.lbl');l.className='lbl '+(won?'won':'lost');l.textContent=won?`Right! ${fmt(owed)}`:`Wrong colour: ${fmt(before)} lost`;hear(l.textContent);renderBar();
  if(!won)lostEnd=()=>{phase='idle';gambleBox(null);say('Lost',`The card was the ${rankName(card.rank)} of ${SUIT[card.s][0]}`);renderBar();if(auto)setTimeout(()=>{if(auto&&phase==='idle')spin()},350)};
  await until(680);if(!here())return;
  if(won&&gstep<5&&!reduce){   // it goes to the cards already drawn, and the next one lies there
    const h=q('.hist'),a=el.getBoundingClientRect(),gap=h.children.length?h.firstElementChild.getBoundingClientRect():null,b=h.getBoundingClientRect(),k=el.offsetWidth/a.width,w=gap?gap.width:26/k;
    const x=((gap?gap.left:b.left+b.width/2-w/2)+w/2-a.left-a.width/2)*k,y=(b.top+b.height/2-a.top-a.height/2)*k;
    el.animate([{transform:'rotateY(180deg)'},{transform:`translate(${x}px,${y}px) scale(${w/a.width}) rotateY(180deg)`}],{duration:turbo?70:210,easing:'ease-in',fill:'forwards'})}
  await until(900);if(!here())return;
  if(!won){lostEnd();return}
  if(gstep>=5){endGamble();return}
  renderGamble();
}
// START, Auto and Back while a card is up: the win is taken; a lost card, once it has been shown, is put away
let lostEnd=null;
function leaveGamble(){if(owed>0){endGamble();return 'taken'}if(lostEnd){lostEnd();return 'lost'}}
function endGamble(){const was=S.credit;phase='idle';gambleBox(null);SFX.collect();collect();logo();renderBar();toCredit(was)}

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
  $('wdList').innerHTML=lastWin.map(x=>`<tr><td><div class="wl">${x.line!=null?lineSvg(x.line,x.n):''}<span>${x.what}</span></div></td><td>${x.calc}</td><td>${x.amt<0?'&minus;'+fmtLine(-x.amt):fmtLine(x.amt)}</td></tr>`).join('')+`<tr class="tot"><td>Total</td><td></td><td>${fmtLine(tot)}</td></tr>`;
  $('wdBet').textContent=`Total bet ${fmt(lastBet)} · line bet ${fmtLine(lastBet/40)} (total\u00a0bet\u00a0÷\u00a040\u00a0lines)`;
  $('wd').classList.add('show');$('wd').querySelector('.sheet').scrollTop=0;$('wdClose').focus({preventScroll:true});
}
$('winBox').onclick=openWd;$('wdClose').onclick=$('wdX').onclick=()=>$('wd').classList.remove('show');
$('wd').onclick=e=>{if(e.target.id==='wd')$('wd').classList.remove('show')};

// ---------- rules (a tab in the Menu): prizes follow the current bet ----------
// 96.2% (give or take 0.2) in the simulation, which pays Major and Grand at their starting value. The 0.6% of every bet that spin() adds to
// their meters comes on top of it. Neither the size of the bet nor Gamble (an even chance to double) changes it.
const RTP='96% of total bet over the long run, plus the 0.6% of every bet that feeds the Major and Grand meters';
let rulesFor=0;   // the bet they were written for: nothing else changes them
function renderRules(){
  const b=bet(),lb=b/40;if(b===rulesFor)return;rulesFor=b;$('ptBet').textContent=fmt(b);
  const row=(n,f,a)=>`<tr><td class="n">${n}</td><td class="f">${f}</td><td class="a">${a}</td></tr>`;
  $('pt').innerHTML=['S','G','M','C','L','O','P'].map(k=>`<div>${ART[k]}<table>${[5,4,3].map(n=>row(n+'&times;',times(Engine.PAY[k][n])+' &times; '+fmtLine(lb),fmtLine(lb*Engine.PAY[k][n]))).join('')}</table></div>`).join('')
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
const openMenu=k=>{renderThemes();$('th').classList.add('show');setThTab(k);$('thX').focus({preventScroll:true})};
$('themes').onclick=()=>openMenu('look');
$('thX').onclick=()=>$('thClose').click();
$('thClose').onclick=()=>$('th').classList.remove('show');
$('th').onclick=e=>{
  if(e.target.id==='th'){$('th').classList.remove('show');return}
  const b=e.target.closest('.opt');if(!b)return;
  if(b.dataset.vis){P.vis=b.dataset.vis;applyVis();}
  if(b.dataset.snd){P.snd=b.dataset.snd;applySnd();loadJingles();setTimeout(sample,250)}
  savePrefs();renderThemes();fitTab();
};
$('vol').oninput=e=>{P.vol=+e.target.value;applySnd();$('volOut').textContent=P.vol+'%';savePrefs()};
$('vol').onchange=()=>SFX.win(false);
$('thTest').onclick=sample;
const goFull=async()=>{try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen()}catch{$('fs').title=$('fsHelp').textContent='Not available here';$('fs').disabled=true;if(phase==='idle'&&!owed)say('Full screen','Not available in this browser')}};
$('fs').onclick=goFull;
addEventListener('fullscreenchange',()=>{if(grid)renderBar()});

// ---------- the Menu's Game tab: what is being played, the numbers since the last reset, quick settings ----------
// a tile's number shrinks with its width in letter sizes (--em) so any amount fits: counted for a wider font than the game's own,
// because the first words on a slow line, or without one, are shown in the phone's font
// Some screens (Chrome on Linux) also round every letter to a whole pixel, which adds up in a long amount in small type: it gets 4% more
const emW=v=>([...v].reduce((a,c)=>a+(/[.,]/.test(c)?.375:c==='%'?1.3:.73),0)*(v.length>8?1.04:1)).toFixed(2);
const tile=(v,l,c='')=>`<div class="tile ${c}"><b style="--em:${emW(v)}">${v}</b><small>${l}</small></div>`;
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
const setBet=i=>{if(phase!=='idle')return;const was=S.credit;collect();clearLines();logo();S.betIdx=Math.max(0,Math.min(BETS.length-1,i));renderJps();drawGrid(grid);renderBar();toCredit(was);save()};
// START: tap acts at once (spin / quick stop / skip / collect); holding it keeps spinning until released
let holding=false,holdTimer=null,pressed=false;
function press(){
  if(pressed)return;pressed=true;unlock();
  if(stage==='reels')quickStop();
  else if(stage){rush=true;wake();renderBar()}
  else if(phase==='gamble'){if(leaveGamble()==='lost')spin()}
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
addEventListener('blur',release);   // let go of in another window: no key-up comes
$('betUp').onclick=()=>setBet(S.betIdx+1);
$('betDn').onclick=()=>setBet(S.betIdx-1);
$('max').onclick=()=>setBet(BETS.length-1);
$('auto').onclick=()=>{auto=!auto;if(auto&&phase==='gamble')leaveGamble();renderBar();if(auto&&phase==='idle')spin()};
$('turbo').onclick=()=>{turbo=!turbo;S.turbo=turbo;save();renderBar()};
$('gam').onclick=()=>{startGamble()};
$('info').onclick=()=>openMenu('rules');   // desktop: the Rules button outside the Menu
$('more').onclick=()=>openMenu('game');
$('snd').onclick=()=>{S.mute=!S.mute;applySnd();renderBar();save()};
$('refill').onclick=()=>{if(phase!=='idle'&&phase!=='gamble')return;auto=false;phase='idle';owed=0;S.credit=5000;S.stats=newStats();lastWin=[];clearLines();logo();renderBar();save()};
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;   // the browser's own: Ctrl+R must not guess red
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
  readTextSize();renderJps();drawGrid(grid);logo();$('disp').querySelector('.pop').style.animation='none';renderBar();fit();fitNums();   // the first title is there with the rest, not faded in after it
}
window.claude?.hot?.snapshot?.(saved);
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data??{});
// the finished screen at once: with its own letters if they come within half a second, so nothing shifts
Promise.race([document.fonts?.ready,new Promise(r=>setTimeout(r,500))]).then(()=>{fitV++;fit();fitNums();window.gameReady?.()});
document.fonts?.ready.then(()=>{fitV++;fit();fitNums();fitTab()});
// web fonts can arrive after 'ready'; amounts are measured with the real font, so refit when any font finishes loading
document.fonts?.addEventListener?.('loadingdone',()=>requestAnimationFrame(()=>{fitV++;fitNums()}));
// automated tests (tests/ui.html) open the page with ?test and read game state through this; off otherwise
if(/[?&]test\b/.test(location.search))window.__game=src=>eval(src);
// installable app: works when hosted on your own https site (blocked inside the claude.ai viewer)
try{if('serviceWorker' in navigator&&!window.Capacitor&&(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1'))navigator.serviceWorker.register('sw.js').catch(()=>{})}catch{}
}

showVersion(document.getElementById('ver'));
