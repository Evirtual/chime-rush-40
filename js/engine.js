const Engine=(()=>{
const LINES=[[0,0,0,0,0],[1,1,1,1,1],[2,2,2,2,2],[3,3,3,3,3],[0,1,2,1,0],[1,2,3,2,1],[3,2,1,2,3],[2,1,0,1,2],
[0,1,0,1,0],[1,0,1,0,1],[1,2,1,2,1],[2,1,2,1,2],[2,3,2,3,2],[3,2,3,2,3],[0,0,1,0,0],[1,1,0,1,1],[1,1,2,1,1],[2,2,1,2,2],
[2,2,3,2,2],[3,3,2,3,3],[0,1,1,1,0],[1,0,0,0,1],[1,2,2,2,1],[2,1,1,1,2],[2,3,3,3,2],[3,2,2,2,3],[0,0,1,2,2],[1,1,2,3,3],
[3,3,2,1,1],[2,2,1,0,0],[0,1,2,3,3],[3,2,1,0,0],[0,0,0,1,2],[3,3,3,2,1],[1,0,1,2,1],[2,3,2,1,2],[2,1,1,1,0],[1,2,2,2,3],
[0,1,2,2,2],[3,2,1,1,1]];
// symbol: per-reel weights
const W={C:[20,20,20,20,20],L:[17,17,17,17,17],O:[17,17,17,17,17],P:[15,15,15,15,15],G:[10,10,10,10,10],
M:[9,9,9,9,9],S:[5,5,5,5,5],W:[0,4,4,4,0],D:[3,3,3,3,3],B:[10,10,10,10,10]};
// line pays in line-bet units (line bet = bet / 40)
const PAY={C:{3:10,4:25,5:100},L:{3:10,4:25,5:100},O:{3:10,4:25,5:100},P:{3:10,4:25,5:100},
G:{3:25,4:75,5:250},M:{3:25,4:75,5:250},S:{3:50,4:250,5:1000}};
const SCAT={3:3,4:10,5:40}; // x total bet
const NAMES={C:'Cherry',L:'Lemon',O:'Orange',P:'Plum',G:'Grapes',M:'Melon',S:'Seven',W:'Wild',D:'Dollar scatter',B:'Bell'};
// bell outcomes: number = x bet, string = jackpot
const BELL=[[1,28],[2,24],[3,15],[4,10],[5,8],[8,5],[10,3],[15,2],[20,1],[25,.6],['MINI',1.5],['MINOR',.5],['MAJOR',1],['GRAND',.16]];
const JP={MINI:10,MINOR:50,MAJOR:100,GRAND:2000};
// coloured bells needed in one Bell Rush to win each jackpot
const NEED={GRAND:3,MAJOR:2,MINOR:1,MINI:1};
const TRIGGER=6,P_RESPIN=.06;
const pick=(pairs,rng)=>{let t=0;for(const p of pairs)t+=p[1];let x=rng()*t;for(const p of pairs)if((x-=p[1])<0)return p[0];return pairs[pairs.length-1][0]};
const REEL=[0,1,2,3,4].map(c=>Object.keys(W).map(k=>[k,W[k][c]]).filter(p=>p[1]>0));
const bellCell=rng=>{const k=pick(BELL,rng);return typeof k==='number'?{s:'B',v:k}:{s:'B',jp:k}};
const randomCell=(c,rng)=>{const s=pick(REEL[c],rng);return s==='B'?bellCell(rng):{s}};
const spinGrid=rng=>[0,1,2,3,4].map(c=>[0,1,2,3].map(()=>randomCell(c,rng)));
function evaluate(g,bet){
  const lb=bet/40,wins=[];
  LINES.forEach((ln,i)=>{
    let sym=null,n=0;
    for(let c=0;c<5;c++){
      const s=g[c][ln[c]].s;
      if(s==='W'&&sym!==null){n++;continue}
      if(!PAY[s])break;
      if(sym===null){sym=s;n++}else if(s===sym)n++;else break;
    }
    if(sym&&PAY[sym][n])wins.push({line:i,sym,n,pay:lb*PAY[sym][n],cells:ln.slice(0,n).map((r,c)=>[c,r])});
  });
  const sc=[];g.forEach((col,c)=>col.forEach((x,r)=>x.s==='D'&&sc.push([c,r])));
  const scatter=sc.length>=3?{n:sc.length,pay:bet*SCAT[Math.min(sc.length,5)],cells:sc}:null;
  const total=wins.reduce((a,w)=>a+w.pay,0)+(scatter?scatter.pay:0);
  return {wins,scatter,total};
}
const bellCount=g=>g.flat().filter(x=>x.s==='B').length;
const featureStart=g=>g.map(col=>col.map(x=>x.s==='B'?{...x}:{s:'X'}));
function respinStep(cells,rng){const add=[];cells.forEach((col,c)=>col.forEach((x,r)=>{if(x.s==='X'&&rng()<P_RESPIN){col[r]=bellCell(rng);add.push([c,r])}}));return add}
function featureRun(g,rng){const cells=featureStart(g);let s=3;while(s>0&&bellCount(cells)<20){s--;if(respinStep(cells,rng).length)s=3}return cells}
const jpValue=(k,bet,extra)=>JP[k]*bet+((extra&&extra[k])||0);
const jpCount=cells=>{const n={GRAND:0,MAJOR:0,MINOR:0,MINI:0};cells.flat().forEach(x=>{if(x.s==='B'&&x.jp)n[x.jp]++});return n};
function featureTotal(cells,bet,extra){
  const items=[];
  cells.forEach((col,c)=>col.forEach((x,r)=>{if(x.s!=='B')return;items.push(x.jp?{c,r,jpBell:x.jp,amt:0}:{c,r,amt:x.v*bet})}));
  const count=jpCount(cells),full=items.length===20;
  const won=Object.keys(NEED).filter(k=>count[k]>=NEED[k]);
  if(full&&!won.includes('GRAND'))won.push('GRAND');
  won.forEach(k=>items.push({jp:k,amt:jpValue(k,bet,extra)}));
  return {items,full,count,won,total:items.reduce((a,i)=>a+i.amt,0)};
}
return {NEED,jpCount,LINES,W,PAY,SCAT,NAMES,BELL,JP,TRIGGER,P_RESPIN,randomCell,spinGrid,evaluate,bellCount,featureStart,respinStep,featureRun,featureTotal,jpValue};
})();
