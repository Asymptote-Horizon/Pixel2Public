function forecast(){
 const board=B(version.site)
 modal('View forecast',`<p>${esc(board.title)} · V${version.version}</p><form id="assume">
 ${entry('Daily passers-by','traffic',10000,'number','required min="0" max="10000000"')}
 ${entry('Share who notice (%)','share',25,'number','required min="0" max="100" step="any"')}
 ${entry('Weekend traffic change (%)','weekend',-15,'number','required min="-100" max="300"')}
 ${pick('Horizon','days',[['7','Next week'],['14','Two weeks'],['30','30 days']],'7')}</form>
 <p>Illustrative inputs. Views = passers-by × notice share, adjusted on weekends. Repeat views count. No measured traffic or unique reach.</p>
 <div id="projection"></div><button id="csv" class="wide primary">Download CSV ↓</button>`)
 const f=$('#assume')
 f.onsubmit=e=>e.preventDefault()
 f.oninput=()=>{
 if(!f.checkValidity()){$('#projection').innerHTML='Check the input ranges.';$('#csv').disabled=true;return}
 $('#csv').disabled=false
 const {traffic,share,weekend,days}=serial(f)
 const rows=Array.from({length:+days},(_,i)=>{
 const d=new Date();d.setDate(d.getDate()+i+1)
 let count=Math.round(traffic*([0,6].includes(d.getDay())?1+weekend/100:1))
 return [d.toLocaleDateString('sv-SE'),count,+share,Math.round(count*share/100),board.site,version.id]
 })
 const total=rows.reduce((a,x)=>a+x[3],0),max=Math.max(1,...rows.map(x=>x[3]))
 const cost=Math.round(board.rent*days/30+Number(board.production||0))
 $('#projection').innerHTML=`<section class="projection"><small>SCENARIO · ${days} DAYS</small><h2>${total.toLocaleString('en-IN')} potential views</h2><p>${money(cost)} estimated spend · ${total?money(Math.round(cost*1000/total))+' per 1,000 views':'No CPM'}</p><p>Prorated rent + one production run</p>${rows.map(([day,,,views])=>`<div><span>${day.slice(5)}</span><i style="width:${100*views/max}%"></i><b>${views}</b></div>`).join('')}</section>`
 $('#csv').onclick=()=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([['date,assumed_passers,notice_percent,estimated_views,board,proof',...rows.map(x=>x.join(','))].join('\r\n')],{type:'text/csv'}))
 a.download='forecast-'+version.id+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
 }
 }
 f.oninput()
}
document.addEventListener('click',e=>{if(e.target.closest('#forecast'))forecast()})

