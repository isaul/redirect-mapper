const fs=require("fs"),vm=require("vm"),assert=require("assert"),path=require("path");
const els=new Map();
function el(id){if(!els.has(id))els.set(id,{value:id==="pageSize"?"50":id==="filter"?"all":"",checked:false,hidden:false,addEventListener(){},showModal(){},close(){},closest(){return {open:false}}});return els.get(id)}
let aiCalls=0;
const context={console,URL,Set,Map,Date,Math,JSON,AbortController,localStorage:{getItem(){return null},setItem(){}},document:{getElementById:el},location:{protocol:"http:",hostname:"127.0.0.1"},setTimeout,confirm:()=>true,prompt:()=>null,globalThis:null,
fetch:async (url,opt)=>{if(url.endsWith("/health"))return {ok:true,json:async()=>({app:"redirect-mapper",desktop:false,version:"test"})};let d=JSON.parse(opt.body);if(url.endsWith("/ai")){aiCalls++;if(aiCalls===1)return {ok:false,json:async()=>({error:"read operation timed out"})};assert(d.catalog.length>0);return {ok:true,json:async()=>({matches:d.batch.map(b=>({id:b.id,candidate:null,decision:"retired",reason:"No equivalent event"}))})}}if(url.endsWith("/crawl-pages"))return {ok:true,json:async()=>({pages:d.urls.map(u=>({url:u,title:"Page title",h1:"Heading",excerpt:"Useful page content",links:[],status:{url:u,hops:[{status:200}],finalStatus:200,finalUrl:u}}))})};throw Error("Unexpected request")}};
context.globalThis=context;vm.createContext(context);vm.runInContext(fs.readFileSync(path.join(__dirname,"..","RedirectMapper.html"),"utf8").split("<script>")[1].split("</script>")[0],context);const run=s=>vm.runInContext(s,context);
(async()=>{
 el("oldText").value=Array.from({length:6},(_,i)=>"https://old.example.com/event/expired-"+i).concat("https://old.example.com/article").join("\n");
 el("newText").value="https://new.example.com/events/\nhttps://new.example.com/blog/article";
 await run('$("match").onclick()');
 assert(run('state.rows.length===7'));
 assert(run('state.rows.filter(r=>r.fallback==="https://new.example.com/events/").length===6'));
 el("groupFilter").value="/event/";el("filter").value="pending";run('$("selectFiltered").onclick()');assert(run('selected.size===6'));
 el("provider").value="openrouter";el("key").value="test";el("model").value="test";el("deepAI").checked=true;
 await run('runAI(true)');assert.strictEqual(aiCalls,2);
 assert(run('state.rows.filter(r=>r.aiError).length===4'));assert(run('state.rows.filter(r=>r.aiDecision==="retired").length===2'));
 assert(run('state.rows.find(r=>r.source.endsWith("/article")).match==="Local"'));
 await run('runAI(true)');assert(run('state.rows.filter(r=>r.aiDecision==="retired").length===6'));
 assert(run('state.rows.filter(r=>r.aiError).length===0'));
 run('$("bulkRetire").onclick()');assert(run('state.rows.filter(retiredReady).length===6'));assert(run('apacheRules().includes("[G,L]")&&nginxRules().includes("return 410")'));
 el("crawlSide").value="new";el("crawlMode").value="enrich";el("crawlEngine").value="native";el("crawlLimit").value="10";
 await run('$("crawl").onclick()');assert(run('Object.keys(state.meta).length===2'));assert(run('state.meta["https://new.example.com/events/"].title==="Page title"'));
 console.log("PASS: directory grouping, cross-page selection, AI timeout continuation, explicit retry, 410 decisions, mock crawl integration");
})().catch(e=>{console.error(e);process.exit(1)})
