// Offline component smoke test. No browser or network.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
let store=new Map()
function node(){
 return {innerHTML:'',textContent:'',style:{},clientWidth:910,clientHeight:690,append(){},children:[],classList:{remove(){},add(){}},elements:{photos:{},role:{},brief:{}},querySelector(){return null},addEventListener(){},close(){},showModal(){},getBoundingClientRect(){return {width:500,height:700}},scrollIntoView(){}}
}
function select(k){if(!store.has(k))store.set(k,node());return store.get(k)}
const board=(site)=>({site,title:'Location '+site,lat:18.66+.01*site,lng:73.88,locked:true,quad:[[.1,.1],[.9,.1],[.9,.5],[.1,.5]],masks:[],address:'Approach',area:'Pune',aspect:1,ratio:2,production:45,rent:36000,estimate:true,count:1})
const fixture={boards:[1,2,3].map(board),sites:[1,2,3].map(board),saved:[],profile:{},stars:[],campaigns:[],model:'openrouter/free'}
const sandbox=vm.createContext({assert,FormData,fixture,document:{querySelector:select,addEventListener(){},getElementById(){return null},createElement:node},window:{scrollTo(){},addEventListener(){}},location:{hash:''},localStorage:{getItem(){return null}},sessionStorage:{},HTMLElement:class{},customElements:{define(){}},ResizeObserver:class{observe(){}disconnect(){}},structuredClone,fetch:async url=>({ok:true,json:async()=>url.endsWith('state')?fixture:url.endsWith('account')?{member:'demo'}:[]}),console,setTimeout,clearTimeout})
for(let file of ['icons','studio','plus','edition','v3'])vm.runInContext(fs.readFileSync('public/static/'+file+'.js','utf8'),sandbox,{filename:file})
setImmediate(async()=>{
 await vm.runInContext(`(async()=>{
 assert(main.innerHTML.includes('geomap'))
 assert($('#pins').innerHTML.includes('pin:3'))
 assert($('#inventory').innerHTML.includes('Location 1'))
 listMode='grid';discover();assert(main.innerHTML.includes('grid'))
 detail(B(2));assert(main.innerHTML.includes('new/2'))
 planner();ranking([{title:'Test',site:1,rent:100,production:5,extra:2,total:107,crop:0,left:3}],{days:10,budget:110})
 assert($('#ranking').innerHTML.includes('BEST MATCH'))
 start();assert(main.innerHTML.includes('name="name"'))
 submitScreen();assert(main.innerHTML.includes('photos'))
 data.editor=true;await editors();assert(main.innerHTML.includes('edit/3'))
 mode='calibrate';choose(1);assert(main.innerHTML.includes('Site')||main.innerHTML.includes('Template editor'))
 feed();assert(main.innerHTML.includes('Save idea'));venture();assert(main.innerHTML.includes('THE VENTURE'));await connect();assert(main.innerHTML.includes('Board manager'));settingsPage();plans();assert(main.innerHTML.includes('id="pass"'));assert(main.innerHTML.includes('Agency Pro'))
 console.log('PASS: offline JS rendering logic for map, cards, planner, campaign, submission, editor, calibration, connect, settings, plans')
 })()`,sandbox)
})
