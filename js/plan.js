/* Helpers shared by Tide Check, Sleeping Whales, Exit Planner and Top 5 by Niche */
{
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ok=x=>typeof x==='number'&&isFinite(x);
const usd=x=>!ok(x)?'n/a':(x<0?'-':'')+'$'+(Math.abs(x)>=1000?Math.round(Math.abs(x)).toLocaleString('en-US'):Math.abs(x)>=1?Math.abs(x).toFixed(2):x===0?'0':Math.abs(x).toPrecision(3));
const big=x=>!ok(x)?'n/a':x>=1e12?'$'+(x/1e12).toFixed(2)+'T':x>=1e9?'$'+(x/1e9).toFixed(1)+'B':x>=1e6?'$'+(x/1e6).toFixed(x>=1e8?0:1)+'M':usd(x);
const pct=(x,d=0)=>!ok(x)?'n/a':`<span class="${x>=0?'up':'down'}">${x>=0?'+':'-'}${Math.abs(x).toFixed(d)}%</span>`;
const day=(t,o)=>new Date(t).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC',...o});
const load=async(feed,extra='')=>{const s=window.CK_SAMPLE;if(s){const k=feed+(extra?'-draft':'');return s[k]||s[feed]}const r=await fetch(`/api/live?feed=${feed}${extra}`);if(!r.ok)throw new Error('live');return r.json()};
/* Line or bar chart with a pointer tooltip. One measure per chart. */
function plot(el,o){
 const W=Math.max(300,el.clientWidth||800),H=o.h||240,L=o.left||52,R=10,T=10,B=26,x0=o.x[0],x1=o.x[o.x.length-1]||1;
 const X=v=>L+(o.bars?((v-x0)/((x1-x0)||1))*(W-L-R-o.bw)+o.bw/2:((v-x0)/((x1-x0)||1))*(W-L-R)),f=o.log?Math.log10:v=>v,lo=f(o.min),hi=f(o.max),Y=v=>T+(1-(f(Math.max(v,o.min))-lo)/((hi-lo)||1))*(H-T-B);
 const grid=o.ticks.map(t=>`<line class="grid" x1="${L}" x2="${W-R}" y1="${Y(t)}" y2="${Y(t)}"/><text x="${L-8}" y="${Y(t)+4}" text-anchor="end">${o.tf(t)}</text>`).join('');
 const step=Math.ceil(o.xt.length/Math.max(3,Math.floor((W-L)/78))),xt=o.xt.filter((_,i)=>i%step===0).map(([v,l])=>`<text x="${X(v)}" y="${H-6}" text-anchor="middle">${l}</text>`).join('');
 const zones=(o.zones||[]).map(z=>`<rect x="${L}" width="${W-L-R}" y="${Y(z.b)}" height="${Y(z.a)-Y(z.b)}" fill="${z.c}" opacity=".13"/><text x="${W-R-6}" y="${Y(z.b)+15}" text-anchor="end">${z.l}</text>`).join('');
 const body=o.bars?o.x.map((v,i)=>{const h=Math.max(0,H-B-Y(o.y[i])),w=Math.max(2,o.bw-2),r=Math.min(4,h,w/2),l=X(v)-w/2;return o.y[i]>0?`<path fill="${o.color}" d="M${l} ${H-B}v${-(h-r)}q0 ${-r} ${r} ${-r}h${w-2*r}q${r} 0 ${r} ${r}v${h-r}z"/>`:''}).join(''):`<path d="${o.x.map((v,i)=>(i?'L':'M')+X(v).toFixed(1)+' '+Y(o.y[i]).toFixed(1)).join('')}" fill="none" stroke="${o.color}" stroke-width="2" stroke-linejoin="round"/>`;
 const dots=(o.dots||[]).map(d=>`<circle cx="${X(d.x)}" cy="${Y(d.y)}" r="5" fill="${o.color}" stroke="var(--bg)" stroke-width="2"/>`).join('');
 el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(o.label)}">${zones}${grid}${xt}${body}${dots}<line class="cur" y1="${T}" y2="${H-B}" stroke="currentColor" stroke-opacity="0"/></svg><div class="tip"></div>`;
 const tip=el.querySelector('.tip'),cur=el.querySelector('.cur');
 const move=e=>{const b=el.getBoundingClientRect(),px=(e.clientX-b.left)*W/b.width;let k=0,m=1e9;o.x.forEach((v,i)=>{const q=Math.abs(X(v)-px);if(q<m){m=q;k=i}});const cx=X(o.x[k]);cur.setAttribute('x1',cx);cur.setAttribute('x2',cx);cur.setAttribute('stroke-opacity',.35);tip.innerHTML=o.tip(k);tip.classList.add('on');const s=b.width/W,w=tip.offsetWidth;tip.style.left=Math.max(0,Math.min(b.width-w,cx*s-w/2))+'px';tip.style.top=Math.max(-6,Y(o.y[k])*s-tip.offsetHeight-12)+'px'};
 el.onpointermove=move;el.onpointerdown=move;el.onpointerleave=()=>{tip.classList.remove('on');cur.setAttribute('stroke-opacity',0)};
}
const redraw=fn=>{let t,w=innerWidth;addEventListener('resize',()=>{if(innerWidth===w)return;w=innerWidth;clearTimeout(t);t=setTimeout(fn,180)})};
window.CKT={esc,ok,usd,big,pct,day,load,plot,redraw};
}
