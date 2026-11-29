
const FEEDS = [
  {
    source: "iPhoneAddict",
    url: "https://iphoneaddict.fr/feed/"
  },
  {
    source: "KultureGeek",
    url: "https://feeds.feedburner.com/Kulturegeek?format=xml"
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
    .replace(/&#(\d+);/g, (_, n) =>
      String.fromCodePoint(Number(n))
    )
    .replace(/&#x([0-9a-f]+);/gi, (_, n) =>
      String.fromCodePoint(parseInt(n, 16))
    )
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

function imageFrom(block) {
  const media = block.match(
    /<(?:media:content|media:thumbnail|enclosure)[^>]*url=["']([^"']+)["']/i
  );
  if (media) return media[1];

  const html = block.match(/<img[^>]+src=["']([^"']+)["']/i);
  return html ? html[1] : "";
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
      image: imageFrom(item),
      date: date || ""
    };
  }).filter(article => article.title && article.url);
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");

  const results = await Promise.all(
    FEEDS.map(async feed => {
      try {
        const response = await fetch(feed.url, {
          headers: { "User-Agent": "DAILY-App/1.0" }
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const xml = await response.text();

        return {
          source: feed.source,
          articles: parseFeed(xml, feed.source)
        };
      } catch (error) {
        return {
          source: feed.source,
          articles: [],
          error: error.message
        };
      }
    })
  );

  const articles = results
    .flatMap(result => result.articles)
    .sort((a, b) => {
      return new Date(b.date || 0) - new Date(a.date || 0);
    })
    .slice(0, 40);

  res.status(200).json({
    articles,
    sources: results.map(({ source, error }) => ({
      source,
      error: error || null
    }))
  });
}

