const $=s=>document.querySelector(s),main=$('main'),dialog=$('dialog'),esc=v=>String(v??'').replace(/[&<>"']/g,s=>'&#'+s.charCodeAt(0)+';'),clone=structuredClone;
class StudioIcon extends HTMLElement{
 connectedCallback(){this.innerHTML='<svg fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">'+(icons[this.getAttribute('name')]||[]).map(([t,p])=>'<'+t+' '+Object.entries(p).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'}
}
customElements.define('p-icon',StudioIcon)
const ic=k=>'<p-icon aria-hidden="true" name="'+k+'"></p-icon>',btn=(a,label,icon='',kind='',title='')=>`<button type="button" class="${kind}" data-a="${a}" title="${title}" aria-label="${title||label}">${icon?ic(icon):''}${label}</button>`,photo=i=>{let b=data?.boards?.find(s=>s.site===i);return b?.entry?'/api/listing-photo/'+b.entry+'/0':'/static/site'+i+'.jpg'}
let data,project,site,config,aid,preview,metrics,version,mode='place',draft=[],zoom=1,key='',model,seq=0,timer,toastTimer,renderTimer,selected=1,comparing=false,busy=false,drag=null,pan=[0,0],pendingAI=new Set()
const mark=`<div class="brand"><svg width="34" height="35" viewBox="0 0 36 36"><path fill="#161b23" d="M1 6L25 1V23L1 28Z"/><path fill="#c0fb50" d="M8 11L33 6V28L8 34Z"/><path d="M14 28V16L26 13V20L14 23" stroke="#141922" stroke-width="3.8" fill="none"/></svg>Pixel2Public</div>`
function notify(s){if(dialog.open){let el=dialog.querySelector('.problem')||document.createElement('p');el.className='problem';el.textContent=s;dialog.append(el);el.scrollIntoView({block:'nearest'});return}clearTimeout(toastTimer);$('#toast').textContent=s;$('#toast').classList.add('on');toastTimer=setTimeout(()=>$('#toast').classList.remove('on'),4200)}
async function api(url,body){
 let r=await fetch('/api/'+url,{method:body?'POST':'GET',headers:{'X-Studio':'1',...(body&&!(body instanceof FormData)?{'Content-Type':'application/json'}:{})},body:body instanceof FormData?body:JSON.stringify(body)})
 let j=await r.json().catch(()=>({error:'Server error '+r.status+'. Reload and try again.'}))
 if(!r.ok)throw Error(j.error||'Request failed')
 return j
}
window.addEventListener('unhandledrejection',e=>{notify(e.reason.message);busy=false})
function modal(title,html){dialog.innerHTML=`<div class="between"><h2>${title}</h2>${btn('close','','X','icon','Close')}</div>${html}`;dialog.showModal()}
function header(tab){navigation(tab)}
async function route(){
 clearTimeout(toastTimer);$('#toast').classList.remove('on');
 ++seq;clearTimeout(renderTimer);dialog.close();project=null;version=null;preview=metrics=aid=null;draft=[];pan=[0,0];zoom=1;mode='place';comparing=false
 const [page,id]=location.hash.slice(1).split('/')
 if(page==='review')return client(id)
 if(!(await api('account')).member)return gate()
 data=await api('state');model??=localStorage.p2model||data.model
 if(page==='campaign'&&id){
  project=await api('campaign/'+Number(id));header('home')
  if(project.draft&&ready(project.draft.site)){
    let d=project.draft;site=d.site;aid=d.aid;config={...d.config}
    let base=data.sites[site-1];if(base.locked)config={...clone(base),fit:config.fit,x:config.x,y:config.y,zoom:config.zoom}
    config.locked=base.locked;config.title=base.title;studio();schedule();return
  }
  if(project.versions.length&&project.versions[0].aid===project.files[0]?.id)return openVersion(project.versions[0].id)
  aid=project.files[0]?.id;choose(project.site);return
 }
 if(page==='edit'&&data.editor){header('editor');mode='calibrate';return choose(Number(id))}
 if(page==='new'){header('home');selected=Number(id)||selected;if(!data.sites[selected-1])selected=1;return start()}
 if(page==='home'){header('home');return gallery()}
 return market(page,id)
}
function go(hash){if(location.hash==='#'+hash)route();else location.hash=hash}
window.onhashchange=route
function start(){
 main.innerHTML=`<section class="intro"><div class="start"><div class="kicker"><b></b> CAMPAIGN STUDIO</div>
 <h1>Bring your design<br>to the street<span>.</span></h1><p>Place artwork on real boards, compare how it fits and get a client decision before print.</p>
 <form id="new"><label>Campaign name<input name="name" required maxlength="80" pattern=".*\\S.*" placeholder="e.g. Monsoon launch" autocomplete="off"></label>
 ${pick('Design category','category',categories.map(v=>[v,v]),'Other')}<label>Your role<select name="role"><option>Designer</option><option>Agency planner</option><option>Brand manager</option><option>Media owner</option><option>Student</option></select></label>
 <details><summary>Add a campaign brief</summary><textarea name="brief" maxlength="400" placeholder="Audience, message and placement goals"></textarea></details>
 <button class="primary wide">Create campaign ${ic('ArrowRight')}</button></form></div>
 <div class="hero"><div class="heroImage site${selected}"><img src="${photo(selected)}" alt="Site reference">
 <svg viewBox="0 0 1 1" preserveAspectRatio="none"><polygon points="${data.sites[selected-1].quad.join(' ')}" fill="#c5ff5055" stroke="#cbff52" stroke-width="2" vector-effect="non-scaling-stroke"/>${data.sites[selected-1].quad.map(([x,y])=>`<rect x="${x-.008}" y="${y-.006}" width=".016" height=".012" fill="#d0ff67" stroke="#152315" stroke-width="1" vector-effect="non-scaling-stroke"/>`).join('')}</svg></div>
 <div class="herotag">${ic('ScanLine')} SITE REFERENCE</div><div class="caption"><div><small>PUNE REGION &nbsp; / &nbsp; 0${selected} OF ${data.sites.length}</small><h2 id="caption">${esc(data.sites[selected-1].title)}</h2></div><div class="row">${btn('prev','','ArrowLeft','circle','Previous site')}${btn('next','','ArrowRight','circle','Next site')}</div></div></div></section>`
 let form=$('#new');form.elements.role.value=data.profile.role||'Designer'
 if(!ready(selected)){form.querySelector('button').disabled=true;form.querySelector('button').textContent='Awaiting calibration · choose another site'}
 if(sessionStorage.brief)form.elements.brief.value=sessionStorage.brief
 if(form.elements.brief.value)form.querySelector('details').open=true
 $('#new').onsubmit=async e=>{e.preventDefault();let body=Object.fromEntries(new FormData(e.target));body.site=selected;if(!ready(selected))return notify('Waiting for editor calibration. Select another board.');sessionStorage.removeItem('brief');go('campaign/'+(await api('new',body)).id)}
}
function gallery(){if(!data.campaigns.length)return emptyCampaigns();
 main.innerHTML=`<section class="list"><div class="kicker"><b></b> LOCAL WORKSPACE</div><div class="between"><h1>Campaigns</h1>${btn('new','New campaign','Plus','primary')}</div><div class="cards">${data.campaigns.map(c=>`<button class="card" data-a="project:${c.id}">${c.proof?`<img src="/api/photo/${c.proof}">`:`<div class="blank">${ic('ImagePlus')} Add artwork</div>`}<div class="between"><h3>${esc(c.name)}</h3>${ic('ArrowUpRight')}</div><span class="tag">${c.draft?'Draft in progress':c.decision||'Awaiting artwork'}</span><p>${esc(c.role)} · ${c.created.slice(0,10)}</p></button>`).join('')}</div></section>`
}
function mapLink(s){return s.lat!=null?`<a class="button" target="_blank" rel="noreferrer" href="https://www.google.com/maps/search/?api=1&query=${s.lat},${s.lng}">${ic('Map')} Map</a>`:''}
function choose(i){
 if(!data.sites[i-1])return go('sites')
 if(project&&!ready(i))return notify('Awaiting editor calibration.')
 drawing=false;guides=true;site=i;config=clone(data.sites[i-1]);preview=metrics=version=null;draft=[];comparing=false;zoom=1;pan=[0,0];++seq
 if(project)mode='place'
 studio();if(aid)schedule()
}
function openVersion(id){
 ++seq;clearTimeout(renderTimer)
 version=project.versions.find(v=>v.id===id);site=version.site;aid=version.aid;config=clone(version.config);metrics=version.metrics;preview='/api/photo/'+id;mode='proof';draft=[];comparing=false;zoom=1;pan=[0,0];studio()
}
function uploadBox(){return `<label id="drop">${ic('Upload')}<strong>Import artwork</strong><span>Drop an image or browse</span><small>PNG, JPG, WEBP · 12 MB</small><input hidden type="file" accept="image/jpeg,image/png,image/webp"></label>${btn('sample','Try sample artwork','Image','wide outline')}`}
function studio(){
 const edit=mode==='calibrate',proof=!!version
 main.innerHTML=`<section class="desk"><div class="toolbar between"><div class="row">${btn(project?'home':'library','','ArrowLeft','outline icon','Back')}<h3>${esc(project?.name||'Template editor')}</h3>${proof?`<span class="tag">V${version.version} · ${version.decision}</span>`:''}</div><div class="row">${project?.versions.length?btn('history','Versions','History','outline'):''}${proof?btn('revise','New revision','Pencil','outline')+btn('share','Review link','Share2','primary'):edit?btn(config.locked?'unlock':'lock',config.locked?'Unlock':'Save & lock',config.locked?'LockOpen':'Lock','primary'):btn('save','Save proof','Check','primary')}</div></div>
 <div class="work"><aside class="sites"><small>PLACEMENTS</small>${data.sites.map(s=>`<button class="tile ${s.site===site?'current':''}" data-a="site:${s.site}"><img src="${photo(s.site)}"><span>0${s.site}</span><strong>${esc(s.title)}</strong></button>`).join('')}${project?btn('brief','Campaign brief','FileText','quiet'):''}</aside>
 <section class="surface"><div class="tools between"><span>${ic('MapPin')} ${esc(config.title)}</span><div class="row">${preview?btn('compare',comparing?'Show proof':'Original','Eye','glass'):''}${btn('focus','','Focus','glass','Zoom to board')}${edit?btn('guides','','Layers','glass','Toggle outlines'):''}${btn('full','','Maximize','glass','Full screen')}</div></div>
 <div id="view"><div id="scene"><img draggable="false" id="street" src="${comparing||!preview?photo(site):preview}"><svg id="overlay" viewBox="0 0 1 1" preserveAspectRatio="none"></svg></div></div>
 <div class="lower"><span id="progress"></span><div class="zoomer">${btn('minus','','Minus','','Zoom out')}${btn('resetzoom','Fit')}${btn('plus','','Plus','','Zoom in')}</div></div></section>
 <aside class="inspector"></aside></div></section>`
 inspect();viewport();overlay();if(preview&&mode!=='calibrate'&&!comparing)showWarnings();$('#street').onload=viewport
 $('#view').onwheel=e=>{e.preventDefault();scale(e.deltaY>0?.9:1.11)}
 $('#view').onpointerdown=pointerDown
 $('#view').onpointermove=pointerMove
 $('#view').onpointerup=$('#view').onpointercancel=()=>{drag=null}
}
function viewport(){
 const view=$('#view'),scene=$('#scene');if(!scene)return
 const r=data.boards[site-1].aspect,w=Math.min(view.clientWidth-28,(view.clientHeight-20)*r)*zoom
 scene.style.cssText=`width:${w}px;height:${w/r}px;transform:translate(${pan[0]}px,${pan[1]}px)`
 $('[data-a=resetzoom]').textContent=zoom===1?'Fit':Math.round(zoom*100)+'%'
}
window.onresize=viewport;document.onfullscreenchange=()=>setTimeout(viewport,100)
function scale(f){const z=zoom;zoom=Math.min(8,Math.max(1,zoom*f));pan=zoom===1?[0,0]:pan.map(x=>x*zoom/z);viewport();overlay()}
function overlay(){
 let el=$('#overlay');if(!el)return;el.style.visibility=mode==='calibrate'&&!guides?'hidden':'visible'
 const edit=mode==='calibrate',stroke='vector-effect="non-scaling-stroke" stroke-width="2"'
 el.innerHTML=edit||!preview?`<polygon points="${config.quad.join(' ')}" fill="#b9ff491b" stroke="#c6ff51" ${stroke}/>${config.masks.map((p,i)=>`<polygon data-mask="${i}" points="${p.join(' ')}" fill="#ff694e80" stroke="#ff9077" ${stroke}/>`).join('')}<polyline points="${draft.join(' ')}" fill="#ff826155" stroke="orange" ${stroke}/>`:''
 if(edit&&!config.locked){
  const size=8/Math.max(100,$('#scene').getBoundingClientRect().width)
  const dots=(pts,id,color)=>pts.map(([x,y],i)=>`<rect data-pt="${id}:${i}" x="${x-size}" y="${y-size*.75}" width="${size*2}" height="${size*1.5}" stroke="#111" fill="${color}" ${stroke}/>`).join('')
  el.innerHTML+=dots(config.quad,-1,'#c6ff51')+config.masks.map((p,i)=>dots(p,i,'#ff9975')).join('')+dots(draft,-2,'#fff')
 }
}
let drawing=false, guides=true
function point(e){let b=$('#scene').getBoundingClientRect();return [(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height].map(v=>Math.min(1,Math.max(0,v)))}
function pointerDown(e){
 let pt=e.target.dataset.pt
 if(mode==='calibrate'&&!config.locked&&drawing&&e.target.closest('#overlay')&&!pt){draft.push(point(e));overlay();return}
 drag=pt?{pt:pt.split(':').map(Number)}:{x:e.clientX-pan[0],y:e.clientY-pan[1]}
 $('#view').setPointerCapture(e.pointerId)
}
function pointerMove(e){
 if(!drag)return
 if(drag.pt){
  let [id,index]=drag.pt;(id===-1?config.quad:id===-2?draft:config.masks[id])[index]=point(e)
  overlay();if(aid)schedule()
 }else if(zoom>1){pan=[e.clientX-drag.x,e.clientY-drag.y];viewport()}
}


function slider(k,label,min,max,step=1){
 return `<label class="slider"><div class="between">${label}<output>${config[k]}</output></div><input data-k="${k}" type="range" min="${min}" max="${max}" step="${step}" value="${config[k]}"></label>`
}
function stats(){return metrics?`<div class="section metrics"><small>PLACEMENT CHECKS</small>${[['Artwork cropped',metrics.crop],['Face filled',metrics.coverage],['Foreground overlap',metrics.masked],['Visible board in frame',metrics.frame]].map(([k,v],i)=>`<div class="stat" style="animation-delay:${i*.09}s"><div class="between">${k}<b>${v}%</b></div><div class="track"><div style="width:${v}%"></div></div></div>`).join('')}<p>${metrics.distorted?'Stretch changes the artwork proportions. ':metrics.crop>15?'Check the edges for missing copy. ':''}Measured from this template and photo only.</p></div>`:''}
function inspect(){
 let panel=$('.inspector'),edit=mode==='calibrate',file=project?.files.find(f=>f.id===aid),locked=config.locked
 if(edit){
 panel.innerHTML=`<h3>Site calibration</h3><p>${locked?'Saved preset. Unlock to adjust.':'Drag green corners and orange mask points. Use the target to zoom and the layers icon to hide guides.'}</p><fieldset ${locked?'disabled':''}>
 <label>Site label<input data-k="title" maxlength="60" value="${esc(config.title)}"></label>
 <label>Width ÷ height · assumed<input data-k="ratio" type="number" min=".25" max="8" step=".01" value="${config.ratio}"></label>
 <div class="section"><small>FOREGROUND · ${config.masks.length} MASKS</small>
 <p>Outline an object to keep it in front of the artwork.</p>
 ${drawing?btn('finish','Finish shape','Check','primary wide')+btn('undo','Undo point','Undo2')+btn('cancel','Cancel'):btn('draw','Draw mask','PenTool','wide outline')}
 ${config.masks.map((m,i)=>`<div class="between">Mask ${i+1} · ${m.length} points ${btn('remove:'+i,'','Trash2','icon','Remove mask '+(i+1))}</div>`).join('')}</div>
 <div class="section"><small>PHOTO MATCH</small>${slider('brightness','Brightness',30,170)}${slider('contrast','Contrast',30,170)}${slider('saturation','Saturation',0,180)}${slider('opacity','Opacity',5,100)}${slider('blur','Softness',0,5,.05)}</div>
 <details><summary>Map position</summary><p>Edit the map position under Editor → Listing details.</p>${['lat','lng'].map(k=>`<label>${k==='lat'?'Latitude':'Longitude'}<input disabled data-k="${k}" type="number" step="any" value="${config[k]??''}"></label>`).join('')}</details>
 ${btn('defaults','Reset to starter','RotateCcw','wide outline')}</fieldset>${project?btn('backplace','Back to artwork','ArrowLeft','wide'):btn('test','Create campaign here','Image','wide outline')}`
 }else if(version){
 let a=version.ai
 panel.innerHTML=`<button class="primary wide" id="forecast">View forecast ↗</button>${idea()}<small>PROOF 0${version.version}</small><h3>${esc(file.name)}</h3>
 <div class="reviewbox"><b>${esc(version.decision)}</b><p>${esc(version.note||'Open the review link in another browser on this computer.')}</p><small>${esc(version.reviewer)} ${version.stamp||''}</small>${btn('refresh','Refresh status','RefreshCw','quiet')}</div>
 <a class="button outline wide" download="Proof-v${version.version}.jpg" href="${preview}">${ic('Download')} Download proof</a>
 ${project.versions.length>1?btn('side','Compare proofs','Columns2','wide outline'):''}${btn('export','Production notes','FileDown','wide outline')}<a class="button wide" href="/api/original/${aid}">${ic('FileImage')} Original artwork</a>
 <div class="section"><h3>${ic('Sparkles')} Creative review</h3>
 ${a?['headline','risk','change'].map((k,i)=>`<small>${['FIRST IMPRESSION','VISIBILITY RISK','TRY THIS'][i]}</small><p>${esc(a[k])}</p>`).join('')+'<p>'+esc(a.model)+'</p>':'<p>Ask a vision model to review this saved placement.</p>'}
 ${pendingAI.has(version.id)?'<p class="pulse">Reviewing with OpenRouter…</p>':btn('critique',a?'Review again':'Ask OpenRouter','Sparkles','primary wide')}</div>${stats()}`
 }else{
 panel.innerHTML=`<h3>Artwork</h3>${aid?idea():""}${aid?`<img class="art" src="/api/art/${aid}"><div class="between"><strong class="filename">${esc(file.name)}</strong>${btn('replace','','Replace','icon','Replace artwork')}</div><input type="file" hidden accept="image/jpeg,image/png,image/webp">
 ${metrics?.crop>15?btn('sample','Try a board-sized sample','Image','outline wide'):''}<div class="section"><small>POSITION</small><div class="segments">${['cover','contain','stretch'].map((f,i)=>btn('fit:'+f,['Fill','Fit','Stretch'][i],'',config.fit===f?'chosen':'')).join('')}</div>
 ${slider('zoom','Scale',100,250)}${slider('x','Horizontal',0,100)}${slider('y','Vertical',0,100)}</div><div id="stats">${stats()}</div>`:uploadBox()}
 ${project.files.length>1||(!aid&&project.files.length)?btn('files','Previous artwork','Files','wide outline'):''}
 <div class="section"><small>SITE TEMPLATE</small><p>${locked?'Locked':'Editable'} · ${config.ratio} : 1 · ${config.masks.length} masks</p>${btn('calibrate','Adjust template','SlidersHorizontal','outline wide')}${mapLink(config)}</div>`
 $('[data-a=save]').disabled=!preview||!metrics
 }
 panel.oninput=e=>{
  let k=e.target.dataset.k;if(!k)return
  config[k]=k==='title'?e.target.value:e.target.value===''?null:Number(e.target.value)
  let o=e.target.parentNode.querySelector('output');if(o)o.textContent=config[k]
  if(aid)schedule()
 }
 let inp=$('input[type=file]');if(inp)inp.onchange=()=>upload(inp.files[0])
}
async function upload(f){
 if(!f||!project)return
 if(f.size>12582912)return notify('Choose a file up to 12 MB.')
 let fd=new FormData();fd.append('file',f);let pid=project.id
 let result=await api('upload/'+pid,fd)
 if(project?.id!==pid)return
 project=await api('campaign/'+pid)
 config.zoom=100;config.x=config.y=50;config.fit='cover';aid=result.id;version=preview=metrics=null;mode='place';comparing=false;studio();schedule()
}
function schedule(){
 const id=++seq;clearTimeout(renderTimer)
 if(!aid)return
 let save=$('[data-a=save]');if(save)save.disabled=true
 $('#progress').textContent='Mapping artwork…'
 renderTimer=setTimeout(async()=>{
 try{
 let r=await api('render',{config,aid,site,stamp:Date.now(),base:project.versions[0]?.id||0})
 if(id!==seq)return
 preview=r.image;metrics=r.metrics
 if(!comparing)$('#street').src=preview
 if($('#stats')){$('#stats').innerHTML=stats();if(metrics.crop>15&&!$('.inspector [data-a=sample]'))$('#stats').insertAdjacentHTML('beforeend',btn('sample','Try a board-sized sample','Image','outline wide'))}
 showWarnings()
 if(save)save.disabled=false
 if(!$('[data-a=compare]'))$('.tools .row').insertAdjacentHTML('afterbegin',btn('compare','Original','Eye','glass'))
 overlay()
 }catch(e){if(id===seq){$('#progress').textContent='Check placement';notify(e.message)}}
 },150)
}
function showWarnings(){
 if(!metrics)return
 $('#progress').textContent=metrics.crop>1?metrics.crop+'% cropped':metrics.distorted?'Proportions changed':metrics.coverage<99?'Letterboxing':version?'Saved proof':'Draft saved'
}
function sample(){
 let c=document.createElement('canvas');c.width=1600;c.height=800;let ctx=c.getContext('2d')
 ctx.fillStyle='#163ada';ctx.fillRect(0,0,1600,800)
 ctx.fillStyle='#d4ff42';ctx.beginPath();ctx.arc(1280,390,296,0,Math.PI*2);ctx.fill()
 ctx.strokeStyle='#1535d9';ctx.lineWidth=22
 for(let i=0;i<10;i++){ctx.beginPath();ctx.ellipse(1270,400,240,60+i*17,i*.17,0,Math.PI*2);ctx.stroke()}
 ctx.fillStyle='white';ctx.font='bold 46px Arial';ctx.fillText('ORBIT®    /    RUN CLUB',65,94)
 ctx.font='bold 197px Arial';ctx.fillText('MOVE',55,350);ctx.fillText('EARLY.',55,530)
 ctx.font='bold 53px Arial';ctx.fillText('PUNE    •    SUNDAYS  6 AM',66,705)
 if(config.ratio<1.8){
 let alt=document.createElement('canvas');alt.width=1200;alt.height=Math.round(1200/config.ratio)
 let d=alt.getContext('2d');d.fillStyle='#163ada';d.fillRect(0,0,alt.width,alt.height)
 let side=Math.min(510,alt.height*.36)
 d.drawImage(c,960,68,640,640,1160-side,22,side,side)
 d.fillStyle='#fff';d.font='bold 46px Arial';d.fillText('ORBIT®   /   RUN CLUB',60,100)
 d.font='bold 182px Arial';d.fillText('MOVE',56,alt.height-365);d.fillText('EARLY.',56,alt.height-200)
 d.font='bold 48px Arial';d.fillText('PUNE    •    SUNDAYS  6 AM',62,alt.height-78)
 c=alt
 }
 c.toBlob(b=>upload(new File([b],'Orbit Run Club '+config.ratio+'.png',{type:'image/png'})))
}
async function client(token){
 header('review');let p=await api('review/'+token)
 main.innerHTML=`<div class="client"><img src="/api/photo/${p.id}?token=${encodeURIComponent(token)}"><form id="decision"><small>CLIENT PROOF · V${p.version}</small><h2>${esc(p.name)}</h2><p>${esc(p.title)} · ${esc(p.filename)}</p><p>Check the headline, edges and foreground. This preview illustrates placement only.</p>
 ${p.latest&&p.decision==='Pending'?`<label>Your name<input required name="reviewer" maxlength="80"></label><label>Comments<textarea name="note" maxlength="600" placeholder="Which detail needs changing?"></textarea></label><button class="primary wide" value="Approved">Approve version ${p.version}</button><button class="outline wide" value="Changes requested">Request changes</button>`:`<h3>${p.latest?p.decision:'Superseded · '+p.decision}</h3><p>${esc(p.note)}<br>${esc(p.reviewer)} ${p.stamp||''}</p>`}</form></div>`
 $('#decision').onsubmit=async e=>{e.preventDefault();await api('review/'+token,{...Object.fromEntries(new FormData(e.target)),decision:e.submitter.value});client(token)}
}
function settings(){
 modal('AI settings',`<p>OpenRouter receives a reduced street view with a board close-up and layout measurements only when you request a critique. Use permitted artwork. Provider policies and limits vary.</p><label>OpenRouter API key<input type="password" autocomplete="off" id="key" placeholder="${data.hasKey?'Server key configured':key?'Key active for this tab':'sk-or-…'}"></label><label>Vision model<input id="model" value="${esc(model)}"></label><p>Default: openrouter/free. Other models may charge your account. A typed key stays in memory until reload.</p>${btn('setkey','Apply settings','Check','wide primary')}${btn('forget','Clear tab key','','wide')}`)
}
function output(){
 let f=project.files.find(f=>f.id===aid)
 let blob=new Blob([JSON.stringify({campaign:project.name,brief:project.brief,artwork:f.name,version:version.version,decision:version.decision,reviewer:version.reviewer,comments:version.note,utc:version.stamp,placement:config,measurements:metrics,notice:'Verify physical dimensions, final colour and print specs with supplier.'},null,2)],{type:'application/json'})
 let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Handoff-v'+version.version+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}

document.addEventListener('dragover',e=>{e.preventDefault();$('#drop')?.classList.add('hover')})
document.addEventListener('dragleave',()=>$('#drop')?.classList.remove('hover'))
document.addEventListener('drop',e=>{if(!project)return;e.preventDefault();$('#drop')?.classList.remove('hover');if(mode==='place'&&project)upload(e.dataTransfer.files[0])})
document.addEventListener('click',async e=>{
 let b=e.target.closest('button[data-a]');if(!b||busy)return
 let [a,v]=b.dataset.a.split(':'),n=Number(v)
 switch(a){
 case 'close':dialog.close();dialog.innerHTML='';break
 case 'home':go('home');break
 case 'new':sessionStorage.removeItem('brief');selected=1;go('new');break
 case 'prev':case 'next':{
 let values=Object.fromEntries(new FormData($('#new'))),open=$('details').open
 selected=(selected-1+(a==='next'?1:-1)+data.sites.length)%data.sites.length+1;history.replaceState(null,'','#new/'+selected);start()
 for(let k in values)$('#new').elements[k].value=values[k];$('details').open=open;break}
 case 'library':go('sites');break
 case 'project':go('campaign/'+n);break
 case 'edit':go('edit/'+n);break
 case 'site':if(!project){if(confirm('Leave this template? Unsaved changes will be discarded.'))go('edit/'+n);}else if(!aid||version||confirm('Switch site and start a placement with the same artwork? Unsaved changes will be lost.'))choose(n);break
 case 'guides':guides=!guides;overlay();break
 case 'focus':{
 const q=config.quad,x=q.map(p=>p[0]),y=q.map(p=>p[1]),w=Math.max(...x)-Math.min(...x),h=Math.max(...y)-Math.min(...y)
 scale(0);let rect=$('#scene').getBoundingClientRect(),box=$('#view').getBoundingClientRect()
 scale(.82*Math.min(box.width/(rect.width*w),box.height/(rect.height*h)))
 pan=[(.5-Math.min(...x)-w/2)*rect.width*zoom,(.5-Math.min(...y)-h/2)*rect.height*zoom];viewport();break}
 case 'full':if(document.fullscreenElement)document.exitFullscreen();else $('.surface').requestFullscreen();break
 case 'plus':scale(1.3);break
 case 'minus':scale(.77);break
 case 'resetzoom':scale(0);break
 case 'compare':comparing=!comparing;$('#street').src=comparing?photo(site):preview;b.innerHTML=ic('Eye')+(comparing?'Show proof':'Original');break
 case 'replace':$('input[type=file]').click();break
 case 'sample':sample();break
 case 'files':modal('Artwork',project.files.map(f=>btn('art:'+f.id,esc(f.name),'FileImage','wide outline')).join(''));break
 case 'art':dialog.close();aid=n;preview=metrics=null;studio();schedule();break
 case 'fit':config.fit=v;inspect();schedule();break
 case 'calibrate':if(!data.editor)return signIn();guides=true;drawing=false;draft=[];mode='calibrate';studio();break
 case 'draw':guides=true;overlay();drawing=true;inspect();break
 case 'cancel':draft=[];drawing=false;inspect();overlay();break
 case 'undo':draft.pop();overlay();break
 case 'finish':if(draft.length<3)return notify('Mark at least three vertices.');config.masks.push(draft);draft=[];drawing=false;inspect();overlay();schedule();break
 case 'remove':config.masks.splice(n,1);inspect();overlay();schedule();break
 case 'defaults':if(!data.defaults[site-1]){config=clone(data.sites[site-1]);studio();return}if(confirm('Reset this draft to the original geometry and settings?')){config=clone(data.defaults[site-1]);draft=[];drawing=false;studio();schedule()}break
 case 'backplace':mode='place';drawing=false;draft=[];studio();if(aid)schedule();break
 case 'lock':case 'unlock':{
 if(drawing)return notify('Finish or cancel the mask first.')
 const result=await api('site/'+site,a==='lock'?config:{unlock:true})
 data.sites[site-1]=result;Object.assign(data.boards[site-1],result);config=clone(result);studio();if(aid)schedule();notify(config.locked?'Template saved and locked':'Unlocked for editing');break}
 case 'test':selected=site;go('new/'+site);break
 case 'save':{
 busy=true;b.disabled=true;b.textContent='Saving…'
 try{let id=project.id,r=await api('render',{site,config,aid,save:true})
 if(project?.id===id){project=await api('campaign/'+id);openVersion(r.id);forecast();notify('Proof saved · ready for review')}}
 finally{busy=false;b.disabled=false;b.textContent='Save proof'}break}
 case 'revise':{let old=config;config=data.sites[site-1].locked?{...clone(data.sites[site-1]),fit:old.fit,x:old.x,y:old.y,zoom:old.zoom}:{...clone(old),locked:false};version=null;mode='place';comparing=false;studio();schedule();break}
 case 'share':{
 let url=location.origin+'/#review/'+version.token
 modal('Review version '+version.version,`<p>Open on this computer in a second tab or browser. Only the latest pending proof accepts a decision. Anyone with this link can review the proof.</p><input id="link" readonly value="${url}">${btn('copy','Copy local link','Copy','wide outline')}<a class="button wide primary" target="_blank" rel="noopener" href="${url}">Open client view ${ic('ArrowUpRight')}</a>`);break}
 case 'copy':$('#link').select();await navigator.clipboard.writeText($('#link').value);b.textContent='Copied';break
 case 'history':project=await api('campaign/'+project.id);modal('Proof history',project.versions.map(p=>`<button class="history" data-a="open:${p.id}"><img src="/api/photo/${p.id}"><span>V${p.version} · ${esc(p.config.title)}<br>${p.decision}</span></button>`).join(''));break
 case 'open':dialog.close();openVersion(n);break
 case 'refresh':{let id=version.id;project=await api('campaign/'+project.id);openVersion(id);break}
 case 'brief':modal('Campaign brief',`<h3>${esc(project.name)}</h3><p>${esc(project.role)} · ${project.created.slice(0,10)}</p><p>${esc(project.brief||'No brief supplied.')}</p>`);break
 case 'side':{
 const other=project.versions.filter(v=>v.id!==version.id)
 const card=v=>'<div><img src="/api/photo/'+v.id+'"><h3>V'+v.version+' · '+esc(v.config.title)+'</h3><p>'+v.metrics.crop+'% cropped · '+v.metrics.masked+'% masked · '+esc(v.decision)+'</p></div>'
 modal('Compare proofs','<select id="other">'+other.map(v=>'<option value="'+v.id+'">Compare with V'+v.version+' · '+esc(v.config.title)+'</option>').join('')+'</select><div class="side">'+card(version)+card(other[0])+'</div>')
 $('#other').onchange=e=>$('.side').innerHTML=card(version)+card(other.find(v=>v.id===Number(e.target.value)));break}
 case 'export':output();break
 case 'ai':settings();break
 case 'setkey':key=$('#key').value.trim()||key;model=$('#model').value.trim()||'openrouter/free';localStorage.p2model=model;dialog.close();dialog.innerHTML='';notify('AI settings updated');break
 case 'forget':key='';dialog.close();dialog.innerHTML='';notify('Tab key cleared');break
 case 'critique':if(!key&&!data.hasKey)return settings()
 modal('Send proof to OpenRouter?',`<p>Version ${version.version} · ${esc(model)}</p><p>The provider receives the resized street proof with a board close-up, board corners and fit measurements. Only send imagery you have permission to share.</p>${btn('sendai','Send for review','Sparkles','wide primary')}`);break
 case 'sendai':{
 dialog.close();let id=version.id;pendingAI.add(id);inspect()
 try{let result=await api('ai/'+id,{key,model});let p=project?.versions.find(v=>v.id===id);if(p)p.ai=result}
 finally{pendingAI.delete(id);if(version?.id===id)inspect()}break}
 }
})
