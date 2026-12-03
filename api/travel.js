const SOURCES = [
  { name: "Generation Voyage", url: "https://generationvoyage.fr/feed/", host: "generationvoyage.fr" },
  { name: "Le Figaro Voyage", url: "https://www.lefigaro.fr/rss/figaro_voyages.xml", host: "lefigaro.fr" }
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
  return "Ailleurs";
}

function parse(xml, source) {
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
      title, description, image, url, date, destination: destination(`${title} ${description}`), time: "À DÉCOUVRIR"
    };
  }).filter(article => article.title && article.url && Number.isFinite(Date.parse(article.date)))
    .filter(article => Date.now() - Date.parse(article.date) < 180 * 24 * 60 * 60 * 1000)
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, 15);
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=900, stale-while-revalidate=1800");
  const results = await Promise.all(SOURCES.map(async source => {
    try {
      const response = await fetch(source.url, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return { source: source.name, articles: parse(await response.text(), source) };
    } catch (error) {
      return { source: source.name, articles: [], error: error.message };
    }
  }));
  const articles = results.flatMap(result => result.articles)
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  res.status(200).json({ articles, count: articles.length, sources: results.map(({ source, articles, error }) => ({ source, count: articles.length, error: error || null })) });
}
