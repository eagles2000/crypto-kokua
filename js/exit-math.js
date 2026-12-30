/* Exit planner math. No page code in here, so it can be tested on its own.
   Taxes: 2026 federal rates (IRS Rev. Proc. 2025-32). Long-term brackets match the Sell, borrow or Roth calculator. */
(function(root){
const LT={s:{z:49450,f:545500},m:{z:98900,f:613700}},NIIT={s:200000,m:250000};
const ORD={s:[[12400,.10],[50400,.12],[105700,.22],[201775,.24],[256225,.32],[640600,.35],[Infinity,.37]],
 m:[[24800,.10],[100800,.12],[211400,.22],[403550,.24],[512450,.32],[768700,.35],[Infinity,.37]]};
const ordTax=(x,st)=>{let t=0,lo=0;for(const [hi,r] of ORD[st]){if(x<=lo)break;t+=(Math.min(x,hi)-lo)*r;lo=hi}return t};
/* Tax on one calendar year's crypto gain. A loss counts as zero tax (it may lower other taxes, which is not counted). */
function taxOn(gain,o){
 if(gain<=0)return 0;
 const inc=Math.max(0,o.income||0),st=o.status,tot=inc+gain,b=LT[st];
 const niit=.038*Math.min(gain,Math.max(0,tot-NIIT[st]));
 const fed=o.longTerm?(Math.max(0,Math.min(tot,b.f)-Math.max(inc,b.z))*.15+Math.max(0,tot-Math.max(inc,b.f))*.20):ordTax(tot,st)-ordTax(inc,st);
 return fed+niit+(o.hawaii?gain*(o.longTerm?.0725:.11):0);
}
const DAY=86400000;
const addMonths=(t,n)=>{const d=new Date(t),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return d.getTime()};
/* Three made-up futures. Straight lines, on purpose: they test a plan, they don't predict anything. */
function scenarios(i){
 const end=addMonths(i.peakDate,14),drop=1-i.afterDrop/100,half=i.price+(i.peak-i.price)/2,low=i.price*.5;
 const seg=(pts)=>t=>{if(t<=pts[0][0])return pts[0][1];for(let k=1;k<pts.length;k++)if(t<=pts[k][0]){const[a,b]=pts[k-1],[c,d]=pts[k];return b+(d-b)*(t-a)/(c-a)}return pts[pts.length-1][1]};
 return {end,list:[
  {id:'hit',name:'It reaches your peak',f:seg([[i.now,i.price],[i.peakDate,i.peak],[end,i.peak*drop]])},
  {id:'half',name:'It only gets halfway',f:seg([[i.now,i.price],[i.peakDate,half],[end,half*drop]])},
  {id:'fall',name:'It never takes off',f:seg([[i.now,i.price],[i.peakDate,low],[end,low]])}]};
}
/* Turn a plan into rules: price rungs [{at, share}] and/or dated sales [{t, share}]. Share is part of the ORIGINAL stack. */
function rulesFor(plan,i){
 const step=k=>i.price+(i.peak-i.price)*k;
 if(plan==='target')return{rungs:[{at:i.peak,share:1}]};
 if(plan==='ladder')return{rungs:[.4,.6,.8,1].map(k=>({at:step(k),share:.25}))};
 if(plan==='calendar'){const dates=[];for(let k=0;k<12;k++){const t=addMonths(i.peakDate,k-6);if(t>i.now)dates.push(t)}return{dates:dates.map(t=>({t,share:1/dates.length}))}}
 if(plan==='cost'){const at=Math.max(i.cost*2,i.price*1.25),need=i.coins*i.cost;let share=i.coins>0?Math.min(1,need/(i.coins*at)):0;if(!share)return{rungs:[]};
  for(let k=0;k<40;k++){const c=share*i.coins,net=c*at-taxOn(c*(at-i.cost),i);if(net>=need||share>=1)break;share=Math.min(1,share*need/net)}
  return{rungs:[{at,share}]}}
 return{};
}
function run(plan,i,sc,end){
 const r=rulesFor(plan,i),rungs=(r.rungs||[]).map(x=>({...x})),dates=(r.dates||[]).map(x=>({...x})),sales=[];let left=i.coins;
 const sell=(t,p,share)=>{const c=Math.min(left,i.coins*share);if(c<=1e-12)return;left-=c;if(left<i.coins*1e-9)left=0;sales.push({t,p,c})};
 for(let t=i.now+DAY;t<=end;t+=DAY){const p=sc.f(t);
  for(const g of rungs)if(!g.done&&p>=g.at*(1-1e-9)){g.done=true;sell(t,g.at,g.share)}
  /* the peak itself can fall between two daily steps */
  if(sc.id==='hit'&&t>=i.peakDate)for(const g of rungs)if(!g.done&&g.at<=i.peak*(1+1e-9)){g.done=true;sell(i.peakDate,g.at,g.share)}
  for(const g of dates)if(!g.done&&t>=g.t){g.done=true;sell(t,p,g.share)}}
 const pEnd=sc.f(end),gain={},all={};
 for(const s of sales){const y=new Date(s.t).getUTCFullYear();gain[y]=(gain[y]||0)+s.c*(s.p-i.cost)}
 Object.assign(all,gain);const yE=new Date(end).getUTCFullYear();all[yE]=(all[yE]||0)+left*(pEnd-i.cost);
 const tax=g=>Object.values(g).reduce((a,x)=>a+taxOn(x,i),0),gross=sales.reduce((a,s)=>a+s.c*s.p,0),t1=tax(gain),t2=tax(all);
 return{sales,left,cash:gross-t1,tax:t1,rest:left*pEnd-(t2-t1),total:gross+left*pEnd-t2,totalTax:t2};
}
root.CKExit={taxOn,scenarios,rulesFor,run,addMonths,PLANS:['hold','target','ladder','calendar','cost']};
})(typeof window!=='undefined'?window:module.exports);
