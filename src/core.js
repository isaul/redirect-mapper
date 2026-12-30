// URL identity, inventory parsing, matching and fallback heuristics.
function urlParse(raw,base="",source=false){
 raw=String(raw??"").trim();if(!raw||raw.length>8192||/[\s\\\x00-\x1f\x7f]/u.test(raw))throw Error("Invalid URL or whitespace");
 if(source&&raw.includes("#"))throw Error("Source contains a fragment (not sent to servers)");
 let abs=/^https?:\/\//i.test(raw),rel=!abs;
 if(!abs&&raw.startsWith("//")){raw="https:"+raw;abs=true;rel=false}
 if(!abs&&/^(?:[\w\p{L}-]+\.)+[a-z\p{L}]{2,}(?::\d+)?(?:[/?#]|$)/iu.test(raw)&&!/^.+\.(?:html?|php|aspx?|pdf|xml|jpg|png)(?:[?#]|$)/i.test(raw)){raw="https://"+raw;abs=true;rel=false}
 if(!abs&&/^[a-z][a-z0-9+.-]*:/i.test(raw))throw Error("Unsupported URL scheme");
 if(base&&rel){let b=urlParse(base);if(!b.absolute)throw Error("Base must be an absolute HTTP(S) URL");raw=new URL(raw.startsWith("/")?raw:"/"+raw,b.url).href;abs=true;rel=false}
 let u=new URL(abs?raw:(raw.startsWith("/")?raw:"/"+raw),"https://relative.invalid");
 if(!["http:","https:"].includes(u.protocol)||u.username||u.password)throw Error("Only HTTP(S) URLs without credentials are supported");
 if(/%(?![0-9a-f]{2})/i.test(u.pathname+u.search))throw Error("Malformed percent escape");
 const query=u.search|| (u.href.split("#")[0].endsWith("?")?"?":""),request=u.pathname+query, url=abs?u.href:request+u.hash;
 return {url,absolute:abs,host:abs?u.host:"",scheme:abs?u.protocol.slice(0,-1):"",path:u.pathname,query,request,key:(abs?u.origin:"")+request,fragment:u.hash}
}
function csvParse(text,delimiter){
 let rows=[],row=[],cell="",quoted=false;for(let i=0;i<text.length;i++){let c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){cell+='"';i++}else if(c==='"')quoted=false;else cell+=c}
 else if(c==='"'&&!cell)quoted=true;else if(c===delimiter){row.push(cell);cell=""}else if(c==="\n"||c==="\r"){if(c==="\r"&&text[i+1]==="\n")i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell=""}else cell+=c}
 if(quoted)throw Error("Unclosed quoted CSV field");row.push(cell);if(row.some(x=>x.trim()))rows.push(row);return rows
}
function parseInventory(text,base,source){
 text=String(text||"").replace(/^\uFEFF/,"").trim();let records=[],errors=[],duplicates=0;
 if(!text)return {records,errors,duplicates};
 if(/^\s*</.test(text)){const doc=new DOMParser().parseFromString(text,"application/xml");if(doc.querySelector("parsererror"))throw Error("Invalid XML sitemap");if(doc.documentElement.localName==="sitemapindex")throw Error("Sitemap index: fetch with the local app or import individual child XML files");if(doc.documentElement.localName!=="urlset")throw Error("Expected sitemap urlset XML");records=[...doc.getElementsByTagNameNS("*","url")].map(n=>({raw:[...n.children].find(c=>c.localName==="loc")?.textContent||"",title:"",h1:""}))}
 else {const first=text.split(/\r?\n/)[0];const delimiter=first.includes("\t")?"\t":first.includes(",")?",":first.includes(";")?";":null;
 const headerAliases=/^(address|url|source url|target url|destination url|old url|new url|source|target|location|loc)$/i;
 let lines=delimiter?csvParse(text,delimiter):text.split(/\r?\n/).map(x=>[x]);
 let header=lines[0].map(x=>x.trim().toLowerCase()),preferred=source?["source url","old url","source"]:["target url","new url","destination url","target"],iUrl=preferred.map(x=>header.indexOf(x)).find(i=>i>=0)??header.findIndex(x=>headerAliases.test(x));
 let ti=header.findIndex(x=>/^(title|title 1|page title|seo title|title tag)$/.test(x)),hi=header.findIndex(x=>/^(h1|h1-1|h1 1|heading 1)$/.test(x));
 if(iUrl>=0)lines.shift();else {iUrl=0;ti=-1;hi=-1;if(delimiter!==null&&lines.some(x=>x.length>1)&&!lines.every(x=>/^https?:\/\//i.test(x[0])||x[0].startsWith("/")))throw Error("CSV requires a URL/Address header");if(delimiter&&lines.every(x=>x.length===1||(!/^(https?:\/\/|\/)/.test(x[1]||"")&&x[0].includes("://")))){if(delimiter===","&&!first.startsWith('"')&&!headerAliases.test(header[0]))lines=text.split(/\r?\n/).map(x=>[x]);}}
 records=lines.map(x=>({raw:x[iUrl],title:ti>=0?x[ti]||"":"",h1:hi>=0?x[hi]||"":""}))}
 const found=new Map();for(const r of records){try{let p=urlParse(r.raw,base,source);if(found.has(p.key)){duplicates++;continue}found.set(p.key,{...r,...p})}catch(e){errors.push((r.raw||"(empty)")+" : "+e.message)}}
 return {records:[...found.values()],errors,duplicates}
}
const stopwords=new Set("a an the of for to in on at by and or with www index html htm php page pages".split(" "));
const synonyms={events:"event",listings:"listing",restaurants:"restaurant",places:"place",hotels:"hotel",movers:"moving",mover:"moving",relocation:"moving",relocations:"moving",services:"service",companies:"company",packers:"packing",packing:"packing",repairs:"repair",builders:"builder",homes:"home",locations:"location",commercial:"commercial",residential:"residential",blog:"article",articles:"article",news:"article",aboutus:"about",contactus:"contact"};
function clean(s){try{s=decodeURIComponent(s)}catch{}return s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/([a-z0-9])-s(?=-|$)/g,"$1s").replace(/[’']/g,"")}
function tokens(s){return new Set(clean(s).split(/[^\p{L}\p{N}]+/u).filter(x=>x&&!stopwords.has(x)).map(x=>synonyms[x]||x))}
function feature(p){let path=clean(p.path).replace(/\.(html?|php|aspx?)$/,"").replace(/\/+$/,""),slug=path.split("/").pop()||"",all=tokens(path+" "+(p.title||"")+" "+(p.h1||"")+" "+(p.description||"")+" "+(p.excerpt||"").slice(0,900));return {p,path,slug,slugWords:tokens(slug),all,query:p.query,kind:sourceGroup(p.url),years:new Set((slug.match(/(?:19|20)\d{2}/g)||[]))}}
function weighted(a,b,w){let n=0,d=0;for(const t of new Set([...a,...b])){let x=w.get(t)||1;d+=x;if(a.has(t)&&b.has(t))n+=x}return d?n/d:0}
function trigrams(s){s=" "+s+" ";let t=new Set();for(let i=0;i<s.length-2;i++)t.add(s.slice(i,i+3));return t}
function sourceGroup(url){try{let p=urlParse(url).path.split("/").filter(Boolean);return p.length>1?"/"+p[0]+"/":p.length===1?"(top level)":"(homepage)"}catch{return "(invalid)"}}
function sectionKey(url){try{return clean(urlParse(url).path).replace(/\/+$/,"")||"/"}catch{return ""}}
const HUB_ALIASES={event:["events","event-calendar","calendar"],"events-calendar":["events","event-calendar","calendar"],listing:["places","directory","listings"],category:["blog"],"listing-category":["places","directory","things-to-do"],"product-category":["shop","products"],product:["shop","products"],tag:["blog"]};
function fallbackFor(source,targets){
 const group=sourceGroup(source.url).replaceAll("/",""), slug=clean(source.path).replace(/\/+$/,"").split("/").pop()||"", catalog=new Map(targets.map(t=>[sectionKey(t.url),t.url]));
 const topicRules=[
 [/^(?:bird(?:ing|-watching)|bicycl(?:ing|ist|e)|bike|hike|nature|fishing|hunting|outdoors|parks|swimming|recreational-bicyclist|road-bicyclist|mountain-bicyclist)/,["/things-to-do/outdoors","/outdoors","/recreation"]],
 [/^(?:culture|historical|museums?|monuments?|performance-theaters|arts)/,["/things-to-do/arts-culture","/arts-culture","/culture"]],
 [/^(?:food|dining|restaurants?)/,["/restaurants","/dining"]],
 [/^(?:malls|outlets|retail|shopping)/,["/shopping/shopping-centers","/shopping"]],
 [/^(?:stay|stays|hotels?|accommodation)/,["/stays","/hotels","/accommodation"]],
 [/^(?:activities|attractions|adventure|tours)/,["/things-to-do/attractions","/things-to-do"]],
 [/^(?:escape-itineraries|itineraries|day-trips|transportation)/,["/plan-your-visit/itineraries","/plan-your-visit"]],
 [/^(?:arenas|sports)/,["/things-to-do/sports","/sports"]]];
 if(group==="listing-category"||sourceGroup(source.url)==="(top level)"){for(const [re,paths] of topicRules)if(re.test(slug)){for(const path of paths)if(catalog.has(path))return catalog.get(path)}}
 let aliases=HUB_ALIASES[group]||[];let match=targets.filter(t=>aliases.some(a=>sectionKey(t.url)==="/"+a));return match.length===1?match[0].url:null
}
function withMeta(p){let m=state.meta?.[p.url];if(!m||m.error)return p;return {...p,title:p.title||m.title||"",h1:p.h1||m.h1||"",description:m.description||"",excerpt:m.excerpt||"",canonical:m.canonical||""}}
function matcher(targets){let fs=targets.map(feature),idx=new Map(),slugIdx=new Map(),pathIdx=new Map(),weights=new Map(),grams=new Map(),gramIdx=new Map();fs.forEach((f,i)=>{for(const t of f.all){if(!idx.has(t))idx.set(t,[]);idx.get(t).push(i)}for(const [m,k] of [[slugIdx,f.slug],[pathIdx,f.path]]){if(!m.has(k))m.set(k,[]);m.get(k).push(i)}let gs=trigrams(f.slug);grams.set(i,gs);for(const g of gs){if(!gramIdx.has(g))gramIdx.set(g,[]);gramIdx.get(g).push(i)}});for(const [t,l] of idx)weights.set(t,1+Math.log((fs.length+1)/(l.length+1)));
 return function rank(source,limit=12){let a=feature(source),candidates=new Set([...pathIdx.get(a.path)||[],...slugIdx.get(a.slug)||[]]);for(const t of a.all)for(const i of idx.get(t)||[])candidates.add(i);if(a.slug)for(const gram of trigrams(a.slug))for(const i of gramIdx.get(gram)||[])candidates.add(i);
 let found=[];for(const i of candidates){let b=fs[i];if(!b.slug&&a.slug)continue;if(!a.slug&&b.slug)continue;let slug=weighted(a.slugWords,b.slugWords,weights),whole=weighted(a.all,b.all,weights),tri=weighted(trigrams(a.slug),grams.get(i),new Map());let score=.44*slug+.39*whole+.17*tri,reason="URL and metadata similarity";
 if(source.request===b.p.request){score=.99;reason="Exact path and query"}
 else if(a.path===b.path&&a.slug&&a.query===b.query){score=.93;reason="Same normalized path; verify trailing slash, case or extension"}
 else if(a.slug&&a.slug===b.slug){score=Math.max(score,.96);reason="Exact page slug in another directory"}
 if(a.slug&&b.slug&&a.slug!==b.slug&&a.kind==="(top level)"&&b.kind==="(top level)"){
  const simple=x=>x.replace(/-us$/,"").replace(/s$/,"");if(simple(a.slug)===simple(b.slug)&&simple(a.slug).length>=4){score=Math.max(score,.91);reason="Close top-level page alias"}}
 if(a.years.size&&b.years.size&&![...a.years].some(y=>b.years.has(y))){score*=.35;reason="Different event years"}
 if(a.kind==="/event/"&&b.kind!=="/events/"&&b.kind!=="/event/"&&score<.95)score*=.65;
 if(a.kind==="/event/"&&a.slug!==b.slug&&a.kind!==b.kind&&b.kind==="/events/")score=Math.min(score,.63);
 if(source.query!==b.p.query&&(source.query||b.p.query)){score*=.82;reason+="; query differs"}
 if(score>=.2)found.push({url:b.p.url,score:Math.min(1,score),reason})}
 return found.sort((a,b)=>b.score-a.score||a.url.localeCompare(b.url)).slice(0,limit)}
}
function same(a,b){return a.key===b.key}
