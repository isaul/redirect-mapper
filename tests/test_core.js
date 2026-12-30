const fs = require("fs"), vm=require("vm"), assert=require("assert"), path=require("path");
const els=new Map();
function el(id){if(!els.has(id))els.set(id,{value:id==="pageSize"?"50":id==="filter"?"all":"",checked:false,hidden:false,addEventListener(){},showModal(){},close(){}});return els.get(id)}
const context={console,URL,Set,Map,Date,Math,JSON,localStorage:{getItem(){return null},setItem(){}},document:{getElementById:el},location:{protocol:"file:",hostname:""},setTimeout,confirm:()=>true,prompt:()=>null,globalThis:null};context.globalThis=context;vm.createContext(context);
const js=fs.readFileSync(path.join(__dirname,"..","RedirectMapper.html"),"utf8").split("<script>")[1].split("</script>")[0];vm.runInContext(js,context);
const run=s=>vm.runInContext(s,context);
function equal(expr,val){assert.deepStrictEqual(JSON.parse(JSON.stringify(run(expr))),val,expr)}
(async()=>{
equal('urlParse("/Old?x=1","https://example.com",true).url',"https://example.com/Old?x=1");
equal('urlParse("http://example.com/a").key',"http://example.com/a");
equal('urlParse("https://www.example.com/a").key',"https://www.example.com/a");
equal('urlParse("/old?").request',"/old?");
equal('parseInventory("URL,Title 1,H1-1\\nhttps://example.com/a,Title,Heading","",true).records.map(r=>[r.url,r.title,r.h1])',[["https://example.com/a","Title","Heading"]]);
equal('parseInventory("https://example.com/a,b\\nhttps://example.com/c,d","",true).records.map(r=>r.url)',["https://example.com/a,b","https://example.com/c,d"]);
equal('parseInventory("/a\\n/a\\n/A\\n/a?x=2","https://example.com",true).duplicates',1);
await run('$("example").onclick();$("match").onclick()');
equal('state.rows.length',6);
equal('state.rows.find(r=>r.source.includes("discontinued")).target',"");
equal('state.rows.find(r=>r.source.endsWith("/about")).review',"pending");
run('$("approveStrong").onclick()');
assert(run('state.rows.filter(eligible).length>=1'));
assert(run('apacheRules().includes("RewriteCond %{HTTP_HOST}")'));
assert(run('nginxRules().includes("$request_uri")'));
run('$("oldBase").value="https://example.com";$("newBase").value="https://example.com";$("oldText").value="/a\\n/b\\n/same\\n/Old\\n/prod?id=1";$("newText").value="/a2\\n/b2\\n/same\\n/old\\n/prod?id=2"');
await run('$("match").onclick()');
equal('state.rows.find(r=>r.source.endsWith("/same")).review',"no");
equal('state.rows.find(r=>r.source.endsWith("/Old")).review',"pending");
equal('state.rows.find(r=>r.source.includes("id=1")).review',"pending");
run('(()=>{let a=state.rows[0],b=state.rows[1];applyTarget(a,b.source);applyTarget(b,a.source);changed()})()');
assert(run('state.rows[0].errors.includes("Redirect loop") && state.rows[1].errors.includes("Redirect loop")'));
run('(()=>{let a=state.rows[0],b=state.rows[1];applyTarget(a,b.source);applyTarget(b,"https://example.com/final");changed()})()');
assert(run('state.rows[0].errors.some(e=>e.startsWith("Redirect chain"))'));
run('(()=>{let a=state.rows[0];applyTarget(a,"https://example.com/final");a.review="approved";changed()})()');
assert(run('state.rows[0].errors.length===0'));
run('state.checks["https://example.com/final"]={finalStatus:404,hops:[{status:404}]};changed()');
assert(run('!eligible(state.rows[0]) && state.rows[0].errors.includes("Target check failed: 404")'));
console.log("PASS: URL identity, CSV parsing, demo matching, domain migration, approval, rules generation, loops, chains, live target blocking");
})().catch(e=>{console.error(e);process.exit(1)});
