const fs=require("fs"),vm=require("vm"),assert=require("assert"),path=require("path");
const els=new Map();
function el(id){if(!els.has(id))els.set(id,{value:id==="pageSize"?"50":id==="filter"?"all":"",checked:false,hidden:false,addEventListener(){},setAttribute(k,v){this[k]=v},showModal(){this.open=true},close(){this.open=false},closest(){return {open:false}}});return els.get(id)}
let aiCalls=0, aiMode="timeout";
const context={console,URL,Set,Map,Date,Math,JSON,AbortController,localStorage:{getItem(){return null},setItem(){}},document:{getElementById:el},location:{protocol:"http:",hostname:"127.0.0.1"},setTimeout,confirm:()=>true,prompt:()=>null,globalThis:null,
fetch:async (url,opt)=>{if(url.endsWith("/health"))return {ok:true,json:async()=>({app:"redirect-mapper",desktop:false,version:"test"})};let d=JSON.parse(opt.body);if(url.endsWith("/ai")){aiCalls++;
  if(aiMode==="cancel")return await new Promise((resolve,reject)=>opt.signal.addEventListener("abort",()=>reject(new Error("Aborted")),{once:true}));
  if(aiMode==="auth")return {ok:false,json:async()=>({error:"OpenAI HTTP 401"})};
  if(aiMode==="mixed")return {ok:true,json:async()=>({matches:d.batch.map((b,i)=>i===0?{id:b.id,candidate:d.catalog[0].id,decision:"equivalent"}:i===1?{id:b.id,candidate:d.catalog[0].id,decision:"fallback"}:i===2?{id:b.id,candidate:null,decision:"uncertain"}:null)})};
  if(aiCalls===1)return {ok:false,json:async()=>({error:"read operation timed out"})};assert(d.catalog.length>0);return {ok:true,json:async()=>({matches:d.batch.map(b=>({id:b.id,candidate:null,decision:"retired",reason:"No equivalent event"}))})}}if(url.endsWith("/crawl-pages"))return {ok:true,json:async()=>({pages:d.urls.map(u=>({url:u,title:"Page title",h1:"Heading",excerpt:"Useful page content",links:[],status:{url:u,hops:[{status:200}],finalStatus:200,finalUrl:u}}))})};throw Error("Unexpected request")}};
context.globalThis=context;vm.createContext(context);vm.runInContext(fs.readFileSync(path.join(__dirname,"..","RedirectMapper.html"),"utf8").split("<script>")[1].split("</script>")[0],context);const run=s=>vm.runInContext(s,context);
(async()=>{
 el("oldText").value=Array.from({length:6},(_,i)=>"https://old.example.com/event/expired-"+i).concat("https://old.example.com/article").join("\n");
 el("newText").value="https://new.example.com/events/\nhttps://new.example.com/blog/article";
 await run('$("match").onclick()');
 assert(run('state.rows.length===7'));
 assert(run('state.rows.filter(r=>r.fallback==="https://new.example.com/events/").length===6'));
 el("groupFilter").value="/event/";el("filter").value="pending";run('$("selectFiltered").onclick()');assert(run('selected.size===6'));
 el("provider").value="openrouter";el("key").value="test";el("model").value="test";el("deepAI").checked=true;
 const first=run('runAI(true)');assert.strictEqual(el("aiActivity").hidden,false);assert.strictEqual(el("bulkAISpinner").hidden,false);await first;assert.strictEqual(aiCalls,2);
 assert.strictEqual(el("aiActivity").hidden,true);assert.strictEqual(el("aiSummary").open,true);
 assert.strictEqual(el("aiRequested").textContent,"6");assert.strictEqual(el("aiReviewed").textContent,"2");assert.strictEqual(el("aiRetry").textContent,"4");
 assert.strictEqual(el("aiRetired").textContent,"2");assert.strictEqual(el("aiNotProcessed").textContent,"0");
 el("aiSummary").close();
 assert(run('state.rows.filter(r=>r.aiError).length===4'));assert(run('state.rows.filter(r=>r.aiDecision==="retired").length===2'));
 assert(run('state.rows.find(r=>r.source.endsWith("/article")).match==="Local"'));
 aiMode="mixed";await run('runAI(true)');
 assert.strictEqual(el("aiReviewed").textContent,"5");assert.strictEqual(el("aiAssigned").textContent,"2");assert.strictEqual(el("aiFallbacks").textContent,"2");assert.strictEqual(el("aiUncertain").textContent,"1");assert.strictEqual(el("aiRetry").textContent,"1");el("aiSummary").close();
 aiMode="auth";await run('runAI(true)');assert.strictEqual(el("aiRetry").textContent,"4");assert.strictEqual(el("aiNotProcessed").textContent,"2");assert.strictEqual(el("aiReviewed").textContent,"0");el("aiSummary").close();
 aiMode="cancel";const n=aiCalls,cancelled=run('runAI(true)');while(aiCalls===n)await new Promise(r=>setTimeout(r,1));el("aiActivityStop").onclick();await cancelled;assert.strictEqual(el("aiInterrupted").textContent,"4");assert.strictEqual(el("aiNotProcessed").textContent,"2");assert.strictEqual(el("aiRetry").textContent,"0");el("aiSummary").close();
 aiMode="success";await run('runAI(true)');assert(run('state.rows.filter(r=>r.aiDecision==="retired").length===6'));
 assert(run('state.rows.filter(r=>r.aiError).length===0'));
 run('$("bulkRetire").onclick()');assert(run('state.rows.filter(retiredReady).length===6'));assert(run('apacheRules().includes("[G,L]")&&nginxRules().includes("return 410")'));
 el("crawlSide").value="new";el("crawlMode").value="enrich";el("crawlEngine").value="native";el("crawlLimit").value="10";
 await run('$("crawl").onclick()');assert(run('Object.keys(state.meta).length===2'));assert(run('state.meta["https://new.example.com/events/"].title==="Page title"'));
 console.log("PASS: directory grouping, cross-page selection, AI spinner, report, timeout, malformed results, auth failure, cancellation, explicit retry, 410 decisions, mock crawl integration");
})().catch(e=>{console.error(e);process.exit(1)})
