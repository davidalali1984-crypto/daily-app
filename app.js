const articles = [
 {id:"food",category:"Food",label:"FOOD CULTURE",title:"La nouvelle cuisine bistrotière",description:"Des assiettes généreuses, des produits de saison et une nouvelle génération de chefs.",time:"6 MIN",type:"feature",visual:"food",detail:"Une cuisine de saison, des sauces travaillées, des produits bien sourcés et des cartes qui changent au fil du marché. Cette fiche est un exemple éditorial : elle sera remplacée par des articles réels une fois les flux connectés."},
 {id:"paris",category:"Paris",label:"PARIS GUIDE",title:"Les adresses parisiennes à découvrir",description:"Coffee shops indépendants, tables confidentielles et nouvelles ouvertures.",time:"4 MIN",visual:"paris",detail:"Un carnet d'adresses à construire avec les nouveautés des guides et médias parisiens. Les lieux réels, horaires et coordonnées seront ajoutés après connexion des sources."},
 {id:"tech",category:"Tech",label:"TECH & IA",title:"L'intelligence artificielle change la donne",description:"Les nouveaux outils et usages qui méritent vraiment ton attention.",time:"5 MIN",visual:"tech",detail:"Une sélection consacrée aux usages concrets de l'IA, aux nouveaux produits et aux annonces tech. Les actualités iPhoneAddict et KultureGeek seront intégrées dans la prochaine étape."},
 {id:"design",category:"Design",label:"DESIGN & STYLE",title:"Le retour des intérieurs de caractère",description:"Architecture, matières brutes et nouvelles signatures créatives.",time:"7 MIN",visual:"design",detail:"Matières naturelles, mobilier sculptural, lumière et espaces singuliers : une veille d'inspiration à alimenter avec des publications spécialisées."},
 {id:"business",category:"Business",label:"BUSINESS & RETAIL",title:"Les nouveaux concepts du commerce",description:"Quand expérience client, merchandising et identité de marque se rencontrent.",time:"5 MIN",visual:"business",detail:"Concept stores, nouvelles expériences de vente, services et innovations opérationnelles : une rubrique tournée vers les idées applicables en boutique."},
 {id:"travel",category:"Voyage",label:"TRAVEL NOTES",title:"L'Asie autrement",description:"Hôtels de charme, adresses locales et destinations inspirantes.",time:"8 MIN",visual:"travel",detail:"Des lieux singuliers, des hôtels indépendants et des expériences locales. Les recommandations seront accompagnées de liens vers leurs sources."},
 {id:"culture",category:"Culture",label:"CULTURE CLUB",title:"Les films à garder dans son radar",description:"Cinéma, musique et nouvelles pépites culturelles.",time:"4 MIN",visual:"culture",detail:"Une sélection de films, albums, expositions et documentaires pour nourrir la curiosité, sans se limiter aux sorties les plus médiatisées."}
];
const $ = s => document.querySelector(s);
const grid = $("#articleGrid"), featured = $("#featured"), empty = $("#emptyState");
let category = "Tout", tab = "feed", query = "";
let saved = JSON.parse(localStorage.getItem("daily-saved") || "[]");
let expanded = null;
function persist(){localStorage.setItem("daily-saved",JSON.stringify(saved));$("#savedCount").textContent=saved.length}
function toast(msg){const el=$("#toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),1800)}
function card(a,large=false){
 const isSaved=saved.includes(a.id);
 return `<article class="${large?"feature-card":"article-card"}">
   <div class="visual visual-${a.visual}" role="img" aria-label="Illustration de la rubrique ${a.category}"></div>
   <div class="${large?"feature-content":"article-content"}">
    <div class="meta"><span>${a.label}</span><span class="read-time">${a.time}</span></div>
    <h3>${a.title}</h3><p>${a.description}</p>
    ${expanded===a.id?`<p class="detail">${a.detail}</p>`:""}
    <div class="card-actions">
      <button class="text-button read-more" data-read="${a.id}">${expanded===a.id?"Réduire":"Lire la découverte"} ↗</button>
      <button class="save-button ${isSaved?"saved":""}" data-save="${a.id}">${isSaved?"✓ Enregistré":"♡ Garder"}</button>
    </div>
   </div></article>`;
}
function render(){
 const q=query.toLocaleLowerCase("fr");
 let list=articles.filter(a=>(category==="Tout"||a.category===category)&&(tab!=="saved"||saved.includes(a.id))&&[a.title,a.description,a.label,a.category].join(" ").toLocaleLowerCase("fr").includes(q));
 $("#feedTitle").textContent=tab==="saved"?"Tes favoris":tab==="explore"?"Explorer les univers":"À la une";
 $("#itemCount").textContent=`${list.length} ${list.length>1?"DÉCOUVERTES":"DÉCOUVERTE"}`;
 featured.innerHTML="";grid.innerHTML="";
 if(list.length){
   const first=list[0];
   if(tab!=="saved"&&category==="Tout"&&!q){featured.innerHTML=card(first,true);list=list.slice(1)}
   grid.innerHTML=list.map(a=>card(a)).join("");
 }
 empty.classList.toggle("hidden",list.length>0||featured.innerHTML!=="");
 $("#savedCount").textContent=saved.length;
 document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));
 document.querySelectorAll(".bottom-item").forEach(b=>b.classList.toggle("selected",b.dataset.tab===tab));
 document.querySelectorAll(".chip").forEach(b=>b.classList.toggle("active",b.dataset.category===category));
 document.querySelectorAll("[data-save]").forEach(b=>b.addEventListener("click",()=>toggleSave(b.dataset.save)));
 document.querySelectorAll("[data-read]").forEach(b=>b.addEventListener("click",()=>{expanded=expanded===b.dataset.read?null:b.dataset.read;render()}));
}
function toggleSave(id){saved=saved.includes(id)?saved.filter(x=>x!==id):[...saved,id];persist();render();toast(saved.includes(id)?"Ajouté à tes favoris":"Retiré des favoris")}
document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>{tab=b.dataset.tab;render();window.scrollTo({top:0,behavior:"smooth"})}));
document.querySelectorAll("[data-category]").forEach(b=>b.addEventListener("click",()=>{category=b.dataset.category;tab="explore";render()}));
$("#searchInput").addEventListener("input",e=>{query=e.target.value;$("#clearSearch").style.display=query?"block":"none";render()});
$("#clearSearch").addEventListener("click",()=>{$("#searchInput").value="";query="";$("#clearSearch").style.display="none";render()});
$("#resetFilters").addEventListener("click",()=>{category="Tout";query="";tab="feed";$("#searchInput").value="";$("#clearSearch").style.display="none";render()});
$("#profileBtn").addEventListener("click",()=>toast("Les préférences personnalisées arrivent dans une prochaine version."));
const date=new Intl.DateTimeFormat("fr-FR",{weekday:"long",day:"numeric",month:"long"}).format(new Date());
$("#todayLabel").textContent=date.toLocaleUpperCase("fr-FR")+" · TON ÉDITION";
persist();render();
if("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").catch(()=>{});
