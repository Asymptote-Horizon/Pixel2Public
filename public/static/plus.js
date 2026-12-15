let areaFilter='',originPoint=null,onboarding=null
function gate(login=false){
 $('header').innerHTML=mark
 main.innerHTML=`<section class="welcome"><form class="paper" id="join">
 <small>${login?'02 / ACCOUNT':'01 / PERSONALISE'}</small><h1>${login?(onboarding?'Save your workspace':'Welcome back'):'What brings you here?'}</h1>
 ${login?entry('Email','email','','email')+entry('Password · 10+ characters','password','','password','required minlength="10" maxlength="128"'):entry('Your name','name','','text','required maxlength="50"')+pick('I work as','role',roles.map(v=>[v,v]))+pick('My priority','goal',['Preview a design','Compare locations','List a board'].map(v=>[v,v]))+entry('Home market','area','Pune')}
 <button class="primary wide">${login?(onboarding?'Create account':'Sign in'):'Continue →'}</button>
 <button type="button" id="switch">${login&&!onboarding?'Create an account':'Already registered? Sign in'}</button></form>
 <div class="street"><small>PUNE / 01</small><h2>See it on<br>the street.</h2></div></section>`
 $('#switch').onclick=()=>{onboarding=null;gate(!login||!!$('#join input[type=password]')&&$('#switch').textContent.includes('Already'))}
 $('#join').onsubmit=async e=>{
 e.preventDefault()
 let fields=serial(e.target)
 if(!login){onboarding=fields;return gate(true)}
 await api('account',{...onboarding,...fields,action:onboarding?'register':'login'})
 let goal=onboarding?.goal;onboarding=null
 if(goal==='List a board')go('submit');else if(goal==='Preview a design')go('new');else route()
 }
}
function km(b){
 let r=Math.PI/180,[a,o]=originPoint
 return 12742*Math.asin(Math.min(1,Math.sqrt(Math.sin((b.lat-a)*r/2)**2+Math.cos(a*r)*Math.cos(b.lat*r)*Math.sin((b.lng-o)*r/2)**2)))
}
function nearby(){
 $('#district').onchange=e=>{areaFilter=e.target.value;focusId=0;discover()}
 $('#nearest').onclick=()=>{
 if(originPoint){originPoint=null;return discover()}
 if(!navigator.geolocation)return notify('Location unavailable. Select an area instead.')
 navigator.geolocation.getCurrentPosition(({coords})=>{originPoint=[coords.latitude,coords.longitude];focusId=0;if($('#nearest'))discover()},()=>notify('Location unavailable. Allow location access or select an area.'),{timeout:9000})
 }
}
const stories=[
 ['Jewellery','Indriya','A bracelet big enough to wear the board','The gold band wraps around the frame. Its silhouette tells you what is for sale before you have time to read the name. Try letting one product edge cross the border.'],
 ['Technology','ChatGPT','A streetlight joins the conversation','The arc of a lamp pulls the eye toward a tiny figure above a chat bubble. Cover the lamp and the composition loses its movement. Look for a line in your street photo that could lead into the design.'],
 ['Fashion','Draped fabric','Let the fabric leave the frame','A red drape breaks the straight edge of the sign. Against open sky, a small change in silhouette does more than a second line of copy could.'],
 ['Delivery','Swiggy Instamart','Kat gayi?','The diagonal spars turn an orange square into a kite. A real tear completes the joke and gives the delivery promise a job to do just when the kite breaks.','https://kyooriuscreative2025.awardsengine.com/?action=ows%3Aentries.details&e=184181&project_year=2025'],
 ['Food','Zomato','The colour gives the wrong answer','Yellow sets up Blinkit. The smaller line turns the yellow into dhokla after garba. The reveal depends on the order people read the board, so test it at thumbnail size first.','https://www.media4growth.com/showcase/campaigns/zomato-serves-up-a-garba-inspired-ooh-twist-with-a-not-a-blinkit-ad-billboard-86939'],
 ['Food','Zomato × Blinkit','Two boards, one punchline','Swap red and yellow between two neighbours and the viewer supplies both names. The repeated layout makes the colour switch legible across the gap. A paired placement needs both faces in one sightline.']
]
const categories=[...new Set(stories.map(x=>x[0])),'Other']
function idea(){
 let i=stories.findIndex(x=>x[0]===project?.category)
 return i<0?'':`<a class="suggest" href="#community/${i}"><img src="/static/feed${i}.jpg"><span>More in ${stories[i][0]}<br><b>${stories[i][2]} ↗</b></span></a>`
}
function morePage(path,id){
 header(path)
 if(path==='profile'){
 let p=data.profile
 main.innerHTML=`<section class="wrap">${hero('MY PROFILE',esc(p.name),esc(data.member),link('settings','Settings','Settings','outline')+'<button id="leave">Sign out</button>')}
 <div class="two"><section class="sheet"><small>ONBOARDING</small><h2>${esc(data.answers.goal)}</h2><p>${esc(data.answers.role)} · ${esc(data.answers.area)}</p>${link('plans',esc(p.plan),'ArrowUpRight')}</section>
 <section class="sheet"><small>HISTORY</small><h2>${data.campaigns.length} campaigns</h2>${data.campaigns.map(c=>`<p><a href="#campaign/${c.id}">${esc(c.name)} ↗</a> · ${esc(c.decision||'Draft')} · ${c.created.slice(0,10)}</p>`).join('')}${data.saved.map(x=>`<p>${esc(x.body.name)} · ${esc(x.kind)} · ${x.created.slice(0,10)}</p>`).join('')}${link('home','All campaigns','Layers')}</section></div></section>`
 $('#leave').onclick=async()=>{await api('account',{action:'logout'});sessionStorage.clear();location.replace('/')}
 }else if(path==='community'){
 main.innerHTML=`<section class="journal">${hero('COMMUNITY / FIELD NOTES','Street inspiration','Six outdoor references from the team’s collection. Creative observations, with no verified view counts.')}
 ${stories.map(([cat,brand,title,copy,source],i)=>`<article class="paper" id="post${i}"><div class="between"><strong>${brand}</strong><small>${cat.toUpperCase()}</small></div><img loading="lazy" src="/static/feed${i}.jpg" alt="${title}"><small>${['Roadside · raised panel','Junction · roadside','Open sky · elevated frame','Festival installation','Garba season · roadside','Paired roadside panels'][i]} / City unconfirmed</small><h2>${title}</h2><p>${copy}</p>${source?`<a href="${source}" target="_blank" rel="noopener">Campaign notes ↗</a>`:''}</article>`).join('')}</section>`
 if(id)document.getElementById('post'+id)?.scrollIntoView()
 }else if(path==='news'){
 main.innerHTML=`<article class="journal essay"><small>STUDIO JOURNAL / DECEMBER 2026</small><h1>What happens after the export?</h1><p>A designer signs off on a crisp rectangle. A commuter sees it for a moment, from the side, with a lamp post in the way. Pixel2Public began in the distance between those two views.</p><img src="/static/site1.jpg" alt="Charholi Phata street view"><small>FIELD STUDY / CHARHOLI PHATA, PUNE</small><h2>01　A classroom question</h2><p>Our entrepreneurship project started with a simple question. Could a designer and an advertiser see the same street before either committed to printing?</p><h2>02　Three boards in Pune</h2><p>We started with two faces at Charholi Phata and a third on Dehu–Alandi Road. We marked corners and foreground obstructions by hand. Now a new design follows the same perspective, and objects in front stay in front.</p><h2>03　From preview to decision</h2><p>The studio now keeps revisions and client decisions together. Our latest addition lets you change the traffic assumptions behind a forecast and download the numbers. The next step is to compare those assumptions with counts collected on site.</p>${link('sites','Explore the boards','Compass','primary')}</article>`
 }else{
 main.innerHTML=`<section class="wrap">${hero('CONNECTORS / ROADMAP','Bring the street into your workflow','Preview the tools we plan to build. All five are in development planning.')}<div class="labs">${[['Ps','Photoshop action','Send a selected artboard straight into a calibrated street scene.','#092353','#56caff'],['C','Canva app','Preview your layout on a Pune board without leaving the editor.','#6538dc','#fff'],['☷','Android app','Capture a site, mark the corners and share the location from the pavement.','#94efae','#122c23'],['{ }','Live API','Request renders and retrieve proof decisions from your production system.','#e1f954','#171c12'],['ıIıIı','Voice agent','Call with a location and budget. Hear the shortlist and ask for a comparison.','#ffc5aa','#44231b']].map(([logo,n,d,b,c],i)=>`<article class="paper"><div class="between"><b style="background:${b};color:${c}">${i===2?'<svg width="42" viewBox="0 0 44 32"><path fill="currentColor" d="M2 30a20 20 0 0 1 40 0Z"/><path stroke="currentColor" stroke-width="2" d="M13 14L6 3M31 14L38 3"/><g fill="#94efae"><circle cx="13" cy="22" r="2"/><circle cx="31" cy="22" r="2"/></g></svg>':logo}</b><small>COMING SOON</small></div><h2>${n}</h2><p>${d}</p></article>`).join('')}</div></section>`
 }
}

