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
 categories:["Food","Paris","Tech & IA","Design","Business","Voyage","Culture","Monde","Asie & Thaïlande","Sciences & découvertes","Maison & décoration","Photographie","Mobilité","Environnement","Société & psychologie","Musique","Entrepreneuriat","Savoir-faire","Lecture longue"],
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
 const liked=article=>level31(article.category)==="high"||preferences.creators.some(name=>article.creator===name||article.source===name||(name==="François-Régis Gaudry"&&article.source==="France Inter"))||preferences.destinations.includes(article.destination);
 const selected=articles.filter(liked),others=articles.filter(article=>!liked(article)),ordered=[];
 while(selected.length||others.length){for(let i=0;i<2&&selected.length;i++)ordered.push(selected.shift());if(others.length)ordered.push(others.shift())}
 return ordered;
}

let creator = "Tout";
let destination = "Tout";
function persist(){localStorage.setItem("daily-saved",JSON.stringify(saved));localStorage.setItem("daily-saved-articles",JSON.stringify(savedArticles));$("#savedCount").textContent=saved.length}
function toast(msg){const el=$("#toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),1800)}
function escapeHTML(value=""){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function currentArticles(){return [...liveTechArticles,...liveFoodVideos,...liveParisArticles,...liveTravelArticles,...liveDiscoverArticles,...international,...demoArticles.filter(article=>!international.some(a=>a.category===article.category)&&(article.category!=="Paris"||!liveParisArticles.length)&&(article.category!=="Food"||!liveFoodVideos.length)&&(article.category!=="Voyage"||!liveTravelArticles.length)&&!liveDiscoverArticles.some(live=>live.category===article.category))]}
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
   at:Date.now(),key,shelf,mode,top:element.getBoundingClientRect().top,tab,category,creator,destination,query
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
 const ids=new Set(),links=new Set(),recent=new Map(),titles=new Map();
 return articles.filter(a=>{
  const link=headlineUrl(a.url);
  if(ids.has(a.id)||(link&&links.has(link)))return false;
  ids.add(a.id);if(link)links.add(link);
  const time=publicationTime(a);
  if(!time||!a.title)return true;
  const sig=signature(a.title);
  if(sig.text.length>=16&&titles.get(sig.text)-time<=86400000)return false;
  if(sig.terms.size>=5){
   const candidates=new Set();
   for(const word of sig.terms){
    const hits=recent.get(word);
    if(!hits)continue;
    for(let i=hits.length-1;i>=0&&hits[i].time-time<=86400000;i--)candidates.add(hits[i]);
   }
   for(const old of candidates)if(sameStory(old.sig,sig))return false;
   const hit={time,sig};
   for(const word of sig.terms){
    if(!recent.has(word))recent.set(word,[]);
    recent.get(word).push(hit);
   }
  }
  titles.set(sig.text,time);return true;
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
const regions={"AF":["Afghanistan","Afghanistan"],"ZA":["Afrique du Sud","South Africa"],"AL":["Albanie","Albania"],"DZ":["Algérie","Algeria"],"DE":["Allemagne","Germany"],"AD":["Andorre","Andorra"],"AO":["Angola","Angola"],"AI":["Anguilla","Anguilla"],"AQ":["Antarctique","Antarctica"],"AG":["Antigua-et-Barbuda","Antigua & Barbuda"],"SA":["Arabie saoudite","Saudi Arabia"],"AR":["Argentine","Argentina"],"AM":["Arménie","Armenia"],"AW":["Aruba","Aruba"],"AU":["Australie","Australia"],"AT":["Autriche","Austria"],"AZ":["Azerbaïdjan","Azerbaijan"],"BS":["Bahamas","Bahamas"],"BH":["Bahreïn","Bahrain"],"BD":["Bangladesh","Bangladesh"],"BB":["Barbade","Barbados"],"BE":["Belgique","Belgium"],"BZ":["Belize","Belize"],"BM":["Bermudes","Bermuda"],"BT":["Bhoutan","Bhutan"],"BY":["Biélorussie","Belarus"],"BO":["Bolivie","Bolivia"],"BA":["Bosnie-Herzégovine","Bosnia & Herzegovina"],"BW":["Botswana","Botswana"],"BN":["Brunei","Brunei"],"BR":["Brésil","Brazil"],"BG":["Bulgarie","Bulgaria"],"BF":["Burkina Faso","Burkina Faso"],"BI":["Burundi","Burundi"],"BJ":["Bénin","Benin"],"KH":["Cambodge","Cambodia"],"CM":["Cameroun","Cameroon"],"CA":["Canada","Canada"],"CV":["Cap-Vert","Cape Verde"],"CL":["Chili","Chile"],"CN":["Chine","China"],"CY":["Chypre","Cyprus"],"CO":["Colombie","Colombia"],"KM":["Comores","Comoros"],"CG":["Congo-Brazzaville","Congo - Brazzaville"],"CD":["Congo-Kinshasa","Congo - Kinshasa"],"KP":["Corée du Nord","North Korea"],"KR":["Corée du Sud","South Korea"],"CR":["Costa Rica","Costa Rica"],"HR":["Croatie","Croatia"],"CU":["Cuba","Cuba"],"CW":["Curaçao","Curaçao"],"CI":["Côte d’Ivoire","Côte d’Ivoire"],"DK":["Danemark","Denmark"],"DJ":["Djibouti","Djibouti"],"DM":["Dominique","Dominica"],"EG":["Égypte","Egypt"],"AE":["Émirats arabes unis","United Arab Emirates"],"EC":["Équateur","Ecuador"],"ER":["Érythrée","Eritrea"],"ES":["Espagne","Spain"],"EE":["Estonie","Estonia"],"SZ":["Eswatini","Eswatini"],"VA":["État de la Cité du Vatican","Vatican City"],"US":["États-Unis","United States"],"ET":["Éthiopie","Ethiopia"],"FJ":["Fidji","Fiji"],"FI":["Finlande","Finland"],"FR":["France","France"],"GA":["Gabon","Gabon"],"GM":["Gambie","Gambia"],"GH":["Ghana","Ghana"],"GI":["Gibraltar","Gibraltar"],"GD":["Grenade","Grenada"],"GL":["Groenland","Greenland"],"GR":["Grèce","Greece"],"GP":["Guadeloupe","Guadeloupe"],"GU":["Guam","Guam"],"GT":["Guatemala","Guatemala"],"GG":["Guernesey","Guernsey"],"GN":["Guinée","Guinea"],"GQ":["Guinée équatoriale","Equatorial Guinea"],"GW":["Guinée-Bissau","Guinea-Bissau"],"GY":["Guyana","Guyana"],"GF":["Guyane française","French Guiana"],"GE":["Géorgie","Georgia"],"GS":["Géorgie du Sud-et-les Îles Sandwich du Sud","South Georgia & South Sandwich Islands"],"HT":["Haïti","Haiti"],"HN":["Honduras","Honduras"],"HK":["Hong Kong","Hong Kong SAR China"],"HU":["Hongrie","Hungary"],"IN":["Inde","India"],"ID":["Indonésie","Indonesia"],"IQ":["Irak","Iraq"],"IR":["Iran","Iran"],"IE":["Irlande","Ireland"],"IS":["Islande","Iceland"],"IL":["Israël","Israel"],"IT":["Italie","Italy"],"JM":["Jamaïque","Jamaica"],"JP":["Japon","Japan"],"JE":["Jersey","Jersey"],"JO":["Jordanie","Jordan"],"KZ":["Kazakhstan","Kazakhstan"],"KE":["Kenya","Kenya"],"KG":["Kirghizstan","Kyrgyzstan"],"KI":["Kiribati","Kiribati"],"XK":["Kosovo","Kosovo"],"KW":["Koweït","Kuwait"],"RE":["La Réunion","Réunion"],"LA":["Laos","Laos"],"LS":["Lesotho","Lesotho"],"LV":["Lettonie","Latvia"],"LB":["Liban","Lebanon"],"LR":["Liberia","Liberia"],"LY":["Libye","Libya"],"LI":["Liechtenstein","Liechtenstein"],"LT":["Lituanie","Lithuania"],"LU":["Luxembourg","Luxembourg"],"MO":["Macao","Macao SAR China"],"MK":["Macédoine du Nord","North Macedonia"],"MG":["Madagascar","Madagascar"],"MY":["Malaisie","Malaysia"],"MW":["Malawi","Malawi"],"MV":["Maldives","Maldives"],"ML":["Mali","Mali"],"MT":["Malte","Malta"],"MA":["Maroc","Morocco"],"MQ":["Martinique","Martinique"],"MU":["Maurice","Mauritius"],"MR":["Mauritanie","Mauritania"],"YT":["Mayotte","Mayotte"],"MX":["Mexique","Mexico"],"FM":["Micronésie","Micronesia"],"MD":["Moldavie","Moldova"],"MC":["Monaco","Monaco"],"MN":["Mongolie","Mongolia"],"MS":["Montserrat","Montserrat"],"ME":["Monténégro","Montenegro"],"MZ":["Mozambique","Mozambique"],"MM":["Myanmar (Birmanie)","Myanmar (Burma)"],"NA":["Namibie","Namibia"],"NR":["Nauru","Nauru"],"NI":["Nicaragua","Nicaragua"],"NE":["Niger","Niger"],"NG":["Nigeria","Nigeria"],"NU":["Niue","Niue"],"NO":["Norvège","Norway"],"NC":["Nouvelle-Calédonie","New Caledonia"],"NZ":["Nouvelle-Zélande","New Zealand"],"NP":["Népal","Nepal"],"OM":["Oman","Oman"],"UG":["Ouganda","Uganda"],"UZ":["Ouzbékistan","Uzbekistan"],"PK":["Pakistan","Pakistan"],"PW":["Palaos","Palau"],"PS":["Palestine","Palestinian Territories"],"PA":["Panama","Panama"],"PG":["Papouasie-Nouvelle-Guinée","Papua New Guinea"],"PY":["Paraguay","Paraguay"],"NL":["Pays-Bas","Netherlands"],"BQ":["Pays-Bas caribéens","Caribbean Netherlands"],"PH":["Philippines","Philippines"],"PL":["Pologne","Poland"],"PF":["Polynésie française","French Polynesia"],"PR":["Porto Rico","Puerto Rico"],"PT":["Portugal","Portugal"],"PE":["Pérou","Peru"],"QA":["Qatar","Qatar"],"RO":["Roumanie","Romania"],"GB":["Royaume-Uni","United Kingdom"],"RU":["Russie","Russia"],"RW":["Rwanda","Rwanda"],"CF":["République centrafricaine","Central African Republic"],"DO":["République dominicaine","Dominican Republic"],"EH":["Sahara occidental","Western Sahara"],"BL":["Saint-Barthélemy","St. Barthélemy"],"KN":["Saint-Christophe-et-Niévès","St. Kitts & Nevis"],"SM":["Saint-Marin","San Marino"],"MF":["Saint-Martin","St. Martin"],"SX":["Saint-Martin (partie néerlandaise)","Sint Maarten"],"PM":["Saint-Pierre-et-Miquelon","St. Pierre & Miquelon"],"VC":["Saint-Vincent-et-les Grenadines","St. Vincent & Grenadines"],"SH":["Sainte-Hélène","St. Helena"],"LC":["Sainte-Lucie","St. Lucia"],"SV":["Salvador","El Salvador"],"WS":["Samoa","Samoa"],"AS":["Samoa américaines","American Samoa"],"ST":["Sao Tomé-et-Principe","São Tomé & Príncipe"],"RS":["Serbie","Serbia"],"SC":["Seychelles","Seychelles"],"SL":["Sierra Leone","Sierra Leone"],"SG":["Singapour","Singapore"],"SK":["Slovaquie","Slovakia"],"SI":["Slovénie","Slovenia"],"SO":["Somalie","Somalia"],"SD":["Soudan","Sudan"],"SS":["Soudan du Sud","South Sudan"],"LK":["Sri Lanka","Sri Lanka"],"CH":["Suisse","Switzerland"],"SR":["Suriname","Suriname"],"SE":["Suède","Sweden"],"SJ":["Svalbard et Jan Mayen","Svalbard & Jan Mayen"],"SY":["Syrie","Syria"],"SN":["Sénégal","Senegal"],"TJ":["Tadjikistan","Tajikistan"],"TZ":["Tanzanie","Tanzania"],"TW":["Taïwan","Taiwan"],"TD":["Tchad","Chad"],"CZ":["Tchéquie","Czechia"],"TF":["Terres australes françaises","French Southern Territories"],"IO":["Territoire britannique de l’océan Indien","British Indian Ocean Territory"],"TH":["Thaïlande","Thailand"],"TL":["Timor oriental","Timor-Leste"],"TG":["Togo","Togo"],"TK":["Tokelau","Tokelau"],"TO":["Tonga","Tonga"],"TT":["Trinité-et-Tobago","Trinidad & Tobago"],"TN":["Tunisie","Tunisia"],"TM":["Turkménistan","Turkmenistan"],"TR":["Turquie","Türkiye"],"TV":["Tuvalu","Tuvalu"],"UA":["Ukraine","Ukraine"],"UY":["Uruguay","Uruguay"],"VU":["Vanuatu","Vanuatu"],"VE":["Venezuela","Venezuela"],"VN":["Viêt Nam","Vietnam"],"WF":["Wallis-et-Futuna","Wallis & Futuna"],"YE":["Yémen","Yemen"],"ZM":["Zambie","Zambia"],"ZW":["Zimbabwe","Zimbabwe"],"BV":["Île Bouvet","Bouvet Island"],"CX":["Île Christmas","Christmas Island"],"NF":["Île Norfolk","Norfolk Island"],"IM":["Île de Man","Isle of Man"],"KY":["Îles Caïmans","Cayman Islands"],"CC":["Îles Cocos","Cocos (Keeling) Islands"],"CK":["Îles Cook","Cook Islands"],"FO":["Îles Féroé","Faroe Islands"],"HM":["Îles Heard-et-MacDonald","Heard & McDonald Islands"],"FK":["Îles Malouines","Falkland Islands"],"MP":["Îles Mariannes du Nord","Northern Mariana Islands"],"MH":["Îles Marshall","Marshall Islands"],"PN":["Îles Pitcairn","Pitcairn Islands"],"SB":["Îles Salomon","Solomon Islands"],"TC":["Îles Turques-et-Caïques","Turks & Caicos Islands"],"VG":["Îles Vierges britanniques","British Virgin Islands"],"VI":["Îles Vierges des États-Unis","U.S. Virgin Islands"],"UM":["Îles mineures éloignées des États-Unis","U.S. Outlying Islands"],"AX":["Îles Åland","Åland Islands"]};
const placeAliases={
 US:"usa|etats unis d amerique|washington|trump|biden|pentagone|silicon valley|wall street|americain|americaine|americains|americaines|u s a|u s|washington dc|new york|los angeles|san francisco|californie|california|floride|florida|miami|chicago|texas|las vegas|boston|white house|maison blanche",
 GB:"uk|u k|britain|grande bretagne|angleterre|england|london|londres|ecosse|scotland|wales|pays de galles|manchester",
 CA:"toronto|montreal|quebec|vancouver|ottawa",AU:"sydney|melbourne|brisbane|canberra",IN:"new delhi|delhi|mumbai|bombay|bangalore|bengaluru",
 CN:"pekin|beijing|shanghai|shenzhen",JP:"tokyo|osaka|kyoto",TH:"bangkok|chiang mai|phuket|koh samui",ID:"bali|jakarta",KR:"seoul|south korea",KP:"pyongyang|north korea",
 FR:"paris|francais|francaise|francaises|hexagone|ile de france|bretagne|lille|nantes|toulouse|montpellier|strasbourg|rennes|alsace|normandie|corse|lyon|marseille|bordeaux",IT:"rome|milan|naples",DE:"berlin|munich",ES:"madrid|barcelone|barcelona",PT:"lisbonne|lisbon",IE:"dublin",
 UA:"kiev|kyiv|donbass",RU:"moscou|moscow|kremlin",IL:"tel aviv",PS:"gaza|cisjordanie|west bank",IR:"teheran|tehran",LB:"beyrouth|beirut",AE:"dubai|abou dhabi|abu dhabi|uae",TR:"istanbul|ankara",BR:"rio de janeiro|sao paulo",CD:"rdc|kinshasa",CG:"brazzaville"
};
const placeWords=Object.fromEntries(Object.entries(regions).map(([id,names])=>[id,[...new Set([...names,...(placeAliases[id]||"").split("|")].map(fold).filter(Boolean))].map(s=>" "+s+" ")]));
function hiddenPlace(a){
 if(!activity.countries.length)return false;
 const headline=" "+fold([a.title,a.originalTitle,a.destination].filter(Boolean).join(" "))+" ";
 return activity.countries.some(id=>placeWords[id].some(word=>headline.includes(word)));
}
const outsideFrance=new RegExp(" (?:"+Object.entries(placeWords).filter(([id])=>id!=="FR").flatMap(([,words])=>words.map(w=>w.trim())).join("|")+") ");
const geography=new WeakMap();
function franceRelevance(a){
 if(geography.has(a))return geography.get(a);
 const title=" "+fold(a.title)+" ";
 const local=a.category==="Paris"||placeWords.FR.some(w=>title.includes(w))||/ (elysee|matignon|assemblee nationale|sncf|ratp|macron|insee|cac 40) /.test(title);
 const abroad=outsideFrance.test(title)||/\bUS\b/.test(a.title)||a.destination&&a.destination!=="France"||["Monde","Asie & Thaïlande","Voyage"].includes(a.category)||["Le Monde International","Courrier international","RFI","France 24","Gavroche Thaïlande","Thaïlande-Fr"].includes(a.source);
 const relevance=local?1:abroad?-1:0;
 geography.set(a,relevance);
 return relevance;
}
function frontPage(a){
 return (activity.homeLanguage!=="themes"||a.language!=="en")&&(!activity.focusFrance||franceRelevance(a)>=0);
}
function homeMix(items){
 if(activity.focusFrance&&!settings().chrono){
  for(let i=0;i<items.length;){
   const day=publicationDay(publicationTime(items[i]));
   let end=i+1;
   while(end<items.length&&end<i+6&&publicationDay(publicationTime(items[end]))===day&&rankedReads.has(articleKey(items[i]))===rankedReads.has(articleKey(items[end])))end++;
   items.splice(i,end-i,...items.slice(i,end).sort((a,b)=>franceRelevance(b)-franceRelevance(a)));
   i=end;
  }
 }
 if(activity.homeLanguage==="themes")return items;

 const limit=activity.homeLanguage;
 if(limit==="all")return items;
 const result=[],score=buildScores(),english=items.filter(a=>a.language==="en"&&score(a)>=0);
 const priority=a=>level31(a.category)==="high"||preferences.destinations.includes(a.destination)||preferences.creators.includes(a.creator||a.source);
 const rank=a=>Number(priority(a))*100+Number(homeTopics.has(a.category))*20+score(a);
 if(!settings().chrono){
  const days=new Map(),ranks=new Map();
  for(const a of english){
   const day=publicationDay(publicationTime(a));
   if(!days.has(day))days.set(day,days.size);
   ranks.set(a,days.get(day)*1000-rank(a));
  }
  english.sort((a,b)=>ranks.get(a)-ranks.get(b));
 }
 let i=0;
 for(const a of items){
  if(a.language==="en")continue;
  result.push(a);
  if(limit==="light"&&result.length%5===4&&i<english.length)result.push(english[i++]);
 }
 if(settings().chrono)result.sort((a,b)=>publicationTime(b)-publicationTime(a));
 return result;
}
function showCountries(){
 $("#hiddenPlaces").innerHTML=activity.countries.map(id=>`<button type="button" data-place="${id}" aria-label="Réafficher ${escapeHTML(regions[id][0])}">${escapeHTML(regions[id][0])} ×</button>`).join("");
 $("#placePicker").innerHTML='<option value="">Ajouter un pays…</option>'+Object.entries(regions).filter(([id])=>!activity.countries.includes(id)).map(([id,[name]])=>`<option value="${id}">${escapeHTML(name)}</option>`).join("");
}
function loadActivity(owner){
 const nextKey="daily-2.1:"+(owner||"guest");
 if(activityKey===nextKey)return;
 if(activityKey){if(reader.open){bookmark();reading=null;reader.close()}pendingReturn=null;clearReturn();options.close();selection=null}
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
 activity={focusFrance:data?.focusFrance!==false,homeLanguage:["all","light","themes"].includes(data?.homeLanguage)?data.homeLanguage:"themes",
 countries:Array.isArray(data?.countries)?data.countries.filter(id=>Object.hasOwn(regions,id)):[],levels:data?.levels||{},muted:Array.isArray(data?.muted)?data.muted:[],view:data?.view,week:data?.week,positions:data?.positions,gem:data?.gem};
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
  if(!allowed31(a)&&!saved.includes(a.id))continue;
  const fields=fold([a.title,a.originalTitle,a.originalDescription,a.label,a.category,a.description,a.detail,a.creator,a.destination,a.source,...folders].join(" "));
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
 return [ratio31(result,score),later];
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
  activity.reads=[];activity.week=null;activity.positions=[];activity.gem=null;opened.clear();rankedReads.clear();localStorage.removeItem(activityKey+":opened");clearReturn();
 }
 if(tool==="reset"&&confirm("Annuler toutes les préférences « Voir moins » ?"))activity.less=[];
 storeActivity();render();
});

// DAILY 2.2 • reading and discovery
const modes={weekend:"Week-end à Paris",gem:"La pépite du jour",week:"Les incontournables",paris:"Autour de toi",video:"À regarder"};
let mode="",swipeStart,lastHome=0,reading=null,readerRequest,readerTimer;
const hour=3600000;
function settings(){
 return activity.view??={hours:0,unread:false,chrono:false,size:18};
}
function parisWeek(now){
 const day=new Date(publicationDay(now)+"T12:00:00Z");
 day.setUTCDate(day.getUTCDate()-(day.getUTCDay()+6)%7);
 return day.toISOString().slice(0,10);
}
function availableText(a){
 const raw=String(a.detail||a.description||"").replace(/(?:Lire la suite…|Cet article .* est apparu en premier|L’article .* est apparu en premier)[\s\S]*$/i,"").trim();
 return raw||a.description||"";
}
function seconds(text){return Math.max(1,Math.ceil((text.trim().match(/\S+/g)||[]).length*60/220))}
function duration(s){return s<60?"< 1 min":Math.ceil(s/60)+" min"}
function logReading(a,text){
 const week=parisWeek(Date.now());
 if(activity.week?.start!==week)activity.week={start:week,items:[]};
 const items=activity.week.items,key=articleKey(a);
 const entry=items.find(x=>x.key===key);
 const estimate=seconds(text);
 if(entry)entry.seconds=Math.max(entry.seconds,estimate);
 else items.push({key,source:a.source||a.label,category:a.category,seconds:estimate});
 storeActivity();
}
function topNames(items,k){
 const counts=new Map();
 for(const a of items)if(a[k])counts.set(a[k],(counts.get(a[k])||0)+1);
 return [...counts].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([v,n])=>escapeHTML(v)+" ("+n+")").join(" · ")||"—";
}
const stats=document.createElement("details");
stats.id="readingStats";
$("#accountIntro").before(stats);
function updateStats(){
 const items=activity.week?.start===parisWeek(Date.now())?activity.week.items:[];
 const total=items.reduce((s,x)=>s+x.seconds,0);
 stats.innerHTML=`<summary>Ma semaine · ${items.length} article${items.length>1?"s":""}</summary>
 <p>${total?duration(total):"0 min"} de lecture estimée · ${saved.length} favoris au total</p>
 <p><b>Univers</b><br>${topNames(items,"category")}</p><p><b>Sources</b><br>${topNames(items,"source")}</p>
 <small>Depuis lundi, heure de Paris. Estimation sur le texte des articles ouverts dans DAILY, extraits compris. Hors audio et vidéo.</small>`;
}
function timeFilter(items,now=Date.now()){
 const {unread,hours}=settings();
 return items.filter(a=>(!unread||!opened.has(articleKey(a)))&&(!hours||publicationTime(a)>=now-hours*hour));
}
function pickDiscovery(items,kind,now=Date.now()){
 const valid=items.filter(a=>webLink(a.url));
 if(kind==="weekend")return weekendIdeas(items);
 if(kind==="video")return valid.filter(a=>a.type==="video");
 if(kind==="paris")return valid.filter(a=>a.category==="Paris"&&/\b(restaurants?|adresses?|cafes?|coffee|boutiques?|bars?|ouvertures?|ouvre|musee|expo|exposition|galerie|terrasse|patinoires?|boulangerie|brunch|marche|lieux|lieu|hotel|bistrot|salon|theatre|librairie|patisserie|cantine|table)\b/.test(fold(a.title+" "+a.description)));
 if(kind==="week"){
  const candidates=valid.filter(a=>publicationTime(a)>=now-168*hour);
  const score=buildScores(),seen=new Set(),sources=new Set(),out=[];
  const weight=a=>score(a)+(a.image?2:0)+(opened.has(articleKey(a))?0:3);
  const ranked=candidates.map(a=>[a,weight(a)]).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);
  for(const a of ranked)if(!seen.has(a.category)){out.push(a);seen.add(a.category);sources.add(a.source)}
  for(const a of ranked)if(out.length<10&&!sources.has(a.source)){out.push(a);sources.add(a.source)}
  return out.slice(0,10);
 }
 if(kind==="gem"){
  const day=publicationDay(now);
  const match=activity.gem?.day===day&&valid.find(a=>articleKey(a)===activity.gem.key);
  if(match)return [match];
  const score=buildScores();
  const pool=valid.filter(a=>!opened.has(articleKey(a))&&score(a)>=0&&publicationTime(a)>=now-168*hour);
  const sorted=(pool.length?pool:valid).map(a=>[a,score(a)]).sort((a,b)=>a[1]-b[1]);
  if(!sorted.length)return [];
  const pick=sorted[Number(day.replaceAll("-",""))%Math.ceil(sorted.length/3)][0];
  if((firstPaint||batchComplete)&&(!refreshInProgress||batchComplete)&&!settings().hours&&!settings().unread){
   activity.gem={day,key:articleKey(pick)};storeActivity();
  }
  return [pick];
 }
 return items;
}
let batchComplete=false;
const controls=document.createElement("section");
controls.id="edition";
controls.innerHTML=`<div id="selections" class="chips">${Object.entries(modes).map(([id,title])=>`<button class="chip" data-mode="${id}" aria-pressed="false">${title}</button>`).join("")}</div>
 <div class="edition-line"><small id="selectionNote"></small><button class="text-button" id="filterToggle" aria-expanded="false" aria-controls="filterBox">Filtres</button></div>
 <div id="filterBox" hidden><label>Période <select id="range22"><option value="0">Toutes les dates</option><option value="24">24 h</option><option value="48">48 h</option><option value="168">7 jours</option></select></label>
 <label>Ordre <select id="sort22"><option value="personal">Personnalisé</option><option value="date">Chronologique</option></select></label>
 <label><input id="unread22" type="checkbox"> Masquer les articles déjà lus</label>
 <button class="text-button" id="default22">Réinitialiser les filtres</button></div>`;
$(".feed-section").before(controls);
function syncControls(q){
 controls.hidden=tab==="saved"||!!q;
 $("#selections").hidden=tab!=="explore";
 document.querySelectorAll("[data-mode]").forEach(b=>{
  b.classList.toggle("active",mode===b.dataset.mode);
  b.setAttribute("aria-pressed",String(mode===b.dataset.mode));
 });
 const v=settings();
 $("#range22").value=String(v.hours);$("#sort22").value=v.chrono?"date":"personal";$("#unread22").checked=v.unread;
 $("#selectionNote").textContent=({weekend:"Idées à Paris · vérifie les dates sur le site",gem:"Une découverte par jour",week:"7 jours · sélection par univers",paris:"Adresses et sorties à Paris",video:"Vidéos des flux DAILY"})[mode]||"";
 $("#filterToggle").textContent=["Filtres",editionFilter==="en"?"EN → FR":editionFilter==="fr"?"FR":"",v.hours===168?"7 j":v.hours?v.hours+" h":"",v.unread?"Non lus":"",v.chrono?"Par date":""].filter(Boolean).join(" · ");
}
function resetEdition(){
 editionFilter="all";$("#locale31").value="all";
 Object.assign(settings(),{hours:0,unread:false,chrono:false});mode="";storeActivity();
}
$("#filterToggle").addEventListener("click",()=>{
 const box=$("#filterBox");box.hidden=!box.hidden;
 $("#filterToggle").setAttribute("aria-expanded",String(!box.hidden));
});
$("#filterBox").addEventListener("change",()=>{
 Object.assign(settings(),{hours:Number($("#range22").value),unread:$("#unread22").checked,chrono:$("#sort22").value==="date"});
 storeActivity();render();
});
$("#default22").addEventListener("click",()=>{resetEdition();render()});
$("#selections").addEventListener("click",e=>{
 const b=e.target.closest("[data-mode]");if(!b)return;
 mode=b.dataset.mode===mode?"":b.dataset.mode;
 category=creator=destination="Tout";render();
});
function slideCategory(dx,dy){
 if(Math.abs(dx)<75||Math.abs(dx)<2*Math.abs(dy))return;
 const cats=["Tout",...preferenceChoices.categories];
 const next=cats[cats.indexOf(category)+(dx<0?1:-1)];
 if(!next)return;
 category=next;tab="explore";creator=destination="Tout";mode="";render();
 document.querySelector(".chip[data-category].active")?.scrollIntoView?.({block:"nearest",inline:"center",behavior:"smooth"});
}
grid.addEventListener("touchstart",e=>{
 swipeStart=null;
 if(e.touches.length!==1||tab==="saved"||query||e.target.closest("button,a,input"))return;
 const t=e.touches[0];
 if(t.clientX>25&&t.clientX<innerWidth-25)swipeStart={x:t.clientX,y:t.clientY};
},{passive:true});
grid.addEventListener("touchcancel",()=>swipeStart=null);
grid.addEventListener("touchend",e=>{
 const start=swipeStart;swipeStart=null;
 if(!start||e.touches.length)return;
 const t=e.changedTouches[0];slideCategory(t.clientX-start.x,t.clientY-start.y);
},{passive:true});
const reader=document.createElement("dialog");
reader.id="dailyReader";reader.className="account-dialog";
reader.setAttribute("aria-labelledby","readingTitle");
document.body.append(reader);
function mediaId(a){
 if(a.type!=="video"||!webLink(a.url))return "";
 const url=new URL(a.url);
 const id=url.hostname==="youtu.be"?url.pathname.slice(1):/^(www\.)?youtube\.com$/.test(url.hostname)?url.searchParams.get("v"):"";
 return /^[\w-]{11}$/.test(id||"")?id:"";
}
function readingSize(delta){
 const v=settings();v.size=Math.min(28,Math.max(15,(v.size||18)+delta));
 reader.style.setProperty("--reading",v.size+"px");
 if(delta)storeActivity();
}
function readerCopy(a,text,kind){
 $("#readingKind").textContent=kind+" · "+duration(seconds(text));
 $("#readingCopy").textContent=text;
 const summary=condensed(text);
 $("#summary3").hidden=!summary;
 $("#summary3").innerHTML=summary?"<summary>En bref · phrases clés</summary>"+escapeHTML(summary):"";
 if(!["video","audio"].includes(a.type))logReading(a,text);
}
const feedReaders=new Set(["The Verge","WIRED","Ars Technica","TechCrunch","MacRumors","Les Numériques","MacGeneration","01net","MIT Technology Review","The Guardian Tech","Sprudge","Perfect Daily Grind","Daily Coffee News","European Coffee Trip","Eater","Food52","Bon Appétit","Le Fooding","750g","Serious Eats","The Guardian Food","Papilles et Pupilles","The Kitchn","Paris Secret","Sortir à Paris","Do It In Paris","Enlarge Your Paris","Paris la Douce","Le Parisien Paris","ParisBouge","Dezeen","ArchDaily","designboom","Wallpaper*","Dwell","Hypebeast","Highsnobiety","GQ","Vogue Business","The Business of Fashion","FashionNetwork","Vogue","The Guardian Fashion","Bonnegueule","Esquire","Retail Dive","LSA","Les Échos","Forbes France","Forbes","Modern Retail","Retail Gazette","Retail TouchPoints","Le Monde Économie","BBC Business","Condé Nast Traveler","Lonely Planet","Travel + Leisure","The Guardian Travel","The Points Guy","Voyageurs du Monde","Routard","Konbini","Première","Télérama","Les Inrockuptibles","France Culture","New York Magazine","Variety","IndieWire","Actualitté","The Guardian Film","Courrier international","France 24","franceinfo","Le Monde International","RFI","BBC World","The Guardian World","Al Jazeera","Bangkok Post","The Thaiger","Khaosod English","Thai PBS World","Coconuts Bangkok","BBC Asia","Thaïlande-Fr","Gavroche Thaïlande","The Guardian Thailand","CNRS Le journal","Futura","Le Monde Sciences","NASA","ScienceDaily","New Scientist","Quanta Magazine","Architectural Digest","ELLE Decor","Apartment Therapy","Design Milk","Dezeen Interiors","Planète Déco","Remodelista","PetaPixel","DPReview","Fstoppers","Phototrend","The Phoblographer","35mmc","Automobile Propre","Caradisiac","Weelz!","Electrek","Bike EXIF","The Drive","Reporterre","Vert","Le Monde Planète","Grist","Carbon Brief","The Guardian Environment","The Conversation France","Le Monde Société","Sciences Humaines","Psyche","Psychology Today","The Guardian Parents","Men’s Health","Rolling Stone","Pitchfork","NME","Tsugi","Radio Nova","Bandcamp Daily","Maddyness","Les Échos Entrepreneurs","TechCrunch Startups","Entrepreneur","J'aime les startups","Sifted","Spoon & Tamago","Colossal","Craftsmanship","Handmade Charlotte","Core77","The Craftsmanship Initiative","The Guardian Long Read","Aeon","Longreads","The New Yorker","Le Monde Les Décodeurs","La Vie des idées","iPhoneAddict","KultureGeek","Numerama","Frandroid","Paris ZigZag","Generation Voyage","Le Figaro Voyage","Journal du Design","FrenchWeb","Le Monde Cinéma","Le Monde Musiques"]);
async function loadAllowedText(a){
 if(!webLink(a.url))return;
 const task=readerRequest=new AbortController();
 const timer=setTimeout(()=>task.abort(),9000);
 const english=a.language==="en";
 const current=()=>task===readerRequest&&reading===a&&!task.signal.aborted;
 const present=(text,label)=>{
  if(!current()||text.length<=(english?(a.originalDescription||""):availableText(a)).length+100)return false;
  if(english){
   $("#englishBody").textContent=text;
   $("#englishLabel").textContent="Texte original en anglais";
   $("#original31").open=true;
  }else readerCopy(a,text,label);
  restoreParagraph(a);return true;
 };
 try{
  if(feedReaders.has(a.source)){
   try{
    const response=await fetch("/api/reader?source="+encodeURIComponent(a.source),{signal:task.signal});
    if(response.ok){
     const data=await response.json();
     const entry=data.items.find(row=>headlineUrl(row.url)===headlineUrl(a.url));
     if(entry&&present(entry.text,entry.text.length<950?"Extrait":"Lecture dans DAILY"))return;
    }
   }catch{}
  }
  if(!current()||!webLink(a.url).startsWith("https:"))return;
  const res=await fetch(a.url,{mode:"cors",credentials:"omit",referrerPolicy:"no-referrer",signal:task.signal});
  if(!res.ok||!res.headers.get("content-type")?.includes("text/html")||Number(res.headers.get("content-length"))>2500000)return;
  const html=await res.text();
  if(html.length>2500000||task!==readerRequest||reading!==a)return;
  const tpl=document.createElement("template");tpl.innerHTML=html;
  const body=tpl.content.querySelector('[itemprop="articleBody"],article');
  if(!body||body.closest("[hidden],[aria-hidden=true]"))return;
  body.querySelectorAll("script,style,noscript,nav,aside,footer,form,button,iframe,[hidden],[aria-hidden=true],.related,.advertisement,[style*='display:none'],[style*='display: none']").forEach(n=>n.remove());
  const paragraphs=[...body.querySelectorAll("p,h2,h3")].map(n=>n.textContent.trim()).filter(Boolean);
  const text=[...new Set(paragraphs)].join("\n\n");
  if(paragraphs.length>=3&&text.length>availableText(a).length+120){
   present(text,"Texte disponible");
  }
 }catch{}finally{
  clearTimeout(timer);
  if(task===readerRequest&&reading===a)$("#readerProgress").hidden=true;
 }
}
function restoreParagraph(a){
 const y=activity.positions?.find(p=>p.key===articleKey(a))?.y;
 if(y&&reader.scrollTop<5)reader.scrollTop=y;
}
function bookmark(){
 if(!reading||reading.type==="video"||$("#readingFrame")?.childElementCount)return;
 const key=articleKey(reading);
 activity.positions=[{key,y:reader.scrollTop},...(activity.positions||[]).filter(p=>p.key!==key)].slice(0,100);
 storeActivity();
}
function showVideo(id){
 const frame=document.createElement("iframe");
 frame.title=reading.title;
 frame.setAttribute("sandbox","allow-scripts allow-same-origin allow-presentation");
 frame.allow="fullscreen; encrypted-media; picture-in-picture";frame.allowFullscreen=true;
 frame.src="https://www.youtube-nocookie.com/embed/"+id;
 $("#readingFrame").replaceChildren(frame);
 $("#readingFrame").className="movie";
}
const openingChoice=document.createElement("label");
openingChoice.className="theme-choice";
openingChoice.innerHTML='<span>Ouverture des articles</span><select id="openingChoice" aria-label="Ouverture des articles"><option value="daily">Dans DAILY</option><option value="source">Site du média</option></select>';
$(".preference-section").before(openingChoice);
openingChoice.addEventListener("change",e=>{
 settings().direct=e.target.value==="source";storeActivity();
});
let feedPosition=0;
function openReader(a){
 const url=webLink(a.url),video=mediaId(a);
 if(settings().direct&&url&&!video&&a.type!=="audio"){
  window.open(url,"_blank","noopener,noreferrer");return;
 }
 readerRequest?.abort();readerRequest=null;
 clearTimeout(readerTimer);
 reading=a;feedPosition=scrollY;
 const image=video?"":webLink(a.image);
 reader.innerHTML=`<div class="readerTools">
  <strong>DAILY<span>.</span></strong>
  <button type="button" data-rc="minus" aria-label="Réduire le texte">A−</button>
  <button type="button" data-rc="plus" aria-label="Agrandir le texte">A+</button>
  <form method="dialog"><button autofocus type="submit" data-rc="close" aria-label="Fermer l’article"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 5L19 19M19 5L5 19"/></svg></button></form>
 </div>
 <div class="readerPage">
 <div class="readerSource">${escapeHTML(a.source||a.label)}<span>${escapeHTML(publicationAge(a))}</span></div>
 <h2 id="readingTitle">${escapeHTML(a.title)}</h2>
 <small id="readingKind"></small>
 ${image?`<img class="readerPhoto" alt="" src="${escapeHTML(image)}" decoding="async" referrerpolicy="no-referrer">`:""}
 <div id="readingFrame"></div>
 <div id="readingCopy"></div>
 <small id="readerProgress" role="status" hidden>Chargement de la suite…</small>
 ${a.language==="en"?`<details id="original31"><summary id="englishLabel">Traduction automatique · Voir l’anglais</summary><p lang="en"><b>${escapeHTML(a.originalTitle)}</b></p><div id="englishBody" lang="en">${escapeHTML(a.originalDescription)}</div></details>`:""}
 <details id="summary3" hidden></details>
 <div class="readerLinks">${url?`<a class="sourceLink" href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${video?"Voir sur YouTube":a.type==="audio"?"Écouter sur le site":a.language==="en"?"Original en anglais":"Article original"} ↗</a>`:""}</div>
 </div>`;
 reader.showModal();reader.scrollTop=0;readingSize(0);
 if(video){$("#readingKind").textContent="Vidéo";showVideo(video)}
 else{
  readerCopy(a,availableText(a)||"Le média ne fournit pas d’extrait.",a.type==="audio"?"Présentation du podcast":a.language==="en"?(a.description?"Extrait traduit":"Titre traduit"):url?"Extrait":"Découverte");
  restoreParagraph(a);
  if(url&&a.type!=="audio"){$("#readerProgress").hidden=false;loadAllowedText(a)}
 }
}
reader.addEventListener("error",e=>{if(e.target.matches?.(".readerPhoto"))e.target.hidden=true},true);
reader.addEventListener("click",e=>{
 const cmd=e.target.closest("[data-rc]")?.dataset.rc;
 if(cmd==="close"){
  e.preventDefault();reader.close();return;
 }
 if(e.target===reader){
  const box=reader.getBoundingClientRect();
  if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)reader.close();
 }
 if(cmd==="plus"||cmd==="minus")readingSize(cmd==="plus"?1:-1);
});
reader.addEventListener("scroll",()=>{clearTimeout(readerTimer);readerTimer=setTimeout(bookmark,350)},{passive:true});
window.addEventListener("pagehide",bookmark);
reader.addEventListener("close",()=>{
 if(reader.open)return;
 clearTimeout(readerTimer);
 bookmark();readerRequest?.abort();readerRequest=null;reader.innerHTML="";reading=null;clearReturn();
 if(scrollY!==feedPosition)window.scrollTo({top:feedPosition,behavior:"instant"});
 if(settings().unread&&tab!=="saved"&&!query)render(true);
});
appearance.textContent+=`
#edition [hidden],#edition[hidden]{display:none}
#edition{margin:0 0 12px}
#selections{flex-wrap:wrap;overflow:visible}
#selections button{font-size:13px;padding:8px 13px}
.edition-line,.readerTools,.readerLinks,#filterBox label{display:flex;align-items:center;gap:12px;justify-content:space-between}
.edition-line{flex-wrap:wrap;gap:0}
#edition small,#readingStats small,#dailyReader small,.seen22{font-size:12px;color:var(--muted);line-height:1.55}
#filterToggle,#default22{min-height:42px}
#filterBox,#readingStats{margin:8px 0 18px;padding:14px 18px;border:1px solid var(--line);border-radius:18px}
#readingStats summary{cursor:pointer;font-weight:700}
#readingStats p{font-size:14px;line-height:1.6;margin:12px 0}
#filterBox label{min-height:48px;font-size:14px}
#filterBox label:last-of-type{justify-content:flex-start}
#filterBox input{accent-color:var(--orange);width:18px;height:18px}
#filterBox select,.readerTools button:not(.text-button){padding:9px 12px;color:inherit;font:inherit;border:1px solid var(--line);border-radius:12px;background:var(--paper)}
#dailyReader{width:min(720px,100%);height:94dvh;max-height:94dvh;max-width:100%;padding:0;border:1px solid var(--line);background:var(--paper);color:var(--ink);overscroll-behavior:contain;overflow-wrap:anywhere;scroll-behavior:auto}
#dailyReader::backdrop{background:#000a}
html:has(#dailyReader[open]),body:has(#dailyReader[open]){overflow:hidden}
#dailyReader .readerTools{position:sticky;top:0;z-index:5;gap:6px;padding:calc(8px + env(safe-area-inset-top)) 16px 8px;background:var(--paper);border-bottom:1px solid var(--line)}
.readerTools strong{margin-right:auto;letter-spacing:-1.6px;font-size:23px;font-weight:1000}
.readerTools strong span,.readerSource{color:var(--orange)}
#dailyReader .readerTools button{display:grid;place-items:center;min-height:44px;min-width:44px;border:0;border-radius:50%;background:none;color:inherit;cursor:pointer;font-weight:700;touch-action:manipulation}
#dailyReader .readerTools form{margin:0 0 0 6px}
#dailyReader .readerTools [data-rc=close]{background:#8882}
#dailyReader .readerTools button:active{background:#ff681c55}
.readerTools svg{pointer-events:none}
.readerPage{padding:26px clamp(20px,5vw,44px) calc(38px + env(safe-area-inset-bottom))}
.readerSource{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12px;letter-spacing:.65px;font-weight:800;text-transform:uppercase}
.readerSource span{color:var(--muted);font-size:12px;font-weight:500;letter-spacing:0;text-transform:none;white-space:nowrap}
#dailyReader #readingTitle{font-size:clamp(27px,6.6vw,36px);line-height:1.13;letter-spacing:-.9px;margin:12px 0;text-wrap:pretty}
#dailyReader .readerPhoto{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:15px;margin-top:20px}
#readingCopy{white-space:pre-line;font-size:var(--reading);line-height:1.65;margin:20px 0;letter-spacing:.002em}
.readerLinks{margin:24px 0 0;border-top:1px solid var(--line);padding-top:10px}
#readingFrame iframe{display:block;width:100%;border:0;border-radius:12px}
.movie iframe{aspect-ratio:16/9;margin-top:18px}
#dailyReader .sourceLink{display:inline-flex;align-items:center;min-height:46px;color:var(--orange);font-size:15px;font-weight:700;text-decoration:none}
#openingChoice{max-width:54%}
@media(max-width:720px){#dailyReader{inset:0;width:100%;height:100vh;height:100dvh;max-height:100dvh;margin:0;border:0;border-radius:0}}
#dailyReader #englishBody{white-space:pre-line;font-size:var(--reading);line-height:1.7;color:var(--ink)}
#dailyReader #readerProgress{margin:8px 0}
#dailyReader .readerLinks:empty{display:none}
#articleGrid .article-image{aspect-ratio:16/9;object-position:50% 40%;background-color:var(--green)}
#articleGrid .movieCard .article-image{object-fit:contain!important;background-color:#111}
#articleGrid .article-card{position:relative}
#articleGrid .seen22{font-weight:500;letter-spacing:0;margin-left:6px}
#articleGrid .article-card[data-opened=true] h3{opacity:.74}
@media(prefers-reduced-motion:no-preference){
 @keyframes dailyEnter{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
 @keyframes dailyGlow{50%{opacity:.45}}
 #dailyReader[open],#filterBox:not([hidden]),#articleGrid.enter22 .article-card:nth-child(-n+8){animation:dailyEnter .24s ease-out both}
 #articleGrid .waiting22{animation:dailyGlow 1.3s ease-in-out infinite}
 #articleGrid .article-image{transition:opacity .25s ease}
}
`;
grid.addEventListener("load",e=>e.target.classList?.remove("waiting22"),true);

// DAILY 3 • immersive edition
const glyphs={
 themes:'<rect x="3" y="3" width="7" height="7" rx="1.7"/><rect x="14" y="3" width="7" height="7" rx="1.7"/><rect x="3" y="14" width="7" height="7" rx="1.7"/><rect x="14" y="14" width="7" height="7" rx="1.7"/>',
 home:'<path d="M3 10 12 3l9 7v11h-6v-7H9v7H3Z"/>',
 search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
 radar:'<circle cx="12" cy="12" r="1.7" fill="currentColor"/><path d="M8 7a6.4 6.4 0 0 0 0 10M16 7a6.4 6.4 0 0 1 0 10M5 4a10.6 10.6 0 0 0 0 16M19 4a10.6 10.6 0 0 1 0 16"/>',
 save:'<path d="M5 4q0-2 2-2h10q2 0 2 2v17l-7-5-7 5Z"/>',
};
function icon(k,filled=false){return `<svg width="24" height="24" viewBox="0 0 24 24" fill="${filled?"currentColor":"none"}" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[k]}</svg>`}
$(".bottom-nav").innerHTML=[["feed","home","Accueil"],["explore","themes","Thèmes"],["radar","radar","Radar"],["saved","save","Favoris"]].map(([key,i,label])=>`<button class="bottom-item" data-tab="${key}">${icon(i)}${label}</button>`).join("");
$("#profileBtn").textContent="D";
const findButton=document.createElement("button");
findButton.id="find3";findButton.innerHTML=icon("search");findButton.setAttribute("aria-label","Rechercher");
$("#profileBtn").before(findButton);
findButton.addEventListener("click",()=>{
 if(tab!=="explore"){tab="explore";mode="";category=destination=creator="Tout";render()}
 window.scrollTo({top:0,behavior:"instant"});$("#searchInput").focus();
});
$(".brand").addEventListener("click",e=>{e.preventDefault();$(".bottom-item[data-tab=feed]").click()});
const lostPhotos=new Set();
const cover=document.createElement("section"),radarZone=document.createElement("section");
cover.id="cover3";radarZone.id="radar3";
$(".greeting").before(cover);
$(".search-wrap").before(radarZone);
let slides=[],slideIndex=0,groups=[],touch3;
let coverRound=Math.floor(Date.now()/1800000);
function coverImage(a){
 return lostPhotos.has(a.image)?"":webLink(a.image);
}
function pickCovers(list,now){
 const chrono=settings().chrono;
 const seen=new Set(),pool=[];
 for(const a of list){
  const time=publicationTime(a);
  if(!webLink(a.url)||time<=now-7*24*hour||time>now+5*60000)continue;
  if(a.language==="en"&&activity.homeLanguage!=="all"&&editionFilter!=="en")continue;
  const key=articleKey(a);
  if(seen.has(key))continue;
  seen.add(key);
  const age=(now-time)/hour;
  pool.push({a,time,read:rankedReads.has(key),photo:!!coverImage(a),band:age<6?0:age<24?1:age<48?2:3});
 }
 pool.sort((x,y)=>chrono?y.time-x.time:
  x.band-y.band||x.read-y.read||y.photo-x.photo||y.time-x.time);
 const picks=[];
 while(pool.length&&picks.length<3){
  let index=0;
  if(!chrono&&picks.length){
   // Vary secondary stories only among equally fresh candidates.
   const first=pool[0],choices=[];
   let best=-1;
   for(let i=0;i<pool.length&&i<12;i++){
    const p=pool[i];
    if(p.band!==first.band||p.read!==first.read||p.photo!==first.photo||first.time-p.time>6*hour)break;
    const score=2*Number(!picks.some(a=>a.source===p.a.source))+Number(!picks.some(a=>a.category===p.a.category));
    if(score>best){best=score;choices.length=0}
    if(score===best)choices.push(i);
   }
   index=choices[coverRound%Math.min(choices.length,5)];
  }
  picks.push(pool.splice(index,1)[0].a);
 }
 return picks;
}
// Extractive TextRank over sentences with shared content words.
function condensed(text){
 const parts=(text.match(/[^.!?\n]+(?:[.!?]+|$|\n)/gu)||[]).map(t=>t.trim()).filter(t=>t.length>30).slice(0,60);
 if(parts.length<3||text.length<300)return "";
 const words=parts.map(p=>[...signature(p).terms].filter(w=>w.length>3));
 const rows=words.map((a,i)=>words.map((b,j)=>i===j?0:a.filter(w=>b.includes(w)).length/Math.sqrt(1+a.length*b.length)));
 const sums=rows.map(r=>r.reduce((x,y)=>x+y,0)||1);
 let scores=words.map(()=>1);
 for(let i=0;i<10;i++)scores=rows.map(r=>.15+.85*r.reduce((s,v,j)=>s+v*scores[j]/sums[j],0));
 return scores.map((s,i)=>i).sort((a,b)=>scores[b]-scores[a]).slice(0,2).sort((a,b)=>a-b).map(i=>parts[i]).join(" ");
}
function trends(items){
 const keys=new Map(),skip=new Set("dans avec cette pour plus comme voici vous votre tout tous comment sont entre chez pourquoi encore notre sans sous fait leur ces après apres selon quand leurs faire aussi sera bien france monde jour jours nouveau nouvelle paris partir décembre decembre annee meilleur meilleurs jusqu votre avant quel quelle deux dont moins peut faut aux nous tous toutes premiere titre passe comment pourquoi mots autre sous selon vers elle quand vous cela peut aussi personne cette hier repondre meilleures personne mort morts depuis etre contre fait choix guide presque toutes meilleurs faire voir selon".split(" "));
 for(const a of items){
  if(publicationTime(a)<Date.now()-72*hour)continue;
  const raw=a.title.match(/[\p{L}\d]+/gu)||[];
  const tokens=raw.map(fold);
  for(let i=0;i<tokens.length;i++){
   const w=tokens[i];if(w.length<4||skip.has(w)||/^\d+$/.test(w))continue;
   for(const size of [2,1]){
    if(size===2&&(!tokens[i+1]||tokens[i+1].length<3||skip.has(tokens[i+1])))continue;
    const k=tokens.slice(i,i+size).join(" ");
    if(!keys.has(k))keys.set(k,{name:raw.slice(i,i+size).join(" "),items:new Set(),sources:new Set(),size});
    const group=keys.get(k);group.items.add(a);group.sources.add(a.source||a.label);
   }
  }
 }
 const sorted=[...keys.values()].filter(g=>g.sources.size>=2).sort((a,b)=>b.size*b.sources.size-a.size*a.sources.size||b.items.size-a.items.size);
 const used=new Set(),result=[];
 for(const g of sorted){
  const articles=[...g.items].filter(a=>!used.has(a));
  const sources=new Set(articles.map(a=>a.source||a.label));
  if(sources.size<2)continue;
  result.push({name:g.name,items:articles,sources:sources.size});articles.forEach(a=>used.add(a));
  if(result.length===6)break;
 }
 return result;
}
function renderRadar(){
 groups=trends(recentFirst(currentArticles().filter(a=>allowed31(a)&&frontPage(a)),false,true));
 radarZone.innerHTML=`<h1>Radar</h1><p>Sujets repris par plusieurs sources depuis 72 h</p>
 <button id="weekend3">Ce week-end à Paris <b>↗</b></button>
 ${groups.map((g,i)=>`<details ${i===0?"open":""}><summary>${escapeHTML(g.name)} <small>${g.sources} sources</small></summary>${g.items.map((a,j)=>`<button data-group="${i}" data-story="${j}"><small>${escapeHTML(a.source)} · ${publicationAge(a)}</small>${escapeHTML(a.title)}</button>`).join("")}</details>`).join("")||"<p>Aucun sujet commun pour le moment.</p>"}`;
}
function weekendIdeas(items){
 return pickDiscovery(items,"paris").filter(a=>publicationTime(a)>Date.now()-14*24*hour&&/week.end|sorties?|visiter|decouvrir|expo|concert|musee|patinoire|marche|restaurant|brunch|terrasse|balade|galerie|cafe|spectacle|bar |theatre/.test(fold(a.title+" "+a.description))).slice(0,10);
}
function displayCover(){
 const a=slides[slideIndex];
 if(!a){cover.innerHTML="";cover.classList?.add("blank");return}cover.classList?.remove("blank");
 const liked=saved.includes(a.id);
 const short=a.title.split(/\s+[:：]\s+/)[0];
 const headline=short.length>=16&&a.title.length>68?short:a.title;
 const photo=coverImage(a);
 const picture=photo?`<img fetchpriority="high" src="${escapeHTML(photo)}" alt="">`:"";
 cover.innerHTML=`${picture}<div class="lead3">
 <button class="leadOpen" data-action="read"><small>${escapeHTML(a.category)}　·　${publicationAge(a)}</small><strong>${escapeHTML(headline)}</strong></button>
 <button class="leadSave" data-action="save" aria-label="${liked?"Retirer des favoris":"Garder"}">${icon("save",liked)}</button>
 <div class="dots3">${slides.map((_,i)=>`<button data-slide="${i}" aria-label="Couverture ${i+1}" aria-pressed="${i===slideIndex}"></button>`).join("")}</div></div>`;
}
cover.addEventListener("error",e=>{if(e.target.matches("img")&&e.target.isConnected){
 const a=slides[slideIndex];
 if(!a||webLink(a.image)!==e.target.src)return;
 lostPhotos.add(a.image);e.target.hidden=true;
 // Keep the story and its pagination usable on the gradient background.
 }},true);
cover.addEventListener("touchcancel",()=>{touch3=null},{passive:true});
cover.addEventListener("touchstart",e=>{touch3=e.touches.length===1?e.touches[0]:null},{passive:true});
cover.addEventListener("touchend",e=>{
 if(!touch3||slides.length<2){touch3=null;return}
 const t=e.changedTouches[0],dx=t.clientX-touch3.clientX,dy=t.clientY-touch3.clientY;touch3=null;
 if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5){
  slideIndex=(slideIndex+(dx<0?1:-1)+slides.length)%slides.length;displayCover();
 }
},{passive:true});
function visit3(a,node){
 if(!a)return;
 rememberOpening(a,node);clearReturn();openReader(a);
}
cover.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;
 if(b.dataset.slide!==undefined){slideIndex=Number(b.dataset.slide);displayCover();return}
 const a=slides[slideIndex];if(!a)return;
 if(b.dataset.action==="save")toggleSave(a.id);else visit3(a,cover);
});
radarZone.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;
 if(b.id==="weekend3"){mode="weekend";tab="explore";render();$(".feed-section").scrollIntoView();return}
 visit3(groups[Number(b.dataset.group)].items[Number(b.dataset.story)],b);
});
function edition3(list,q){
 const home=tab==="feed"&&!q&&category==="Tout",radar=tab==="radar"&&!q;
 $(".app-shell").dataset.screen=home?"home":radar?"radar":tab==="saved"?"saved":"explore";
 cover.hidden=!home;radarZone.hidden=!radar;
 if(radar){renderRadar();controls.hidden=true;return []}
 if(!home)return list;
 const prev=slideIndex>0?slides[slideIndex]:null;
 slides=pickCovers(list,Date.now());
 slideIndex=Math.max(0,slides.findIndex(a=>a.id===prev?.id));
 displayCover();
 if(!slides.length)return list;
 const ids=new Set(slides.map(a=>a.id));
 return list.filter(a=>!ids.has(a.id));
}
appearance.textContent+=`
html[data-theme=dark]{--paper:#09090b;--ink:#fafafa;--line:#28282b;--orange:#ff681c}
html[data-theme] body{background:var(--paper);color:var(--ink);font-family:Manrope,-apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif}
html[data-theme] .app-shell{position:relative;max-width:760px;padding:0 20px calc(124px + env(safe-area-inset-bottom));isolation:isolate}
html[data-theme] .topbar{position:relative;z-index:3;top:0;padding:calc(16px + env(safe-area-inset-top)) 0 0;margin:0;background:none;border:0;box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none;height:auto;color:inherit;gap:12px}
html[data-theme] .topbar .brand{margin-right:auto;line-height:1;font-family:Arial,Helvetica,sans-serif;font-weight:1000;font-size:42px;letter-spacing:-3px;color:inherit;-webkit-text-stroke:1.6px}
.topbar .brand span{display:inline-block;width:.16em;height:.16em;border-radius:50%;background:#ff681c;color:transparent;-webkit-text-stroke:0;vertical-align:baseline;overflow:hidden;margin-left:.05em}.topbar .brand small,.topbar .brand:after,.main-tabs,.quote-card,.app-shell>footer,#digitalClock,.greeting,.topbar #refreshBtn,#feedStatus,.categories,.search-wrap{display:none!important}
#find3,.leadOpen,.leadSave,.dots3 button,#radar3 button,.save3{background:transparent;border:0;padding:0;color:inherit;font:inherit;text-align:left;cursor:pointer}
#find3,.leadSave,.save3{display:flex;align-items:center;justify-content:center;min-height:44px;min-width:40px}
html[data-theme] .topbar #profileBtn{display:grid;place-items:center;flex:0 0 36px;width:36px;height:36px;min-height:36px;border-radius:50%;border:1px solid #8888;font-size:16px;background:#8883;color:inherit;font-weight:800;box-shadow:none}
[data-screen=home] .topbar{background:transparent!important;box-shadow:none!important;border:0!important;color:white!important;position:absolute!important;left:20px;right:20px}
html[data-theme] [data-screen=home] .brand{font-size:clamp(54px,15vw,72px);letter-spacing:-4px;-webkit-text-stroke:2.5px}
[data-screen=home] .greeting{display:block!important;position:absolute;top:calc(clamp(78px,21vw,98px) + env(safe-area-inset-top));left:20px;z-index:2;padding:0;pointer-events:none}
.greeting>div{display:flex;flex-direction:column-reverse}
.greeting .greeting-heading h1{font-size:clamp(25px,6.6vw,34px);font-weight:900;color:#fff;letter-spacing:-1.3px;line-height:1.15;margin:0}
.greeting h1 span{display:none}
#todayLabel{font-size:14px;color:#fff;letter-spacing:0;font-weight:500;line-height:1.1;border-left:3px solid #ff681c;padding-left:9px;text-transform:lowercase;margin:7px 0}
#todayLabel:first-letter{text-transform:uppercase}
#cover3{position:relative;isolation:isolate;height:clamp(460px,66svh,700px);margin:0 -20px;background:linear-gradient(155deg,#07070e,#6b3930 57%,#151419);color:white;touch-action:pan-y}
#cover3.blank{height:calc(180px + env(safe-area-inset-top))}#cover3 img,#cover3:after{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2}
#cover3:after{content:"";z-index:-1;background:linear-gradient(180deg,#050507ee,#08080b80 26%,transparent 48%,#07070b66 62%,#09090bf7 99%)}
.lead3{position:absolute;bottom:2px;left:20px;right:16px}
.leadOpen{width:calc(100% - 44px);text-shadow:0 1px 5px #0006}
.leadOpen small,#radar3 small{font-weight:800;font-size:11px;letter-spacing:1.35px;text-transform:uppercase}
.leadOpen strong{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;font-size:clamp(29px,7.8vw,46px);line-height:1.04;font-weight:900;letter-spacing:-1.25px;margin-top:8px;text-wrap:pretty}
.leadSave{position:absolute;bottom:33px;right:0}
.dots3{display:flex;height:34px;margin-left:-6px}
.dots3 button{width:22px;display:grid;place-items:center}
.dots3 button:after{content:"";width:7px;height:7px;border-radius:50%;background:#ffffff73}
.dots3 [aria-pressed=true]:after{background:#ff681c;width:9px;height:9px}
[data-screen=home] #edition{padding-top:14px}
html[data-theme] .bottom-nav{display:flex!important;position:fixed;z-index:12;border-radius:25px;overflow:hidden;bottom:calc(12px + env(safe-area-inset-bottom));background:#19191dc9;border:1px solid #ffffff47;box-shadow:0 6px 26px #0005,inset 0 1px #ffffff18;backdrop-filter:blur(24px) saturate(160%);-webkit-backdrop-filter:blur(24px) saturate(160%);padding:6px 4px;gap:0}
html[data-theme] .bottom-nav:before{display:none}
html[data-theme] .bottom-nav .bottom-item{color:#eee;font-size:11px;min-height:52px;gap:4px;background:none;box-shadow:none;text-shadow:none}
html[data-theme] .bottom-nav .bottom-item.selected{color:#ff701e;background:none;box-shadow:none}
.bottom-item.selected[data-tab=feed] svg,.bottom-item.selected[data-tab=saved] svg{fill:currentColor}
[data-screen=explore] .search-wrap,[data-screen=saved] .search-wrap{display:flex!important;margin-top:20px}
[data-screen=explore] .categories{display:block!important;padding:20px 0 10px}
[data-screen=radar] .feed-section,[data-screen=radar] #edition,[hidden]{display:none!important}
#edition{margin:0}
[data-screen=home] #edition .edition-line{float:right;position:relative;z-index:1}
[data-screen=home] #itemCount{display:none}
[data-screen=home] #filterToggle{font-size:12px;max-width:175px}
#filterBox{clear:both}
.feed-section .section-heading{min-height:42px;margin-bottom:0}
#feedTitle,#radar3 h1{font-size:26px;font-weight:900;letter-spacing:-1.2px;margin:0}
html[data-theme] #articleGrid{display:block}
html[data-theme] #articleGrid .article-card{display:flex;align-items:center;gap:14px;background:none;box-shadow:none;transform:none;border:0;border-bottom:1px solid var(--line);border-radius:0;padding:16px 0;cursor:pointer}
#articleGrid .article-card .article-image,#articleGrid .article-card .visual{flex:0 0 29%;width:29%;aspect-ratio:1.34;height:auto;border-radius:12px;align-self:center;object-fit:cover;background-color:#39393c}
#articleGrid .article-content{padding:0 31px 0 0;flex:1;min-width:0}
#articleGrid .article-content .meta{font-size:10px;display:block;letter-spacing:.6px;color:var(--orange);line-height:1.3}
#articleGrid .article-content .meta>span:first-child{display:inline}
#articleGrid .read-time{display:block;text-align:left;margin-top:4px;letter-spacing:0}
#articleGrid .article-content h3{margin:6px 0 0;font-weight:800;font-size:clamp(16px,3vw,20px);line-height:1.23;letter-spacing:-.4px;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden}
#articleGrid .article-content p,#articleGrid .card-actions{display:none}
#articleGrid .article-content .more-story,#articleGrid .save3{position:absolute;right:-7px;top:calc(50% - 40px);margin:0;color:inherit}
#articleGrid .article-content .more-story{top:50%;color:var(--muted)}
#articleGrid .save3[aria-pressed=true]{color:var(--orange)}
#articleGrid .save3 svg{width:19px}
#articleGrid h3 button{display:block;text-align:left;background:none;color:inherit;border:0;padding:0;font:inherit;letter-spacing:inherit}
#radar3{margin-top:32px}
#radar3 p{color:var(--muted);font-size:14px;margin:8px 0 24px}
#radar3 summary{font-weight:800;font-size:21px;padding:18px 0;cursor:pointer;text-transform:capitalize}
#radar3 summary small{float:right;font-size:10px}
#radar3 small{display:block;color:var(--orange);margin-bottom:6px}
#radar3 details{border-bottom:1px solid var(--line)}
#radar3 button{display:block;width:100%;line-height:1.45;padding:14px 0}
#radar3 #weekend3{background:#ff671c;color:black;border-radius:16px;padding:16px;font-weight:800}
#weekend3 b{float:right}
#summary3{margin-top:16px;padding:14px;border-left:3px solid var(--orange);font-size:16px;line-height:1.55;background:#8881}
#summary3 summary{font-weight:800;cursor:pointer}
@media(min-width:761px){#cover3{border-radius:0 0 24px 24px;overflow:hidden}#articleGrid .article-card .article-image{max-height:140px}}
@media(prefers-reduced-motion:no-preference){#cover3 img{animation:dailyEnter .36s ease-out}}
`;

// DAILY 3.1 • edition data never includes the reader's preferences
let international=[],editionSources=[],editionDate=0,editionFilter="all",lastEditionCheck=0;
const topics31=preferenceChoices.categories;
const travelRules31=[["Thaïlande",/\b(thailande?|bangkok|chiang mai|phuket|samui)\b/],["Japon",/\b(japon|japan|tokyo|kyoto|osaka)\b/],["États-Unis",/\b(etats unis|new york|los angeles|californie|floride|miami)\b/],["Angleterre",/\b(angleterre|londres|london|england)\b/],["Irlande",/\b(irlande|dublin|ireland)\b/],["Écosse",/\b(ecosse|edimbourg|scotland)\b/]];
const bigNews=new Set(["Monde","Société & psychologie","Environnement","Sciences & découvertes"]);
function level31(name){
 return activity.levels[name]??(preferences.categories.includes(name)?"high":"normal");
}
function allowed31(a){
 return level31(a.category)!=="off"&&!activity.muted.includes(a.source)&&!hiddenPlace(a);
}
const homeTopics=new Set(["Food","Paris","Design","Business","Tech & IA","Voyage","Culture","Asie & Thaïlande","Savoir-faire"]);
function ratio31(items,score){
 const initial=!Object.keys(activity.levels).length&&!preferences.categories.length;
 // Apply the 12/5/3 mix within a publication day and read state only.
 const pools=[[],[],[]],pattern=[0,1,0,2,0,0,1,0,0,2,0,1,0,0,1,0,2,0,1,0];
 for(const a of items){
  const level=level31(a.category);
  const preferred=level==="high"||(initial&&homeTopics.has(a.category))||preferences.creators.includes(a.creator||a.source)||preferences.destinations.includes(a.destination)||score(a)>0;
  const lane=level==="low"?1:bigNews.has(a.category)&&level!=="high"?2:preferred?0:1;
  pools[lane].push(a);
 }
 const result=[],pos=[0,0,0];
 while(result.length<items.length){
  const wanted=pattern[result.length%20];
  const bucket=[wanted,0,1,2].find(i=>pos[i]<pools[i].length);
  result.push(pools[bucket][pos[bucket]++]);
 }
 return result;
}
function acceptEdition(data){
 if(!Array.isArray(data?.articles)||!Array.isArray(data.sources)||!data.articles.length||!Date.parse(data.generatedAt))throw Error("Édition invalide");
 const updated=Date.parse(data.generatedAt);
 if(updated<editionDate)return;
 const items=cleanFeed(data.articles.filter(a=>a&&topics31.includes(a.category)&&typeof a.source==="string").map(a=>({
  ...a,destination:a.category==="Voyage"?travelRules31.find(([,re])=>re.test(fold(a.title+" "+a.description)))?.[0]:undefined,title:a.title.replaceAll("▁"," "),description:(a.description||"").replaceAll("▁"," "),id:"intl:"+a.url,label:a.source+(a.language==="en"?" · EN → FR":""),visual:"travel"
 }))).filter(a=>publicationTime(a)>Date.now()-45*86400000);
 if(!items.length)throw Error("Édition vide");
 international=items;editionSources=data.sources;editionDate=updated;
 if($("#accountDialog").open)showSources31();
}
async function loadInternational(){
 const path="/api/edition",controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12500);
 lastEditionCheck=Date.now();
 try{
  const response=await fetch(path,{cache:"no-store",signal:controller.signal});
  if(!response.ok)throw Error("Edition");
  const backup=response.clone();
  acceptEdition(await response.json());
  if("caches" in window)caches.open("daily-international").then(c=>c.put(path,backup)).catch(()=>{});
  return Date.now()-editionDate>8*hour?["édition internationale en retard"]:[];
 }catch{
  try{const copy=await caches.match(path);if(copy)acceptEdition(await copy.json())}catch{}
  return ["édition internationale"];
 }finally{clearTimeout(timer)}
}
function checkFreshFeeds(){
 if(document.hidden||refreshInProgress||Date.now()-lastEditionCheck<30*60000)return;
 if(tab!=="feed"||query||category!=="Tout"||document.querySelector("dialog[open]")||touch3)return;
 refreshFeeds();
}
document.addEventListener("visibilitychange",checkFreshFeeds);
window.addEventListener("pageshow",checkFreshFeeds);
setInterval(checkFreshFeeds,60000);
const publisherPanel=document.createElement("section");
publisherPanel.id="sources31";
$(".preference-section").before(publisherPanel);
$(".preference-section fieldset").hidden=true;
publisherPanel.innerHTML=`<details><summary>International et pays</summary>
 <label>Priorité à la France<input id="focusFrance" type="checkbox"></label>
 <p>À la une et dans Radar, privilégie la France et Paris. Les sujets étrangers identifiés sans lien avec la France restent dans Thèmes.</p>
 <label>Anglophones à la une<select id="mixPicker"><option value="light">1 sur 5 max.</option><option value="themes">Thèmes uniquement</option><option value="all">Sans limite</option></select></label>
 <p>Les articles traduits restent disponibles dans Thèmes et via le filtre « Traduites ».</p>
 <label>Pays à masquer<select id="placePicker"></select></label>
 <div id="hiddenPlaces"></div>
 <p>DAILY repère les noms de pays et certaines villes dans les titres en français ou en anglais et les destinations. Tes favoris restent accessibles. Touche un pays pour le réafficher.</p></details>
 <details><summary>Mes 19 thèmes</summary><p>Choisis la place de chaque thème dans ton fil. Les favoris restent accessibles.</p>
 ${topics31.map((t,i)=>`<label>${escapeHTML(t)}<select data-priority="${i}"><option value="high">Prioritaire</option><option value="normal">Normal</option><option value="low">Découverte</option><option value="off">Désactivé</option></select></label>`).join("")}</details>
 <details><summary>Mes médias</summary><p id="editionDate31"></p><input type="search" id="sourceSearch31" placeholder="Rechercher un média" aria-label="Rechercher un média"><div id="mediaList31"></div></details><small>Réglages propres à cet appareil.</small>`;
$("#hiddenPlaces").addEventListener("click",e=>{
 const id=e.target.closest("button")?.dataset.place;
 if(!id)return;
 activity.countries=activity.countries.filter(code=>code!==id);
 showCountries();storeActivity();render(true);
});
function showSources31(){
 $("#focusFrance").checked=activity.focusFrance;
 $("#mixPicker").value=activity.homeLanguage;
 showCountries();
 document.querySelectorAll("[data-priority]").forEach(s=>s.value=level31(topics31[Number(s.dataset.priority)]));
 const names=new Map();
 for(const a of [...currentArticles(),...activity.reads])if(a.source)names.set(a.source,a.category);
 for(const s of editionSources)names.set(s.source,s.category);
 for(const name of activity.muted)if(!names.has(name))names.set(name,"");
 const search=fold($("#sourceSearch31").value||"");
 $("#editionDate31").textContent=editionDate?"Édition du "+new Date(editionDate).toLocaleString("fr-FR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Paris"})+" · "+international.length+" articles internationaux et francophones. Décoche un média pour le masquer.":"Décoche un média pour le masquer.";
 const status=new Map(editionSources.map(s=>[s.source,s]));
 $("#mediaList31").innerHTML=[...names].sort(([a],[b])=>a.localeCompare(b,"fr")).filter(([name,t])=>fold(name+" "+t).includes(search)).map(([name,t])=>{
  const s=status.get(name);
  return `<label><span>${escapeHTML(name)}<small>${escapeHTML(t)}${s?.language==="en"?" · EN → FR":""}${s&&!s.count?(s.retained?" · en cache":" · indisponible"):""}</small></span><input type="checkbox" data-medium="${escapeHTML(name)}" ${activity.muted.includes(name)?"":"checked"}></label>`;
 }).join("")||"<p>Aucun média trouvé.</p>";
}
$("#sourceSearch31").addEventListener("input",showSources31);
publisherPanel.addEventListener("change",e=>{
 const field=e.target;
 if(field.id==="focusFrance")activity.focusFrance=field.checked;
 else if(field.id==="mixPicker")activity.homeLanguage=field.value;
 else if(field.id==="placePicker"&&Object.hasOwn(regions,field.value)){
  activity.countries.push(field.value);showCountries();
 }else if(field.dataset.priority!==undefined){
  const name=topics31[Number(field.dataset.priority)];
  activity.levels[name]=field.value;
 }else if(field.dataset.medium){
  const muted=new Set(activity.muted);
  if(field.checked)muted.delete(field.dataset.medium);else muted.add(field.dataset.medium);
  activity.muted=[...muted];
 }else return;
 storeActivity();render(true);
});
$("#categoryChips").insertAdjacentHTML("beforeend",topics31.slice(7).map(t=>`<button class="chip" data-category="${escapeHTML(t)}">${escapeHTML(t)}</button>`).join(""));
$("#discover .tiny").textContent=topics31.length+" RUBRIQUES";
const picker31=document.createElement("label");
picker31.id="picker31";
picker31.innerHTML='Thèmes<select aria-label="Tous les thèmes"><option value="Tout">À la une</option>'+topics31.map(t=>'<option>'+escapeHTML(t)+'</option>').join("")+'</select>';
$("#categoryChips").before(picker31);
picker31.addEventListener("change",e=>{
 clearSearchTerm();mode="";category=e.target.value;creator=destination="Tout";tab="explore";render();
});
$("#filterBox").insertAdjacentHTML("afterbegin",'<label>Sources<select id="locale31"><option value="all">Toutes</option><option value="fr">Francophones</option><option value="en">Traduites</option></select></label>');
$("#locale31").addEventListener("change",e=>{editionFilter=e.target.value;if(editionFilter==="en"&&activity.homeLanguage==="themes"&&tab==="feed")tab="explore"});
appearance.textContent+=`
#hiddenPlaces{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}
#hiddenPlaces button{background:var(--paper);color:inherit;border:1px solid var(--orange);border-radius:24px;padding:8px 12px;min-height:42px}
#sources31 details{margin:12px 0;border-bottom:1px solid var(--line);padding:10px 0}
#sources31 summary{font-weight:800;cursor:pointer}
#sources31 p,#sources31 small,#sources31 label small{display:block;color:var(--muted);font-size:12px;line-height:1.55;margin:5px 0}
#sources31 label,#picker31{display:flex;align-items:center;justify-content:space-between;font-size:14px;min-height:48px;gap:8px;border-bottom:1px solid var(--line)}
#sources31 select,#sourceSearch31,#picker31 select{font:inherit;color:inherit;background:var(--paper);border:1px solid var(--line);border-radius:10px;padding:8px;max-width:65%}
#sourceSearch31{width:100%;max-width:100%;font-size:16px;margin:6px 0}
#sources31 input[type=checkbox]{width:20px;height:20px;accent-color:var(--orange);flex-shrink:0}
#picker31{margin-bottom:12px;padding-bottom:8px}
#discover .section-heading{display:none}
#original31{padding:12px 0;border-top:1px solid var(--line);margin-top:12px;color:var(--muted);line-height:1.55}
#original31 summary{color:var(--orange);cursor:pointer;font-size:14px;font-weight:700}
#more31{display:block;margin:22px auto}
#articleGrid .noPhoto31{display:grid;place-items:center;background:linear-gradient(140deg,#593828,#18181b);font-weight:900;color:#fff;font-size:15px;letter-spacing:-.7px}
`;
const more31=document.createElement("button");
more31.id="more31";more31.className="chip";more31.textContent="Voir plus";
grid.after(more31);
let shown31=50,lastView31="";
more31.addEventListener("click",()=>{
 const start=shown31;shown31+=50;
 grid.insertAdjacentHTML("beforeend",displayed.slice(start,shown31).map((a,i)=>card(a,start+i)).join(""));
 more31.hidden=shown31>=displayed.length;
});
function draw31(list,keepPosition,anchorKey){
 const view=JSON.stringify([tab,category,query,mode,shelf,creator,destination,editionFilter]);
 if(view!==lastView31)shown31=50;
 lastView31=view;
 if(anchorKey)shown31=Math.max(shown31,list.findIndex(a=>articleKey(a)===anchorKey)+10);
 if(pendingReturn)shown31=Math.max(shown31,list.findIndex(a=>articleKey(a)===pendingReturn.key)+10);
 $("#picker31 select").value=category;
 grid.innerHTML=list.slice(0,shown31).map(card).join("");
 more31.hidden=list.length<=shown31;
}

let displayed=[];
grid.addEventListener("click",event=>{
 const button=event.target.closest("[data-save],.read-more,.more-story,article");
 if(!button)return;
 if(button.hasAttribute("data-save"))return toggleSave(button.dataset.save);
 const element=button.closest("article"),a=displayed[Number(element.dataset.index)];
 if(!a)return;
 if(button.classList.contains("more-story"))return openOptions(a);
 rememberOpening(a,element);
 element.dataset.opened="true";
 const mark=element.querySelector(".seen22");if(mark)mark.textContent="✓ Lu";
 openReader(a);
});
grid.addEventListener("error",event=>{
 if(event.target.matches("img.article-image")){
  const fallback=document.createElement("div");
  fallback.className="article-image noPhoto31";fallback.textContent="DAILY.";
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
 ({tab,category,creator,destination,query}=point);shelf=point.shelf||"all";mode=point.mode||"";
 $("#searchInput").value=query;
 $("#clearSearch").style.display=query?"block":"none";
 pendingReturn=point;render();pendingReturn=null;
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
 const visual = a.image && webLink(a.image) ? `<img class="article-image waiting22" style="display:block;object-fit:cover;height:auto" loading="${index<2?"eager":"lazy"}" decoding="async" alt="" src="${escapeHTML(a.image)}">` : `<div class="article-image noPhoto31" aria-hidden="true">DAILY.</div>`;
 const seen=opened.has(articleKey(a));
 return `<article class="article-card ${a.type==="video"?"movieCard":""}" data-opened="${seen}" data-index="${index}">${visual}<div class="article-content"><div class="meta"><span>${escapeHTML(a.label)}<span class="seen22">${seen?"✓ Lu":""}</span></span><span class="read-time">${escapeHTML(publicationAge(a))}</span><button class="more-story" aria-label="Options pour ${escapeHTML(a.title)}" aria-haspopup="dialog">⋯</button></div><h3><button class="read-more" aria-haspopup="dialog">${escapeHTML(a.title)}</button></h3>${tab==="saved"&&shelf==="history"&&a.openedAt?`<small>Ouvert le ${new Date(a.openedAt).toLocaleString("fr-FR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}</small>`:""}<button class="save3" aria-pressed="${isSaved}" aria-label="${isSaved?"Retirer des favoris":"Garder"}" data-save="${escapeHTML(a.id)}">${icon("save",isSaved)}</button></div></article>`;
}
const linkCache31=new Map();
function headlineUrl(value){
 if(linkCache31.has(value))return linkCache31.get(value);
 if(linkCache31.size>5000)linkCache31.clear();
 const link=canonical31(value);
 linkCache31.set(value,link);return link;
}
function canonical31(value){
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
 if($("#accountDialog").open)updateStats();
 const anchor=keepPosition&&scrollY>100&&displayed.length?
  Array.from(grid.children).find(node=>node.getBoundingClientRect().bottom>0):null;
 const anchorKey=anchor&&articleKey(displayed[Number(anchor.dataset.index)]);
 const anchorTop=anchor?.getBoundingClientRect().top;
 const q=query.trim();
 const onHome=tab==="feed"&&category==="Tout"&&!q;
 if(onHome&&activity.homeLanguage==="themes"&&editionFilter==="en")editionFilter="all";
 $("#locale31").value=editionFilter;
 showShelf(q);syncControls(q);
 let list;
 if(q)list=searchEverywhere(q);
 else if(tab==="saved")list=shelfItems();
 else{
  list=allArticles().filter(a=>allowed31(a)&&(!onHome||frontPage(a))&&(editionFilter==="all"||(a.language||"fr")===editionFilter)&&(category==="Tout"||a.category===category)&&
    (category!=="Voyage"||destination==="Tout"||a.destination===destination)&&
    (creator==="Tout"||a.creator===creator||a.source===creator||(creator==="François-Régis Gaudry"&&a.source==="France Inter")));
  list=recentFirst(timeFilter(list),!settings().chrono&&!mode,category==="Tout");
  if(tab==="feed"&&category==="Tout"&&!mode&&editionFilter==="all")list=homeMix(list);
  if(mode)list=pickDiscovery(list,mode);
  if(settings().chrono)list.sort((a,b)=>publicationTime(b)-publicationTime(a));
 }
 const fullCount=list.length;
 list=edition3(list,q);
 $("#feedTitle").textContent=q?"Résultats":tab==="saved"?(shelf==="history"?"Historique":"Tes favoris"):
  mode?modes[mode]:category!=="Tout"?category:settings().chrono?"Par date":"À la une";
 $("#emptyState p").textContent=!q&&tab==="saved"?(shelf==="history"?"Les articles que tu ouvriras apparaîtront ici.":"Utilise ⋯ sur un article pour le classer ici."):"Essaie une autre recherche ou explore une rubrique différente.";
 const count=tab==="feed"&&category==="Tout"&&!q&&previousVisit?
  list.filter(a=>publicationTime(a)>previousVisit&&!opened.has(articleKey(a))).length:0;
 const badge=$("#itemCount");
 badge.textContent=count?("+"+count+" "+(count===1?"NOUVEAUTÉ":"NOUVEAUTÉS")):
  list.length+" "+(list.length>1?"DÉCOUVERTES":"DÉCOUVERTE");
 badge.style.color=count?"var(--orange)":"";
 badge.setAttribute("aria-live","polite");
 displayed=list;
 grid.classList.toggle("enter22",!keepPosition&&!q);
 draw31(list,keepPosition,anchorKey);
 if(anchorKey){
  const next=grid.children[list.findIndex(a=>articleKey(a)===anchorKey)];
  if(next)window.scrollBy({top:next.getBoundingClientRect().top-anchorTop,behavior:"instant"});
 }
 empty.classList.toggle("hidden",fullCount>0);
 $("#savedCount").textContent=saved.length;
 document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));
 document.querySelectorAll(".bottom-item").forEach(b=>b.classList.toggle("selected",b.dataset.tab===tab));
 document.querySelectorAll(".chip[data-category]").forEach(b=>b.classList.toggle("active",b.dataset.category===category));
 $("#foodCreators").classList.toggle("hidden",category!=="Food"||tab==="saved");
 $("#travelDestinations").classList.toggle("hidden",category!=="Voyage"||tab==="saved");
 document.querySelectorAll("[data-destination]").forEach(b=>b.classList.toggle("active",b.dataset.destination===destination));
document.querySelectorAll("[data-creator]").forEach(b=>b.classList.toggle("active",b.dataset.creator===creator));
}
function articleSnapshot(article){return {language:article.language,originalTitle:article.originalTitle,originalDescription:article.originalDescription,id:article.id,category:article.category,label:article.label,title:article.title,description:article.description,time:article.time,type:article.type,visual:article.visual,detail:article.detail,url:article.url,image:article.image,source:article.source,creator:article.creator,destination:article.destination,date:article.date}}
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
 const status=$("#feedStatus");if(!status)return;status.style.setProperty("display",message.includes("partielle")||message.includes("impossible")?"block":"none","important");
 const time=lastSuccessfulRefresh?new Intl.DateTimeFormat("fr-FR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Paris"}).format(lastSuccessfulRefresh):"pas encore confirmée";
 status.textContent=message+" · Dernière actualisation complète : "+time;
 status.classList.remove("hidden");
 status.setAttribute("role","status");
}
async function loadFeed(path,label,previous,assign,refreshStamp){
 const cacheKey="daily-cache3:"+path.split("?")[0];
 const cached=()=>cleanFeed(storedArray(cacheKey)).filter(a=>publicationTime(a)>Date.now()-30*24*hour);
 const recover=()=>{if(!previous.length){const items=cached();if(items.length)assign(items)}};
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
  if(!fresh.length||sources.length&&failed.length===sources.length){recover();return [...warnings,label+" (flux indisponible)"]}
  if(fresh.length!==data.articles.length||fresh.some(a=>!a.date))warnings.push(label+" (données incomplètes)");
  const ids=new Set(fresh.map(a=>a.id));
  const offline=new Set(failed.map(s=>s.source));
  const last=previous.length?previous:offline.size?cached():[];
  const combined=[...fresh,...last.filter(a=>offline.has(a.source)&&!ids.has(a.id))];
  assign(combined);
  try{localStorage.setItem(cacheKey,JSON.stringify(combined.slice(0,100).map(articleSnapshot)))}catch{}
  if(!manualBatch&&!pendingReturn&&!firstPaint){
   firstPaint=true;
   render();
  }
  return warnings;
 }catch(error){recover();console.warn("Flux "+label,error);return [label]}
}
function loadTechFeed(stamp=null){return loadFeed("/api/feed?v=tech-20261203","Tech & IA",liveTechArticles,a=>liveTechArticles=a,stamp)}
function loadFoodVideos(stamp=null){return loadFeed("/api/food","Food",liveFoodVideos,a=>liveFoodVideos=a,stamp)}
function loadParisFeed(stamp=null){return loadFeed("/api/paris?v=bonbon-20261203","Paris",liveParisArticles,a=>liveParisArticles=a,stamp)}
function loadTravelFeed(stamp=null){return loadFeed("/api/travel?v=voyage-20261203-uk","Voyage",liveTravelArticles,a=>liveTravelArticles=a,stamp)}
function loadDiscoverFeed(stamp=null){return loadFeed("/api/discover?v=discover-20261203","Design, Business, Culture",liveDiscoverArticles,a=>liveDiscoverArticles=a,stamp)}
async function refreshFeeds(manual=false){
 if(refreshInProgress)return false;
 refreshInProgress=true;
 manualBatch=manual;batchComplete=false;
 const started=Date.now();
 if(manual){pendingReturn=null;clearReturn()}
 const button=$("#refreshBtn");if(button)button.disabled=true;
 refreshStatus("Actualisation en cours…");
 try{
 const stamp=manual?Date.now():null;
 const warnings=[...new Set((await Promise.all([loadTechFeed(stamp),loadFoodVideos(stamp),loadParisFeed(stamp),loadTravelFeed(stamp),loadDiscoverFeed(stamp),loadInternational()])).flat())];
 if(manual){
  try{previousVisit=Number(localStorage.getItem("daily-visit-v2"))||previousVisit}catch{}
 }
 coverRound=Math.max(coverRound+1,Math.floor(started/1800000));
 slideIndex=0;
 lostPhotos.clear();
 rankedReads=new Set(opened);batchComplete=true;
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
 if(b.dataset.tab==="feed"&&b.classList.contains("bottom-item")){
  const now=Date.now();
  if(now-lastHome<420){window.scrollTo({top:0,behavior:"instant"});lastHome=0;return}
  lastHome=now;
 }
 mode="";tab=b.dataset.tab;shelf="all";clearSearchTerm();
 category="Tout";creator="Tout";destination="Tout";
 render();
 window.scrollTo({top:0,behavior:"instant"});
}));

document.querySelectorAll("[data-category]").forEach(b=>b.addEventListener("click",()=>{clearSearchTerm();mode="";category=b.dataset.category;creator="Tout";destination="Tout";tab="explore";render()}));
document.querySelectorAll("[data-creator]").forEach(b=>b.addEventListener("click",()=>{clearSearchTerm();creator=b.dataset.creator;render()}));
document.querySelectorAll("[data-destination]").forEach(b=>b.addEventListener("click",()=>{clearSearchTerm();destination=b.dataset.destination;render()}));
function clearSearchTerm(){query="";$("#searchInput").value="";$("#clearSearch").style.display="none"}
$("#searchInput").addEventListener("input",e=>{query=e.target.value;$("#clearSearch").style.display=query?"block":"none";render()});
$("#clearSearch").addEventListener("click",()=>{$("#searchInput").value="";query="";$("#clearSearch").style.display="none";render()});
$("#resetFilters").addEventListener("click",()=>{resetEdition();category="Tout";creator="Tout";destination="Tout";query="";tab="feed";$("#searchInput").value="";$("#clearSearch").style.display="none";render()});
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
 $("#openingChoice").value=settings().direct?"source":"daily";
 showSources31();
 updateStats();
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
if(!currentArticles().some(a=>a.url))grid.innerHTML=Array(3).fill('<div class="article-card" aria-hidden="true"><div class="article-image waiting22"></div></div>').join("");
refreshFeeds().then(()=>{if(accountUser)syncFavorites(accountUser)});
if("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").catch(()=>{});
