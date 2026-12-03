
const FEEDS = [
  {
    source: "iPhoneAddict",
    url: "https://iphoneaddict.fr/feed/"
  },
  {
    source: "KultureGeek",
    url: "https://feeds.feedburner.com/Kulturegeek?format=xml"
  },
  {
    source: "Numerama",
    url: "https://www.numerama.com/feed/"
  },
  {
    source: "Frandroid",
    url: "https://www.frandroid.com/feed/"
  }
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
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tag(block, name) {
  const escaped = name.replace(":", "\\:");
  const match = block.match(
    new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, "i")
  );
  return match ? decode(match[1]) : "";
}

function imageFromRSS(block) {
  const patterns = [
    /<(?:media:content|media:thumbnail|enclosure)[^>]*url=["']([^"']+)["']/i,
    /<itunes:image[^>]*href=["']([^"']+)["']/i,
    /<img[^>]+src=["']([^"']+)["']/i
  ];

  for (const pattern of patterns) {
    const match = block.match(pattern);
    if (match) return match[1];
  }

  return "";
}

function imageFromPage(html) {
  const patterns = [
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
    /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match) return match[1].replace(/&amp;/g, "&");
  }

  return "";
}

function validImage(url) {
  try {
    const parsed = new URL(url);
    return ["http:", "https:"].includes(parsed.protocol) ? url : "";
  } catch {
    return "";
  }
}

async function fetchPageImage(url) {
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; DAILY/1.0)",
        "Accept": "text/html"
      },
      signal: AbortSignal.timeout(5000)
    });

    if (!response.ok) return "";

    const html = await response.text();
    return validImage(imageFromPage(html));
  } catch {
    return "";
  }
}

function parseFeed(xml, source) {
  const items = xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) || [];

  return items.map(item => {
    const title = tag(item, "title");
    const link = tag(item, "link");
    const description = tag(item, "description");
    const content = tag(item, "content:encoded");
    const date = tag(item, "pubDate") || tag(item, "dc:date");

    return {
      id: link || `${source}-${title}`,
      category: "Tech & IA",
      label: source.toUpperCase(),
      title,
      description: (description || content || title).slice(0, 240),
      detail: description || content || title,
      time: "ACTUALITÉ",
      source,
      url: link,
      image: validImage(imageFromRSS(item)),
      date: date || ""
    };
  }).filter(article => article.title && article.url)
    .filter(article => source !== "Numerama" || /^https:\/\/www\.numerama\.com\/(?:tech|cyberguerre)\//.test(article.url))
    .filter(article => source !== "Frandroid" || !/^https:\/\/www\.frandroid\.com\/(?:bons-plans|guide-dachat|humanoid\/concours)\//.test(article.url))
    .slice(0, 10);
}

async function loadSource(feed) {
  try {
    const response = await fetch(feed.url, {
      headers: { "User-Agent": "DAILY-App/1.0" },
      signal: AbortSignal.timeout(8000)
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const xml = await response.text();
    const articles = parseFeed(xml, feed.source);

    return { source: feed.source, articles };
  } catch (error) {
    return {
      source: feed.source,
      articles: [],
      error: error.message
    };
  }
}

export default async function handler(req, res) {
  res.setHeader(
    "Cache-Control",
    "s-maxage=300, stale-while-revalidate=600"
  );

  const results = await Promise.all(FEEDS.map(loadSource));

  let articles = results
    .flatMap(result => result.articles)
    .sort((a, b) =>
      new Date(b.date || 0) - new Date(a.date || 0)
    )
    .slice(0, 40);

  // Recherche de photos sur les pages des articles
  // uniquement lorsque le flux RSS n'en fournit pas.
  const missingImages = articles
    .filter(article => !article.image)
    .slice(0, 12);

  const images = await Promise.all(
    missingImages.map(article => fetchPageImage(article.url))
  );

  missingImages.forEach((article, index) => {
    article.image = images[index] || "";
  });

  res.status(200).json({
    articles,
    sources: results.map(({ source, error }) => ({
      source,
      error: error || null
    }))
  });
}
