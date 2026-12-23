const demoArticles = [
 {id:"food",category:"Food",label:"FOOD CULTURE",title:"La nouvelle cuisine bistrotière",description:"Des assiettes généreuses, des produits de saison et une nouvelle génération de chefs.",time:"6 MIN",type:"feature",visual:"food",detail:"Une cuisine de saison, des sauces travaillées, des produits bien sourcés et des cartes qui changent au fil du marché. Cette fiche est un exemple éditorial."},
 {id:"paris",category:"Paris",label:"PARIS GUIDE",title:"Les adresses parisiennes à découvrir",description:"Coffee shops indépendants, tables confidentielles et nouvelles ouvertures.",time:"4 MIN",visual:"paris",detail:"Un carnet d'adresses à construire avec les nouveautés des guides et médias parisiens."},
 {id:"design",category:"Design",label:"DESIGN & STYLE",title:"Le retour des intérieurs de caractère",description:"Architecture, matières brutes et nouvelles signatures créatives.",time:"7 MIN",visual:"design",detail:"Matières naturelles, mobilier sculptural, lumière et espaces singuliers."},
 {id:"business",category:"Business",label:"BUSINESS & RETAIL",title:"Les nouveaux concepts du commerce",description:"Quand expérience client, merchandising et identité de marque se rencontrent.",time:"5 MIN",visual:"business",detail:"Concept stores, nouvelles expériences de vente, services et innovations opérationnelles."},
 {id:"travel",category:"Voyage",label:"TRAVEL NOTES",title:"L'Asie autrement",description:"Hôtels de charme, adresses locales et destinations inspirantes.",time:"8 MIN",visual:"travel",detail:"Des lieux singuliers, des hôtels indépendants et des expériences locales."},
 {id:"culture",category:"Culture",label:"CULTURE CLUB",title:"Les films à garder dans son radar",description:"Cinéma, musique et nouvelles pépites culturelles.",time:"4 MIN",visual:"culture",detail:"Une sélection de films, albums, expositions et documentaires."}
];
const $ = s => document.querySelector(s);
const grid = $("#articleGrid"), empty = $("#emptyState");
let liveTechArticles = [], liveFoodVideos = [], liveParisArticles = [], liveTravelArticles = [], liveDiscoverArticles = [], feedState = "loading", feedErrors = [];
let category = "Tout", tab = "feed", query = "";
function storedArray(key){try{const value=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(value)?value:[]}catch{return []}}
let saved = storedArray("daily-saved");
let savedArticles = storedArray("daily-saved-articles");
const cloudUrl="https://ctaeyfvdwcqxwwjzphbu.supabase.co";
const cloudKey="sb_publishable_pzTa8qsXvLqruRo4RJSh8A_nsbthVsC";
function readTokens(){try{return JSON.parse(localStorage.getItem("daily-auth")||"null")}catch{return null}}
let authTokens=readTokens();
function saveTokens(tokens){
 authTokens=tokens?{access_token:tokens.access_token,refresh_token:tokens.refresh_token,expires_at:Math.floor(Date.now()/1000)+(tokens.expires_in||3600)}:null;
 if(authTokens)localStorage.setItem("daily-auth",JSON.stringify(authTokens));else localStorage.removeItem("daily-auth");
}
const authRedirect=new URLSearchParams(location.hash.slice(1));
if(authRedirect.has("access_token")&&authRedirect.has("refresh_token")){
 saveTokens({access_token:authRedirect.get("access_token"),refresh_token:authRedirect.get("refresh_token"),expires_in:Number(authRedirect.get("expires_in"))||3600});
 history.replaceState(null,"",location.pathname+location.search);
}
async function cloudRequest(path,{method="GET",body,token,headers={}}={}){
 try{
  const response=await fetch(cloudUrl+path,{method,headers:{"apikey":cloudKey,"Content-Type":"application/json",...(token?{"Authorization":"Bearer "+token}:{}),...headers},body:body===undefined?undefined:JSON.stringify(body)});
  const raw=await response.text();
  let data=null;try{data=raw?JSON.parse(raw):null}catch{data={message:raw}}
  return response.ok?{data,error:null}:{data:null,error:new Error(data?.msg||data?.message||data?.error_description||"Service indisponible")};
 }catch{return {data:null,error:new Error("Connexion réseau indisponible")}}
}
async function accessToken(){
 if(!authTokens)return null;
 if(authTokens.expires_at>Date.now()/1000+60)return authTokens.access_token;
 const result=await cloudRequest("/auth/v1/token?grant_type=refresh_token",{method:"POST",body:{refresh_token:authTokens.refresh_token}});
 if(result.error){saveTokens(null);return null}
 saveTokens(result.data);return authTokens.access_token;
}
async function accountUserFromServer(){
 const token=await accessToken();
 if(!token)return {data:{user:null},error:null};
 const result=await cloudRequest("/auth/v1/user",{token});
 if(result.error){saveTokens(null);return {data:{user:null},error:result.error}}
 return {data:{user:result.data},error:null};
}
async function favoritesRequest(method,query="",body){
 const token=await accessToken();
 if(!token)return {data:null,error:new Error("Session expirée")};
 return cloudRequest("/rest/v1/daily_favorites"+query,{method,body,token,headers:method==="POST"?{"Prefer":"resolution=merge-duplicates,return=minimal"}:{}});
}
let accountUser = null;
const preferenceChoices={
 categories:["Food","Paris","Tech & IA","Design","Business","Voyage","Culture"],
 creators:["Whoogy's","François-Régis Gaudry","Mr Nouilles","Philippe Etchebest","LoulouKitchen"],
 destinations:["Thaïlande","Japon","États-Unis","Angleterre","Irlande","Écosse"]
};
function cleanPreferences(value){
 return Object.fromEntries(Object.entries(preferenceChoices).map(([kind,choices])=>[kind,Array.isArray(value?.[kind])?value[kind].filter(item=>choices.includes(item)):[]]));
}
function readPreferences(){try{return cleanPreferences(JSON.parse(localStorage.getItem("daily-preferences")||"{}"))}catch{return cleanPreferences({})}}
let preferences=readPreferences(),preferenceSaveQueue=Promise.resolve(),preferenceSaveTimer;
function persistPreferences(){localStorage.setItem("daily-preferences",JSON.stringify(preferences))}
function showPreferences(){
 document.querySelectorAll("[data-pref-kind]").forEach(input=>{input.checked=preferences[input.dataset.prefKind].includes(input.value)});
}
function personalOrder(articles){
 if(!Object.values(preferences).some(values=>values.length))return articles;
 const liked=article=>preferences.categories.includes(article.category)||preferences.creators.some(name=>article.creator===name||article.source===name||(name==="François-Régis Gaudry"&&article.source==="France Inter"))||preferences.destinations.includes(article.destination);
 const selected=articles.filter(liked),others=articles.filter(article=>!liked(article)),ordered=[];
 while(selected.length||others.length){for(let i=0;i<2&&selected.length;i++)ordered.push(selected.shift());if(others.length)ordered.push(others.shift())}
 return ordered;
}
let expanded = null;
let creator = "Tout";
let destination = "Tout";
function persist(){localStorage.setItem("daily-saved",JSON.stringify(saved));localStorage.setItem("daily-saved-articles",JSON.stringify(savedArticles));$("#savedCount").textContent=saved.length}
function toast(msg){const el=$("#toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),1800)}
function escapeHTML(value=""){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function currentArticles(){return [...liveTechArticles,...liveFoodVideos,...liveParisArticles,...liveTravelArticles,...liveDiscoverArticles,...demoArticles.filter(article=>(article.category!=="Paris"||!liveParisArticles.length)&&(article.category!=="Food"||!liveFoodVideos.length)&&(article.category!=="Voyage"||!liveTravelArticles.length)&&!liveDiscoverArticles.some(live=>live.category===article.category))]}
function allArticles(){const current=currentArticles();const ids=new Set(current.map(a=>a.id));return [...current,...savedArticles.filter(a=>saved.includes(a.id)&&!ids.has(a.id))]}
const publicationDayFormat=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"});
function publicationTime(a){const t=Date.parse(a.date);return Number.isFinite(t)?t:0}
function publicationDay(t){return t?publicationDayFormat.formatToParts(t).filter(p=>p.type!=="literal").map(p=>p.value).join("-"):""}
const opened=new Set();
let rankedReads=new Set(opened), previousVisit=0, pendingReturn=null;
try{
 previousVisit=Number(localStorage.getItem("daily-visit-v2"))||0;
 const point=JSON.parse(sessionStorage.getItem("daily-return"));
 if(point&&Date.now()-point.at<1800000)pendingReturn=point;
}catch{}
function articleKey(a){return headlineUrl(a.url)||a.id}
function rememberOpening(a,element){
 recordRead(a);
 const key=articleKey(a);
 opened.delete(key);opened.add(key);
 if(opened.size>800)opened.delete(opened.values().next().value);
 try{
  localStorage.setItem(activityKey+":opened",JSON.stringify([...opened]));
  if(a.url)sessionStorage.setItem("daily-return",JSON.stringify({
   at:Date.now(),key,shelf,top:element.getBoundingClientRect().top,tab,category,creator,destination,query
  }));
 }catch{}
}
function diversify(items,last){
 const queue=items.slice(),ordered=[];
 while(queue.length){
  // Stay close to chronological and preference order.
  const next=queue.slice(0,8).findIndex(a=>(a.source||a.label)!==last);
  const [a]=queue.splice(Math.max(0,next),1);
  ordered.push(a);last=a.source||a.label;
 }
 return ordered;
}
function recentFirst(articles,personal,headlines){
 let sorted=[...articles].sort((a,b)=>publicationTime(b)-publicationTime(a));
 if(headlines)sorted=uniqueHeadlines(sorted);
 if(!personal)return sorted;
 const days=new Map(),result=[];
 for(const a of sorted){
  const d=publicationDay(publicationTime(a));
  if(!days.has(d))days.set(d,[[],[]]);
  days.get(d)[Number(rankedReads.has(articleKey(a)))].push(a);
 }
 const score=buildScores();
 for(const groups of days.values())for(const group of groups){
  for(const part of orderByInterest(group,score)){
   const last=result.at(-1);
   result.push(...diversify(part,last?.source||last?.label));
  }
 }
 return result;
}
const commonWords=new Set("a au aux avec ce ces cet cette dans de des du en et la le les l d un une pour par qui que qu sur son sa ses se il elle est sont vous nous voici comment pourquoi".split(" "));
function signature(title){
 const words=title.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").match(/\d+(?:[.,]\d+)*|[\p{L}\d]+/gu)||[];
 const terms=new Set(words.filter(w=>!commonWords.has(w)));
 return {text:words.join(" "),terms,numbers:words.filter(w=>/\d/.test(w)).sort().join("|")};
}
function sameStory(a,b){
 if(a.text===b.text&&a.text.length>=16)return true;
 if(a.numbers!==b.numbers||Math.min(a.terms.size,b.terms.size)<5)return false;
 let count=0;
 for(const word of a.terms)if(b.terms.has(word))count++;
 return count>=5&&2*count/(a.terms.size+b.terms.size)>=0.8;
}
function uniqueHeadlines(articles){
 const ids=new Set(),links=new Set(),recent=[];
 return articles.filter(a=>{
  const link=headlineUrl(a.url);
  if(ids.has(a.id)||(link&&links.has(link)))return false;
  ids.add(a.id);if(link)links.add(link);
  const time=publicationTime(a);
  if(!time||!a.title)return true;
  const sig=signature(a.title);
  while(recent.length&&recent[0].time-time>86400000)recent.shift();
  if(recent.some(old=>sameStory(old.sig,sig)))return false;
  recent.push({time,sig});return true;
 });
}
function webLink(value){
 try{const u=new URL(value);return /^https?:$/.test(u.protocol)?u.href:""}catch{return ""}
}
function cleanFeed(items){
 const now=Date.now();
 return items.flatMap(a=>{
  if(typeof a?.id!=="string"||!a.id.trim()||typeof a.title!=="string"||!a.title.trim()||!webLink(a.url))return [];
  const t=publicationTime(a);
  return [{...a,image:webLink(a.image),date:t>0&&t<=now+300000?a.date:""}];
 });
}
// DAILY 2.1 — keep reading activity and folders on this device.
let shelf="all",activity,activityKey;
function loadActivity(owner){
 const nextKey="daily-2.1:"+(owner||"guest");
 if(activityKey===nextKey)return;
 if(activityKey){pendingReturn=null;clearReturn();options.close();selection=null}
 activityKey=nextKey;
 opened.clear();
 for(const key of storedArray(activityKey+":opened"))opened.add(key);
 if(!opened.size){
  const legacy=storedArray("daily-opened-v2");
  if(legacy.length)try{
   localStorage.setItem(activityKey+":opened",JSON.stringify(legacy));
   localStorage.removeItem("daily-opened-v2");
   legacy.forEach(key=>opened.add(key));
  }catch{}
 }
 rankedReads=new Set(opened);
 let data;
 try{data=JSON.parse(localStorage.getItem(activityKey))}catch{}
 activity={};
 for(const k of ["reads","folders","less"])activity[k]=Array.isArray(data?.[k])?data[k]:[];
 shelf="all";
}
function activityOwner(){
 if(!authTokens)return null;
 try{return JSON.parse(atob(authTokens.access_token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))).sub}catch{return null}
}
loadActivity(activityOwner());
function storeActivity(){
 try{localStorage.setItem(activityKey,JSON.stringify(activity));return true}
 catch{toast("Stockage plein. Modifications temporaires.");return false}
}
function recordRead(a){
 activity.reads=[{...articleSnapshot(a),openedAt:Date.now()},...activity.reads.filter(x=>articleKey(x)!==articleKey(a))].slice(0,100);
 storeActivity();
}
function fold(s){
 return String(s).normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/œ/g,"oe").replace(/[^\p{L}\p{N}]+/gu," ").trim();
}
function searchEverywhere(q){
 const words=fold(q).split(" ").filter(Boolean);
 const seen=new Set(),matches=[];
 for(const a of [...allArticles(),...activity.reads]){
  const key=articleKey(a);
  if(seen.has(key))continue;
  const folders=activity.folders.filter(f=>f.ids.includes(a.id)&&saved.includes(a.id)).map(f=>f.name);
  const fields=fold([a.title,a.label,a.category,a.description,a.detail,a.creator,a.destination,a.source,...folders].join(" "));
  if(words.length&&words.every(w=>fields.includes(w))){
   seen.add(key);matches.push(a);
  }
 }
 return recentFirst(matches,false,false);
}
function reduceSimilar(a){
 const key=articleKey(a),exists=activity.less.some(x=>x.key===key);
 activity.less=activity.less.filter(x=>x.key!==key);
 if(!exists)activity.less.unshift({key,source:a.source,category:a.category,terms:[...signature(a.title).terms].filter(w=>w.length>=4)});
 activity.less=activity.less.slice(0,60);
 storeActivity();return !exists;
}
function buildScores(){
 const scores=new Map();
 function add(a,weight){
  const values=[["source",3],["creator",4],["destination",3],["category",1]];
  for(const [field,n] of values)if(a[field]){
   const k=field+":"+a[field];
   scores.set(k,(scores.get(k)||0)+n*weight);
  }
 }
 activity.reads.slice(0,40).forEach((a,i)=>add(a,1-i/50));
 savedArticles.slice(0,60).forEach(a=>add(a,2));
 return a=>{
  const terms=signature(a.title).terms;
  const down=activity.less.some(x=>x.key===articleKey(a)||
   (x.category===a.category&&((x.source&&x.source===a.source)||x.terms.filter(w=>terms.has(w)).length>=2)));
  if(down)return -100;
  return ["category","source","creator","destination"].reduce((sum,f)=>sum+Math.min(f==="category"?4:10,scores.get(f+":"+a[f])||0),0);
 };
}
function orderByInterest(group,score){
 // Limit reordering to small batches to preserve freshness and discovery.
 const normal=[],later=[];
 for(const a of group){
  const rank=score(a);
  if(rank<0)later.push(a);else normal.push({a,rank});
 }
 const result=[];
 for(let i=0;i<normal.length;i+=6){
  const batch=normal.slice(i,i+6).sort((a,b)=>b.rank-a.rank);
  result.push(...personalOrder(batch.map(x=>x.a)));
 }
 return [result,later];
}
function folder(){return activity.folders.find(f=>f.id===shelf)}
function shelfItems(){
 if(shelf==="history")return activity.reads.slice();
 const byId=new Map(allArticles().map(a=>[a.id,a]));
 return (folder()?.ids||saved).filter(id=>saved.includes(id)).map(id=>byId.get(id)).filter(Boolean);
}
function makeFolder(name){
 name=name.trim().slice(0,40);
 if(!name)return;
 const existing=activity.folders.find(f=>f.name.toLowerCase()===name.toLowerCase());
 if(existing)return existing;
 const f={name,id:crypto.randomUUID(),ids:[]};
 activity.folders.push(f);return f;
}
const libraryBar=document.createElement("section");
libraryBar.id="libraryBar";
$("#feedStatus").before(libraryBar);
const options=document.createElement("dialog");
options.className="account-dialog";
options.id="storyOptions";
options.setAttribute("aria-label","Options de lecture");
document.body.append(options);
const appearance=document.createElement("style");
appearance.textContent=`
#libraryBar .chips{flex-wrap:wrap;overflow:visible;margin:0 0 8px}
#libraryBar small,#storyOptions small{display:block;color:var(--muted);line-height:1.55;margin:10px 0 16px}
#libraryBar button,#storyOptions button{overflow-wrap:anywhere;white-space:normal;max-width:100%;min-height:42px}
#libraryBar .text-button{margin-right:16px}
#storyOptions h3{margin:0 0 14px;overflow-wrap:anywhere}
#storyOptions label{display:flex;align-items:center;gap:12px;min-height:42px;overflow-wrap:anywhere}
#storyOptions input[type=checkbox]{accent-color:var(--orange);width:18px;height:18px;flex-shrink:0}
#storyOptions input[type=text]{width:100%;font-size:16px;padding:12px;border:1px solid var(--line);border-radius:12px;color:inherit;background:var(--paper);margin:10px 0}
#storyOptions footer{display:flex;align-items:center;justify-content:space-between;margin-top:12px}
#storyOptions .text-button{display:block;text-align:left}
#storyOptions::backdrop{background:#0007}
.article-content .meta .more-story{font:700 20px/1 system-ui;color:inherit;background:none;border:0;min-width:40px;height:40px;margin:-8px -8px -8px 0}
.article-content .meta .read-time{margin-left:auto;text-align:right}
`;
document.head.append(appearance);
$("#searchInput").placeholder="Rechercher dans tout DAILY";
function showShelf(q){
 libraryBar.hidden=tab!=="saved"||!!q;
 if(libraryBar.hidden)return;
 const chip=(id,label)=>`<button class="chip ${shelf===id?"active":""}" aria-pressed="${shelf===id}" data-shelf="${escapeHTML(id)}">${escapeHTML(label)}</button>`;
 libraryBar.innerHTML=`<div class="chips">${chip("all","Tous")}${chip("history","Historique")}${activity.folders.map(f=>chip(f.id,f.name)).join("")}<button class="chip" data-tool="new">+ Collection</button></div>
 ${folder()?'<button class="text-button" data-tool="delete">Supprimer la collection</button>':""}
 ${shelf==="history"?'<button class="text-button" data-tool="clear">Effacer l’historique</button>':""}
 ${activity.less.length?'<button class="text-button" data-tool="reset">Réinitialiser « Voir moins »</button>':""}
 <small>${shelf==="history"?"Les 100 derniers articles ouverts sur cet appareil, du plus récent au plus ancien.":"Utilise ⋯ sur un article pour le classer. Les collections restent sur cet appareil."}</small>`;
}
let selection=null;
function openOptions(a){
 selection=a;
 const less=a&&activity.less.some(x=>x.key===articleKey(a));
 options.innerHTML=`<form><h3>${a?"Classer dans mes favoris":"Nouvelle collection"}</h3>
 ${a?activity.folders.map((f,i)=>`<label><input type="checkbox" value="${i}" ${saved.includes(a.id)&&f.ids.includes(a.id)?"checked":""}>${escapeHTML(f.name)}</label>`).join(""):""}
 <input type="text" name="nameField" maxlength="40" aria-label="Nom de la collection" placeholder="Ex. Adresses à Paris" ${a?"":"required"}>
 <small>${a?"Classer cet article l’ajoute à tes favoris. ":""}Collections enregistrées sur cet appareil.</small>
 ${a?`<button type="button" class="text-button" data-less>${less?"Annuler « Voir moins »":"Voir moins de contenus similaires"}</button><small>Ces sujets et cette source passeront plus bas dans ton fil personnalisé.</small>`:""}
 <footer><button type="button" class="chip" data-cancel>Annuler</button><button type="submit" class="chip active">${a?"Enregistrer":"Créer"}</button></footer></form>`;
 options.showModal();
}
options.addEventListener("click",e=>{
 if(e.target===options||e.target.closest("[data-cancel]"))options.close();
 else if(e.target.closest("[data-less]")){
  const less=reduceSimilar(selection);options.close();render();
  toast(less?"Préférence enregistrée":"Préférence retirée");
 }
});
options.addEventListener("submit",async e=>{
 e.preventDefault();
 const a=selection,name=e.target.elements.nameField.value.trim();
 const selected=Array.from(options.querySelectorAll("input:checked"),el=>activity.folders[Number(el.value)]);
 if(!a&&!name){e.target.elements.nameField.focus();return}
 const owner=activityKey;
 options.close();
 if(a&&!saved.includes(a.id)&&(!await toggleSave(a.id)||owner!==activityKey))return;
 const created=makeFolder(name);
 if(created)selected.push(created);
 if(a){
  for(const f of activity.folders){
   if(selected.includes(f)){if(!f.ids.includes(a.id))f.ids.unshift(a.id)}
   else f.ids=f.ids.filter(id=>id!==a.id);
  }
 }else shelf=created.id;
 if(storeActivity())toast(a?"Favoris mis à jour":"Collection prête");
 render(true);
});
libraryBar.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;
 if(b.dataset.shelf)shelf=b.dataset.shelf;
 const tool=b.dataset.tool;
 if(tool==="new")return openOptions(null);
 if(tool==="delete"&&confirm("Supprimer cette collection ? Les articles restent dans tes favoris.")){
  activity.folders=activity.folders.filter(f=>f.id!==shelf);shelf="all";
 }
 if(tool==="clear"&&confirm("Effacer les lectures et leur influence sur ton fil sur cet appareil ?")){
  activity.reads=[];opened.clear();rankedReads.clear();localStorage.removeItem(activityKey+":opened");clearReturn();
 }
 if(tool==="reset"&&confirm("Annuler toutes les préférences « Voir moins » ?"))activity.less=[];
 storeActivity();render();
});

let displayed=[];
grid.addEventListener("click",event=>{
 const button=event.target.closest("[data-save],.read-more,.more-story");
 if(!button)return;
 if(button.hasAttribute("data-save"))return toggleSave(button.dataset.save);
 const element=button.closest("article"),a=displayed[Number(element.dataset.index)];
 if(!a)return;
 if(button.classList.contains("more-story"))return openOptions(a);
 rememberOpening(a,element);
 if(!a.url){expanded=expanded===a.id?null:a.id;render()}
});
grid.addEventListener("error",event=>{
 if(event.target.matches("img.article-image")){
  const fallback=document.createElement("div");
  fallback.className="article-image";
  event.target.replaceWith(fallback);
 }
},true);
function clearReturn(){try{sessionStorage.removeItem("daily-return")}catch{}}
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!pendingReturn)clearReturn()});
window.addEventListener("pageshow",e=>{if(e.persisted)clearReturn()});
function restoreReturn(){
 const point=pendingReturn;
 if(!point)return;
 pendingReturn=null;clearReturn();
 if(!displayed.some(a=>articleKey(a)===point.key)&&![...allArticles(),...activity.reads].some(a=>articleKey(a)===point.key))return;
 ({tab,category,creator,destination,query}=point);shelf=point.shelf||"all";
 $("#searchInput").value=query;
 $("#clearSearch").style.display=query?"block":"none";
 render();
 const i=displayed.findIndex(a=>articleKey(a)===point.key);
 const node=grid.children[i];
 if(node)window.scrollBy({top:node.getBoundingClientRect().top-point.top,behavior:"instant"});
}
function publicationAge(a){
 const t=publicationTime(a);if(!t)return "Date inconnue";
 const now=Date.now(),minutes=Math.max(0,Math.floor((now-t)/60000));
 if(publicationDay(t)===publicationDay(now)){if(minutes<1)return "À l’instant";if(minutes<60)return "Il y a "+minutes+" min";return "Il y a "+Math.floor(minutes/60)+" h"}
 const today=new Date(publicationDay(now)+"T12:00:00Z");
 const yesterday=today.getTime()-86400000;
 if(publicationDay(t)===publicationDay(yesterday))return "Hier";
 return new Intl.DateTimeFormat("fr-FR",{day:"numeric",month:"short",year:new Date(t).getFullYear()!==new Date(now).getFullYear()?"numeric":undefined,timeZone:"Europe/Paris"}).format(t);
}
function card(a,index){
 const isSaved=saved.includes(a.id);
 const visual = a.image && webLink(a.image) ? `<img class="article-image" style="display:block;object-fit:cover;height:auto" loading="${index<2?"eager":"lazy"}" decoding="async" alt="" src="${escapeHTML(a.image)}">` : `<div class="visual visual-${escapeHTML(a.visual||"tech")}" role="img" aria-label="Illustration de la rubrique ${escapeHTML(a.category)}"></div>`;
const readAction = webLink(a.url) ? `<a class="text-button read-more" href="${escapeHTML(a.url)}" target="_blank" rel="noopener noreferrer">${a.type==="video"?"Voir la vidéo ↗":a.type==="audio"?"Écouter le podcast ↗":"Lire l'article ↗"}</a>` : `<button class="text-button read-more" data-read="${escapeHTML(a.id)}">${expanded===a.id?"Réduire":"Lire la découverte"} ↗</button>`;
 return `<article class="article-card" data-index="${index}">${visual}<div class="article-content"><div class="meta"><span>${escapeHTML(a.label)}</span><span class="read-time">${escapeHTML(publicationAge(a))}</span><button class="more-story" aria-label="Options pour ${escapeHTML(a.title)}" aria-haspopup="dialog">⋯</button></div><h3>${escapeHTML(a.title)}</h3>${tab==="saved"&&shelf==="history"&&a.openedAt?`<small>Ouvert le ${new Date(a.openedAt).toLocaleString("fr-FR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}</small>`:""}<p>${escapeHTML(a.description)}</p>${expanded===a.id?`<p class="detail">${escapeHTML(a.detail||a.description)}</p>`:""}<div class="card-actions">${readAction}<button class="save-button ${isSaved?"saved":""}" data-save="${escapeHTML(a.id)}">${isSaved?"✓ Enregistré":"♡ Garder"}</button></div></div></article>`;
}
function headlineUrl(value){
 if(!value)return "";
 try{
  const url=new URL(value);
  for(const key of [...url.searchParams.keys()]){
   if(/^(utm_.*|fbclid|gclid|mc_cid|mc_eid)$/i.test(key))url.searchParams.delete(key);
  }
  url.searchParams.sort();
  return url.host.replace(/^www\./,"")+url.pathname.replace(/\/+$/,"")+url.search+(url.hash.startsWith("#/")?url.hash:"");
 }catch{return value}
}
function render(keepPosition=false){
 const anchor=keepPosition&&scrollY>100&&tab==="feed"&&displayed.length?
  Array.from(grid.children).find(node=>node.getBoundingClientRect().bottom>0):null;
 const anchorKey=anchor&&articleKey(displayed[Number(anchor.dataset.index)]);
 const anchorTop=anchor?.getBoundingClientRect().top;
 const q=query.trim();
 showShelf(q);
 let list;
 if(q)list=searchEverywhere(q);
 else if(tab==="saved")list=shelfItems();
 else{
  list=allArticles().filter(a=>(category==="Tout"||a.category===category)&&
    (category!=="Voyage"||destination==="Tout"||a.destination===destination)&&
    (creator==="Tout"||a.creator===creator||a.source===creator||(creator==="François-Régis Gaudry"&&a.source==="France Inter")));
  list=recentFirst(list,category==="Tout",category==="Tout");
 }
 $("#feedTitle").textContent=q?"Résultats":tab==="saved"?(shelf==="history"?"Historique":"Tes favoris"):
  category!=="Tout"?"Explorer les univers":tab==="feed"&&(activity.reads.length||saved.length||Object.values(preferences).some(values=>values.length))?"Pour toi":"À la une";
 $("#emptyState p").textContent=!q&&tab==="saved"?(shelf==="history"?"Les articles que tu ouvriras apparaîtront ici.":"Utilise ⋯ sur un article pour le classer ici."):"Essaie une autre recherche ou explore une rubrique différente.";
 const count=tab==="feed"&&category==="Tout"&&!q&&previousVisit?
  list.filter(a=>publicationTime(a)>previousVisit&&!opened.has(articleKey(a))).length:0;
 const badge=$("#itemCount");
 badge.textContent=count?("+"+count+" "+(count===1?"NOUVEAUTÉ":"NOUVEAUTÉS")):
  list.length+" "+(list.length>1?"DÉCOUVERTES":"DÉCOUVERTE");
 badge.style.color=count?"var(--orange)":"";
 badge.setAttribute("aria-live","polite");
 displayed=list;
 grid.innerHTML=list.map(card).join("");
 if(anchorKey){
  const next=grid.children[list.findIndex(a=>articleKey(a)===anchorKey)];
  if(next)window.scrollBy({top:next.getBoundingClientRect().top-anchorTop,behavior:"instant"});
 }
 empty.classList.toggle("hidden",list.length>0);
 $("#savedCount").textContent=saved.length;
 document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));
 document.querySelectorAll(".bottom-item").forEach(b=>b.classList.toggle("selected",b.dataset.tab===tab));
 document.querySelectorAll(".chip[data-category]").forEach(b=>b.classList.toggle("active",b.dataset.category===category));
 $("#foodCreators").classList.toggle("hidden",category!=="Food"||tab==="saved");
 $("#travelDestinations").classList.toggle("hidden",category!=="Voyage"||tab==="saved");
 document.querySelectorAll("[data-destination]").forEach(b=>b.classList.toggle("active",b.dataset.destination===destination));
document.querySelectorAll("[data-creator]").forEach(b=>b.classList.toggle("active",b.dataset.creator===creator));
}
function articleSnapshot(article){return {id:article.id,category:article.category,label:article.label,title:article.title,description:article.description,time:article.time,type:article.type,visual:article.visual,detail:article.detail,url:article.url,image:article.image,source:article.source,creator:article.creator,destination:article.destination,date:article.date}}
async function toggleSave(id){
 const article=allArticles().find(a=>a.id===id)||activity.reads.find(a=>a.id===id);
 if(!article)return;
 const wasSaved=saved.includes(id),oldSaved=[...saved],oldArticles=[...savedArticles];
 saved=wasSaved?saved.filter(x=>x!==id):[...saved,id];
 savedArticles=wasSaved?savedArticles.filter(a=>a.id!==id):[...savedArticles.filter(a=>a.id!==id),articleSnapshot(article)];
 persist();render(true);
 if(accountUser){
  const result=wasSaved?await favoritesRequest("DELETE","?user_id=eq."+encodeURIComponent(accountUser.id)+"&article_id=eq."+encodeURIComponent(id)):await favoritesRequest("POST","",[{user_id:accountUser.id,article_id:id,article_data:articleSnapshot(article)}]);
  if(result.error){saved=oldSaved;savedArticles=oldArticles;persist();render(true);toast("Synchronisation impossible. Réessaie.");return}
 }
 if(wasSaved){
  for(const f of activity.folders)f.ids=f.ids.filter(x=>x!==id);
  storeActivity();
 }
 toast(wasSaved?"Retiré des favoris":"Ajouté à tes favoris");return true;
}
function feedRequestUrl(path,refreshStamp){if(!refreshStamp)return path;const url=new URL(path,location.origin);url.searchParams.set("refresh",String(refreshStamp));return url.pathname+url.search;}
let lastSuccessfulRefresh=0;
try{lastSuccessfulRefresh=Number(localStorage.getItem("daily-last-successful-refresh"))||0}catch{}
let refreshInProgress=false,manualBatch=false,firstPaint=false;
function refreshStatus(message){
 const status=$("#feedStatus");if(!status)return;
 const time=lastSuccessfulRefresh?new Intl.DateTimeFormat("fr-FR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Paris"}).format(lastSuccessfulRefresh):"pas encore confirmée";
 status.textContent=message+" · Dernière actualisation complète : "+time;
 status.classList.remove("hidden");
 status.setAttribute("role","status");
}
async function loadFeed(path,label,previous,assign,refreshStamp){
 try{
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),15000);
  let data;
  try{
   const response=await fetch(feedRequestUrl(path,refreshStamp),{cache:"no-store",signal:controller.signal});
   if(!response.ok)throw Error("HTTP "+response.status);
   data=await response.json();
  }finally{clearTimeout(timeout)}
  if(!Array.isArray(data.articles))throw Error("Flux invalide");
  const sources=Array.isArray(data.sources)?data.sources:[];
  const failed=sources.filter(s=>s.error);
  const warnings=failed.map(s=>s.source||label);
  if(!sources.length)warnings.push(label+" (sources non confirmées)");
  const fresh=cleanFeed(data.articles);
  if(!fresh.length||sources.length&&failed.length===sources.length)return [...warnings,label+" (flux indisponible)"];
  if(fresh.length!==data.articles.length||fresh.some(a=>!a.date))warnings.push(label+" (données incomplètes)");
  const ids=new Set(fresh.map(a=>a.id));
  const offline=new Set(failed.map(s=>s.source));
  assign([...fresh,...previous.filter(a=>offline.has(a.source)&&!ids.has(a.id))]);
  if(!manualBatch&&!pendingReturn&&!firstPaint){
   firstPaint=true;
   render();
  }
  return warnings;
 }catch(error){console.warn("Flux "+label,error);return [label]}
}
function loadTechFeed(stamp=null){return loadFeed("/api/feed?v=tech-20261203","Tech & IA",liveTechArticles,a=>liveTechArticles=a,stamp)}
function loadFoodVideos(stamp=null){return loadFeed("/api/food","Food",liveFoodVideos,a=>liveFoodVideos=a,stamp)}
function loadParisFeed(stamp=null){return loadFeed("/api/paris?v=bonbon-20261203","Paris",liveParisArticles,a=>liveParisArticles=a,stamp)}
function loadTravelFeed(stamp=null){return loadFeed("/api/travel?v=voyage-20261203-uk","Voyage",liveTravelArticles,a=>liveTravelArticles=a,stamp)}
function loadDiscoverFeed(stamp=null){return loadFeed("/api/discover?v=discover-20261203","Design, Business, Culture",liveDiscoverArticles,a=>liveDiscoverArticles=a,stamp)}
async function refreshFeeds(manual=false){
 if(refreshInProgress)return false;
 refreshInProgress=true;
 manualBatch=manual;
 const started=Date.now();
 if(manual){pendingReturn=null;clearReturn()}
 const button=$("#refreshBtn");if(button)button.disabled=true;
 refreshStatus("Actualisation en cours…");
 try{
 const stamp=manual?Date.now():null;
 const warnings=[...new Set((await Promise.all([loadTechFeed(stamp),loadFoodVideos(stamp),loadParisFeed(stamp),loadTravelFeed(stamp),loadDiscoverFeed(stamp)])).flat())];
 if(manual){
  try{previousVisit=Number(localStorage.getItem("daily-visit-v2"))||previousVisit}catch{}
 }
 rankedReads=new Set(opened);
 render(!manual);
 restoreReturn();
 if(!warnings.length){
  try{localStorage.setItem("daily-visit-v2",String(started))}catch{}
 }
 if(!warnings.length&&manual){lastSuccessfulRefresh=Date.now();try{localStorage.setItem("daily-last-successful-refresh",String(lastSuccessfulRefresh))}catch{}}
 refreshStatus(warnings.length?"Actualisation partielle : "+warnings.join(", "):manual?"Actualisation réussie":"Flux chargés");
 if(manual)toast(warnings.length?"Certaines sources sont indisponibles":"Actualités actualisées !");
 return !warnings.length;
 }catch(error){refreshStatus("Actualisation impossible");if(manual)toast("Actualisation impossible");return false}
 finally{refreshInProgress=false;if(button)button.disabled=false}
}
document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>{
 tab=b.dataset.tab;shelf="all";clearSearchTerm();
 category="Tout";creator="Tout";destination="Tout";
 render();
 if(b.classList.contains("bottom-item")&&tab==="explore"){
  const search=$("#searchInput");
  search.focus({preventScroll:true});
  search.scrollIntoView({behavior:"smooth",block:"center"});
 }else if(b.classList.contains("bottom-item")&&tab==="saved"){
  $(".feed-section").scrollIntoView({behavior:"smooth",block:"start"});
 }else{
  window.scrollTo({top:0,behavior:"smooth"});
 }
}));

document.querySelectorAll("[data-category]").forEach(b=>b.addEventListener("click",()=>{clearSearchTerm();category=b.dataset.category;creator="Tout";destination="Tout";tab="explore";render()}));
document.querySelectorAll("[data-creator]").forEach(b=>b.addEventListener("click",()=>{clearSearchTerm();creator=b.dataset.creator;render()}));
document.querySelectorAll("[data-destination]").forEach(b=>b.addEventListener("click",()=>{clearSearchTerm();destination=b.dataset.destination;render()}));
function clearSearchTerm(){query="";$("#searchInput").value="";$("#clearSearch").style.display="none"}
$("#searchInput").addEventListener("input",e=>{query=e.target.value;$("#clearSearch").style.display=query?"block":"none";render()});
$("#clearSearch").addEventListener("click",()=>{$("#searchInput").value="";query="";$("#clearSearch").style.display="none";render()});
$("#resetFilters").addEventListener("click",()=>{category="Tout";creator="Tout";destination="Tout";query="";tab="feed";$("#searchInput").value="";$("#clearSearch").style.display="none";render()});
function accountMessage(message){$("#accountMessage").textContent=message}
function preferencesMessage(message){$("#preferencesMessage").textContent=message}
async function writePreferences(snapshot){
 const token=await accessToken();
 if(!token)return {error:new Error("Session expirée")};
 return cloudRequest("/auth/v1/user",{method:"PUT",token,body:{data:{daily_preferences:snapshot}}});
}
async function syncPreferences(user){
 const remote=user.user_metadata?.daily_preferences,owner=localStorage.getItem("daily-preferences-owner");
 const pending=localStorage.getItem("daily-preferences-pending")==="true";
 if((!remote||pending)&&(!owner||owner===user.id)&&Object.values(preferences).some(values=>values.length)){
  const result=await writePreferences(preferences);
  if(result.error){preferencesMessage("Réglages conservés sur cet appareil. Synchronisation en attente.");return}
  accountUser=result.data;
  localStorage.removeItem("daily-preferences-pending");
 }else if(remote){preferences=cleanPreferences(remote)}
 else if(owner&&owner!==user.id){preferences=cleanPreferences({})}
 localStorage.setItem("daily-preferences-owner",user.id);
 persistPreferences();showPreferences();render(true);
 preferencesMessage("Tes préférences sont synchronisées.");
}
function queuePreferencesSave(){
 clearTimeout(preferenceSaveTimer);
 preferenceSaveTimer=setTimeout(()=>{
  const snapshot=cleanPreferences(preferences);
  preferenceSaveQueue=preferenceSaveQueue.then(async()=>{
   if(!accountUser)return;
   const result=await writePreferences(snapshot);
   if(result.error){preferencesMessage("Réglages conservés sur cet appareil. Synchronisation en attente.");return}
   accountUser=result.data;
   localStorage.removeItem("daily-preferences-pending");
   preferencesMessage("Tes préférences sont synchronisées.");
  });
 },350);
}
document.querySelectorAll("[data-pref-kind]").forEach(input=>input.addEventListener("change",()=>{
 const values=new Set(preferences[input.dataset.prefKind]);
 if(input.checked)values.add(input.value);else values.delete(input.value);
 preferences[input.dataset.prefKind]=[...values];
 persistPreferences();render();
 preferencesMessage(accountUser?"Synchronisation…":"Réglages enregistrés sur cet appareil.");
 if(accountUser){localStorage.setItem("daily-preferences-pending","true");queuePreferencesSave()}
}));
function showAccount(){
 $("#accountForm").classList.toggle("hidden",!!accountUser);
 $("#signedInPanel").classList.toggle("hidden",!accountUser);
 $("#accountIdentity").textContent=accountUser?.email||"";
 $("#profileBtn").classList.toggle("account-active",!!accountUser);
 showPreferences();
}
async function syncFavorites(user){
 const result=await favoritesRequest("GET","?select=article_id,article_data&user_id=eq."+encodeURIComponent(user.id));
 if(result.error){accountMessage("Impossible de charger les favoris. Réessaie.");return}
 const remote=result.data||[],remoteIds=new Set(remote.map(row=>row.article_id));
 const owner=localStorage.getItem("daily-favorites-owner");
 const toImport=owner&&owner!==user.id?[]:saved.filter(id=>!remoteIds.has(id)).map(id=>{
  const article=allArticles().find(a=>a.id===id);
  return article?{user_id:user.id,article_id:id,article_data:articleSnapshot(article)}:null;
 }).filter(Boolean);
 if(toImport.length){
  const imported=await favoritesRequest("POST","",toImport);
  if(imported.error){accountMessage("Tes anciens favoris n’ont pas pu être importés.");return}
 }
 const combined=[...remote,...toImport.map(row=>({article_id:row.article_id,article_data:row.article_data}))];
 const unresolved=owner&&owner!==user.id?[]:saved.filter(id=>!combined.some(row=>row.article_id===id));
 saved=[...new Set([...combined.map(row=>row.article_id),...unresolved])];
 savedArticles=combined.map(row=>row.article_data).filter(a=>a&&typeof a.id==="string"&&typeof a.title==="string");
 localStorage.setItem("daily-favorites-owner",user.id);
 persist();render(true);
 accountMessage("Tes favoris sont synchronisés.");
}
async function refreshAccount(){
 const {data,error}=await accountUserFromServer();
 if(error){accountMessage("Connexion momentanément indisponible.");return}
 if(data?.user?.id===accountUser?.id){if(!authTokens&&activityKey!=="daily-2.1:guest"){loadActivity(null);render()}return}
 const previousUser=accountUser;
 accountUser=data?.user||null;
 loadActivity(accountUser?.id);
 if(previousUser&&!accountUser){saved=[];savedArticles=[];preferences=cleanPreferences({});localStorage.removeItem("daily-preferences");localStorage.removeItem("daily-preferences-owner");localStorage.removeItem("daily-preferences-pending");persist();render()}
 showAccount();
 if(accountUser){await syncPreferences(accountUser);await syncFavorites(accountUser)}
}
$("#profileBtn").addEventListener("click",()=>{$("#accountDialog").showModal();showAccount()});
$("#closeAccount").addEventListener("click",()=>$("#accountDialog").close());
$("#accountDialog").addEventListener("click",event=>{if(event.target===$("#accountDialog"))$("#accountDialog").close()});
async function submitAccount(mode){
 const email=$("#accountEmail").value.trim(),password=$("#accountPassword").value;
 if(!$("#accountForm").reportValidity())return;
 accountMessage("Connexion en cours…");
 $("#signInBtn").disabled=$("#signUpBtn").disabled=true;
 try{
  const result=mode==="signup"?await cloudRequest("/auth/v1/signup?redirect_to="+encodeURIComponent(location.origin+"/"),{method:"POST",body:{email,password}}):await cloudRequest("/auth/v1/token?grant_type=password",{method:"POST",body:{email,password}});
  if(result.error)throw result.error;
  if(!result.data.access_token){accountMessage("Compte créé. Confirme ton adresse grâce à l’e-mail reçu, puis connecte-toi ici.");return}
  saveTokens(result.data);
  await refreshAccount();
 }catch(error){accountMessage(error.message||"Connexion impossible. Réessaie.")}
 finally{$("#signInBtn").disabled=$("#signUpBtn").disabled=false}
}
$("#accountForm").addEventListener("submit",event=>{event.preventDefault();submitAccount("signin")});
$("#signUpBtn").addEventListener("click",()=>submitAccount("signup"));
$("#signOutBtn").addEventListener("click",async()=>{
 const token=await accessToken();
 const {error}=token?await cloudRequest("/auth/v1/logout",{method:"POST",token}):{error:null};
 if(error){accountMessage("Déconnexion impossible. Réessaie.");return}
 saveTokens(null);
 accountUser=null;loadActivity(null);saved=[];savedArticles=[];preferences=cleanPreferences({});localStorage.removeItem("daily-preferences");localStorage.removeItem("daily-preferences-owner");localStorage.removeItem("daily-preferences-pending");persist();render(true);showAccount();accountMessage("Tu es déconnecté.");
});
refreshAccount();
$("#refreshBtn")?.addEventListener("click",async()=>{if(refreshInProgress)return;await refreshFeeds(true);if(accountUser)await syncFavorites(accountUser)});
function updateDateTime(){
 const now=new Date();
 $("#todayLabel").textContent=new Intl.DateTimeFormat("fr-FR",{weekday:"long",day:"numeric",month:"long"}).format(now).toLocaleUpperCase("fr-FR");
 $("#digitalClock").textContent=new Intl.DateTimeFormat("fr-FR",{hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).format(now);
 $("#digitalClock").dateTime=now.toISOString();
}
updateDateTime();setInterval(updateDateTime,1000);
persist();render(true);
refreshFeeds().then(()=>{if(accountUser)syncFavorites(accountUser)});
if("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").catch(()=>{});

