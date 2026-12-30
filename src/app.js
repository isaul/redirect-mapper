// Browser state, review UI and asynchronous workflows.
const $=id=>document.getElementById(id), STORE="redirect-mapper-v6", isServer=location.protocol==="http:"&&["127.0.0.1","localhost"].includes(location.hostname);
let state={version:6,meta:{},rows:[],targets:[],oldText:"",newText:"",oldBase:"",newBase:"",provider:"openrouter",model:"",checks:{}}, selected=new Set(), undo=null, page=0, busy=false, stopped=false, controller=null, choiceId=null, visible=[], storageOK=true;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const id=()=>globalThis.crypto?.randomUUID?.()||Math.random().toString(36).slice(2)+Date.now();
function notify(s,bad=false){$("notice").hidden=false;$("notice").textContent=s;$("notice").className="message section"+(bad?" problem":"")}
function snapshot(){undo=JSON.stringify(state)}
function capture(){for(const k of ["oldText","newText","oldBase","newBase","provider","model"])state[k]=$(k).value}
function save(){capture();try{localStorage.setItem(STORE,JSON.stringify(state));$("saved").textContent="Saved locally";storageOK=true}catch{$("saved").textContent="Autosave unavailable; save project";storageOK=false}}
function hydrate(){for(const k of ["oldText","newText","oldBase","newBase","provider","model"])$(k).value=state[k]||"";render()}
function statusTag(url){const s=getStatus(url);if(!s)return "";let hop=s.hops?.map(h=>h.status).join(" → ")||"";return '<span class="tag '+(s.error||s.finalStatus>=400?"bad":s.hops?.length>1?"warn":"ok")+'" title="'+esc(s.error||s.finalUrl||"")+'">'+esc(hop||"Check failed")+'</span>'}
function changed(){validate();render();save()}
function displayStatus(r){if(r.review==="no")return ["No redirect","info"];if(r.review==="retired")return ["Retired (410)","info"];if(r.aiError&&r.review==="pending")return ["AI needs retry","bad"];if(retiredSuggest(r))return ["Retirement suggested","warn"];if(r.review==="pending"&&!r.target&&r.fallback)return ["Fallback available","warn"];if(aiNo(r))return ["AI: no equivalent","warn"];if(r.errors.length)return [r.target?"Blocked":"Unmatched","bad"];if(r.review==="approved")return ["Approved","ok"];return ["Needs review","warn"]}
function compareSimilarity(a,b,direction){
 const aKnown=Number.isFinite(a.confidence),bKnown=Number.isFinite(b.confidence);
 return aKnown!==bKnown?(aKnown?-1:1):aKnown?direction*(a.confidence-b.confidence):0;
}
function syncSortControls(){
 const mode=$("sort").value;
 for(const [id,label,down,up] of [["sortReview","Match & review","review","reviewReverse"],["sortSimilarity","Similarity","scoreDesc","scoreAsc"]]){
  const active=mode===down||mode===up,button=$(id);button.textContent=label+(mode===down?" ↓":mode===up?" ↑":" ↕");button.setAttribute("aria-pressed",String(active));
 }
}
function filtered(){let f=$("filter").value,q=$("search").value.toLowerCase(),method=$("matchFilter").value||"all",group=$("groupFilter").value||"all",mode=$("sort").value||"original";let list=state.rows.filter(r=>{let match=f==="all"||f==="pending"&&r.review==="pending"||f==="direct"&&r.review==="pending"&&r.target||f==="none"&&r.review==="pending"&&!r.target&&!r.fallback||f==="unmatched"&&!r.target&&r.review==="pending"||f==="approved"&&r.review==="approved"||f==="blocked"&&r.errors.length&&r.review==="pending"||f==="unchanged"&&r.review==="no"||f==="retired"&&r.review==="retired"||f==="fallback"&&r.review==="pending"&&r.fallback&&!r.target||f==="aiNo"&&aiNo(r)||f==="aiFailed"&&r.review==="pending"&&r.aiError||f==="strong"&&strongMatch(r);return match&&(method==="all"||r.match===method)&&(group==="all"||sourceGroup(r.source)===group)&&(!q||[r.source,r.target,r.reason,r.fallback,r.aiError,...r.errors,...r.warnings].join(" ").toLowerCase().includes(q))});
 const priority=r=>r.review==="retired"?7:r.review==="no"?6:r.review==="approved"?5:r.aiError?0:!r.target?1:r.errors.length?2:r.ambiguous?3:4;
 let cmp={review:(a,b)=>priority(a)-priority(b)||String(a.match).localeCompare(String(b.match))||(b.confidence||0)-(a.confidence||0),reviewReverse:(a,b)=>priority(b)-priority(a)||String(a.match).localeCompare(String(b.match)),scoreDesc:(a,b)=>compareSimilarity(a,b,-1),scoreAsc:(a,b)=>compareSimilarity(a,b,1),source:(a,b)=>a.source.localeCompare(b.source),target:(a,b)=>(a.target||"").localeCompare(b.target||""),group:(a,b)=>sourceGroup(a.source).localeCompare(sourceGroup(b.source))||a.source.localeCompare(b.source)}[mode];
 return cmp?list.sort(cmp):list}
function updateGroups(){let counts=new Map();for(const r of state.rows){let g=sourceGroup(r.source),v=counts.get(g)||{all:0,pending:0};v.all++;if(r.review==="pending")v.pending++;counts.set(g,v)}let prev=$("groupFilter").value||"all";$("groupFilter").innerHTML='<option value="all">All source directories</option>'+[...counts].sort((a,b)=>b[1].all-a[1].all).map(([g,v])=>'<option value="'+esc(g)+'">'+esc(g)+' ('+v.pending+' pending / '+v.all+')</option>').join("");$("groupFilter").value=counts.has(prev)?prev:"all";$("groupSummary").innerHTML=[...counts].sort((a,b)=>b[1].pending-a[1].pending).slice(0,8).map(([g,v])=>'<button class="tiny" data-group="'+esc(g)+'">'+esc(g)+' · '+v.pending+' pending</button>').join("")}
function render(){syncSortControls();$("importReport").hidden=!(state.importIssues||[]).length;validate();updateGroups();let r=state.rows,ready=r.filter(eligible).length;let metrics=[["Sources",r.length,"all"],["Direct suggestions",r.filter(x=>x.review==="pending"&&x.target).length,"direct"],["Section fallbacks",r.filter(x=>x.review==="pending"&&!x.target&&x.fallback).length,"fallback"],["No candidate",r.filter(x=>x.review==="pending"&&!x.target&&!x.fallback).length,"none"],["Ready redirects",ready,"approved"],["Retired (410)",r.filter(retiredReady).length,"retired"],["No redirect",r.filter(x=>x.review==="no").length,"unchanged"]];$("stats").innerHTML=metrics.map(([l,n,f])=>'<button class="metric" data-filter="'+f+'"><strong>'+n.toLocaleString()+'</strong><small>'+l+'</small></button>').join("");
 let f=filtered(),size=Number($("pageSize").value);page=Math.min(page,Math.max(0,Math.ceil(f.length/size)-1));visible=f.slice(page*size,(page+1)*size);
 $("rows").innerHTML=visible.length?visible.map(x=>{let [label,cls]=displayStatus(x);return '<tr data-id="'+esc(x.id)+'"><td><input class="pick" type="checkbox" aria-label="Select row" '+(selected.has(x.id)?"checked":"")+'></td><td><div class="url">'+esc(x.source)+'</div>'+statusTag(x.source)+(x.sourceTitle?'<div class="subtle">'+esc(x.sourceTitle)+'</div>':"")+'</td><td><input class="target" aria-label="Destination URL" value="'+esc(x.target||"")+'" placeholder="Choose destination">'+statusTag(x.target)+'<div class="details">'+(x.reason?'<div class="subtle">'+esc(x.reason)+'</div>':"")+(x.fallback&&x.review==="pending"?'<div class="issues">Section fallback: '+esc(x.fallback)+'</div>':"")+(x.aiError?'<div class="issues error">AI: '+esc(x.aiError)+'</div>':"")+x.errors.map(e=>'<div class="issues error">'+esc(e)+'</div>').join("")+x.warnings.map(e=>'<div class="issues">'+esc(e)+'</div>').join("")+'</div></td><td><span class="tag '+cls+'">'+label+'</span><div class="subtle">'+esc(x.match||"")+(x.confidence!=null?" · "+Math.round(x.confidence*100)+"% similarity":"")+'</div></td><td><select class="rtype" aria-label="Redirect type">'+["301","302","307","308"].map(v=>'<option '+(x.type===v?"selected":"")+'>'+v+'</option>').join("")+'</select></td><td><div class="row"><button class="tiny" data-act="choose">Choose</button><button class="tiny" data-act="approve">'+(x.review==="approved"?"Unapprove":"Approve")+'</button><button class="tiny" data-act="no">'+((x.review==="no"||x.review==="retired")?"Reopen":"No redirect")+'</button>'+(x.fallback&&x.review==='pending'?'<button class="tiny" data-act="fallback">Use fallback</button>':"")+(x.chainFinal||x.liveFinal?'<button class="tiny" data-act="final">Use final URL</button>':"")+'</div></td></tr>'}).join(""):'<tr><td colspan="6" class="empty">No mappings to display. Import URL inventories or change the filters.</td></tr>';
 $("pagination").textContent=f.length?((page*size+1)+"–"+Math.min(f.length,(page+1)*size)+" of "+f.length+" rows"):"0 rows";$("prev").disabled=page===0;$("next").disabled=(page+1)*size>=f.length;$("selectAll").checked=visible.length>0&&visible.every(x=>selected.has(x.id));$("selectAll").indeterminate=visible.some(x=>selected.has(x.id))&&!$("selectAll").checked;
 $("bulk").hidden=selected.size===0;$("selCount").textContent=selected.size+" selected";$("undo").disabled=!undo||busy;
 $("exportInfo").textContent=ready+" approved, valid redirects and "+r.filter(retiredReady).length+" explicit 410 responses ready. "+(r.length-ready-r.filter(retiredReady).length)+" rows excluded from deployment exports. Unchecked approved targets may still be exported; check live destinations before launch.";
 $("apCode").textContent=apacheRules();$("ngCode").textContent=nginxRules();
}
function download(name,content,type="text/plain"){let u=URL.createObjectURL(new Blob([content],{type}));let a=document.createElement("a");a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function statusText(url){let s=getStatus(url);return s?(s.hops||[]).map(h=>h.status).join(" → ")+(s.error?" | "+s.error:""):""}
function api(path,body,signal){return fetch("/api/"+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal}).then(async r=>{let d=await r.json();if(!r.ok)throw Error(d.error||"HTTP "+r.status);return d})}
function lock(on){busy=on;stopped=false;$("cancel").hidden=!on;$("progress").hidden=!on;for(const id of ["match","ai","check","reset","restore","oldFile","newFile","oldFetch","newFetch","example","undo","approveStrong","bulkApprove","bulkNo","bulkTarget","bulkClear","bulkDelete","bulkRetire","bulkFallback","bulkAI","selectFiltered","useLive","crawl","csv","deployCsv","apache","nginx","backup"])$(id).disabled=on;if(!on)render()}
function progress(n,total){$("progress").max=Math.max(1,total);$("progress").value=n}
function applyTarget(r,value){r.target=value.trim();r.review="pending";r.confidence=null;r.match="Manual";r.reason="Manually selected";r.ambiguous=false;r.liveFinal=null;r.aiDecision=null;r.aiError=null}
function normalizeTarget(r,value){if(!value.trim()){applyTarget(r,"");return}try{applyTarget(r,urlParse(value,state.newBase).url)}catch(e){applyTarget(r,value)}}
$("match").onclick=async()=>{if(busy)return;capture();try{let old=parseInventory(state.oldText,state.oldBase,true),nw=parseInventory(state.newText,state.newBase,false);if(!old.records.length||!nw.records.length)throw Error("Both inventories must contain at least one valid URL. "+[...old.errors,...nw.errors].slice(0,4).join("; "));
 if(old.records.length>50000||nw.records.length>50000)throw Error("Import up to 50,000 URLs per inventory.");
 if(old.records.some(x=>x.absolute)!==nw.records.some(x=>x.absolute))throw Error("One inventory uses full URLs and the other relative paths. Set the respective base URL.");
 if([...old.records,...nw.records].some(x=>x.absolute)!==[...old.records,...nw.records].every(x=>x.absolute))throw Error("Mixed full and relative URLs: provide both base URLs.");
 old.records=old.records.map(withMeta);nw.records=nw.records.map(withMeta);snapshot();lock(true);let rank=matcher(nw.records),prior=new Map(state.rows.map(r=>[r.source,r])),targetKeys=new Set(nw.records.map(x=>x.key)),targetUrls=new Set(nw.records.map(x=>x.url)),rows=[];
 for(let i=0;i<old.records.length;i++){if(stopped)throw Error("Matching cancelled; previous project retained");let s=old.records[i],p=prior.get(s.url),r={id:p?.id||id(),source:s.url,sourceTitle:s.title,sourceH1:s.h1,sourceExcerpt:s.excerpt||"",type:"301",target:"",review:"pending",match:"Local",confidence:null,reason:"No sufficiently relevant candidate",candidates:[],fallback:fallbackFor(s,nw.records),aiDecision:null,aiError:null};if(p&&!(p.review==="no"&&p.match==="Exact"&&!targetKeys.has(s.key))&&(p.review!=="pending"||p.match==="Manual"||p.match==="AI")){r={...r,...p,sourceTitle:s.title,sourceH1:s.h1,sourceExcerpt:s.excerpt||"",fallback:fallbackFor(s,nw.records),candidates:rank(s)};if(r.target&&!targetUrls.has(r.target)&&r.review==="approved"){r.review="pending";r.reason="Previously approved destination is absent from new inventory; re-review"}}else if(targetKeys.has(s.key)){r.review="no";r.target=s.url;r.match="Exact";r.reason="Identical request exists in target inventory"}else{r.candidates=rank(s);let [a,b]=r.candidates;if(a&&a.score>=.42){r.target=a.url;r.confidence=a.score;r.reason=a.reason;r.ambiguous=!!b&&a.score-b.score<.08&&!(a.reason==="Exact path and query"&&b.reason!=="Exact path and query")}else if(a){r.reason="Low similarity; search all destinations or consider retirement"}}
 rows.push(r);if(i%100===0){progress(i,old.records.length);await new Promise(x=>setTimeout(x,0))}}
 state.rows=rows;state.targets=nw.records;selected.clear();page=0;let invalid=[...old.errors.map(x=>"Old: "+x),...nw.errors.map(x=>"New: "+x)];state.importIssues=invalid;$("importReport").hidden=!invalid.length;notify("Generated "+rows.length+" rows; "+(old.duplicates+nw.duplicates)+" duplicate inventory entries skipped."+ (invalid.length?"\n"+invalid.length+" invalid entries:\n"+invalid.slice(0,30).join("\n")+(invalid.length>30?"\nDownload import issues for the full list.":""):""));$("oldCount").textContent=old.records.length+" valid URLs";$("newCount").textContent=nw.records.length+" valid URLs";save()
 }catch(e){notify(e.message,true)}finally{lock(false)}};
$("cancel").onclick=()=>{stopped=true;controller?.abort();if(!$("aiActivity").hidden){$("aiActivityTitle").textContent="Stopping AI review…";$("aiActivityStop").disabled=true}notify("Stopping operation…")};
$("rows").addEventListener("change",e=>{if(busy){render();return}let r=state.rows.find(x=>x.id===e.target.closest("tr")?.dataset.id);if(!r)return;if(e.target.classList.contains("pick")){if(e.target.checked)selected.add(r.id);else selected.delete(r.id);render();return}snapshot();if(e.target.classList.contains("target"))normalizeTarget(r,e.target.value);if(e.target.classList.contains("rtype")){r.type=e.target.value;r.review="pending"}changed()});
$("rows").addEventListener("click",e=>{if(busy)return;let b=e.target.closest("button[data-act]");if(!b)return;let r=state.rows.find(x=>x.id===b.closest("tr").dataset.id);if(!r)return;let a=b.dataset.act;if(a==="choose"){openChoices(r);return}snapshot();if(a==="approve"){if(r.review==="approved")r.review="pending";else if(r.review==="no"||r.review==="retired"){notify("Reopen the row before approving.",true);return}else if(r.errors.length){notify("Resolve blocking issues before approving.",true);return}else r.review="approved"}else if(a==="no"){r.review=(r.review==="no"||r.review==="retired")?"pending":"no"}else if(a==="fallback"){normalizeTarget(r,r.fallback);r.reason="Section fallback selected; verify relevance"}else if(a==="final")normalizeTarget(r,r.chainFinal||r.liveFinal);changed()});
function openChoices(r){choiceId=r.id;$("choiceSource").textContent=r.source;$("candidateSearch").value="";showChoices();$("choices").showModal()}
function showChoices(){let r=state.rows.find(x=>x.id===choiceId);if(!r)return;let q=$("candidateSearch").value.toLowerCase();let list=q?state.targets.filter(t=>(t.url+" "+t.title+" "+t.h1).toLowerCase().includes(q)).slice(0,100).map(t=>({url:t.url,reason:t.title})):r.candidates||[];if(!list.length&&!q)list=state.targets.slice(0,30).map(t=>({url:t.url,reason:t.title}));$("candidateList").innerHTML=list.map(c=>'<div class="candidate"><div><div class="url">'+esc(c.url)+'</div><div class="subtle">'+esc(c.reason||"")+(c.score!=null?" · "+Math.round(c.score*100)+"% similarity":"")+'</div></div><button class="tiny" data-url="'+esc(c.url)+'">Use</button></div>').join("")||'<p class="subtle">No destinations found.</p>'}
$("candidateSearch").oninput=showChoices;$("closeChoices").onclick=()=>$("choices").close();$("candidateList").onclick=e=>{let b=e.target.closest("button[data-url]");if(!b)return;let r=state.rows.find(x=>x.id===choiceId);if(!r)return;snapshot();normalizeTarget(r,b.dataset.url);$("choices").close();changed()};
$("selectAll").onchange=()=>{if(busy)return;for(const r of visible){if($("selectAll").checked)selected.add(r.id);else selected.delete(r.id)}render()};$("deselect").onclick=()=>{selected.clear();render()};
function bulk(fn){if(busy)return;snapshot();for(const r of state.rows)if(selected.has(r.id))fn(r);changed()}
$("bulkApprove").onclick=()=>bulk(r=>{if(r.review==="pending"&&!r.errors.length)r.review="approved"});$("bulkNo").onclick=()=>{if(confirm("Mark "+selected.size+" sources as intentionally requiring no redirect? They will not be in deployment exports."))bulk(r=>{r.review="no";r.reason="Explicitly left without a redirect"})};
$("bulkRetire").onclick=()=>{if(confirm("Explicitly return HTTP 410 for "+selected.size+" retired sources? Use only for removed URLs with no appropriate replacement."))bulk(r=>{r.review="retired";r.target="";r.reason="Explicitly retired; HTTP 410";r.aiError=null})};
$("bulkFallback").onclick=()=>{let count=state.rows.filter(r=>selected.has(r.id)&&r.fallback&&r.review==="pending").length;if(!count)return notify("No selected pending rows have a fallback suggestion.");if(confirm("Set section fallback for "+count+" selected rows? This is not an equivalent-page match. Review and approve separately."))bulk(r=>{if(r.fallback&&r.review==="pending"){normalizeTarget(r,r.fallback);r.reason="Section fallback selected; verify relevance"}})};
$("bulkClear").onclick=()=>bulk(r=>applyTarget(r,""));$("bulkTarget").onclick=()=>{let v=prompt("Set destination for selected rows (relative path or full URL)");if(v!==null)bulk(r=>normalizeTarget(r,v))};$("bulkDelete").onclick=()=>{if(!confirm("Remove selected source rows?"))return;snapshot();state.rows=state.rows.filter(r=>!selected.has(r.id));selected.clear();changed()};
$("approveStrong").onclick=()=>{let list=filtered().filter(strongMatch);if(!list.length)return notify("No unambiguous exact-path or exact-slug local suggestions meet this threshold.");if(confirm("Approve "+list.length+" unambiguous exact-path or exact-slug suggestions? Verify destination relevance before deployment.")){snapshot();list.forEach(r=>r.review="approved");changed()}};
$("undo").onclick=()=>{if(!undo)return;state=JSON.parse(undo);clearAIReport();undo=null;selected.clear();hydrate();save()};
$("search").oninput=()=>{page=0;render()};$("filter").onchange=$("pageSize").onchange=$("matchFilter").onchange=$("groupFilter").onchange=$("sort").onchange=()=>{page=0;render()};
$("stats").onclick=e=>{let b=e.target.closest("button[data-filter]");if(b){$("filter").value=b.dataset.filter;$("groupFilter").value="all";$("matchFilter").value="all";$("search").value="";page=0;render()}};$("sortReview").onclick=()=>{$("sort").value=$("sort").value==="review"?"reviewReverse":"review";page=0;render()};$("sortSimilarity").onclick=()=>{$("sort").value=$("sort").value==="scoreDesc"?"scoreAsc":"scoreDesc";page=0;render()};$("groupSummary").onclick=e=>{let b=e.target.closest("button[data-group]");if(b){$("groupFilter").value=b.dataset.group;$("filter").value="pending";page=0;render()}};$("selectFiltered").onclick=()=>{for(const r of filtered())selected.add(r.id);render();notify("Selected "+selected.size+" rows across all pages.")};
$("prev").onclick=()=>{page--;render()};$("next").onclick=()=>{page++;render()};
$("check").onclick=async()=>{if(!isServer)return notify("Open the local app with the launcher to enable live checks.",true);let urls=[...new Set(state.rows.filter(r=>!selected.size||selected.has(r.id)).flatMap(r=>[r.source,r.target]).filter(u=>/^https?:\/\//.test(u)))];if(!urls.length)return notify("No full HTTP(S) URLs to check.");snapshot();lock(true);let done=0,checkError="";try{for(let i=0;i<urls.length&&!stopped;i+=8){controller=new AbortController();let data=await api("check",{urls:urls.slice(i,i+8)},controller.signal);for(const result of data.results)state.checks[result.url]=result;done+=data.results.length;progress(done,urls.length);notify("HTTP checks: "+done+" / "+urls.length);save()}}catch(e){if(!stopped)checkError=e.message}finally{controller=null;notify("HTTP checks completed for "+done+" / "+urls.length+" URLs. "+(stopped?"Stopped; completed results preserved.":checkError?"Error: "+checkError:""),!!checkError);save();lock(false)}};
$("useLive").onclick=()=>{
 if(busy)return;const targets=new Set(state.targets.map(t=>t.url));let list=(selected.size?state.rows.filter(r=>selected.has(r.id)):filtered()).filter(r=>{
  if(r.review!=="pending")return false;let st=getStatus(r.source);
  if(!st||st.error||!st.hops||st.hops.length<2||st.finalStatus<200||st.finalStatus>=300||!targets.has(st.finalUrl))return false;
  try{return urlParse(st.finalUrl).path!=="/"||urlParse(r.source).path==="/"}catch{return false}
 });
 if(!list.length)return notify("No checked sources redirect to a known live destination in the target inventory.");
 if(confirm("Use the verified final URL for "+list.length+" selected or filtered pending sources? This proposes the current live behavior, not automatic approval.")){snapshot();for(const r of list){normalizeTarget(r,getStatus(r.source).finalUrl);r.match="Manual";r.reason="Verified live source redirect to an inventory destination; review relevance"}changed()}
};
let lastAIReport=null;
function showAIActivity(active,total=0){
 for(const [button,spinner,label,original] of [["ai","aiSpinner","aiLabel","Review pending / selected"],["bulkAI","bulkAISpinner","bulkAILabel","AI review selected"]]){
  $(spinner).hidden=!active;$(label).textContent=active?"Reviewing…":original;$(button).setAttribute("aria-busy",String(active));
 }
 $("aiActivity").hidden=!active;$("aiActivityStop").disabled=false;$("lastAIReport").disabled=active;
 if(active){$("aiActivityTitle").textContent="AI review in progress";$("aiActivityProgress").max=Math.max(1,total);$("aiActivityProgress").value=0;$("aiActivityStatus").textContent="Preparing "+total+" sources…";$("aiActivityCounts").textContent="0 of "+total+" processed";progress(0,total)}
}
function updateAIActivity(report,message){
 const done=report.reviewed+report.retry;
 progress(done,report.total);$("aiActivityProgress").value=done;
 $("aiActivityStatus").textContent=message;$("aiActivityCounts").textContent=done+" of "+report.total+" processed · "+report.reviewed+" reviewed · "+report.retry+" retry";
}
function openAIReport(){
 if(!lastAIReport||busy)return;
 const r=lastAIReport;
 for(const [id,value] of Object.entries({aiRequested:r.total,aiReviewed:r.reviewed,aiAssigned:r.equivalent,aiUnassigned:r.unassigned,aiFallbacks:r.fallback,aiRetired:r.retired,aiUncertain:r.uncertain,aiRetry:r.retry,aiInterrupted:r.interrupted,aiNotProcessed:r.notProcessed,aiScopePending:r.scopePending,aiProjectPending:r.projectPending}))$(id).textContent=String(value);
 $("aiSummaryStatus").textContent=r.message;if(!$("aiSummary").open)$("aiSummary").showModal();
}
$("aiActivityStop").onclick=()=>$("cancel").onclick();
$("closeAIReport").onclick=()=>$("aiSummary").close();
$("lastAIReport").onclick=openAIReport;
function clearAIReport(){lastAIReport=null;$("lastAIReport").hidden=true}
async function runAI(selectedOnly=false){
 if(busy)return;if(!isServer)return notify("AI review requires the local launcher.",true);
 const key=$("key").value.trim(),model=$("model").value.trim(),provider=$("provider").value,deep=$("deepAI").checked;
 if(!key||!model){$("key").closest("details").open=true;return notify("Enter a provider API key and exact model ID.",true)}
 let pending=(selectedOnly||selected.size?state.rows.filter(r=>selected.has(r.id)):filtered()).filter(r=>r.review==="pending");
 if(!pending.length)return notify("No pending rows in this selection.");
 if(!state.targets.length)return notify("Import the target inventory first.",true);
 if(!confirm("Review "+pending.length+" pending sources using "+provider+"? "+(deep?"Broad catalog may send more data. ":"")+"Provider charges may apply. Approved or retired decisions remain untouched."))return;
 snapshot();lock(true);
 const report={total:pending.length,reviewed:0,retry:0,equivalent:0,fallback:0,retired:0,uncertain:0,attempted:0,skipped:0};
 let stopReason="";
 showAIActivity(true,report.total);
 try{
 await new Promise(resolve=>setTimeout(resolve,0));
 const catalogIndex=new Map(state.targets.map((t,i)=>[t.url,i+1])), targetById=new Map(state.targets.map((t,i)=>[i+1,t]));
 const hubs=state.targets.filter(t=>sourceGroup(t.url)==="(top level)"&&sectionKey(t.url)!=="/").slice(0,50);
 const rank=matcher(state.targets.map(withMeta));
 function build(batch){
   let ids=new Set();if(deep&&state.targets.length<=500)state.targets.forEach(t=>ids.add(catalogIndex.get(t.url)));else{
      for(const t of hubs)ids.add(catalogIndex.get(t.url));
      for(const r of batch){let x;try{x=withMeta({...urlParse(r.source),title:r.sourceTitle,h1:r.sourceH1,excerpt:r.sourceExcerpt})}catch{x=null}let fresh=x?rank(x,24):[];for(const c of [...fresh,...(r.candidates||[])])if(catalogIndex.has(c.url))ids.add(catalogIndex.get(c.url));if(r.fallback&&catalogIndex.has(r.fallback))ids.add(catalogIndex.get(r.fallback));if(r.target&&catalogIndex.has(r.target))ids.add(catalogIndex.get(r.target));}
   }
   const hintIds=new Set(batch.flatMap(r=>(r.candidates||[]).map(c=>catalogIndex.get(c.url))));const catalog=[...ids].slice(0,500).map(i=>{let t=withMeta(targetById.get(i));return {id:i,url:t.url,title:(t.title||"").slice(0,140),h1:(t.h1||"").slice(0,100),...((!deep||state.targets.length>500||hintIds.has(i))?{excerpt:(t.excerpt||"").slice(0,200)}:{})}});
   const items=batch.map((r,j)=>({id:j+1,source:r.source,title:(r.sourceTitle||"").slice(0,300),h1:(r.sourceH1||"").slice(0,300),excerpt:(r.sourceExcerpt||"").slice(0,600),candidateHints:(r.candidates||[]).map(c=>catalogIndex.get(c.url)).filter(Boolean).slice(0,12),fallback:catalogIndex.get(r.fallback)||null}));
   return {catalog,items,allowed:new Set(catalog.map(t=>t.id))};
 }
   for(let i=0;i<pending.length&&!stopped;i+=4){
     const batch=pending.slice(i,i+4);let plan=build(batch);
     if(!plan.catalog.length){batch.forEach(r=>r.aiError="No candidates available; try broad catalog or crawl metadata");report.retry+=batch.length;report.skipped+=batch.length;updateAIActivity(report,"No candidates for this batch; continuing…");save();continue}
     let data=null,error="";controller=new AbortController();report.attempted+=batch.length;updateAIActivity(report,"Waiting for "+provider+" · batch "+(Math.floor(i/4)+1)+" of "+Math.ceil(report.total/4));
     // Do not automatically retry timed-out billable calls; retry is an explicit selection.
     try{data=await api("ai",{provider,key,model,batch:plan.items,catalog:plan.catalog},controller.signal)}
     catch(e){if(stopped)break;error=e.message}
     if(stopped)break;
     if(error){for(const r of batch)r.aiError=error;report.retry+=batch.length;
       if(/HTTP (400|401|403|404|402|429)\b/i.test(error)){stopReason="Provider error; fix settings or quota before retrying.";save();break}
     }else{
       let seen=new Set();
       for(const m of Array.isArray(data?.matches)?data.matches:[]){if(!m||!Number.isInteger(m.id)||m.id<1||m.id>batch.length||seen.has(m.id))continue;let r=batch[m.id-1],decision=m.decision|| (m.candidate===null?"uncertain":"equivalent");
          if(!["equivalent","fallback","retired","uncertain"].includes(decision))continue;
          if(["equivalent","fallback"].includes(decision)&&(!Number.isInteger(m.candidate)||!plan.allowed.has(m.candidate)))continue;
          if(["retired","uncertain"].includes(decision)&&m.candidate!==null)continue;
          seen.add(m.id);report.reviewed++;report[decision]++;r.aiError=null;r.aiDecision=decision;r.confidence=null;r.match="AI";r.ambiguous=false;r.liveFinal=null;r.reason=String(m.reason||"AI review").slice(0,400);
          if(decision==="equivalent"){r.target=targetById.get(m.candidate).url}
          else if(decision==="fallback"){r.target="";r.fallback=targetById.get(m.candidate).url;r.reason="AI suggested a section fallback: "+r.reason}
          else{r.target="";r.reason=(decision==="retired"?"AI suggests retirement: ":"AI found no equivalent: ")+r.reason}
       }
       batch.forEach((r,j)=>{if(!seen.has(j+1)){r.aiError="Missing or invalid AI decision; retry selected";report.retry++}})
     }
     updateAIActivity(report,"Batch "+(Math.floor(i/4)+1)+" complete");save();
     await new Promise(x=>setTimeout(x,0))
   }
 }catch(e){stopReason="AI review stopped unexpectedly. Completed decisions were retained."}
 finally{
  controller=null;
  report.interrupted=Math.max(0,report.attempted-report.reviewed-report.retry+report.skipped);
  report.notProcessed=Math.max(0,report.total-report.attempted-report.skipped);
  report.unassigned=pending.filter(r=>!r.target).length;
  report.scopePending=pending.filter(r=>r.review==="pending").length;
  report.projectPending=state.rows.filter(r=>r.review==="pending").length;
  report.message=stopped?"Review stopped. Completed decisions saved.":stopReason|| (report.retry?"Review finished with some sources needing retry.":"AI review complete.");
  lastAIReport=report;showAIActivity(false);$("lastAIReport").hidden=false;
  notify(report.message+" "+report.reviewed+" of "+report.total+" reviewed; "+report.equivalent+" equivalent suggestions; "+report.retry+" need retry.",!!(report.retry||stopReason));
  save();lock(false);openAIReport();
 }

}
$("ai").onclick=()=>runAI(false);$("bulkAI").onclick=()=>runAI(true);
$("crawlEngine").onchange=()=>{$("fireKey").hidden=$("crawlEngine").value!=="firecrawl"};
$("crawlMode").onchange=()=>{$("crawlSeed").disabled=$("crawlMode").value!=="discover"};$("crawlSeed").disabled=true;
$("crawl").onclick=async()=>{
 if(busy)return;if(!isServer)return notify("Start the local launcher to crawl.",true);
 capture();const side=$("crawlSide").value,mode=$("crawlMode").value,engine=$("crawlEngine").value,key=$("fireKey").value.trim(),limit=Math.max(1,Math.min(1000,Number($("crawlLimit").value)||300));
 if(engine==="firecrawl"&&!key)return notify("Enter your Firecrawl API key.",true);
 let queue=[],seen=new Set(),discovered=[],origin="",count=0,failed=0,errors=[],enriched=0;
 try{if(mode==="discover"){let seed=urlParse($("crawlSeed").value);if(!seed.absolute)throw Error("Enter a full seed URL");origin=seed.host;queue=[seed.url]}
 else {let inventory=parseInventory(state[side+"Text"],state[side+"Base"],side==="old");queue=inventory.records.filter(t=>t.absolute).map(t=>t.url).slice(0,limit);if(!queue.length)throw Error("Import full HTTP(S) URLs first.")}
 if(engine==="firecrawl"&&!confirm("Firecrawl may incur paid scrape requests for up to "+Math.min(limit,mode==="discover"?limit:queue.length)+" pages. Continue?"))return;
 if(mode==="discover"&&!confirm("Discover pages on "+origin+" up to "+limit+" URLs? Successful discovered URLs will be merged with the selected inventory."))return;
 snapshot();lock(true);state.meta=state.meta||{};let queued=new Set(queue);
 while(queue.length&&count<limit&&!stopped){let batch=queue.splice(0,Math.min(4,limit-count));controller=new AbortController();
 let response;try{response=await api("crawl-pages",{urls:batch,engine,key},controller.signal)}catch(e){if(stopped)break;errors.push(e.message);failed+=batch.length;count+=batch.length;continue}
 for(const result of response.pages||[]){count++;seen.add(result.url);
   if(result.status)state.checks[result.url]=result.status;
   if(result.error){failed++;errors.push(result.url+": "+result.error);continue}
   const redirected=result.status?.hops?.length>1||result.fetchedUrl&&result.fetchedUrl!==result.url;
   // A current redirect target cannot be used as historical old-page metadata.
   if(side==="old"&&redirected){failed++;errors.push(result.url+": redirected; historical content unavailable");continue}
   const {links,...meta}=result;if(result.reportedStatus&&!(result.reportedStatus>=200&&result.reportedStatus<300)){failed++;errors.push(result.url+": reported HTTP "+result.reportedStatus);continue}state.meta[result.url]=meta;enriched++;
   if(mode==="discover"){let url=result.status?.finalUrl||result.fetchedUrl||result.url;try{let p=urlParse(url);if(p.host===origin&&!p.query&&!p.fragment)discovered.push(p.url)}catch{}
      for(const link of links||[]){try{let p=urlParse(link);if(!p.absolute||p.host!==origin||p.query||p.fragment||/\.(?:pdf|jpe?g|png|gif|webp|svg|css|js|zip|mp4|mp3|xml|ico)$/i.test(p.path)||queued.has(p.url)||queued.size>=limit*3)continue;queue.push(p.url);queued.add(p.url)}catch{}}
   }
 }
 progress(count,mode==="discover"?limit:Math.min(limit,count+queue.length));save();notify("Crawled "+count+" pages · "+enriched+" enriched · "+failed+" failed");await new Promise(x=>setTimeout(x,0))
 }
 if(mode==="discover"&&discovered.length){let previous=parseInventory(state[side+"Text"],state[side+"Base"],side==="old").records;let urls=new Map(previous.map(p=>[p.url,p]));for(const u of discovered)if(!urls.has(u))urls.set(u,{url:u});let data=[["URL","Title 1","H1-1"],...[...urls.values()].map(p=>[p.url,p.title||state.meta[p.url]?.title||"",p.h1||state.meta[p.url]?.h1||""])];$(side+"Text").value=csvText(data).replace(/^\uFEFF/,"")}
 state.crawlErrors=errors;save();notify("Crawl completed: "+count+" attempted, "+enriched+" enriched, "+failed+" failed. "+(mode==="discover"?discovered.length+" discoveries merged. ":"")+"Re-generate suggestions to use enriched context. "+(errors.length?"\n"+errors.slice(0,8).join("\n"):""),!!failed);
 }catch(e){notify(e.message,true)}finally{controller=null;lock(false)}
};
for(const side of ["old","new"]){$(side+"File").onchange=async e=>{try{let file=e.target.files[0];if(!file)return;if(file.size>20_000_000)throw Error("File exceeds 20 MB");let text=await file.text();$(side+"Text").value=text;save();notify("Imported "+file.name)}catch(err){notify(err.message,true)}finally{e.target.value=""}};$(side+"Fetch").onclick=async()=>{if(!isServer)return notify("Start the local app to fetch sitemaps.",true);let url=$(side+"Sitemap").value.trim();if(!url)return notify("Enter a sitemap URL.",true);try{url=urlParse(url).url;lock(true);controller=new AbortController();let d=await api("sitemap",{url},controller.signal);$(side+"Text").value=d.urls.join("\n");notify("Imported "+d.urls.length+" URLs."+ (d.errors.length?"\n"+d.errors.join("\n"):""),!!d.errors.length);save()}catch(e){notify(e.message,true)}finally{controller=null;lock(false)}}}
// Exports are generated locally from the current validated project. The desktop
// app saves an actual file; browser and offline versions retain a browser save option.
let desktopMode=false, exporting=false, exportFile=null;
function exportNotice(title,message,{path="",review=false,browser=false,copy=false,bad=false}={}){
 $("exportTitle").textContent=title;$("exportMessage").textContent=message;
 $("exportPath").hidden=!path;$("exportPath").textContent=path;
 $("exportReviewHint").hidden=!review;$("exportReviewCSV").hidden=!review;
 $("exportBrowser").hidden=!browser;$("copyExport").hidden=!copy;
 $("exportStatus").hidden=false;$("exportStatus").textContent=title+": "+message+(path?" "+path:"");
 $("exportStatus").className="message section"+(bad?" problem":"");
 if(!$("exportDialog").open)$("exportDialog").showModal();
}
function fullReviewCSV(){
 return csvText([["Source URL","Target URL","Redirect Type","Review","Match","Similarity","Source Status","Target Status","Reason","Fallback suggestion","AI decision","AI error","Errors","Warnings"],...state.rows.map(r=>[r.source,r.target,r.review==="retired"?"410":r.type,r.review,r.match,r.confidence==null?"":Math.round(r.confidence*100),statusText(r.source),statusText(r.target),r.reason,r.fallback,r.aiDecision,r.aiError,r.errors.join(" | "),r.warnings.join(" | ")])]);
}
function approvedCSV(){return csvText([["Source URL","Target URL","Redirect Type"],...state.rows.filter(deployable).map(r=>[r.source,r.review==="retired"?"":r.target,r.review==="retired"?"410":r.type])])}
async function browserExport(file){
 // Native save picker is more reliable in Chromium app windows, when available.
 if(typeof globalThis.showSaveFilePicker==="function"){
  try{
   const handle=await globalThis.showSaveFilePicker({suggestedName:file.name});
   const writer=await handle.createWritable();
   try{await writer.write(new Blob([file.content],{type:file.type}));await writer.close()}catch(e){try{await writer.abort()}catch{}throw e}
   exportNotice("Export saved",file.description,{path:handle.name||file.name,copy:true});return;
  }catch(e){
   if(e.name==="AbortError"){exportNotice("Save canceled","No file was saved.",{browser:true,copy:true});return}
   // Unsupported picker or OS denial: still offer a regular browser download.
  }
 }
 try{download(file.name,file.content,file.type);exportNotice("Download requested",file.description+" Check your browser's Downloads folder. If no file appears, copy the contents or try saving again.",{path:file.name,browser:true,copy:true})}
 catch(e){exportNotice("Unable to download","The browser could not save this file. Copy its contents or retry.",{browser:true,copy:true,bad:true})}
}
async function saveExport(file,forceBrowser=false){
 if(exporting)return;
 exporting=true;exportFile=file;
 try{
  if(isServer&&desktopMode&&!forceBrowser){
   exportNotice("Saving export…","Writing "+file.name+" to your Downloads folder.");
   try{
    const result=await api("export",{name:file.name,content:file.content});
    if(!result?.path)throw Error("No saved file path returned");
    exportNotice("Export saved",file.description,{path:result.path,copy:true});return;
   }catch(e){exportNotice("Could not save to Downloads",e.message+" You can save using the browser instead.",{browser:true,copy:true,bad:true});return}
  }
  await browserExport(file);
 }finally{exporting=false}
}
function exportReview(){
 if(busy||exporting)return;validate();
 if(!state.rows.length)return exportNotice("No mappings to export","Generate or import mappings first.",{bad:true});
 return saveExport({name:"redirect-review.csv",content:fullReviewCSV(),type:"text/csv;charset=utf-8",description:state.rows.length+" mappings included (full review, not a deployment file)."});
}
function deploy(name,generate,type="text/plain"){
 if(busy||exporting)return;validate();const ready=state.rows.filter(eligible).length,retired=state.rows.filter(retiredReady).length;
 if(!ready&&!retired){
  const pending=state.rows.filter(r=>r.review==="pending").length,blocked=state.rows.filter(r=>["approved","retired"].includes(r.review)&&!deployable(r)).length;
  return exportNotice("No deployment-ready mappings","0 approved, valid redirects and 0 explicit, valid 410 decisions. "+pending+" still pending review; "+blocked+" approved or retired decisions blocked by validation.",{review:!!state.rows.length,bad:true});
 }
 return saveExport({name,content:generate(),type,description:ready+" approved redirects and "+retired+" explicit 410 decisions exported. "+(state.rows.length-ready-retired)+" other rows excluded."});
}
$("csv").onclick=exportReview;
$("deployCsv").onclick=()=>deploy("approved-redirects.csv",approvedCSV,"text/csv;charset=utf-8");
$("apache").onclick=()=>deploy("apache-redirects.conf",apacheRules);
$("nginx").onclick=()=>deploy("nginx-redirects.conf",nginxRules);
$("closeExport").onclick=()=>$("exportDialog").close();
$("exportReviewCSV").onclick=exportReview;
$("exportBrowser").onclick=()=>{if(exportFile)return saveExport(exportFile,true)};
$("copyExport").onclick=async()=>{
 if(!exportFile)return;
 try{await navigator.clipboard.writeText(exportFile.content);$("exportPath").hidden=false;$("exportPath").textContent="File contents copied."}
 catch(e){$("exportPath").hidden=false;$("exportBrowser").hidden=false;$("exportPath").textContent="Clipboard unavailable. Use the browser save option."}
};
$("importReport").onclick=()=>download("import-issues.txt",(state.importIssues||[]).join("\n"));
$("backup").onclick=()=>{capture();download("redirect-mapper-project.json",JSON.stringify(state,null,2),"application/json")};
$("restore").onchange=async e=>{try{let f=e.target.files[0];if(!f)return;if(f.size>60_000_000)throw Error("Project too large");let text=await f.text();let obj;if(f.name.toLowerCase().endsWith(".csv")){let list=csvParse(text.replace(/^\uFEFF/,""),","),h=list.shift().map(x=>x.trim().toLowerCase());let s=h.indexOf("source url"),t=h.indexOf("target url"),type=h.indexOf("redirect type");if(s<0||t<0)throw Error("Mapping CSV must have Source URL and Target URL columns");obj={version:6,rows:list.map(x=>({id:id(),source:x[s],target:x[t]||"",type:["301","302","307","308"].includes(x[type])?x[type]:"301",review:"pending",match:"Imported",confidence:null,reason:"Imported existing map; review required",candidates:[]})),targets:[],oldText:"",newText:"",oldBase:"",newBase:"",provider:"openrouter",model:"",checks:{}}}else obj=JSON.parse(text);
 if(obj.version!==6||!Array.isArray(obj.rows)||!Array.isArray(obj.targets)||obj.rows.length>50000||obj.targets.length>50000)throw Error("Invalid or unsupported project file");if(obj.rows.some(r=>!r||typeof r.source!=="string"||typeof r.target!=="string"||!["pending","approved","no","retired"].includes(r.review)||!Array.isArray(r.candidates)))throw Error("Malformed project rows");
 if(state.rows.length&&!confirm("Replace current project?"))return;snapshot();$("key").value="";$("fireKey").value="";state=obj;clearAIReport();state.checks=state.checks||{};state.meta=state.meta||{};selected.clear();page=0;hydrate();save();notify("Project opened. "+state.rows.length+" rows.")
 }catch(err){notify(err.message,true)}finally{e.target.value=""}};
$("reset").onclick=()=>{if(!confirm("Start a new project? Save a project backup first if needed."))return;snapshot();$("key").value="";$("fireKey").value="";state={version:6,meta:{},rows:[],targets:[],oldText:"",newText:"",oldBase:"",newBase:"",provider:"openrouter",model:"",checks:{}};clearAIReport();selected.clear();page=0;hydrate();save();notify("New project ready.")};
// Synthetic, reserved example domains only. No real client inventory is bundled.
function seedDemo(){
 const targets=["/","/about","/contact/","/services/","/services/consulting","/services/design","/services/support","/pricing","/products/","/products/starter","/products/pro","/resources/","/resources/getting-started","/resources/faq","/blog/","/blog/launch-checklist","/blog/website-tips","/careers/","/privacy","/terms"];
 const sources=targets.concat(["/consulting-services","/design-services","/customer-support","/plans","/starter-package","/professional-package","/help/getting-started","/help/frequently-asked-questions","/news/launch-checklist","/articles/website-tips","/jobs/","/about-us","/contact-us","/products/discontinued-widget","/old-discontinued-product","/products/legacy-bundle","/blog/2017-event-recap","/blog/2018-conference","/blog/2019-awards","/blog/old-office-opening","/resources/expired-offer","/resources/legacy-guide","/news/archived-announcement","/events/summer-2016","/events/winter-2017","/promotions/expired-code","/campaigns/old-landing-page","/press/2015-release","/team/former-staff","/archive/obsolete-page"]);
 state={version:6,meta:{},rows:[],targets:[],oldText:sources.map(path=>"https://old.example.com"+path).join("\n"),newText:targets.map(path=>"https://new.example.com"+path).join("\n"),oldBase:"https://old.example.com",newBase:"https://new.example.com",provider:state.provider,model:state.model,checks:{}};
}
$("example").onclick=()=>{capture();if((state.rows.length||state.oldText.trim()||state.newText.trim())&&!confirm("Replace the current project with a synthetic demo? Save a project backup first if needed."))return;snapshot();seedDemo();clearAIReport();selected.clear();page=0;hydrate();save();notify("Demo loaded: 50 source URLs and 20 destinations. Select Generate mapping suggestions.")};
for(const k of ["oldText","newText","oldBase","newBase","provider","model"])$(k).addEventListener("input",()=>save());
let hasStoredProject=false;try{let obj=JSON.parse(localStorage.getItem(STORE)||"null");if(obj?.version===6&&Array.isArray(obj.rows)&&Array.isArray(obj.targets)){state=obj;hasStoredProject=true}}catch{}if(!hasStoredProject)seedDemo();state.meta=state.meta||{};hydrate();save();$("mode").textContent=isServer?"Local app · live checks available":"Offline mode · launch for HTTP and AI";

// Desktop mode preserves the existing 127.0.0.1 origin and autosave.
if(isServer)fetch("/api/health",{cache:"no-store"}).then(r=>r.json()).then(info=>{
 if(info.app==="redirect-mapper"){
  $("appVersion").textContent=info.version;
  desktopMode=info.desktop===true;
  $("desktopQuit").hidden=!desktopMode;
 }
}).catch(()=>{});
$("desktopQuit").onclick=async()=>{
 if(busy||exporting)return notify("Finish or stop the current operation before quitting.",true);
 if(!confirm("Save local changes and stop Redirect Mapper? Reopen the app to check for updates."))return;
 save();
 if(!storageOK&&!confirm("Autosave failed. Quit only if you already saved a project backup."))return;
 try{await api("desktop/quit",{});$("desktopQuit").hidden=true;notify("Redirect Mapper stopped. Close this window and reopen the app from Applications.");}
 catch(e){notify(e.message,true)}
};
