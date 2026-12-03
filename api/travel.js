const SOURCES = [
  { name: "Generation Voyage", url: "https://generationvoyage.fr/feed/", host: "generationvoyage.fr" },
  { name: "Le Figaro Voyage", url: "https://www.lefigaro.fr/rss/figaro_voyages.xml", host: "lefigaro.fr" }
];
const DESTINATION_FEEDS = [
  { destination: "Thaïlande", url: "https://generationvoyage.fr/?s=thailande&feed=rss2" },
  { destination: "Japon", url: "https://generationvoyage.fr/?s=japon&feed=rss2" },
  { destination: "États-Unis", url: "https://generationvoyage.fr/?s=etats-unis&feed=rss2" },
  { destination: "Angleterre", url: "https://generationvoyage.fr/?s=angleterre&feed=rss2", guidesOnly: true },
  { destination: "Angleterre", url: "https://generationvoyage.fr/?s=londres&feed=rss2", guidesOnly: true },
  { destination: "Irlande", url: "https://generationvoyage.fr/?s=irlande&feed=rss2", guidesOnly: true },
  { destination: "Écosse", url: "https://generationvoyage.fr/?s=ecosse&feed=rss2", guidesOnly: true }
];

function decode(value = "") {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&rsquo;/g, "’")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tag(block, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return decode((block.match(new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, "i")) || [])[1] || "");
}

function validUrl(value, host) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (url.hostname === host || url.hostname === `www.${host}`) ? url.href : "";
  } catch { return ""; }
}

function destination(text) {
  if (/thaïlande|thailande|bangkok|phuket|krabi|chiang mai|koh samui|îles surin|iles surin/i.test(text)) return "Thaïlande";
  if (/japon|japan|tokyo|kyoto|osaka|hokkaido|okinawa|fukuoka/i.test(text)) return "Japon";
  if (/états-unis|etats-unis|united states|new york|californie|california|floride|florida|los angeles|san francisco|hawai|arizona|las vegas/i.test(text)) return "États-Unis";
  if (/écosse|ecosse|highlands|édimbourg|edimbourg|inverness|glasgow/i.test(text)) return "Écosse";
  if (/irlande|dublin|belfast|cork|galway/i.test(text)) return "Irlande";
  if (/angleterre|londres|london|cornouailles|oxford|york|bath/i.test(text)) return "Angleterre";
  return "Ailleurs";
}

function parse(xml, source, maxAgeDays = 180, limit = 15) {
  const items = xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) || [];
  return items.map(item => {
    const title = tag(item, "title");
    const url = validUrl(tag(item, "link"), source.host);
    const date = tag(item, "pubDate");
    const description = tag(item, "description")
      .replace(/\s*Cet article\s+.*$/i, "")
      .replace(/\s*\[\s*…\s*\]\s*$/, "")
      .slice(0, 240);
    const image = validUrl((item.match(/<media:content\b[^>]*url=["']([^"']+)["']/i) || [])[1] || "", source.name === "Generation Voyage" ? "cdn.generationvoyage.fr" : "i.f1g.fr");
    return {
      id: `travel-${url}`, category: "Voyage", label: source.name.toUpperCase(), source: source.name,
      title, description, image, url, date, destination: source.destination || destination(`${title} ${description}`), time: "À DÉCOUVRIR"
    };
  }).filter(article => article.title && article.url && Number.isFinite(Date.parse(article.date)))
    .filter(article => !source.guidesOnly || !/\/(activites|attraction|tourisme)\//i.test(article.url))
    .filter(article => Date.now() - Date.parse(article.date) < maxAgeDays * 24 * 60 * 60 * 1000)
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, limit);
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=900, stale-while-revalidate=1800");
  const feeds = [...SOURCES, ...DESTINATION_FEEDS.map(feed => ({ ...SOURCES[0], ...feed }))];
  const results = await Promise.all(feeds.map(async source => {
    try {
      const response = await fetch(source.url, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return { source: source.name, articles: parse(await response.text(), source, source.destination ? 730 : 180, source.destination ? 6 : 15) };
    } catch (error) {
      return { source: source.name, articles: [], error: error.message };
    }
  }));
  const seen = new Set();
  const articles = results.flatMap(result => result.articles).filter(article => {
    if (seen.has(article.url)) return false;
    seen.add(article.url);
    return true;
  })
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  res.status(200).json({ articles, count: articles.length, sources: SOURCES.map(source => ({
    source: source.name,
    count: articles.filter(article => article.source === source.name).length,
    error: results.filter(result => result.source === source.name).map(result => result.error).filter(Boolean).join("; ") || null
  })) });
}
