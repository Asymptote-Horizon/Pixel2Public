const money=n=>'₹'+Number(n).toLocaleString('en-IN'),B=i=>data.boards.find(x=>x.site===+i),ready=i=>B(i)&&(!B(i).entry||B(i).locked)
const tag=i=>String(i).padStart(2,'0'),link=(ref,label,icon='',cls='')=>`<a class="button ${cls}" href="#${ref}">${ic(icon)}${label}</a>`
const action=(a,t,i='',c='outline')=>`<button type="button" data-do="${a}" class="${c}" title="${t}">${ic(i)}${t}</button>`
const entry=(label,k,v='',type='text',attr='required')=>`<label>${label}<input name="${k}" type="${type}" value="${esc(v)}" ${attr}></label>`
const pick=(label,k,list,current)=>`<label>${label}<select name="${k}">${list.map(([v,t])=>`<option value="${esc(v)}" ${v===current?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`
const serial=f=>Object.fromEntries(new FormData(f)),roles=['Designer','Agency planner','Brand manager','Media owner','Student']
let listMode=localStorage.viewV3||'map',focusId=+localStorage.focusV3||1,starOnly=false,search='',layoutObserver,inputs=JSON.parse(localStorage.costV3||'{}'),placed=false,searchResults=[],activeQuote=null
function navigation(active){
 document.title='Pixel2Public · '+({sites:'Discover',library:'Site library',home:'Campaigns',review:'Client review',plans:'Plans',editor:'Editor',connect:'Connect',planner:'Planner',settings:'Settings'}[active]||'Studio')
 layoutObserver?.disconnect()
 if(active==='review'){$('header').innerHTML=mark+'<span class="tag">Client review</span>';return}
 $('header').innerHTML=`<a href="#sites" class="identity">${mark}</a><nav>${[['sites','Discover','Compass'],['planner','Planner','SlidersHorizontal'],['home','Campaigns','Layers'],['community','Community','Layers'],['news','News',''],['connectors','Connectors',''],['connect','Contact','MessageSquare']].map(([path,n,i])=>link(path,n,i,(active==='library'?'sites':active)===path?'active':'')).join('')}</nav><div class="row account"><a class="avatar" title="My profile" href="#profile">${esc((data.profile.name||'P')[0].toUpperCase())}</a></div>`
}
function market(path,id){
 window.scrollTo(0,0)
 if(['profile','news','community','connectors'].includes(path))return morePage(path,id)
 if(path==='board'&&B(id)){header('sites');return detail(B(id))}
 if(path==='planner'){header(path);return planner(id)}
 if(path==='update'&&B(id)&&data.editor){header('editor');return submitScreen(B(id))}
 if(path==='submit'){header('connect');return submitScreen()}
 if(path==='connect'){header(path);return connect(id)}
 if(path==='editor'||path==='edit'){header('editor');return editors()}
 if(path==='settings'){header(path);return settingsPage()}
 if(path==='plans'){header(path);return plans()}
 header('sites');discover()
}
function hero(label,title,desc,actions=''){return `<div class="pagehead between"><div><div class="kicker"><b></b> ${label}</div><h1>${title}</h1><p>${desc}</p></div><div class="row">${actions}</div></div>`}
function emptyCampaigns(){
 main.innerHTML=`<section class="wrap">${hero('CREATIVE STUDIO','Campaigns','Keep artwork, decisions and production files together.')}<div class="empty"><div class="artmark">${ic('Layers')}</div><h2>Create your first campaign</h2><p>Choose a board, bring in a design and save a proof for review.</p>${link('new','New campaign','Plus','primary')}</div></section>`
}
function rate(b){return `<b>${money(b.rent)}</b> / 30 days ${b.estimate?'<em>Demo</em>':''}`}
function star(b){return `<button class="bookmark ${data.stars.includes(b.site)?'liked':''}" title="Shortlist" aria-label="Shortlist board ${b.site}" data-do="star:${b.site}"><svg width="17" height="18" viewBox="0 0 20 22"><path d="M4 3Q4 2 5 2H15Q16 2 16 3V19L10 15L4 19Z" stroke="currentColor" stroke-width="1.7" fill="${data.stars.includes(b.site)?'currentColor':'none'}"/></svg></button>`}
function tile(b,grid=false){return `<article class="listing ${b.site===focusId&&!grid?'selected':''}"><button data-do="${grid?'detail':'locate'}:${b.site}" class="listingBody"><div class="thumb"><img src="${photo(b.site)}"><small>${tag(b.site)}</small></div><div class="tinfo"><h3>${esc(b.title)}</h3><p>${esc(b.address)} ${originPoint?" · "+km(b).toFixed(1)+" km straight-line":""}</p><div class="price">${rate(b)}</div></div></button>${star(b)}${grid?link('board/'+b.site,'View board','ArrowUpRight','wide outline'):''}</article>`}
function filtered(){return data.boards.filter(b=>(!areaFilter||b.area===areaFilter)&&(!starOnly||data.stars.includes(b.site))&&[b.title,b.area,b.address,b.company].join(' ').toLowerCase().includes(search.toLowerCase().trim())).sort((a,b)=>originPoint?km(a)-km(b):0)}
function discover(){
 main.innerHTML=`<section class="discovery"><div class="discoverHead between"><div class="row"><h1>Find a board</h1><span class="city">${ic('MapPin')} Pune region</span></div><div class="row"><div class="segments">${action('map','Map','Map',listMode==='map'?'chosen':'')}${action('grid','Gallery','LayoutGrid',listMode==='grid'?'chosen':'')}</div>${link('planner','Match my budget','SlidersHorizontal','primary')}</div></div>
 <div class="finder ${listMode}"><div class="inventory"><div class="finderbar"><div class="row"><input placeholder="Search location or company" id="find" value="${esc(search)}">${action('stars','Saved','Check',starOnly?'primary':'outline')}</div><div class="row"><select aria-label="Location" id="district"><option value="">All areas</option>${[...new Set(data.boards.map(b=>b.area))].map(x=>`<option ${x===areaFilter?'selected':''}>${esc(x)}</option>`).join('')}</select><button id="nearest" class="${originPoint?'primary':'outline'}">${originPoint?'Clear distance':'Nearest first'}</button></div><div class="between"><small id="count"></small>${link('submit','List a board','Plus','quiet')}</div></div><div id="inventory"></div></div>
 ${listMode==='map'?`<div id="geomap"><div id="base"></div><div id="tiles"></div><div id="pins"></div><div class="mapname">${ic('Compass')} <span id="modeLabel">Pune · Location overview</span></div><div class="maptools">${btn('zplus','','Plus','icon','Zoom in')}${btn('zminus','','Minus','icon','Zoom out')}${btn('recenter','','Focus','icon','Fit all boards')}</div><div id="chosenBoard"></div><div class="osm"><span id="dist"></span> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a></div></div>`:''}</div></section>`
 nearby()
 $('#find').oninput=e=>{search=e.target.value;redrawList();if($('#geomap'))fitMap()}
 if($('#geomap'))mapSetup()
 redrawList()
}
function redrawList(){
 let ls=filtered()
 if(!ls.some(b=>b.site===focusId))focusId=ls[0]?.site||0
 $('#count').textContent=ls.length+' BOARD'+(ls.length===1?'':'S')
 $('#inventory').innerHTML=ls.map(b=>tile(b,listMode==='grid')).join('')||'<p class="pad">No matching boards. Clear the search or Saved filter.</p>'
 if($('#geomap')){focusCard();drawMap()}
}
function focusCard(){
 let b=B(focusId)
 $('#chosenBoard').innerHTML=b?`<div class="floatcard"><img src="${photo(b.site)}"><div><small>BOARD ${tag(b.site)} ${b.approx?'· APPROX. PIN':''}</small><h3>${esc(b.title)}</h3><p>${b.ratio} : 1 &nbsp; · &nbsp; ${ready(b.site)?'Studio ready':'Awaiting calibration'}</p></div>${link('board/'+b.site,'View board','ArrowUpRight','primary')}</div>`:''
}
let center,z,dragMap,mapTimer
const projectPoint=(lat,lng,level=z)=>{let m=256*2**level;return [(lng+180)/360*m,(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*m]}
const invert=(x,y)=>{let m=256*2**z;return [Math.atan(Math.sinh(Math.PI*(1-2*y/m)))*180/Math.PI,x/m*360-180]}
function fitMap(){
 let box=$('#geomap'),ls=filtered();if(!ls.length)ls=data.boards
 let l=ls.map(b=>b.lat),g=ls.map(b=>b.lng)
 center=[(Math.max(...l)+Math.min(...l))/2,(Math.max(...g)+Math.min(...g))/2]
 z=16
 while(z>8){let [x,y]=projectPoint(...center)
 if(ls.every(b=>{let [a,d]=projectPoint(b.lat,b.lng);return Math.abs(a-x)<box.clientWidth*.34&&Math.abs(d-y)<(box.clientHeight-220)*.45}))break
 z--}
 drawMap()
}
function mapSetup(){
 let box=$('#geomap')
 box.onpointerdown=e=>{if(e.target.closest('button,a,.floatcard'))return;dragMap=[e.clientX,e.clientY,...projectPoint(...center)];box.setPointerCapture(e.pointerId)}
 box.onpointermove=e=>{if(!dragMap)return;let [x,y,a,b]=dragMap;center=invert(a+x-e.clientX,b+y-e.clientY);drawMap(true)}
 box.onpointerup=box.onpointercancel=()=>{dragMap=null;drawMap()}
 box.onwheel=e=>{if(innerWidth>760){e.preventDefault();changeZoom(e.deltaY>0?-1:1)}}
 box.onclick=e=>{let a=e.target.closest('[data-a]')?.dataset.a;if(a==='zplus'||a==='zminus')changeZoom(a==='zplus'?1:-1);if(a==='recenter')fitMap()}
 layoutObserver=new ResizeObserver(()=>{if($('#geomap'))drawMap()});layoutObserver.observe(box)
 fitMap()
}
function changeZoom(d){z=Math.max(8,Math.min(19,z+d));drawMap()}
function drawMap(moving=false){
 let box=$('#geomap');if(!box)return
 const w=box.clientWidth,h=box.clientHeight,[cx,cy]=projectPoint(...center),x0=cx-w/2,y0=cy-h/2-30
 let tiles=$('#tiles'),keep=new Set()
 for(let x=Math.floor(x0/256);x<=Math.floor((x0+w)/256);x++)for(let y=Math.floor(y0/256);y<=Math.floor((y0+h)/256);y++){
 let id='t'+z+'_'+x+'_'+y,t=document.getElementById(id);keep.add(id)
 if(!t&&!moving){
 t=document.createElement('img');t.id=id;t.alt='';t.draggable=false
 t.onload=()=>{t.classList.add('loaded');if(t.isConnected)$('#modeLabel').textContent='Pune · Street map'}
 t.onerror=()=>{t.hidden=true;if(t.isConnected&&!tiles.querySelector('.loaded'))$('#modeLabel').textContent='Pune · Pins only · Offline'}
 t.src='https://tile.openstreetmap.org/'+z+'/'+x+'/'+y+'.png';tiles.append(t)}
 if(t){t.style.left=Math.round(x*256-x0)+'px';t.style.top=Math.round(y*256-y0)+'px'}
 }
 for(let t of [...tiles.children])if(!keep.has(t.id))t.remove()
 $('#modeLabel').textContent=tiles.querySelector('.loaded')?'Pune · Street map':tiles.querySelector('[hidden]')?'Pune · Pins only · Offline':'Pune · Location overview'
 let ls=filtered(),points=ls.map(b=>{let [x,y]=projectPoint(b.lat,b.lng);return [x-x0,y-y0]}),seen=[]
 $('#pins').innerHTML=ls.map((b,i)=>{
 let [x,y]=points[i],dx=0,dy=0
 while(seen.some(([a,d])=>Math.abs(x+dx-a)<84&&Math.abs(y+dy-d)<64)){if(dx===0)dx=x<w*.55?92:-92;else{dy+=70;dx=0}}
 seen.push([x+dx,y+dy])
 return `<div class="pinbox ${b.site===focusId?'hot':''}" style="left:${x}px;top:${y}px"><i></i><div class="leader" style="width:${Math.hypot(dx,dy)}px;transform:rotate(${Math.atan2(dy,dx)}rad)"></div><button data-do="pin:${b.site}" title="${esc(b.title)}" style="left:${dx}px;top:${dy}px"><img src="${photo(b.site)}">${tag(b.site)}</button></div>`
 }).join('')
 let marks=[[18.67093,73.89151,'DEHU PHATA'],[18.66097,73.88656,'CHARHOLI PHATA'],[18.67517,73.89796,'ALANDI HOSPITAL']]
 $('#base').innerHTML=marks.map(([a,d,t])=>{let [x,y]=projectPoint(a,d);return `<label style="left:${x-x0}px;top:${y-y0}px">${t}</label>`}).join('')+`<div class="coords">${center[0].toFixed(4)}° N &nbsp; ${center[1].toFixed(4)}° E</div>`
 $('#dist').textContent='Zoom '+z+' · '
}
function detail(b){
 let i=b.site
 main.innerHTML=`<section class="wrap"><div class="between">${link('sites','All boards','ArrowLeft','quiet')}${star(b)}</div><div class="two detail"><div class="photos"><img id="big" src="${photo(i)}"><div class="row">${b.count>1?Array.from({length:b.count},(_,k)=>`<button data-do="pic:${k}"><img src="/api/listing-photo/${b.entry}/${k}"></button>`).join(''):''}</div></div>
 <div><div class="kicker"><b></b> BOARD ${tag(i)} · PUNE REGION</div><h1>${esc(b.title)}</h1><p>${esc(b.address)} · ${esc(b.area)}</p>${mapLink(b)} <small>${b.approx?'APPROXIMATE JUNCTION':'LISTED COORDINATES'}</small>
 <div class="sheet"><small>PLACEMENT COST</small><h2>${rate(b)}</h2><p>Production & installation ${money(b.production)} once. ${b.estimate?'Illustrative pricing. Confirm with the operator.':'Owner-submitted rate. Confirm dates and final quote.'}</p>
 <div class="between"><span>Width to height</span><b>${b.ratio} : 1</b></div><div class="between"><span>Template</span><b>${b.locked?'Locked':b.entry?'Needs calibration':'Starter geometry'}</b></div>
 ${ready(i)?link('new/'+i,'Start campaign','ArrowRight','primary wide'):link('editor','View editor workspace','Lock','outline wide')}${link('planner/'+i,'Check my budget','SlidersHorizontal','wide outline')}</div>
 <h3>${esc(b.company||'Operator unconfirmed')}</h3><p>${esc([b.contact,b.phone,b.email].filter(Boolean).join(' · ')||'No verified contact details yet.')}</p>${link('connect/'+i,'Prepare an enquiry','MessageSquare','outline')} ${data.editor?link('edit/'+i,'Calibrate','ScanLine','outline'):''}</div></div></section>`
}

function planner(id){
 activeQuote=null
 if(B(id))inputs={...inputs,area:B(id).area,ratio:inputs.ratio||B(id).ratio,onlySaved:false,exclude:false}
 let t=inputs
 main.innerHTML=`<section class="wrap">${hero('CAMPAIGN ECONOMICS','Budget planner','Compare one board at a time, including production and your additional costs.',action('savedPlans','Saved plans','History'))}
 <div class="planner"><form id="calc" class="sheet"><h3>Campaign requirements</h3>
 ${entry('Total budget (₹)','budget',t.budget??'','number','required placeholder="50,000" min="1" max="100000000"')}
 <div class="pair">${entry('Duration in days','days',t.days||30,'number','min="1" max="365" required')}${entry('Other costs (₹)','extra',t.extra||0,'number','min="0" required')}</div>
 ${pick('Preferred area','area',[['','All areas'],...[...new Set(data.boards.map(b=>b.area))].map(x=>[x,x])],t.area)}
 ${entry('Artwork ratio · width ÷ height','ratio',t.ratio||2,'number','step=".01" min=".25" max="8" required')}
 ${pick('Prioritise','priority',[['fit','Least artwork cropped'],['price','Lowest total cost']],t.priority)}
 <label class="check"><input type="checkbox" name="onlySaved" ${t.onlySaved?'checked':''}> Shortlisted boards only</label><label class="check"><input type="checkbox" name="exclude" ${t.exclude?'checked':''}> Exclude demo rates</label>
 <button class="wide primary">Compare boards ${ic('ArrowRight')}</button></form><div id="ranking"></div></div></section>`
 let f=$('#calc')
 function clear(){activeQuote=null;$('#ranking').innerHTML=`<div class="empty"><div class="artmark">${ic('SlidersHorizontal')}</div><h2>Where will your budget go?</h2><p>Enter your limits to compare costs and artwork fit across ${data.boards.length} listed boards. No traffic estimates or assumed return on investment.</p></div>`}
 clear()
 f.oninput=()=>{inputs=serial(f);localStorage.costV3=JSON.stringify(inputs);clear()}
 f.onsubmit=async e=>{e.preventDefault();let payload=serial(f);let result=await api('rank',payload);if(!f.isConnected||JSON.stringify(payload)!==JSON.stringify(serial(f)))return
 inputs=payload;localStorage.costV3=JSON.stringify(inputs);ranking(result,inputs)}
 if(t.budget)f.requestSubmit()
}
function ranking(rows,p){
 activeQuote={rows,p};let best=rows[0]
 if(!best){$('#ranking').innerHTML='<div class="empty"><h2>No eligible boards</h2><p>Try all locations, include demo rates or clear the shortlist filter.</p></div>';return}
 let within=best.left>=0,priority=p.priority==='price'
 $('#ranking').innerHTML=`<div class="match"><small>${within?'BEST MATCH WITHIN BUDGET':'NO BOARD WITHIN BUDGET'}</small>
 <h2>${esc(best.title)}</h2><p>${within?(priority?'Lowest total cost':'Least cropping at the requested ratio, then lowest price')+' among affordable matches.':'Closest option. Increase your budget by '+money(-best.left)+' or shorten the campaign.'}</p>
 <div class="splits"><div><small>ALL-IN ESTIMATE</small><h2>${money(best.total)}</h2></div><div><small>${within?'REMAINING':'OVER BUDGET'}</small><h2>${money(Math.abs(best.left))}</h2></div><div><small>FILL CROP</small><h2>${best.crop}%</h2></div></div>
 <div class="meter"><i style="width:${Math.min(100,best.total/p.budget*100)}%"></i></div>
 <div class="row">${within&&ready(best.site)?action('use:'+best.site,'Start campaign','ArrowRight','lime'):link('board/'+best.site,'View board','ArrowUpRight','lime')}${action('saveplan','Save plan','Save','glass')}</div></div>
 <div class="sheet breakdown"><h3>Cost comparison · ${+p.days} days</h3>${rows.map(r=>`<a href="#board/${r.site}" class="costline"><img src="${photo(r.site)}"><div><b>${esc(r.title)} ${r.estimate?'<em>Demo</em>':''}</b><p>${money(r.rent)} rent + ${money(r.production)} setup + ${money(r.extra)} other · ${r.crop}% crop</p></div><div><b>${money(r.total)}</b><p class="${r.left<0?'red':''}">${money(Math.abs(r.left))} ${r.left<0?'over':'left'}</p></div></a>`).join('')}
 <p>Rental = 30-day rate × days ÷ 30, rounded up to a rupee. Setup is charged once. Include tax or other fees in other costs. Fill crop assumes a centred design before masking. Check availability and rates with the operator.</p></div>`
}
function plans(){
 let rates=JSON.parse(localStorage.valueInputs||'{}')
 main.innerHTML=`<section class="wrap">${hero('SUBSCRIPTIONS','Plans for your team','Select a preferred plan for this workspace. Prototype access is free. There is no checkout.')}
 <div class="plans">${[['Free Preview','₹0','Explore the workflow',['Board gallery and map','Sample artwork','Basic placement checks']],['Agency Pro','₹4,999','Per agency per month',['Up to three designer seats','50 proposed previews per month','Version comparisons and reviews','Production handoff']],['Enterprise','Custom','For multi-team deployments',['Tailored location library','Team onboarding','Integration planning']]].map(([t,price,n,features],i)=>`<article class="sheet tier ${i===1?'match':''}"><small>0${i+1} / ${['EXPLORE','AGENCY','CUSTOM'][i]}</small><h2>${t}</h2><h1>${price}</h1><p>${n}</p>${features.map(f=>`<div class="row">${ic('Check')} ${f}</div>`).join('')}${action('tier:'+i,(data.profile.plan||'Free Preview')===t?'Preferred plan':'Set preference','Check',i===1?'lime wide':'outline wide')}</article>`).join('')}</div>
 <p>Proposed packaging only. Media rental and installation are separate from software pricing. OpenRouter usage depends on your own provider account.</p>
 <form class="sheet worth" id="worth"><small>AGENCY PRO / VALUE CALCULATOR</small><h2>Would the plan pay for itself?</h2><p>Use your own estimates for avoided revision work. Time value is only a cash saving if it actually reduces expenses.</p>
 <div class="splits">${entry('Campaigns each month','jobs',rates.jobs,'number','required min="1" max="10000"')}${entry('Minutes saved per campaign','minutes',rates.minutes,'number','required min="0" max="10000"')}${entry('Team cost per hour (₹)','hourly',rates.hourly,'number','required min="0" max="1000000"')}</div>
 <button class="primary wide">Calculate monthly value</button><div id="value"></div></form></section>`
 let f=$('#worth')
 f.oninput=()=>$('#value').innerHTML=''
 f.onsubmit=e=>{e.preventDefault();let r=serial(f);localStorage.valueInputs=JSON.stringify(r)
 const each=r.minutes*r.hourly/60,net=Math.round(r.jobs*each-4999)
 $('#value').innerHTML=`<div class="section"><h3>${money(Math.abs(net))} ${net>=0?'above':'below'} the monthly fee</h3><p>${money(Math.round(each*r.jobs))} estimated time value less ₹4,999. ${each?'At this rate, covering the fee takes '+Math.ceil(4999/each)+' campaigns per month.':'There is no time saving to cover the fee.'}</p></div>`}
 if(rates.jobs)f.requestSubmit()
}
function settingsPage(){
 let p=data.profile
 main.innerHTML=`<section class="wrap">${hero('MY WORKSPACE','Settings','Manage your account and AI preferences.')}
 <div class="two"><form id="profile" class="sheet"><h3>Profile</h3>${entry('Your name','name',p.name||'','text','maxlength=50 required')}${entry('Company or team','company',p.company||'','text','maxlength=70')}${pick('Default role','role',roles.map(x=>[x,x]),p.role)}<button class="wide primary">Save changes</button></form>
 <div><div class="sheet"><h3>${ic('Sparkles')} OpenRouter</h3><p>${esc(model)} · ${key?'Tab key active':data.hasKey?'Server key configured':'No key configured'}</p>${btn('ai','AI settings','Settings','outline')}</div><div class="sheet"><h3>${esc(p.plan||'Free Preview')}</h3><p>Plan preference · no charges</p>${link('plans','View plans','ArrowRight','outline')}</div><div class="sheet"><h3>Board management</h3><p>Review submissions, update rates and calibrate placements.</p>${link('editor','Editor workspace','Lock','outline')}</div></div></div></section>`
 $('#profile').onsubmit=async e=>{e.preventDefault();data.profile=await api('profile',{...serial(e.target),plan:p.plan||'Free Preview'});notify('Profile saved')}
}
function connect(id){
 let history=data.saved.filter(x=>x.kind==='request')
 main.innerHTML=`<section class="wrap">${hero('PARTNER DESK','Connect','Prepare a request for a board operator, designer or production partner.',link('submit','List a board','Plus','primary'))}
 <div class="two"><form id="request" class="sheet"><h3>New enquiry</h3>${pick('Board','site',data.boards.map(b=>[b.site,b.title]),Number(id)||focusId)}
 ${pick('Service','service',['Media availability','Printing & installation','Site survey','Creative services'].map(x=>[x,x]))}
 <label>Request<textarea name="message" maxlength="900" rows="6" placeholder="Include dates, dimensions, budget and a way to reach you." required></textarea></label>
 <button class="primary wide">Prepare request ${ic('ArrowRight')}</button><p>Saved locally. You decide when and how to send it.</p></form>
 <div class="sheet"><h3>Prepared requests</h3>${history.length?history.map(x=>action('request:'+x.id,esc(x.body.name)+' · '+esc(x.body.service),'FileText','wide outline')).join(''):'<p>Your drafts will appear here.</p>'}</div></div></section>`
 $('#request').onsubmit=async e=>{e.preventDefault();let r=await api('save',{kind:'request',...serial(e.target)});data=await api('state');connect(id);draftRequest(r.id)}
}
function draftRequest(id){
 let r=data.saved.find(x=>x.id===id).body
 let text=[r.service+' — '+r.name,r.company,r.message,r.email,r.phone].filter(Boolean).join('\n\n')
 modal('Request draft',`<textarea readonly rows="10">${esc(text)}</textarea><a class="button primary wide" download="Enquiry.txt" href="data:text/plain;charset=utf-8,${encodeURIComponent(text)}">Download text</a>${r.email?`<a class="button outline wide" href="mailto:${encodeURIComponent(r.email)}?subject=${encodeURIComponent(r.service)}&body=${encodeURIComponent(text)}">Open email app</a>`:'<p>No operator email is on file. Download and share manually.</p>'}`)
}
function boardForm(b={}){
 let edit=!!b.site
 return `<form class="sheet listingform" id="boardForm"><small>01 / PLACEMENT</small>
 ${entry('Board name','title',b.title,'text','required maxlength=60') }
 <div class="pair">${entry('Locality','area',b.area)}${entry('Width ÷ height','ratio',b.ratio,'number','required min=".25" max="8" step=".01" placeholder="2"')}</div>
 ${entry('Address, landmark and direction','address',b.address,'text','required maxlength=180')}
 <div class="pair">${entry('Latitude','lat',b.lat,'number','required min="18" max="19.2" step="any" placeholder="18.66097"')}${entry('Longitude','lng',b.lng,'number','required min="73" max="74.8" step="any" placeholder="73.88656"')}</div>
 <p>Use the coordinates of the board face from <a target="_blank" rel="noreferrer" href="https://www.google.com/maps/search/?api=1&query=Pune">Google Maps ↗</a>. Pune region only.</p>
 ${edit?`<label class="check"><input name="approx" type="checkbox" value="yes" ${b.approx?'checked':''}> Approximate location</label>`:`<label>HD site photos<input type="file" name="photos" multiple required accept="image/png,image/jpeg,image/webp"></label><p>1–4 files, at least 1280 × 720 or portrait equivalent. First photo becomes the Studio view. Up to 24 MP each and 48 MiB combined.</p><div id="samples"></div>`}
 <div class="section"><small>02 / MANAGING COMPANY</small>${entry('Company','company',b.company)}${entry('Contact person','contact',b.contact)}
 <div class="pair">${entry('Business phone','phone',b.phone,'tel')}${entry('Business email','email',b.email,'email')}</div></div>
 <div class="section"><small>03 / PRICING</small><div class="pair">${entry('30-day rental (₹)','rent',b.rent,'number','required min=1')}${entry('Print & install (₹)','production',b.production,'number','required min=0')}</div>
 ${edit?`<label class="check"><input name="estimate" type="checkbox" value="yes" ${b.estimate?'checked':''}> Demo rates</label>`:'<label class="check"><input type="checkbox" required> I have permission to list these images and business details in this workspace.</label>'}</div>
 <button class="primary wide">${edit?'Save listing':'Submit for approval'} ${ic('ArrowRight')}</button></form>`
}
function submitScreen(b){
 main.innerHTML=`<section class="wrap compact">${hero('MEDIA PARTNERS',b?'Edit listing':'List a board',b?'Changes apply to new searches. Saved plan snapshots stay unchanged.':'An editor will check the photos, location, contact and rates before listing.') }${boardForm(b)}</section>`
 let f=$('#boardForm')
 if(b&&!b.entry&&!b.company){
  for(let k of ['company','phone','contact','email'])f.elements[k].required=false
  f.elements.company.placeholder='Optional for legacy sites · enter all four or leave blank'
 }
 if(!b)f.elements.photos.onchange=()=>{$('#samples').innerHTML=[...f.elements.photos.files].slice(0,4).map(x=>`<img src="${URL.createObjectURL(x)}">`).join('')}
 f.onsubmit=async e=>{e.preventDefault();let submit=f.querySelector('button');submit.disabled=true
 try{if(b){await api('listing/'+b.site,serial(f));go('board/'+b.site)}
 else{let r=await api('submit',new FormData(f));main.innerHTML=`<section class="wrap"><div class="empty"><div class="artmark">${ic('Check')}</div><h2>Submission #${r.id} received</h2><p>Pending editor approval. Your listing is not yet visible on the map.</p>${link('sites','Explore boards','ArrowRight','primary')}${link('editor','Editor desk','Lock','outline')}</div></section>`}}
 finally{submit.disabled=false}}
}
function signIn(){
 let setup=!data.configured
 modal(setup?'Set up editor access':'Editor sign in',`<p>${setup?'Choose the password for the single editor on this computer. Save it somewhere private.':'Sign in to approve listings, edit prices and lock templates.'}</p><form id="sign">${entry('Password','password','','password','required minlength=10 maxlength=128 autocomplete="'+(setup?'new-password':'current-password')+'"')}${setup?entry('Confirm password','confirm','','password','required minlength=10 autocomplete=new-password'):''}<button class="wide primary">${setup?'Create editor password':'Sign in'}</button></form>`)
 $('#sign').onsubmit=async e=>{e.preventDefault();let f=serial(e.target);if(setup&&f.confirm!==f.password)return notify('Passwords differ.');await api('editor',{password:f.password,action:setup?'setup':'login'});dialog.close();dialog.innerHTML='';data.editor=true;data.configured=true;if(project){guides=true;mode='calibrate';studio()}else go('editor')}
}
let queue=[]
async function editors(){
 if(!data.editor){main.innerHTML=`<section class="wrap"><div class="empty"><div class="artmark">${ic('Lock')}</div><h2>Editor workspace</h2><p>Manage the Pune inventory and review new locations on this computer.</p>${action('login',data.configured?'Sign in':'Set up editor access','Lock','primary')}</div></section>`;return}
 queue=await api('submissions');let pending=queue.filter(x=>x.status==='Pending')
 main.innerHTML=`<section class="wrap">${hero('EDITOR WORKSPACE','Inventory','Review owner submissions and prepare approved sites for placement.',action('logout','Sign out','Lock')+link('submit','List a board','Plus','primary'))}
 <div class="sheet"><h3>Review queue · ${pending.length}</h3>${pending.map(x=>`<div class="costline"><img src="/api/listing-photo/${x.id}/0"><div><b>${esc(x.title)}</b><p>${esc(x.company)} · ${x.count} photos</p></div>${action('review:'+x.id,'Review','ArrowRight')}</div>`).join('')||'<p>All caught up. Submitted boards will appear here.</p>'}</div>
 <div class="sheet"><h3>Published boards</h3>${data.boards.map(b=>`<div class="costline"><img src="${photo(b.site)}"><div><b>${esc(b.title)}</b><p>${b.locked?'Locked':b.entry?'Calibration required':'Starter template'} · ${rate(b)}</p></div><div class="row">${action('update:'+b.site,'Listing details','Pencil')}${link('edit/'+b.site,'Calibrate','ScanLine','primary')}</div></div>`).join('')}</div>
 <details><summary>Decision history</summary>${queue.filter(x=>x.status!=='Pending').map(x=>`<p>#${x.id} · ${esc(x.title)} · ${x.status} ${esc(x.note)}</p>`).join('')}</details></section>`
}
function reviewListing(id){
 let b=queue.find(x=>x.id===id)
 modal('Review listing #'+id,`<h3>${esc(b.title)}</h3><p>${esc(b.area)} · ${esc(b.address)}<br>${b.lat}, ${b.lng} · ${b.ratio} : 1</p>${mapLink(b)}<div class="reviewpics">${Array.from({length:b.count},(_,i)=>`<a target="_blank" href="/api/listing-photo/${id}/${i}"><img src="/api/listing-photo/${id}/${i}"></a>`).join('')}</div><p>${esc(b.company)} · ${esc(b.contact)}<br>${esc(b.phone)} · ${esc(b.email)}</p><b>${money(b.rent)} / 30 days + ${money(b.production)} setup</b>
 <textarea id="note" placeholder="Review note (required for rejection)" maxlength="300"></textarea>${action('approve:'+id,'Approve & calibrate','Check','primary wide')}${action('reject:'+id,'Reject listing','X','outline wide')}`)
}

document.addEventListener('click',async e=>{
 let button=e.target.closest('[data-do]');if(!button)return
 let [act,val]=button.dataset.do.split(':'),i=Number(val)
 switch(act){
 case 'map':case 'grid':listMode=act;localStorage.viewV3=act;discover();break
 case 'stars':starOnly=!starOnly;discover();break
 case 'star':data.stars=(await api('star/'+i,{})).stars;if($('#inventory'))redrawList();else button.outerHTML=star(B(i));break
 case 'locate':case 'pin':focusId=i;localStorage.focusV3=i;if(act==='locate'){center=[B(i).lat,B(i).lng];if(innerWidth<761)$('#geomap')?.scrollIntoView({block:'center'})}redrawList();if(act==='pin'&&innerWidth>760)$('.listing.selected')?.scrollIntoView({block:'nearest'});break
 case 'detail':go('board/'+i);break
 case 'pic':$('#big').src=button.querySelector('img').src;break
 case 'login':signIn();break
 case 'logout':await api('editor',{action:'logout'});go('editor');break
 case 'update':go('update/'+i);break
 case 'review':reviewListing(i);break
 case 'approve':case 'reject':{
 let r=await api('moderate/'+i,{action:act==='approve'?'Approve':'Reject',note:$('#note').value});dialog.close();go(r.site?'edit/'+r.site:'editor');break}
 case 'tier':data.profile=await api('profile',{name:'Local user',company:'',role:'Designer',...data.profile,plan:['Free Preview','Agency Pro','Enterprise'][i]});plans();notify('Plan preference saved · no payment');break
 case 'request':draftRequest(i);break
 case 'use':sessionStorage.brief=activeQuote.p.days+' days · Budget '+money(activeQuote.p.budget)+' · Estimated spend '+money(activeQuote.rows[0].total)+(B(i).estimate?' (demo rates)':'')+' · '+B(i).title;go('new/'+i);break
 case 'saveplan':modal('Save estimate',`<form id="planname">${entry('Plan name','name',activeQuote.rows[0].title+' · '+activeQuote.p.days+' days','text','required maxlength=80')}<button class="primary wide">Save plan</button></form>`);$('#planname').onsubmit=async e=>{e.preventDefault();await api('save',{...activeQuote.p,kind:'plan',...serial(e.target)});data=await api('state');dialog.close();notify('Saved in planner')};break
 case 'savedPlans':modal('Saved plans',data.saved.filter(x=>x.kind==='plan').map(x=>action('plan:'+x.id,esc(x.body.name)+' · '+money(x.body.inputs.budget),'FileText','wide outline')).join('')||'<p>Save a comparison to revisit it here.</p>');break
 case 'plan':{
 let r=data.saved.find(x=>x.id===i)
 modal('Saved estimate',`<h3>${esc(r.body.name)}</h3><p>${r.created} UTC · ${r.body.inputs.days} days</p>${r.body.rows.map(b=>`<p>${esc(b.title)} · ${money(b.total)} ${b.estimate?'(demo)':''}</p>`).join('')}${action('rerun:'+i,'Recalculate with current rates','RefreshCw','primary wide')}`);break}
 case 'rerun':inputs=data.saved.find(x=>x.id===i).body.inputs;dialog.close();planner();break
 }
})
dialog.addEventListener('close',()=>{if(location.hash==='#settings')settingsPage()})
route()

