// Validation, review classification and export eligibility.
function getStatus(url){return state.checks[url]}
function validate(){
 let byKey=new Map(),parsed=new Map(),consolidations=new Map();
 for(const r of state.rows){r.errors=[];r.warnings=[];r.chainFinal=null;r.liveFinal=null;try{let s=urlParse(r.source,"",true);parsed.set(r.id,{s});if(!byKey.has(s.key))byKey.set(s.key,[]);byKey.get(s.key).push(r)}catch(e){r.errors.push("Invalid source: "+e.message)}}
 for(const r of state.rows){const p=parsed.get(r.id);if(!p)continue;let s=p.s;if(byKey.get(s.key).length>1)r.errors.push("Duplicate source request");if(r.review==="retired"&&(/[\$"]/.test(s.request)||s.query==="?"))r.errors.push("Unsupported source literal in server rules");if(r.review==="no"||r.review==="retired")continue;
 if(!r.target){r.errors.push("No destination");continue}try{p.t=urlParse(r.target);if(s.absolute!==p.t.absolute)r.errors.push("Mixed absolute and relative URLs; set base URLs or use full URLs");if(same(s,p.t))r.errors.push("Self-redirect");if(!["301","302","307","308"].includes(r.type))r.errors.push("Unsupported redirect status");if(s.query==="?"||p.t.query==="?")r.errors.push("Empty query marker is not safe to deploy");if(/[\$"]/.test(s.request+p.t.url))r.errors.push('Unsupported literal $ or " in server rules; percent-encode it first');if(!consolidations.has(p.t.key))consolidations.set(p.t.key,[]);consolidations.get(p.t.key).push(r)}catch(e){r.errors.push("Invalid target: "+e.message)}
 }
 for(const r of state.rows){let p=parsed.get(r.id);if(!p?.t||r.review==="no"||r.review==="retired")continue;const seen=new Set([r.id]);let t=p.t,chain=0;if((byKey.get(t.key)||[]).some(x=>x.review==="retired"))r.errors.push("Destination is explicitly retired (410)");
 while(t){if(chain>=250){r.errors.push("Redirect chain exceeds 250 hops");break}const next=(byKey.get(t.key)||[]).filter(x=>x.review!=="no"&&x.review!=="retired"&&x.target);if(!next.length)break;if(next.length>1){r.errors.push("Destination is a conflicting source");break}let n=next[0];if(seen.has(n.id)){r.errors.push("Redirect loop");break}seen.add(n.id);chain++;t=parsed.get(n.id)?.t;if(!t){r.errors.push("Redirect chain ends at an invalid mapping");break}}
 if(chain&&t&&!r.errors.some(x=>x.includes("loop"))){r.chainFinal=t.url;r.errors.push("Redirect chain; use final destination "+t.url)}
 const status=getStatus(r.target);if(status){if(status.loop||status.finalStatus>=400||status.error)r.errors.push("Target check failed: "+(status.error||status.finalStatus));else if(status.hops?.length>1){r.errors.push("Target redirects to "+status.finalUrl);r.liveFinal=status.finalUrl}else if(!(status.finalStatus>=200&&status.finalStatus<300))r.errors.push("Target returned HTTP "+status.finalStatus)}else r.warnings.push("Destination not HTTP-checked");
 const sourceStatus=getStatus(r.source);if(sourceStatus?.hops?.length>1)r.warnings.push("Source currently redirects to "+sourceStatus.finalUrl);else if(sourceStatus?.error)r.warnings.push("Source check: "+sourceStatus.error);
 if((consolidations.get(p.t.key)||[]).length>1)r.warnings.push("Multiple sources point here; verify consolidation");
 if(r.confidence!=null&&r.match!=="Manual"&&r.confidence<.85)r.warnings.push("Review topical relevance");if(r.ambiguous)r.warnings.push("Close competing destinations");
 }
}
function eligible(r){return r.review==="approved"&&r.errors.length===0&&r.target}
function retiredReady(r){return r.review==="retired"&&r.errors.length===0}
function deployable(r){return eligible(r)||retiredReady(r)}
function strongMatch(r){return r.review==="pending"&&!r.errors.length&&r.match==="Local"&&!r.ambiguous&&r.confidence>=.96&&(r.confidence>=.98||tokens(urlParse(r.source).path.split("/").filter(Boolean).pop()||"").size>=2)&&!r.warnings.some(w=>w.includes("consolidation"))}
function retiredSuggest(r){return r.review==="pending"&&!r.target&&(r.aiDecision==="retired")}
function aiNo(r){return r.review==="pending"&&!r.target&&r.match==="AI"}

