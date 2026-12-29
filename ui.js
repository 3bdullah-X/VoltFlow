"use strict";
const $=id=>document.getElementById(id);
const labels={low:"Lowest battery first",early:"Earliest deadline",flow:"VoltFlow"};
let config,results,active='flow',focusID='B08';
const mark=(b,yes)=>{b.classList.toggle("on",yes);b.setAttribute("aria-pressed",String(yes))};
const signed=n=>(n>0?'+':'')+n;
const efficiency=x=>x.spent?(x.pkm/x.spent).toFixed(2):'—';
function loadScenario(id){config={...presets[id],protect:'',buffer};active='flow';focusID='B08';render()}
function decision(x){
 if(!x.ready&&x.job)return 'Reserve check failed';
 if(!x.ready&&x.need>0&&x.need>x.deadline)return 'Too little time';
 if(!x.ready&&!x.need)return 'Reserve check failed';
 if(!x.ready)return 'No slot';
 if(!x.need)return 'Ready now';
 return 'Port '+(x.job.port+1)+' · '+x.job.start+'–'+x.job.end+' min';
}
function render(){
 const c=config;
 for(const k of ['temp','demand','protect'])$(k).value=c[k];
 $('deg').textContent=c.temp+'°C'; $('mult').textContent=c.demand+'%';
 for(const k of ['ports','power'])for(const b of $(k).children)mark(b,parseInt(b.textContent)===c[k]);
 for(const b of $('presets').children)mark(b,Object.entries(presets[b.dataset.id]).every(([k,v])=>v===c[k]));
 results=simulate(c);
 const {low,flow,early}=results;
 $('capacity').textContent=flow.ports+' of 3 ports can run together at 120 kW each. '+(flow.ports<c.ports?'The site power limit is binding.':'');
 const protectedBus=flow.rows.find(x=>x.id===c.protect);
 $('safeguard').textContent=!protectedBus?'Give a less crowded route priority in VoltFlow, if feasible.':protectedBus.ready?c.protect+' is covered. Other routes may have to wait.':c.protect+' cannot be protected under these conditions.';
 $('delta').textContent=signed(flow.served-low.served);
 $('caption').textContent=(flow.served===low.served?'Same number of riders':flow.served>low.served?'more riders':'fewer riders')+' on time versus lowest battery first. '+signed(flow.served-early.served)+' versus earliest deadline.';
 $('bars').innerHTML=Object.entries(results).map(([k,x])=>'<div class="metric"><div class="row"><span>'+labels[k]+'</span><b>'+x.served+' / '+x.total+'</b></div><div class="bar"><i style="width:'+100*x.served/x.total+'%"></i></div></div>').join('');
 $('compare').innerHTML=Object.entries(results).map(([k,x])=>'<tr class="'+(k==='flow'?'best':'')+'">'+[labels[k],x.served,x.missed,x.grid,x.peak,efficiency(x)].map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('');
 const used=flow.grid-low.grid;
 $('trade').textContent='VoltFlow draws '+(used?Math.abs(used)+' kWh '+(used>0?'more':'less'):'the same grid energy')+' compared with battery-first. '+(c.buffer===1?'Forecast margin disabled.':'All plans include an 8% forecast margin.');
 $('margin').textContent=(c.buffer===1?'Restore':'Disable')+' 8% forecast margin';
 const errors=Object.values(results).flatMap(s=>s.rows.filter(x=>decision(x)==='Reserve check failed').map(x=>x.id));
 $('error').textContent=errors.length?'Failed reserve checks across plans: '+[...new Set(errors)].join(', '):'All planned departures pass the reserve check.';
 display();
}
function display(){
 const s=results[active];
 for(const b of $('tabs').children)mark(b,b.dataset.id===active);
 let lines='<span>Minutes</span><div class="ticks">'+[0,5,10,15,20,25,30].map(t=>'<span>'+t+'</span>').join('')+'</div>';
 for(let i=0;i<3;i++){
  const jobs=s.plan.filter(j=>j.port===i);
  lines+='<span>Port '+(i+1)+'</span><div class="track">'+(i>=s.ports?'<small style="padding:6px 9px;display:block">'+(i>=config.ports?'Offline':'Power limited')+'</small>':jobs.map((j,k)=>'<button title="'+j.id+' · '+j.start+'–'+j.end+' min" aria-label="Inspect '+j.id+'" data-bus="'+j.id+'" class="job '+(k%2?'alt':'')+'" style="left:'+100*j.start/30+'%;width:'+100*(j.end-j.start)/30+'%">'+(j.end-j.start<2?j.id.slice(1):j.id)+'</button>').join(''))+'</div>';
 }
 $('timeline').innerHTML=lines;
 $('held').textContent='Missed departures: '+(s.rows.filter(x=>!x.ready).map(x=>x.id).join(', ')||'none')+'. Select a charging slot or bus for details.';
 $('policy').textContent=labels[active]+' · '+s.ports+' powered ports';
 $('buses').innerHTML=s.rows.map(x=>'<tr><td><button class="ticket '+(x.id===focusID?'on':'')+'" data-bus="'+x.id+'">'+x.id+'</button></td>'+[x.pax,x.energy+' kWh',x.km+' km',x.min+' min',x.pred.toFixed(2)+' kWh',x.need+' min',x.deadline+' min'].map(v=>'<td>'+v+'</td>').join('')+'<td class="'+(x.ready?'good':'warn')+'">'+decision(x)+'</td></tr>').join('');
 const x=s.rows.find(b=>b.id===focusID);
 const gap=Math.max(0,x.pred*config.buffer+reserve-x.energy);
 $('explain').innerHTML='<b>'+x.id+' · '+x.pax+' riders · '+decision(x)+'</b><br>Starts with '+x.energy+' kWh. Forecast '+x.pred.toFixed(2)+' kWh × '+config.buffer.toFixed(2)+' + 30 kWh reserve leaves a '+gap.toFixed(2)+' kWh shortfall. '+(x.need?'Needs '+x.need+' min at 1.9 kWh/min. ':'No charge needed. ')+(x.ready?'Simulated end charge '+(x.energy+x.added-x.actual).toFixed(1)+' kWh.':x.need>x.deadline?'Only '+x.deadline+' min until departure.':decision(x)==='No slot'?'No booking in this plan.':'The forecast was too low.');
}
function download(name,rows){
 const url=URL.createObjectURL(new Blob([rows.map(r=>r.join(',')).join('\r\n')],{type:'text/csv'}));
 const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
for(const x of fleet(presets.outage))$('protect').add(new Option(x.id+' · '+x.km+' km',x.id));
for(const b of $('presets').children)b.onclick=()=>loadScenario(b.dataset.id);
for(const b of $('tabs').children)b.onclick=()=>{active=b.dataset.id;display()};
for(const k of ['ports','power'])for(const b of $(k).children)b.onclick=()=>{config[k]=parseInt(b.textContent);render()};
for(const k of ['temp','demand'])$(k).oninput=e=>{config[k]=Number(e.target.value);render()};
$('protect').onchange=e=>{config.protect=e.target.value;focusID=e.target.value||'B08';active='flow';render()};
$('reset').onclick=()=>loadScenario('outage');
$('margin').onclick=()=>{config.buffer=config.buffer===1?buffer:1;render()};
$('export').onclick=()=>download('VoltFlow-comparison.csv',[['policy','temperature_C','demand_pct','ports','limit_kW','margin_multiplier','priority','on_time','total','missed','grid_kWh','peak_kW','passenger_km','trip_kWh','bus','riders','start_kWh','km','travel_min','due_min','forecast_kWh','charge_min_needed','charger','start_min','finish_min','status'],...Object.entries(results).flatMap(([k,s])=>s.rows.map(x=>[k,config.temp,config.demand,config.ports,config.power,config.buffer,config.protect,s.served,s.total,s.missed,s.grid,s.peak,s.pkm,s.spent,x.id,x.pax,x.energy,x.km,x.min,x.deadline,x.pred,x.need,x.job?x.job.port+1:'',x.job?.start,x.job?.end,decision(x)]))]);
$('dataset').onclick=()=>download('VoltFlow-data.csv',[['split','km','min','temp','pax','kWh','predicted_kWh'],...[train,test].flatMap((d,i)=>d.map(x=>[i?'test':'train',x.km,x.min,x.temp,x.pax,x.kWh,predict(x)]))]);
document.addEventListener('click',e=>{const id=e.target.dataset.bus;if(id){focusID=id;display();if(e.target.classList.contains('ticket'))$('explain').scrollIntoView({block:'center'})}});
$('model').innerHTML='<div>Training journeys<b>1,200</b></div><div>Test error · regression<b>'+mae.toFixed(2)+' kWh</b></div><div>Test error · distance only<b>'+naiveMae.toFixed(2)+' kWh</b></div>';
loadScenario('outage');

