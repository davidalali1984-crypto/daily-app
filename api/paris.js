const SOURCES = [
  { name: "Time Out Paris", url: "https://www.timeout.fr/paris/news_sitemap.xml" },
  { name: "Paris ZigZag", url: "https://www.pariszigzag.fr/feed/" },
  { name: "Le Bonbon", url: "https://www.lebonbon.fr/sitemap-20.xml" }
];

function decode(value = "") {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/\\'/g, "'")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tag(block, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = block.match(new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, "i"));
  return match ? decode(match[1]) : "";
}

function validUrl(value, host) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (url.hostname === host || url.hostname === `www.${host}`) ? url.href : "";
  } catch {
    return "";
  }
}

function imageFrom(block) {
  const match = block.match(/<(?:media:content|media:thumbnail|enclosure|img)\b[^>]*(?:url|src)=["']([^"']+)["']/i);
  return match && /^https:\/\//.test(match[1]) ? decode(match[1]) : "";
}

async function loadZigZag() {
  const response = await fetch(SOURCES[1].url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const xml = await response.text();
  const items = xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) || [];
  return items.slice(0, 15).map(item => ({
    id: `paris-${tag(item, "guid") || tag(item, "link")}`,
    category: "Paris",
    label: "PARIS ZIGZAG",
    source: "Paris ZigZag",
    title: tag(item, "title"),
    description: tag(item, "description").slice(0, 240),
    image: imageFrom(item),
    url: validUrl(tag(item, "link"), "pariszigzag.fr"),
    date: tag(item, "pubDate"),
    time: "À DÉCOUVRIR"
  })).filter(article => article.title && article.url);
}

async function loadTimeOut() {
  const response = await fetch(SOURCES[0].url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const xml = await response.text();
  const entries = (xml.match(/<url>[\s\S]*?<\/url>/gi) || []).slice(0, 12);
  return Promise.all(entries.map(async entry => {
    const url = validUrl(tag(entry, "loc"), "timeout.fr");
    if (!url) return null;
    let description = "Une nouvelle adresse ou sortie parisienne à découvrir.";
    let image = "";
    try {
      const page = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (page.ok) {
        const html = await page.text();
        description = decode((html.match(/<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([^"']+)["']/i) || [])[1] || description).slice(0, 240);
        image = decode((html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) || [])[1] || "");
      }
    } catch {}
    return {
      id: `paris-${url}`,
      category: "Paris",
      label: "TIME OUT PARIS",
      source: "Time Out Paris",
      title: tag(entry, "news:title"),
      description,
      image: /^https:\/\//.test(image) ? image : "",
      url,
      date: tag(entry, "news:publication_date"),
      time: "À DÉCOUVRIR"
    };
  })).then(articles => articles.filter(article => article?.title));
}

async function loadBonbon() {
  const response = await fetch(SOURCES[2].url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const xml = await response.text();
  const entries = [];
  let scanned = 0;
  for (const match of xml.matchAll(/<url>[\s\S]*?<\/url>/gi)) {
    if (++scanned > 500) break;
    const url = validUrl(tag(match[0], "loc"), "lebonbon.fr");
    if (!/^https:\/\/www\.lebonbon\.fr\/paris\/(?:culture|loisirs|les-tops-spots|les-tops-culture|actu|food-et-drink)\/[^/]*-[^/]*\/$/.test(url)) continue;
    entries.push({ url, date: tag(match[0], "lastmod") });
  }
  entries.sort((a, b) => new Date(b.date) - new Date(a.date));
  return Promise.all(entries.slice(0, 16).map(async entry => {
    try {
      const page = await fetch(entry.url, { signal: AbortSignal.timeout(6000) });
      if (!page.ok) return null;
      const html = await page.text();
      const title = decode((html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) || [])[1] || "");
      const description = decode((html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) || [])[1] || "").slice(0, 240);
      const image = decode((html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) || [])[1] || "");
      const published = (html.match(/"datePublished":"([^"]+)"/) || [])[1];
      return title && published ? {
        id: `paris-${entry.url}`,
        category: "Paris",
        label: "LE BONBON",
        source: "Le Bonbon",
        title,
        description,
        image: /^https:\/\//.test(image) ? image : "",
        url: entry.url,
        date: published,
        time: "À DÉCOUVRIR"
      } : null;
    } catch {
      return null;
    }
  })).then(articles => articles.filter(Boolean).slice(0, 12));
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=900, stale-while-revalidate=1800");
  const results = await Promise.all(SOURCES.map(async (source, index) => {
    try {
      const articles = await (index === 0 ? loadTimeOut() : index === 1 ? loadZigZag() : loadBonbon());
      return { source: source.name, articles };
    } catch (error) {
      return { source: source.name, articles: [], error: error.message };
    }
  }));
  const articles = results.flatMap(result => result.articles)
    .filter((article, index, all) => all.findIndex(other => other.url === article.url) === index)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  res.status(200).json({ articles, count: articles.length, sources: results.map(({ source, articles, error }) => ({ source, count: articles.length, error: error || null })) });
}
