// Fetch only configured publisher feeds, never a caller-provided page or URL.
const feeds = new Map(Object.entries({
 "The Verge": [
  "https://www.theverge.com/rss/index.xml"
 ],
 "WIRED": [
  "https://www.wired.com/feed/rss"
 ],
 "Ars Technica": [
  "https://feeds.arstechnica.com/arstechnica/index"
 ],
 "TechCrunch": [
  "https://techcrunch.com/feed/"
 ],
 "MacRumors": [
  "https://feeds.macrumors.com/MacRumors-All"
 ],
 "Les Numériques": [
  "https://www.lesnumeriques.com/rss.xml"
 ],
 "MacGeneration": [
  "https://www.macg.co/news/feed"
 ],
 "01net": [
  "https://www.01net.com/feed/"
 ],
 "MIT Technology Review": [
  "https://www.technologyreview.com/feed/"
 ],
 "The Guardian Tech": [
  "https://www.theguardian.com/technology/rss"
 ],
 "Sprudge": [
  "https://sprudge.com/feed"
 ],
 "Perfect Daily Grind": [
  "https://perfectdailygrind.com/feed/"
 ],
 "Daily Coffee News": [
  "https://dailycoffeenews.com/feed/"
 ],
 "European Coffee Trip": [
  "https://europeancoffeetrip.com/feed/"
 ],
 "Eater": [
  "https://www.eater.com/rss/index.xml"
 ],
 "Food52": [
  "https://food52.com/blog.rss"
 ],
 "Bon Appétit": [
  "https://www.bonappetit.com/feed/rss"
 ],
 "Le Fooding": [
  "https://lefooding.com/feed"
 ],
 "750g": [
  "https://www.750g.com/rss.xml"
 ],
 "Serious Eats": [
  "https://www.seriouseats.com/rss"
 ],
 "The Guardian Food": [
  "https://www.theguardian.com/food/rss"
 ],
 "Papilles et Pupilles": [
  "https://www.papillesetpupilles.fr/feed/"
 ],
 "The Kitchn": [
  "https://www.thekitchn.com/main.rss"
 ],
 "Paris Secret": [
  "https://parissecret.com/feed/"
 ],
 "Sortir à Paris": [
  "https://www.sortiraparis.com/rss/sortir"
 ],
 "Do It In Paris": [
  "https://www.doitinparis.com/fr/rss"
 ],
 "Enlarge Your Paris": [
  "https://www.enlargeyourparis.fr/feed"
 ],
 "Paris la Douce": [
  "https://www.parisladouce.com/feeds/posts/default"
 ],
 "Le Parisien Paris": [
  "https://feeds.leparisien.fr/leparisien/rss/paris-75"
 ],
 "ParisBouge": [
  "https://www.parisbouge.com/mag/feed"
 ],
 "Dezeen": [
  "https://www.dezeen.com/feed/"
 ],
 "ArchDaily": [
  "https://feeds.feedburner.com/ArchDaily"
 ],
 "designboom": [
  "https://www.designboom.com/feed/"
 ],
 "Wallpaper*": [
  "https://www.wallpaper.com/feeds.xml"
 ],
 "Dwell": [
  "https://www.dwell.com/feed"
 ],
 "Hypebeast": [
  "https://hypebeast.com/feed"
 ],
 "Highsnobiety": [
  "https://www.highsnobiety.com/feed/"
 ],
 "GQ": [
  "https://www.gq.com/feed/rss"
 ],
 "Vogue Business": [
  "https://www.voguebusiness.com/feed/rss"
 ],
 "The Business of Fashion": [
  "https://www.businessoffashion.com/arc/outboundfeeds/rss/"
 ],
 "FashionNetwork": [
  "https://fr.fashionnetwork.com/rss.xml"
 ],
 "Vogue": [
  "https://www.vogue.com/feed/rss"
 ],
 "The Guardian Fashion": [
  "https://www.theguardian.com/fashion/rss"
 ],
 "Bonnegueule": [
  "https://bonnegueule.fr/blogs/medias.atom"
 ],
 "Esquire": [
  "https://www.esquire.com/rss/all.xml/"
 ],
 "Retail Dive": [
  "https://www.retaildive.com/feeds/news/"
 ],
 "LSA": [
  "https://www.lsa-conso.fr/rss/"
 ],
 "Les Échos": [
  "https://services.lesechos.fr/rss/les-echos-entreprises.xml"
 ],
 "Forbes France": [
  "https://www.forbes.fr/feed/"
 ],
 "Forbes": [
  "https://www.forbes.com/business/feed/"
 ],
 "Modern Retail": [
  "https://www.modernretail.co/feed/"
 ],
 "Retail Gazette": [
  "https://www.retailgazette.co.uk/blog/feed/"
 ],
 "Retail TouchPoints": [
  "https://www.retailtouchpoints.com/feed"
 ],
 "Le Monde Économie": [
  "https://www.lemonde.fr/economie/rss_full.xml"
 ],
 "BBC Business": [
  "https://feeds.bbci.co.uk/news/business/rss.xml"
 ],
 "Condé Nast Traveler": [
  "https://www.cntraveler.com/feed/rss"
 ],
 "Lonely Planet": [
  "https://www.lonelyplanet.com/articles/rss"
 ],
 "Travel + Leisure": [
  "https://www.travelandleisure.com/rss"
 ],
 "The Guardian Travel": [
  "https://www.theguardian.com/travel/rss"
 ],
 "The Points Guy": [
  "https://thepointsguy.com/feed/"
 ],
 "Voyageurs du Monde": [
  "https://www.voyageursdumonde.fr/voyage-sur-mesure/magazine-voyage/rss"
 ],
 "Routard": [
  "https://www.routard.com/rss/actualites.xml"
 ],
 "Konbini": [
  "https://www.konbini.com/feed/"
 ],
 "Première": [
  "https://www.premiere.fr/rss.xml"
 ],
 "Télérama": [
  "https://www.telerama.fr/rss/une.xml"
 ],
 "Les Inrockuptibles": [
  "https://www.lesinrocks.com/feed/"
 ],
 "France Culture": [
  "https://radiofrance-podcast.net/podcast09/rss_10212.xml"
 ],
 "New York Magazine": [
  "https://nymag.com/rss/index.xml"
 ],
 "Variety": [
  "https://variety.com/feed/"
 ],
 "IndieWire": [
  "https://www.indiewire.com/feed/"
 ],
 "Actualitté": [
  "https://actualitte.com/rss"
 ],
 "The Guardian Film": [
  "https://www.theguardian.com/film/rss"
 ],
 "Courrier international": [
  "https://www.courrierinternational.com/feed/all/rss.xml"
 ],
 "France 24": [
  "https://www.france24.com/fr/rss"
 ],
 "franceinfo": [
  "https://www.francetvinfo.fr/monde.rss"
 ],
 "Le Monde International": [
  "https://www.lemonde.fr/international/rss_full.xml"
 ],
 "RFI": [
  "https://www.rfi.fr/fr/rss"
 ],
 "BBC World": [
  "https://feeds.bbci.co.uk/news/world/rss.xml"
 ],
 "The Guardian World": [
  "https://www.theguardian.com/world/rss"
 ],
 "Al Jazeera": [
  "https://www.aljazeera.com/xml/rss/all.xml"
 ],
 "Bangkok Post": [
  "https://www.bangkokpost.com/rss/data/thailand.xml"
 ],
 "The Thaiger": [
  "https://thethaiger.com/feed"
 ],
 "Khaosod English": [
  "https://www.khaosodenglish.com/feed/"
 ],
 "Thai PBS World": [
  "https://www.thaipbsworld.com/feed/"
 ],
 "Coconuts Bangkok": [
  "https://coconuts.co/bangkok/feed/"
 ],
 "BBC Asia": [
  "https://feeds.bbci.co.uk/news/world/asia/rss.xml"
 ],
 "Thaïlande-Fr": [
  "https://www.thailande-fr.com/feed"
 ],
 "Gavroche Thaïlande": [
  "https://www.gavroche-thailande.com/feed/"
 ],
 "The Guardian Thailand": [
  "https://www.theguardian.com/world/thailand/rss"
 ],
 "CNRS Le journal": [
  "https://lejournal.cnrs.fr/rss"
 ],
 "Futura": [
  "https://www.futura-sciences.com/rss/actualites.xml"
 ],
 "Le Monde Sciences": [
  "https://www.lemonde.fr/sciences/rss_full.xml"
 ],
 "NASA": [
  "https://www.nasa.gov/feed/"
 ],
 "ScienceDaily": [
  "https://www.sciencedaily.com/rss/all.xml"
 ],
 "New Scientist": [
  "https://www.newscientist.com/feed/home/"
 ],
 "Quanta Magazine": [
  "https://www.quantamagazine.org/feed/"
 ],
 "Architectural Digest": [
  "https://www.architecturaldigest.com/feed/rss"
 ],
 "ELLE Decor": [
  "https://www.elledecor.com/rss/all.xml/"
 ],
 "Apartment Therapy": [
  "https://www.apartmenttherapy.com/main.rss"
 ],
 "Design Milk": [
  "https://design-milk.com/feed/"
 ],
 "Dezeen Interiors": [
  "https://www.dezeen.com/interiors/feed/"
 ],
 "Planète Déco": [
  "https://www.planete-deco.fr/feed/"
 ],
 "Remodelista": [
  "https://www.remodelista.com/feed/"
 ],
 "PetaPixel": [
  "https://petapixel.com/feed/"
 ],
 "DPReview": [
  "https://www.dpreview.com/feeds/news.xml"
 ],
 "Fstoppers": [
  "https://fstoppers.com/feed"
 ],
 "Phototrend": [
  "https://phototrend.fr/feed/"
 ],
 "The Phoblographer": [
  "https://www.thephoblographer.com/feed/"
 ],
 "35mmc": [
  "https://www.35mmc.com/feed/"
 ],
 "Automobile Propre": [
  "https://www.automobile-propre.com/feed/"
 ],
 "Caradisiac": [
  "https://www.caradisiac.com/rss/"
 ],
 "Weelz!": [
  "https://weelz.ouest-france.fr/feed/"
 ],
 "Electrek": [
  "https://electrek.co/feed/"
 ],
 "Bike EXIF": [
  "https://www.bikeexif.com/feed"
 ],
 "The Drive": [
  "https://www.thedrive.com/feed"
 ],
 "Reporterre": [
  "https://reporterre.net/spip.php?page=backend-simple"
 ],
 "Vert": [
  "https://vert.eco/feed"
 ],
 "Le Monde Planète": [
  "https://www.lemonde.fr/planete/rss_full.xml"
 ],
 "Grist": [
  "https://grist.org/feed/"
 ],
 "Carbon Brief": [
  "https://www.carbonbrief.org/feed/"
 ],
 "The Guardian Environment": [
  "https://www.theguardian.com/environment/rss"
 ],
 "The Conversation France": [
  "https://theconversation.com/fr/articles.atom"
 ],
 "Le Monde Société": [
  "https://www.lemonde.fr/societe/rss_full.xml"
 ],
 "Sciences Humaines": [
  "https://www.scienceshumaines.com/rss.xml"
 ],
 "Psyche": [
  "https://psyche.co/feed.rss"
 ],
 "Psychology Today": [
  "https://www.psychologytoday.com/us/front/feed"
 ],
 "The Guardian Parents": [
  "https://www.theguardian.com/lifeandstyle/parents-and-parenting/rss"
 ],
 "Men’s Health": [
  "https://www.menshealth.com/rss/all.xml/"
 ],
 "Rolling Stone": [
  "https://www.rollingstone.com/music/feed/"
 ],
 "Pitchfork": [
  "https://pitchfork.com/feed/feed-news/rss"
 ],
 "NME": [
  "https://www.nme.com/feed"
 ],
 "Tsugi": [
  "https://www.tsugi.fr/feed/"
 ],
 "Radio Nova": [
  "https://www.nova.fr/feed/"
 ],
 "Bandcamp Daily": [
  "https://daily.bandcamp.com/feed"
 ],
 "Maddyness": [
  "https://www.maddyness.com/feed/"
 ],
 "Les Échos Entrepreneurs": [
  "https://services.lesechos.fr/rss/les-echos-entrepreneurs.xml"
 ],
 "TechCrunch Startups": [
  "https://techcrunch.com/category/startups/feed/"
 ],
 "Entrepreneur": [
  "https://www.entrepreneur.com/latest.rss"
 ],
 "J'aime les startups": [
  "https://www.jaimelesstartups.fr/feed/"
 ],
 "Sifted": [
  "https://sifted.eu/feed"
 ],
 "Spoon & Tamago": [
  "https://www.spoon-tamago.com/feed/"
 ],
 "Colossal": [
  "https://www.thisiscolossal.com/feed/"
 ],
 "Craftsmanship": [
  "https://craftsmanship.net/feed/"
 ],
 "Handmade Charlotte": [
  "https://www.handmadecharlotte.com/feed/"
 ],
 "Core77": [
  "https://feeds.feedburner.com/core77/blog"
 ],
 "The Craftsmanship Initiative": [
  "https://craftsmanship.net/articles/feed/"
 ],
 "The Guardian Long Read": [
  "https://www.theguardian.com/news/series/the-long-read/rss"
 ],
 "Aeon": [
  "https://aeon.co/feed.rss"
 ],
 "Longreads": [
  "https://longreads.com/feed/"
 ],
 "The New Yorker": [
  "https://www.newyorker.com/feed/magazine/rss"
 ],
 "Le Monde Les Décodeurs": [
  "https://www.lemonde.fr/les-decodeurs/rss_full.xml"
 ],
 "La Vie des idées": [
  "https://laviedesidees.fr/spip.php?page=backend"
 ],
 "iPhoneAddict": [
  "https://iphoneaddict.fr/feed/"
 ],
 "KultureGeek": [
  "https://feeds.feedburner.com/Kulturegeek?format=xml"
 ],
 "Numerama": [
  "https://www.numerama.com/feed/"
 ],
 "Frandroid": [
  "https://www.frandroid.com/feed/"
 ],
 "Paris ZigZag": [
  "https://www.pariszigzag.fr/feed/"
 ],
 "Generation Voyage": [
  "https://generationvoyage.fr/feed/"
 ],
 "Le Figaro Voyage": [
  "https://www.lefigaro.fr/rss/figaro_voyages.xml"
 ],
 "Journal du Design": [
  "https://www.journal-du-design.fr/design/feed/",
  "https://www.journal-du-design.fr/architecture/feed/"
 ],
 "FrenchWeb": [
  "https://www.frenchweb.fr/feed/"
 ],
 "Le Monde Cinéma": [
  "https://www.lemonde.fr/cinema/rss_full.xml"
 ],
 "Le Monde Musiques": [
  "https://www.lemonde.fr/musiques/rss_full.xml"
 ]
}));

function xmlText(str){
 return str.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp|rsquo|lsquo|rdquo|ldquo|hellip|ndash|mdash|laquo|raquo);/gi,(raw,k)=>{
  if(k.startsWith("#")){
   const n=k[1].toLowerCase()==="x"?parseInt(k.slice(2),16):Number(k.slice(1));
   return n>0&&n<=0x10ffff?String.fromCodePoint(n):"";
  }
  return ({amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" ",rsquo:"’",lsquo:"‘",rdquo:"”",ldquo:"“",hellip:"…",ndash:"–",mdash:"—",laquo:"«",raquo:"»"})[k.toLowerCase()]||raw;
 });
}
function field(item,name){
 const value=item.match(new RegExp("<"+name+"(?:\\s[^>]*)?>([\\s\\S]*?)</"+name+">","i"))?.[1]?.trim()||"";
 return value.startsWith("<![CDATA[")?value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1"):xmlText(value);
}
function plain(s){
 return xmlText(s.replace(/<(script|style|iframe|form|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi," ")
 .replace(/<\/(?:p|div|li|h[1-6]|blockquote)>|<br\s*\/?>/gi,"\n")
 .replace(/<[^>]+>/g," ")).split("\n").map(p=>p.replace(/\s+/g," ").trim()).filter(Boolean).join("\n\n").slice(0,50000);
}
function parse(xml){
 const rows=[];
 for(const m of xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi)){
  const item=m[2];
  const alt=[...item.matchAll(/<link\b[^>]*>/gi)].find(([tag])=>/href=/i.test(tag)&&(!/rel=/i.test(tag)||/rel=["']alternate["']/i.test(tag)));
  const url=xmlText(alt?.[0].match(/href=["']([^"']+)/i)?.[1]||field(item,"link")||field(item,"guid")).trim();
  if(!/^https?:\/\//i.test(url))continue;
  const text=["content:encoded","content","description","summary"].map(k=>plain(field(item,k))).sort((a,b)=>b.length-a.length)[0];
  if(text.length>=300)rows.push({url,text});
  if(rows.length>=30)break;
 }
 return rows;
}
async function retrieve(url){
 const r=await fetch(url,{headers:{Accept:"application/rss+xml, application/atom+xml, application/xml, text/xml","User-Agent":"DAILY/3.2 RSS reader"},signal:AbortSignal.timeout(6000)});
 if(!r.ok||!r.body)throw Error("Feed unavailable");
 const chunks=[];let total=0;
 for await(const part of r.body){
  total+=part.length;if(total>6000000)break;
  chunks.push(part);
 }
 return parse(Buffer.concat(chunks).toString("utf8"));
}
export default async function handler(req,res){
 if(req.method!=="GET")return res.status(405).end();
 const urls=feeds.get(req.query.source);
 if(!urls)return res.status(404).json({items:[]});
 const results=await Promise.allSettled(urls.map(retrieve));
 const items=results.flatMap(r=>r.status==="fulfilled"?r.value:[]);
 res.setHeader("Cache-Control",items.length?"public, max-age=120, s-maxage=900, stale-while-revalidate=900":"public, max-age=30, s-maxage=120");
 return res.status(200).json({items});
}
