const demoArticles = [
 {id:"food",category:"Food",label:"FOOD CULTURE",title:"La nouvelle cuisine bistrotière",description:"Des assiettes généreuses, des produits de saison et une nouvelle génération de chefs.",time:"6 MIN",type:"feature",visual:"food",detail:"Une cuisine de saison, des sauces travaillées, des produits bien sourcés et des cartes qui changent au fil du marché. Cette fiche est un exemple éditorial."},
 {id:"paris",category:"Paris",label:"PARIS GUIDE",title:"Les adresses parisiennes à découvrir",description:"Coffee shops indépendants, tables confidentielles et nouvelles ouvertures.",time:"4 MIN",visual:"paris",detail:"Un carnet d'adresses à construire avec les nouveautés des guides et médias parisiens."},
 {id:"design",category:"Design",label:"DESIGN & STYLE",title:"Le retour des intérieurs de caractère",description:"Architecture, matières brutes et nouvelles signatures créatives.",time:"7 MIN",visual:"design",detail:"Matières naturelles, mobilier sculptural, lumière et espaces singuliers."},
 {id:"business",category:"Business",label:"BUSINESS & RETAIL",title:"Les nouveaux concepts du commerce",description:"Quand expérience client, merchandising et identité de marque se rencontrent.",time:"5 MIN",visual:"business",detail:"Concept stores, nouvelles expériences de vente, services et innovations opérationnelles."},
 {id:"travel",category:"Voyage",label:"TRAVEL NOTES",title:"L'Asie autrement",description:"Hôtels de charme, adresses locales et destinations inspirantes.",time:"8 MIN",visual:"travel",detail:"Des lieux singuliers, des hôtels indépendants et des expériences locales."},
 {id:"culture",category:"Culture",label:"CULTURE CLUB",title:"Les films à garder dans son radar",description:"Cinéma, musique et nouvelles pépites culturelles.",time:"4 MIN",visual:"culture",detail:"Une sélection de films, albums, expositions et documentaires."}
];
const $ = s => document.querySelector(s);
const grid = $("#articleGrid"), featured = $("#featured"), empty = $("#emptyState");
let liveTechArticles = [], liveFoodVideos = [], liveParisArticles = [], liveTravelArticles = [], liveDiscoverArticles = [], feedState = "loading", feedErrors = [];
let category = "Tout", tab = "feed", query = "";
let saved = JSON.parse(localStorage.getItem("daily-saved") || "[]");
let expanded = null;
let creator = "Tout";
let destination = "Tout";
function persist(){localStorage.setItem("daily-saved",JSON.stringify(saved));$("#savedCount").textContent=saved.length}
function toast(msg){const el=$("#toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),1800)}
function escapeHTML(value=""){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function allArticles(){return [...liveTechArticles,...liveFoodVideos,...liveParisArticles,...liveTravelArticles,...liveDiscoverArticles,...demoArticles.filter(article=>(article.category!=="Paris"||!liveParisArticles.length)&&(article.category!=="Voyage"||!liveTravelArticles.length)&&!liveDiscoverArticles.some(live=>live.category===article.category))]}
function mixCategories(articles){
 const categories=["Food","Paris","Tech & IA","Design","Business","Voyage","Culture"];
 const groups=categories.map(name=>articles.filter(article=>article.category===name).sort((a,b)=>(Date.parse(b.date)||0)-(Date.parse(a.date)||0)));
 const positions=groups.map(()=>0), mixed=[];
 while(groups.some((group,index)=>positions[index]<group.length)){
  groups.forEach((group,index)=>{if(positions[index]<group.length)mixed.push(group[positions[index]++])});
 }
 return [...mixed,...articles.filter(article=>!categories.includes(article.category))];
}
function card(a,large=false){
 const isSaved=saved.includes(a.id);
 const visual = a.image ? `<div class="article-image" style="background-image:url('${escapeHTML(a.image)}')" role="img" aria-label="Illustration de l'article"></div>` : `<div class="visual visual-${escapeHTML(a.visual||"tech")}" role="img" aria-label="Illustration de la rubrique ${escapeHTML(a.category)}"></div>`;
const readAction = a.url ? `<a class="text-button read-more" href="${escapeHTML(a.url)}" target="_blank" rel="noopener noreferrer">${a.type==="video"?"Voir la vidéo ↗":a.type==="audio"?"Écouter le podcast ↗":"Lire l'article ↗"}</a>` : `<button class="text-button read-more" data-read="${escapeHTML(a.id)}">${expanded===a.id?"Réduire":"Lire la découverte"} ↗</button>`;
 return `<article class="${large?"feature-card":"article-card"}">${visual}<div class="${large?"feature-content":"article-content"}"><div class="meta"><span>${escapeHTML(a.label)}</span><span class="read-time">${escapeHTML(a.time||"ACTUALITÉ")}</span></div><h3>${escapeHTML(a.title)}</h3><p>${escapeHTML(a.description)}</p>${expanded===a.id?`<p class="detail">${escapeHTML(a.detail||a.description)}</p>`:""}<div class="card-actions">${readAction}<button class="save-button ${isSaved?"saved":""}" data-save="${escapeHTML(a.id)}">${isSaved?"✓ Enregistré":"♡ Garder"}</button></div></div></article>`;
}
function render(){
 const q=query.toLocaleLowerCase("fr"), articles=allArticles();
let list=articles.filter(a=>(category==="Tout"||a.category===category)&&(category!=="Voyage"||destination==="Tout"||a.destination===destination)&&(creator==="Tout"||(creator==="François-Régis Gaudry"?(a.creator===creator||a.source==="France Inter"):a.source===creator))&&(tab!=="saved"||saved.includes(a.id))&&[a.title,a.description,a.label,a.category,a.source||""].join(" ").toLocaleLowerCase("fr").includes(q));
if(category==="Tout"&&tab!=="saved"&&!q)list=mixCategories(list);
if(category==="Food"&&creator==="Tout"&&tab!=="saved"&&!q){
 const featuredCreators=["Whoogy's","François-Régis Gaudry","Mr Nouilles","Philippe Etchebest","LoulouKitchen"];
 const firstByCreator=featuredCreators.map(name=>list.find(article=>article.source===name||article.creator===name)).filter(Boolean);
 const featuredIds=new Set(firstByCreator.map(article=>article.id));
 list=[...firstByCreator,...list.filter(article=>!featuredIds.has(article.id))];
}
if(category==="Voyage"&&destination==="Tout"&&tab!=="saved"&&!q){
 const firstByDestination=["Thaïlande","Japon","États-Unis","Angleterre","Irlande","Écosse"].map(name=>list.find(article=>article.destination===name)).filter(Boolean);
 const featuredIds=new Set(firstByDestination.map(article=>article.id));
 list=[...firstByDestination,...list.filter(article=>!featuredIds.has(article.id))];
}
 $("#feedTitle").textContent=tab==="saved"?"Tes favoris":tab==="explore"?"Explorer les univers":"À la une";
 $("#itemCount").textContent=`${list.length} ${list.length>1?"DÉCOUVERTES":"DÉCOUVERTE"}`;
 featured.innerHTML="";grid.innerHTML="";
 if(list.length){const first=list[0];if(tab!=="saved"&&category==="Tout"&&!q){featured.innerHTML=card(first,true);list=list.slice(1)}grid.innerHTML=list.map(a=>card(a)).join("")}
 empty.classList.toggle("hidden",list.length>0||featured.innerHTML!=="");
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
function toggleSave(id){saved=saved.includes(id)?saved.filter(x=>x!==id):[...saved,id];persist();render();toast(saved.includes(id)?"Ajouté à tes favoris":"Retiré des favoris")}
async function loadTechFeed(){
 try{
  const response=await fetch("/api/feed?v=tech-20261203",{cache:"no-store"});
  if(!response.ok)throw new Error(`Erreur serveur (${response.status})`);
  const data=await response.json();liveTechArticles=data.articles||[];feedErrors=(data.sources||[]).filter(s=>s.error).map(s=>`${s.source}: ${s.error}`);feedState=liveTechArticles.length?"ready":"empty";
 }catch(error){feedState="error";feedErrors=[error.message]}
 const status=$("#feedStatus");
 if(status){status.textContent=feedState==="ready"?`${liveTechArticles.length} articles Tech & IA chargés` : feedState==="loading"?"Chargement des actualités…":"Flux indisponibles pour le moment. Réessaie dans un instant.";status.classList.toggle("hidden",feedState==="ready"||feedState==="loading")}
 render();
}
async function loadFoodVideos(){
  try{
    const response = await fetch("/api/food", {cache:"no-store"});
    if(!response.ok) throw new Error("Flux Food indisponible");
    const data = await response.json();
    liveFoodVideos = data.articles || [];
  }catch(error){
    console.error("Erreur vidéos Food :", error);
  }
  render();
}
async function loadParisFeed(){
  try{
    const response=await fetch("/api/paris?v=bonbon-20261203",{cache:"no-store"});
    if(!response.ok)throw new Error("Flux Paris indisponible");
    const data=await response.json();
    liveParisArticles=data.articles||[];
  }catch(error){
    console.error("Erreur articles Paris :",error);
  }
  render();
}
async function loadTravelFeed(){
  try{
    const response=await fetch("/api/travel?v=voyage-20261203-uk",{cache:"no-store"});
    if(!response.ok)throw new Error("Flux Voyage indisponible");
    const data=await response.json();
    liveTravelArticles=data.articles||[];
  }catch(error){
    console.error("Erreur articles Voyage :",error);
  }
  render();
}
async function loadDiscoverFeed(){
  try{
    const response=await fetch("/api/discover?v=discover-20261203",{cache:"no-store"});
    if(!response.ok)throw new Error("Flux Découvertes indisponible");
    const data=await response.json();
    liveDiscoverArticles=data.articles||[];
  }catch(error){
    console.error("Erreur articles Design, Business et Culture :",error);
  }
  render();
}

document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>{
 tab=b.dataset.tab;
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
$("#profileBtn").addEventListener("click",()=>toast("Les préférences personnalisées arrivent dans une prochaine version."));
$("#refreshBtn").addEventListener("click", async () => {
  const button = $("#refreshBtn");
  button.disabled = true;
  button.textContent = "↻";
  toast("Actualisation des actualités…");

await Promise.all([loadTechFeed(), loadFoodVideos(), loadParisFeed(), loadTravelFeed(), loadDiscoverFeed()]);

  button.disabled = false;
  button.textContent = "↻";
  toast("Actualités actualisées !");
});
const date=new Intl.DateTimeFormat("fr-FR",{weekday:"long",day:"numeric",month:"long"}).format(new Date());
$("#todayLabel").textContent=date.toLocaleUpperCase("fr-FR")+" · TON ÉDITION";
persist();render();loadTechFeed();loadFoodVideos();loadParisFeed();loadTravelFeed();loadDiscoverFeed();
if("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").catch(()=>{});
