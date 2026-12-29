"use strict";
// All journey observations are synthetic. Units are km, minutes, degrees C, passengers and kWh.
function randomStream(seed){
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
const sum=(xs,fn)=>xs.reduce((acc,x)=>acc+fn(x),0);
function measured({km,min,temp,pax},noise){
 // Synthetic traction, stop-and-go and cooling loads. Not an operator calibration.
 const heat=Math.max(0,temp-25)/23;
 return (km*(0.735+0.0025*pax) + min/60*(2.6+3.9*heat*heat)
       + km*0.26*heat*heat + 0.035*Math.max(0,min-2*km))*(1+noise);
}
function features({km,min,temp,pax}){
 const h=Math.max(0,temp-25)/23;
 return [1,km,min/60,km*pax/70,km*h*h,min/60*h*h,Math.max(0,min-2*km)];
}
function generate(n,seed){
 const rand=randomStream(seed);
 return Array.from({length:n},()=>{
  const km=6+34*rand(), x={km,min:km*(1.2+rand()*2.3),temp:20+28*rand(),pax:Math.floor(71*rand())};
  return {...x,kWh:measured(x,(rand()-.5)*.12)};
 });
}
// Ordinary least squares using the normal equations with partial pivoting.
function fit(rows){
 const n=features(rows[0]).length;
 const m=Array.from({length:n},()=>Array(n+1).fill(0));
 for(const r of rows){
  const a=features(r),y=[...a,r.kWh];
  for(let i=0;i<n;i++)for(let j=0;j<=n;j++)m[i][j]+=a[i]*y[j];
 }
 for(let k=0;k<n;k++){
  for(let i=k+1;i<n;i++)if(Math.abs(m[i][k])>Math.abs(m[k][k]))[m[k],m[i]]=[m[i],m[k]];
  const pivot=m[k][k];
  if(Math.abs(pivot)<1e-10)throw Error("Training data has insufficient variation");
  for(let j=k;j<=n;j++)m[k][j]/=pivot;
  for(let i=0;i<n;i++)if(i!==k){
   const factor=m[i][k]; for(let j=k;j<=n;j++)m[i][j]-=factor*m[k][j];
  }
 }
 return m.map(r=>r[n]);
}
const train=generate(1200,2026), test=generate(300,2035), weights=fit(train);
const predict=x=>features(x).reduce((s,v,i)=>s+v*weights[i],0);
const mae=sum(test,x=>Math.abs(predict(x)-x.kWh))/test.length;
const naiveRate=sum(train,x=>x.kWh)/sum(train,x=>x.km);
const naiveMae=sum(test,x=>Math.abs(naiveRate*x.km-x.kWh))/test.length;
const reserve=30, rate=1.9, buffer=1.08; // 300 kWh pack, 120 kW port, 95% transfer
// km, trip minutes, battery kWh, departure offset, base riders, synthetic variation
const routes=[[14,39,34,26,12,.02],[25,60,47,10,46,-.04],[18,45,41,15,32,.03],
 [31,65,56,18,41,-.01],[11,33,35,12,17,.04],[22,56,42,22,43,-.02],
 [26,69,50,28,29,.01],[16,42,54,8,37,.05],[19,42,40,30,16,-.03]];
const presets={
 normal:{temp:30,demand:100,ports:3,power:360},
 heat:{temp:48,demand:140,ports:3,power:360},
 outage:{temp:48,demand:140,ports:2,power:360},
 peak:{temp:45,demand:125,ports:3,power:120}
};
function fleet(c){
 return routes.map(([km,min,energy,deadline,base,noise],i)=>{
  const x={id:'B0'+(i+1),km,min,temp:c.temp,pax:Math.min(70,Math.round(base*c.demand/100)),energy,deadline};
  x.pred=predict(x);
  x.need=Math.max(0,Math.ceil((x.pred*(c.buffer??buffer)+reserve-energy)/rate));
  x.actual=measured(x,noise); return x;
 });
}
function schedule(buses,c,policy){
 const ports=Math.min(c.ports,Math.floor(c.power/120));
 const jobs=buses.filter(x=>x.need>0).sort((a,b)=>policy==='low'?a.energy-b.energy:a.deadline-b.deadline);
 const slots=Array(ports).fill(0);
 let best=null;
 function visit(i,plan,pax,minutes){
  if(i===jobs.length){
   if(!best||pax>best.pax||(pax===best.pax&&(plan.length>best.plan.length||
    (plan.length===best.plan.length&&minutes<best.minutes))))best={plan:plan.slice(),pax,minutes};
   return;
  }
  const x=jobs[i],seen=new Set();
  // With all buses present at t=0, selected jobs can run in deadline order on each port.
  for(const port of slots.map((_,j)=>j).sort((a,b)=>slots[a]-slots[b])){
   const start=slots[port],end=start+x.need;
   if(end>x.deadline||seen.has(start))continue;
   seen.add(start);slots[port]=end;plan.push({id:x.id,port,start,end});
   visit(i+1,plan,pax+x.pax+(policy==='flow'&&x.id===c.protect?1000:0),minutes+x.need);
   plan.pop();slots[port]=start;
   if(policy!=='flow')return;
  }
  visit(i+1,plan,pax,minutes);
 }
 visit(0,[],0,0);
 const rows=buses.map(x=>{
  const job=best.plan.find(j=>j.id===x.id);
  const added=job?x.need*rate:0;
  const ready=(!x.need||!!job)&&x.energy+added-x.actual>=reserve;
  return {...x,job,added,ready};
 });
 const success=rows.filter(x=>x.ready);
 return {rows,ports,plan:best.plan,served:sum(success,x=>x.pax),missed:rows.length-success.length,
  total:sum(rows,x=>x.pax),grid:best.minutes*2,pkm:sum(success,x=>x.pax*x.km),
  spent:sum(success,x=>x.actual),peak:120*new Set(best.plan.map(x=>x.port)).size};
}
function simulate(c){
 const b=fleet(c);
 return {low:schedule(b,c,'low'),early:schedule(b,c,'early'),flow:schedule(b,c,'flow')};
}
if(typeof module!=='undefined')module.exports={simulate,presets,mae,naiveMae,train,test,weights,rate,reserve,buffer,predict,measured,features,fleet,schedule};
