// One cacheable read of the shared, pre-translated edition. No arbitrary upstream URLs.
const target="https://raw.githubusercontent.com/davidalali1984-crypto/daily-app/daily-editions/edition.json?format=2";
export default async function handler(req,res){
 if(req.method!=="GET")return res.status(405).end();
 try{
  const upstream=await fetch(target,{signal:AbortSignal.timeout(10000)});
  if(!upstream.ok)throw Error(String(upstream.status));
  const {generatedAt,sources,articles}=await upstream.json();
  if(!Array.isArray(articles)||!articles.length||!Array.isArray(sources))throw Error("Invalid edition");
  for(const a of articles){
   if(a.language==="en"){
    a.title=a.title.replaceAll("▁"," ");
    a.description=(a.description||"").replaceAll("▁"," ");
   }
  }
  res.setHeader("Cache-Control","public, max-age=60, s-maxage=600, stale-while-revalidate=1800");
  if(req.query?.view==="status"){
   const english=articles.filter(a=>a.language==="en");
   const topics=[...new Set(sources.map(s=>s.category))].map(category=>[category,articles.filter(a=>a.category===category).length]);
   return res.json({generatedAt,total:articles.length,active:sources.filter(s=>s.count).length,english:english.length,translated:english.filter(a=>a.title!==a.originalTitle).length,topics,sources,sample:english.slice(0,4)});
  }
  return res.json({generatedAt,sources,articles});
 }catch(error){
  console.warn("DAILY edition:",error.message);
  res.setHeader("Cache-Control","no-store");
  return res.status(503).json({error:"Édition indisponible"});
 }
}
