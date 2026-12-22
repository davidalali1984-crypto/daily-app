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
function currentArticles(){return [...liveTechArticles,...liveFoodVideos,...liveParisArticles,...liveTravelArticles,...liveDiscoverArticles,...demoArticles.filter(article=>(article.category!=="Paris"||!liveParisArticles.length)&&(article.category!=="Voyage"||!liveTravelArticles.length)&&!liveDiscoverArticles.some(live=>live.category===article.category))]}
function allArticles(){const current=currentArticles();const ids=new Set(current.map(a=>a.id));return [...current,...savedArticles.filter(a=>saved.includes(a.id)&&!ids.has(a.id))]}
function mixCategories(articles){
 const categories=["Food","Paris","Tech & IA","Design","Business","Voyage","Culture"];
 const groups=categories.map(name=>articles.filter(article=>article.category===name).sort((a,b)=>(Date.parse(b.date)||0)-(Date.parse(a.date)||0)));
 const positions=groups.map(()=>0), mixed=[];
 while(groups.some((group,index)=>positions[index]<group.length)){
  groups.forEach((group,index)=>{if(positions[index]<group.length)mixed.push(group[positions[index]++])});
 }
 return [...mixed,...articles.filter(article=>!categories.includes(article.category))];
}
const publicationDayFormat=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"});
function publicationTime(a){const t=Date.parse(a.date);return Number.isFinite(t)?t:0}
function publicationDay(t){return t?publicationDayFormat.formatToParts(t).filter(p=>p.type!=="literal").map(p=>p.value).join("-"):""}
function recentFirst(articles,personal,headlines){
 let sorted=[...articles].sort((a,b)=>publicationTime(b)-publicationTime(a));
 if(headlines)sorted=uniqueHeadlines(sorted);
 if(!personal)return sorted;
 const days=new Map();
 for(const a of sorted){const d=publicationDay(publicationTime(a));if(!days.has(d))days.set(d,[]);days.get(d).push(a)}
 return [...days.values()].flatMap(group=>personalOrder(group));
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
function card(a){
 const isSaved=saved.includes(a.id);
 const visual = a.image ? `<div class="article-image" style="background-image:url('${escapeHTML(a.image)}')" role="img" aria-label="Illustration de l'article"></div>` : `<div class="visual visual-${escapeHTML(a.visual||"tech")}" role="img" aria-label="Illustration de la rubrique ${escapeHTML(a.category)}"></div>`;
const readAction = a.url ? `<a class="text-button read-more" href="${escapeHTML(a.url)}" target="_blank" rel="noopener noreferrer">${a.type==="video"?"Voir la vidéo ↗":a.type==="audio"?"Écouter le podcast ↗":"Lire l'article ↗"}</a>` : `<button class="text-button read-more" data-read="${escapeHTML(a.id)}">${expanded===a.id?"Réduire":"Lire la découverte"} ↗</button>`;
 return `<article class="article-card">${visual}<div class="article-content"><div class="meta"><span>${escapeHTML(a.label)}</span><span class="read-time">${escapeHTML(publicationAge(a))}</span></div><h3>${escapeHTML(a.title)}</h3><p>${escapeHTML(a.description)}</p>${expanded===a.id?`<p class="detail">${escapeHTML(a.detail||a.description)}</p>`:""}<div class="card-actions">${readAction}<button class="save-button ${isSaved?"saved":""}" data-save="${escapeHTML(a.id)}">${isSaved?"✓ Enregistré":"♡ Garder"}</button></div></div></article>`;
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
function uniqueHeadlines(articles){
 const ids=new Set(), links=new Set(), titles=new Map(), leads=new Map();
 // Input is newest first. Keep other editions available in the source categories.
 return articles.filter(a=>{
  const link=headlineUrl(a.url);
  if((a.id&&ids.has(a.id))||(link&&links.has(link)))return false;
  if(a.id)ids.add(a.id);
  if(link)links.add(link);
  const time=publicationTime(a);
  if(!time||!a.title)return true;
  const words=s=>(s.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").match(/\d+(?:[.,]\d+)*|[\p{L}\d]+/gu)||[]);
  const title=words(a.title).join(" ");
  const lead=words(a.title.split(/\s*:\s+/,1)[0]).filter(w=>!["le","la","les","un","une","du","de","des","et","sont"].includes(w));
  const key=lead.join(" ");
  const prior=leads.get(key);
  if(title.length>=20&&titles.get(title)-time<=86400000)return false;
  if(lead.length>=5&&prior&&prior.source!==a.source&&prior.time-time<=43200000)return false;
  titles.set(title,time);
  leads.set(key,{time,source:a.source});
  return true;
 });
}
function render(){
 const q=query.toLocaleLowerCase("fr"), articles=allArticles();
let list=articles.filter(a=>(category==="Tout"||a.category===category)&&(category!=="Voyage"||destination==="Tout"||a.destination===destination)&&(creator==="Tout"||(creator==="François-Régis Gaudry"?(a.creator===creator||a.source==="France Inter"):a.source===creator))&&(tab!=="saved"||saved.includes(a.id))&&[a.title,a.description,a.label,a.category,a.source||""].join(" ").toLocaleLowerCase("fr").includes(q));
if(tab!=="saved"){
 const headlines=category==="Tout"&&!q;
 list=recentFirst(list,headlines&&tab==="feed",headlines);
}
 $("#feedTitle").textContent=tab==="saved"?"Tes favoris":tab==="feed"&&Object.values(preferences).some(values=>values.length)?"Pour toi":category==="Tout"?"À la une":"Explorer les univers";
 $("#itemCount").textContent=`${list.length} ${list.length>1?"DÉCOUVERTES":"DÉCOUVERTE"}`;
 grid.innerHTML=list.map(a=>card(a)).join("");
 empty.classList.toggle("hidden",list.length>0);
 $("#savedCount").textContent=saved.length;
 document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));
 document.querySelectorAll(".bottom-item").forEach(b=>b.classList.toggle("selected",b.dataset.tab===tab));
 document.querySelectorAll(".chip[data-category]").forEach(b=>b.classList.toggle("active",b.dataset.category===category));
 $("#foodCreators").classList.toggle("hidden",category!=="Food"||tab==="saved");
 $("#travelDestinations").classList.toggle("hidden",category!=="Voyage"||tab==="saved");
 document.querySelectorAll("[data-destination]").forEach(b=>b.classList.toggle("active",b.dataset.destination===destination));
document.querySelectorAll("[data-creator]").forEach(b=>b.classList.toggle("active",b.dataset.creator===creator));
 document.querySelectorAll("[data-save]").forEach(b=>b.addEventListener("click",()=>toggleSave(b.dataset.save)));
 document.querySelectorAll("[data-read]").forEach(b=>b.addEventListener("click",()=>{expanded=expanded===b.dataset.read?null:b.dataset.read;render()}));
}
function articleSnapshot(article){return {id:article.id,category:article.category,label:article.label,title:article.title,description:article.description,time:article.time,type:article.type,visual:article.visual,detail:article.detail,url:article.url,image:article.image,source:article.source,creator:article.creator,destination:article.destination,date:article.date}}
async function toggleSave(id){
 const article=allArticles().find(a=>a.id===id);
 if(!article)return;
 const wasSaved=saved.includes(id),oldSaved=[...saved],oldArticles=[...savedArticles];
 saved=wasSaved?saved.filter(x=>x!==id):[...saved,id];
 savedArticles=wasSaved?savedArticles.filter(a=>a.id!==id):[...savedArticles.filter(a=>a.id!==id),articleSnapshot(article)];
 persist();render();
 if(accountUser){
  const result=wasSaved?await favoritesRequest("DELETE","?user_id=eq."+encodeURIComponent(accountUser.id)+"&article_id=eq."+encodeURIComponent(id)):await favoritesRequest("POST","",[{user_id:accountUser.id,article_id:id,article_data:articleSnapshot(article)}]);
  if(result.error){saved=oldSaved;savedArticles=oldArticles;persist();render();toast("Synchronisation impossible. Réessaie.");return}
 }
 toast(wasSaved?"Retiré des favoris":"Ajouté à tes favoris");
}
function feedRequestUrl(path,refreshStamp){if(!refreshStamp)return path;const url=new URL(path,location.origin);url.searchParams.set("refresh",String(refreshStamp));return url.pathname+url.search;}
let lastSuccessfulRefresh=0;
try{lastSuccessfulRefresh=Number(localStorage.getItem("daily-last-successful-refresh"))||0}catch{}
let refreshInProgress=false;
function refreshStatus(message){
 const status=$("#feedStatus");if(!status)return;
 const time=lastSuccessfulRefresh?new Intl.DateTimeFormat("fr-FR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Paris"}).format(lastSuccessfulRefresh):"pas encore confirmée";
 status.textContent=message+" · Dernière actualisation complète : "+time;
 status.classList.remove("hidden");
 status.setAttribute("role","status");
}
async function loadFeed(path,label,previous,assign,refreshStamp){
 try{
  const response=await fetch(feedRequestUrl(path,refreshStamp),{cache:"no-store"});
  if(!response.ok)throw Error("HTTP "+response.status);
  const data=await response.json();
  if(!Array.isArray(data.articles))throw Error("Flux invalide");
  const sources=Array.isArray(data.sources)?data.sources:[];
  const failed=sources.filter(s=>s.error);
  const warnings=failed.map(s=>s.source||label);
  if(!sources.length)warnings.push(label+" (sources non confirmées)");
  const allFailed=sources.length>0&&failed.length===sources.length;
  if(!allFailed){
   const fresh=data.articles;
   const ids=new Set(fresh.map(a=>a.id));
   assign(warnings.length?[...fresh,...previous.filter(a=>!ids.has(a.id))]:fresh);
  }
  render();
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
 const button=$("#refreshBtn");button.disabled=true;
 refreshStatus("Actualisation en cours…");
 try{
 const stamp=manual?Date.now():null;
 const warnings=[...new Set((await Promise.all([loadTechFeed(stamp),loadFoodVideos(stamp),loadParisFeed(stamp),loadTravelFeed(stamp),loadDiscoverFeed(stamp)])).flat())];
 if(!warnings.length&&manual){lastSuccessfulRefresh=Date.now();try{localStorage.setItem("daily-last-successful-refresh",String(lastSuccessfulRefresh))}catch{}}
 refreshStatus(warnings.length?"Actualisation partielle : "+warnings.join(", "):manual?"Actualisation réussie":"Flux chargés");
 if(manual)toast(warnings.length?"Certaines sources sont indisponibles":"Actualités actualisées !");
 return !warnings.length;
 }catch(error){refreshStatus("Actualisation impossible");if(manual)toast("Actualisation impossible");return false}
 finally{refreshInProgress=false;button.disabled=false}
}
document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>{
 tab=b.dataset.tab;
 if(tab==="saved"){category="Tout";creator="Tout";destination="Tout";query="";$("#searchInput").value="";$("#clearSearch").style.display="none"}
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

document.querySelectorAll("[data-category]").forEach(b=>b.addEventListener("click",()=>{category=b.dataset.category;creator="Tout";destination="Tout";tab="explore";render()}));
document.querySelectorAll("[data-creator]").forEach(b=>b.addEventListener("click",()=>{creator=b.dataset.creator;render()}));
document.querySelectorAll("[data-destination]").forEach(b=>b.addEventListener("click",()=>{destination=b.dataset.destination;render()}));
$("#searchInput").addEventListener("input",e=>{query=e.target.value;$("#clearSearch").style.display=query?"block":"none";render()});
$("#clearSearch").addEventListener("click",()=>{$("#searchInput").value="";query="";$("#clearSearch").style.display="none";render()});
$("#resetFilters").addEventListener("click",()=>{category="Tout";destination="Tout";query="";tab="feed";$("#searchInput").value="";$("#clearSearch").style.display="none";render()});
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
 persistPreferences();showPreferences();render();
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
 persist();render();
 accountMessage("Tes favoris sont synchronisés.");
}
async function refreshAccount(){
 const {data,error}=await accountUserFromServer();
 if(error){accountMessage("Connexion momentanément indisponible.");return}
 if(data?.user?.id===accountUser?.id)return;
 const previousUser=accountUser;
 accountUser=data?.user||null;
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
 accountUser=null;saved=[];savedArticles=[];preferences=cleanPreferences({});localStorage.removeItem("daily-preferences");localStorage.removeItem("daily-preferences-owner");localStorage.removeItem("daily-preferences-pending");persist();render();showAccount();accountMessage("Tu es déconnecté.");
});
refreshAccount();
$("#refreshBtn").addEventListener("click",async()=>{if(refreshInProgress)return;await refreshFeeds(true);if(accountUser)await syncFavorites(accountUser)});
function updateDateTime(){
 const now=new Date();
 $("#todayLabel").textContent=new Intl.DateTimeFormat("fr-FR",{weekday:"long",day:"numeric",month:"long"}).format(now).toLocaleUpperCase("fr-FR");
 $("#digitalClock").textContent=new Intl.DateTimeFormat("fr-FR",{hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).format(now);
 $("#digitalClock").dateTime=now.toISOString();
}
updateDateTime();setInterval(updateDateTime,1000);
persist();render();
refreshFeeds().then(()=>{if(accountUser)syncFavorites(accountUser)});
if("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").catch(()=>{});
