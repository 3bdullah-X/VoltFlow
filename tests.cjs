const e=require('./engine'),assert=require('node:assert/strict'),fs=require('fs');
const data=[['temp_C','demand_pct','chargers','site_kW','battery_riders','deadline_riders','voltflow_riders','battery_grid_kWh','deadline_grid_kWh','voltflow_grid_kWh']];
let count=0,ties=0,lower=0,above=0,miss=0,wins=0;
for(const temp of [20,25,30,35,40,45,48])for(const demand of [50,75,100,125,140,150])
for(const ports of [0,1,2,3])for(const power of [120,240,360]){
 let c={temp,demand,ports,power},s=e.simulate(c);count++;
 for(const z of Object.values(s)){
  assert(z.served<=z.total&&z.peak<=power&&z.peak<=ports*120);
  assert(z.grid<=z.peak*.5&&z.grid>=0);
  assert.equal(z.plan.length,new Set(z.plan.map(j=>j.id)).size);
  for(let x of z.rows){
   if(x.job)assert(x.job.end<=x.deadline&&x.job.end-x.job.start===x.need&&x.job.start>=0&&x.job.port<z.ports);
   if(x.ready)assert(x.energy+x.added-x.actual>=30);
   if(!x.ready&&(x.job||!x.need))miss++;
  }
  for(let m=0;m<30;m++){
   const js=z.plan.filter(j=>j.start<=m&&j.end>m);
   assert.equal(js.length,new Set(js.map(j=>j.port)).size);
   assert(js.length*120<=power);
  }
 }
 assert(s.flow.served>=Math.max(s.low.served,s.early.served));
 if(s.flow.served===s.low.served)ties++;
 if(s.flow.served>s.early.served)wins++;
 if(s.flow.grid<s.low.grid)lower++;
 if(s.flow.grid>s.low.grid)above++;
 data.push([temp,demand,ports,power,...Object.values(s).map(z=>z.served),...Object.values(s).map(z=>z.grid)]);
}
const a=e.simulate(e.presets.outage),p=e.simulate({...e.presets.outage,protect:'B01'});
assert.deepEqual([a.low.served,a.early.served,a.flow.served,p.flow.served],[164,260,277,261]);
assert(p.flow.rows[0].ready);
assert(e.mae<e.naiveMae);
assert(!e.simulate({...e.presets.outage,buffer:1}).flow.rows[7].ready);
assert(a.flow.rows[7].ready);
console.log({count,ties,wins,lower,above,miss,mae:e.mae,distanceError:e.naiveMae});
fs.writeFileSync(__dirname+'/scenario-tests.csv',data.map(row=>row.join(',')).join('\n')+'\n');
