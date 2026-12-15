function feed(id){
 const keyName='ideas:'+data.member
 let saved=new Set(JSON.parse(localStorage.getItem(keyName)||'[]')),filter='All'
 const frames=[[0,146,335,369,597],[0,78,400,348,500],[36,287,344,390,738],[75,77,251,310,500],[47,135,305,357,501],[0,105,399,295,501]]
 const lessons=['Break the frame','Borrow a street detail','Add movement','Change the structure','Delay the reveal','Design in pairs']
 function paint(){
 main.innerHTML=`<section class="journal collection"><small>COMMUNITY　/　FIELD NOTES　01—06</small><h1>Street inspiration</h1><div class="chips">${['All','Saved',...categories.slice(0,-1)].map(c=>`<button data-topic="${c}" class="${c===filter?'primary':'outline'}">${c} ${c==='Saved'?saved.size:''}</button>`).join('')}</div>
 ${stories.map(([cat,brand,title,copy,source],i)=>{
 if(filter!=='All'&&!(filter==='Saved'?saved.has(i):filter===cat))return ''
 const [x,y,w,h,H]=frames[i],W=[335,400,416,400,399,399][i]
 return `<article class="paper" id="post${i}"><div class="between"><strong>${brand}</strong><small>0${i+1} / ${cat}</small></div>
 <div class="crop" style="aspect-ratio:${w}/${h}"><img src="/static/feed${i}.jpg" alt="${title}" style="width:${100*W/w}%;height:${100*H/h}%;left:-${100*x/w}%;top:-${100*y/h}%"></div>
 <div class="between"><small>${lessons[i]}</small><button data-keep="${i}" aria-pressed="${saved.has(i)}">${saved.has(i)?'✓ Saved':'＋ Save idea'}</button></div><h2>${title}</h2><p>${copy}</p>
 <div class="row"><a href="/static/feed${i}.jpg" target="_blank" rel="noopener">Original ↗</a>${source?`<a href="${source}" target="_blank" rel="noopener">Campaign notes ↗</a>`:''}<button data-copy="${i}">Copy link</button><button data-use="${i}" class="outline">Use in brief →</button></div></article>`
 }).join('')||'<p>Save a reference to find it here on this device.</p>'}</section>`
 $('.collection').onclick=async e=>{
 let d=e.target.dataset
 if(d.topic){filter=d.topic;paint()}
 if(d.keep){let n=+d.keep;saved.has(n)?saved.delete(n):saved.add(n);localStorage.setItem(keyName,JSON.stringify([...saved]));paint()}
 if(d.copy){await navigator.clipboard.writeText(location.origin+'/#community/'+d.copy);notify('Link copied')}
 if(d.use){sessionStorage.brief=lessons[d.use]+' — '+stories[d.use][3];go('new')}
 }
 }
 paint();if(id)document.getElementById('post'+id)?.scrollIntoView()
}
function venture(){
 main.innerHTML=`<article class="journal essay venture"><div class="between"><b>THE VENTURE</b><small>ISSUE 01　/　PUNE</small></div><h1>The last few metres of a design.</h1>
 <p>We spend hours adjusting a headline by a few pixels. Then we put it above a junction and give someone a few seconds to read it.</p>
 <img src="/static/site1.jpg" alt="Charholi Phata approach"><small>01　/　CHARHOLI PHATA　·　THE LEFT APPROACH</small>
 <h2>The question we took outside</h2>
 <p>Pixel2Public started as a student entrepreneurship project. On paper, the assignment sounded straightforward. Find a problem, decide who has it and build something they could try. Our problem was hiding in a familiar moment between finishing a design and agreeing to print it.</p>
 <p>Imagine a designer sending a finished ad to a shop owner. The owner opens it on a phone, zooms into the offer and approves the artwork. Across town, a board manager has a photograph of the junction where it will appear. Each person has a useful piece of information. Who gets to see those pieces together?</p>
 <blockquote>What would we change if we could stand across the road before we sent the file to print?</blockquote>
 <h2>Two sides of the same turn</h2><p>We began with three photographs around Pune. Two placements sit at Charholi Phata. On a map, their pins practically overlap. From the road, their proportions tell different stories. A headline that stretches comfortably across one face can lose its last word when the same artwork fills the other.</p>
 <img src="/static/site2.jpg" alt="Second placement at Charholi Phata"><small>02　/　SAME JUNCTION　·　A DIFFERENT CANVAS</small>
 <p>That gave us our first useful experiment. Upload one design, place it twice and switch between filling the frame and keeping every pixel. Suddenly the conversation gets specific. Can the price move up? Can the logo move inward? Would another board save a revision?</p>
 <h2>Behind the photograph</h2><p>For the first three locations we marked corners and obstructions by hand. Four points tell the studio how to turn a rectangle into the shape a camera sees. A foreground mask lets a pole stay in front of the artwork. The setup takes care, but every subsequent design can reuse it.</p>
 <p>Our third location, on Dehu–Alandi Road, gives the team a different street to compare. We still keep the source photograph close. A simulated proof can help settle a layout question. A site visit can tell you whether something has changed since the camera was there.</p>
 <img src="/static/site3.jpg" alt="Dehu–Alandi Road"><small>03　/　DEHU–ALANDI ROAD　·　THE THIRD STUDY</small>
 <h2>From one image to a shared decision</h2><p>Once the proof existed, we needed a way to remember which version someone approved. That led to campaign history, review links and a place for feedback. The newest addition is a contact desk where a designer can ask about availability and return to the answer later.</p>
 <p>Our forecast starts with a question too. How many people might pass this spot, and what fraction might notice the board? Change either assumption and the estimate changes immediately. We want the person presenting a number to be able to explain where it came from.</p>
 <h2>Next up, a notebook at the junction</h2><p>Our next field test is small enough to do in an afternoon. Pick a safe viewpoint, count passing traffic in short intervals and repeat at another time of day. Keep those counts separate from any claim about attention. Then ask a designer and a local advertiser to review the same proof independently. Which change do they both suggest first?</p>
 ${link('sites','Visit the three placements','Compass','primary')}</article>`
}
async function contactDesk(id){
 main.innerHTML=`<section class="wrap">${hero('CONTACT','Who can help?','Send a message here or prepare a draft to share yourself.',link('submit','List a board','Plus','outline'))}
 <div class="two"><form class="sheet" id="enquiry"><div class="chips"><button type="button" id="operator" class="primary">Board manager</button><button type="button" id="team">Pixel2Public team</button></div><div id="targetBoard">${pick('Location','site',data.boards.map(b=>[b.site,b.title]),Number(id)||focusId)}</div><p id="delivery"></p>
 ${pick('Topic','service',['Availability & pricing','Site survey','Printing','Design help','Account support','Partnership','Feedback'].map(x=>[x,x]))}
 <label>Message<textarea required maxlength="900" rows="6" name="message" placeholder="What would you like to know?"></textarea></label>
 <p>Your account email accompanies in-app messages.</p><button class="primary wide">Send in app →</button><button type="button" id="draftMail" class="wide outline">Prepare email or text file</button></form>
 <section class="sheet"><h2>Messages</h2><div id="mailbox">Checking inbox…</div></section></div></section>`
 let team=false,f=$('#enquiry')
 function sync(){
 $('#targetBoard').hidden=team;$('#draftMail').hidden=team
 $('#operator').className=team?'outline':'primary';$('#team').className=team?'primary':'outline'
 $('#delivery').textContent=team?'Delivered to the studio editor.':'Sent to the listing manager. The studio team handles boards without a linked manager.'
 }
 $('#operator').onclick=()=>{team=false;sync()};$('#team').onclick=()=>{team=true;sync()};sync()
 $('#draftMail').onclick=async()=>{if(!f.reportValidity())return;let r=await api('save',{kind:'request',...serial(f)});data=await api('state');draftRequest(r.id)}
 async function refresh(){
 let rows=await api('messages')
 if(!$('#mailbox')||!Array.isArray(rows))return
 $('#mailbox').innerHTML=rows.map(x=>`<article class="mail"><small>${x.inbox?'INBOX · '+esc(x.author):'SENT'} · ${new Date(x.sent*1000).toLocaleDateString()}</small><h3>${esc(x.board)} · ${esc(x.service)}</h3><p>${esc(x.message)}</p>${x.reply?`<strong>Reply</strong><p>${esc(x.reply)}</p>`:x.inbox?`<form><input name="id" type="hidden" value="${esc(x.id)}"><textarea name="reply" required maxlength="900" placeholder="Your reply"></textarea><button>Reply</button></form>`:'Awaiting reply'}</article>`).join('')||'<p>No messages yet. Replies will appear here.</p>'
 }
 $('#mailbox').onsubmit=async e=>{e.preventDefault();await api('respond',serial(e.target));refresh()}
 f.onsubmit=async e=>{e.preventDefault();let msg=serial(f);if(team)msg.site=0;let r=await api('messages',msg);f.elements.message.value='';notify(r.team?'Sent to Pixel2Public':'Sent to board manager');refresh()}
 await refresh()
}
document.addEventListener('click',async e=>{
 if(!e.target.closest('#pass'))return
 const call=(action,ref='')=>api('pass',{action,ref})
 let state=await call('start')
 modal('One-visit report',`<section id="checkout"></section>`)
 const host=$('#checkout')
 const active=()=>dialog.open&&host.isConnected
 function unlocked(){
 host.innerHTML='<p>Payment matched. Opening the report uses this visit. Closing it ends access.</p><button class="primary wide">Open once</button>'
 host.querySelector('button').onclick=async e=>{
 e.target.disabled=true
 const report=await call('open')
 if(!report.boards)return notify('Visit already used.')
 const rows=report.boards.sort((a,b)=>(a.rent+a.production)-(b.rent+b.production))
 host.innerHTML=`<div class="proview" data-mark="P2P / ${esc(report.mark)}"><small>AGENCY PRO　/　FIRST 30 DAYS</small><h2>${esc(rows[0].title)}</h2><p>Lowest estimated starting cost. Rental plus production, before extras.</p>${rows.map(b=>`<p>${esc(b.title)} · <b>${money(b.rent+b.production)}</b><br>${money(b.rent)} rent + ${money(b.production)} production</p>`).join('')}<strong>Cost spread ${money(rows.at(-1).rent+rows.at(-1).production-rows[0].rent-rows[0].production)}</strong></div>`
 dialog.addEventListener('close',()=>host.remove(),{once:true})
 }
 }
 if(state.status==='paid')return unlocked()
 host.innerHTML=`<p>Educational demo · Real ₹1 UPI transfer. Confirm the recipient in your payment app. SMS matching may fail. Pay only once.</p><img class="payqr" src="/api/pass-qr" alt="UPI payment QR"><h3 id="remaining"></h3><label>UPI reference / RRN<input inputmode="numeric" maxlength="30" placeholder="From your payment receipt"></label><p id="match">Enter the reference to match your transfer.</p><button id="retryPayment">Check reference</button>`
 let deadline=Date.now()+state.left*1000,busyCheck=false
 function tick(){
 if(!active()||!$("#remaining"))return
 let left=Math.max(0,Math.ceil((deadline-Date.now())/1000))
 $('#remaining').textContent=left?left+' seconds to pay':'Time up. Do not pay again. Check your reference here or contact the team.'
 if(!left)host.querySelector('img').style.display='none'
 else setTimeout(tick,500)
 }
 async function poll(){
 if(!active()||busyCheck)return
 let ref=host.querySelector('input').value.trim()
 if(!/^\d{6,30}$/.test(ref))return
 busyCheck=true
 try{
 let r=await call('check',ref)
 if(!active()||!$('#match'))return
 if(r.status==='paid'){deadline=0;return unlocked()}
 $('#match').textContent='No matching credit yet. Check the reference and do not pay twice.'
 }finally{busyCheck=false}
 }
 $('#retryPayment').onclick=poll
 function repeat(){if(active()&&$('#match')&&Date.now()<deadline+5500){poll();setTimeout(repeat,3000)}}
 tick();repeat()
})

