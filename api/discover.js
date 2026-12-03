const SOURCES = [
  { name: "Journal du Design", category: "Design", url: "https://www.journal-du-design.fr/design/feed/", host: "journal-du-design.fr", limit: 6, preview: true },
  { name: "Journal du Design", category: "Design", url: "https://www.journal-du-design.fr/architecture/feed/", host: "journal-du-design.fr", limit: 6, preview: true },
  { name: "FrenchWeb", category: "Business", url: "https://www.frenchweb.fr/feed/", host: "frenchweb.fr", limit: 12 },
  { name: "Le Monde Cinéma", category: "Culture", url: "https://www.lemonde.fr/cinema/rss_full.xml", host: "lemonde.fr", limit: 10 },
  { name: "Le Monde Musiques", category: "Culture", url: "https://www.lemonde.fr/musiques/rss_full.xml", host: "lemonde.fr", limit: 10 }
];

function decode(value = "") {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/\s+/g, " ")
    .trim();
}

function tag(block, name) {
  const escaped = name.replace(":", "\\:");
  return decode((block.match(new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, "i")) || [])[1] || "");
}

function safeUrl(value, host) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (url.hostname === host || url.hostname === `www.${host}`) ? url.href : "";
  } catch { return ""; }
}

function imageFrom(item) {
  const image = (item.match(/<(?:media:content|media:thumbnail|enclosure)\b[^>]*url=["']([^"']+)["']/i) || [])[1] || "";
  try { return new URL(decode(image)).protocol === "https:" ? decode(image) : ""; }
  catch { return ""; }
}

function parse(xml, source) {
  return (xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) || []).map(item => {
    const url = safeUrl(tag(item, "link"), source.host);
    const title = tag(item, "title");
    const date = tag(item, "pubDate");
    let description = tag(item, "description").slice(0, 220);
    if (!description || description === title) description = `À découvrir sur ${source.name}.`;
    return {
      id: `${source.category.toLowerCase()}-${url}`, category: source.category,
      label: source.name.toUpperCase(), source: source.name,
      title, description, image: imageFrom(item), url, date, time: "À DÉCOUVRIR"
    };
  }).filter(article => article.title && article.url && Number.isFinite(Date.parse(article.date)))
    .filter(article => Date.now() - Date.parse(article.date) < 180 * 24 * 60 * 60 * 1000)
    .slice(0, source.limit);
}

async function addPreview(article) {
  try {
    const response = await fetch(article.url, { signal: AbortSignal.timeout(3500) });
    if (!response.ok) return article;
    const html = await response.text();
    const image = (html.match(/<meta[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["']/i) || [])[1] || "";
    if (/^https:\/\//.test(image)) article.image = decode(image);
  } catch {}
  return article;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=900, stale-while-revalidate=1800");
  const results = await Promise.all(SOURCES.map(async source => {
    try {
      const response = await fetch(source.url, { signal: AbortSignal.timeout(6500) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const articles = parse(await response.text(), source);
      if (source.preview) await Promise.all(articles.map(addPreview));
      return { source: source.name, category: source.category, articles };
    } catch (error) {
      return { source: source.name, category: source.category, articles: [], error: error.message };
    }
  }));
  const seen = new Set();
  const articles = results.flatMap(result => result.articles).filter(article => {
    if (seen.has(article.url)) return false;
    seen.add(article.url);
    return true;
  }).sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  res.status(200).json({ articles, count: articles.length, sources: results.map(({ source, category, articles, error }) => ({ source, category, count: articles.length, error: error || null })) });
}
