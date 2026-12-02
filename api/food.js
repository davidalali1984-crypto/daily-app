
const CHANNELS = [
  {
    name: "Whoogy's",
    handle: "Whoogys"
  },
  {
    name: "Mr Nouilles",
    handle: "mr.nouilles"
  },
  {
    name: "Philippe Etchebest",
    handle: "ChefEtchebest",
    channelId: "UCO5U-JvGcz9B6ZoWvW77Tng"
  },
  {
    name: "LoulouKitchen",
    handle: "louloukitchen"
  },
  {
    name: "France Inter",
    handle: "FranceInter",
    channelId: "UCJldRgT_D7Am-ErRHQZ90uw",
    filter: "gaudry"
  }
];

const PODCASTS = [
  { name: "Le marché de François-Régis Gaudry", url: "https://radiofrance-podcast.net/podcast09/podcast_14440b39-baff-410c-8897-3b2833f3d502.xml" },
  { name: "On va déguster", url: "https://radiofrance-podcast.net/podcast09/podcast_bc42377a-4654-4428-98df-1d16b748e580.xml" }
];

async function getPodcasts(feed) {
  const response = await fetch(feed.url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`Flux podcast indisponible : ${response.status}`);
  const xml = await response.text();
  if (getTag(xml, "title") !== feed.name) throw new Error("Émission inattendue dans le flux");
  const items = xml.match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item>/gi) || [];
  return items.filter(item => /gaudry/i.test(getTag(item, "itunes:author"))).map(item => ({
    id: `radiofrance-${getTag(item, "guid") || getTag(item, "link")}`,
    category: "Food",
    label: "FRANÇOIS-RÉGIS GAUDRY",
    source: "France Inter",
    creator: "François-Régis Gaudry",
    title: getTag(item, "title"),
    description: getTag(item, "description").split("Vous aimez ce podcast")[0].slice(0, 240),
    image: decode((item.match(/<itunes:image[^>]*href="([^"]+)"/) || [])[1] || ""),
    url: getTag(item, "link"),
    date: getTag(item, "pubDate"),
    time: "PODCAST",
    type: "audio"
  })).filter(item => item.title && item.url.startsWith("https://www.radiofrance.fr/")).slice(0, 15);
}

function decode(value = "") {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function getTag(block, name) {
  const escaped = name.replace(":", "\\:");
  const match = block.match(
    new RegExp(`<${escaped}[^>]*>([\\s\\S]*?)<\\/${escaped}>`, "i")
  );
  return match ? decode(match[1]) : "";
}

async function getChannelId(handle) {
  const response = await fetch(`https://www.youtube.com/@${handle}`, {
    headers: { "User-Agent": "Mozilla/5.0" },
    signal: AbortSignal.timeout(5000)
  });

  if (!response.ok) {
    throw new Error(`Chaîne YouTube inaccessible : ${handle}`);
  }

  const html = await response.text();
  const match =
    html.match(/"channelId":"(UC[\w-]+)"/) ||
    html.match(/youtube\.com\/channel\/(UC[\w-]+)/);

  if (!match) {
    throw new Error(`Identifiant YouTube introuvable : ${handle}`);
  }

  return match[1];
}

async function getVideos(channel) {
  
function cleanDescription(text = "") {
  return text
    .replace(/https?:\/\/\S+/g, "")
    .replace(/https?:/g, "")
    .replace(/👉|👇|➡️|🔗/g, "")
    .replace(/(ingrédients|ingredients)\s*:[\s\S]*/i, "")
    .replace(/(mon nouveau livre|livre disponible|lien en bio)[\s\S]*/i, "")
    .replace(/[#@][\w]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
}

  const channelId = channel.channelId || await getChannelId(channel.handle);
  const url = `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`;

  const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) {
    throw new Error(`Flux vidéo indisponible : ${channel.name}`);
  }

  const xml = await response.text();
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];

  return entries.map(entry => {
    const videoId = getTag(entry, "yt:videoId");
    const title = getTag(entry, "title");
    const description = getTag(entry, "media:description");
    const published = getTag(entry, "published");
    const thumbnail = entry.match(/<media:thumbnail[^>]+url="([^"]+)"/);

    return {
      id: `youtube-${videoId}`,
      category: "Food",
      label: channel.name.toUpperCase(),
      source: channel.name,
      title,
      description: `Nouvelle vidéo de ${channel.name} à découvrir.`,
      searchText: description,
      image: thumbnail ? thumbnail[1] : `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      url: `https://www.youtube.com/watch?v=${videoId}`,
      date: published,
      time: "VIDÉO",
      type: "video"
    };
  }).filter(video => video.title && video.id !== "youtube-");
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "s-maxage=900, stale-while-revalidate=1800");

  const results = await Promise.all(
    [...CHANNELS, ...PODCASTS].map(async channel => {
      try {
        if (channel.url) {
          const articles = await getPodcasts(channel);
          return { source: channel.name, articles };
        }
        const videos = await getVideos(channel);

        if (channel.filter) {
          const articles = videos.filter(video =>
            `${video.title} ${video.searchText || ""}`.toLowerCase().includes(channel.filter)
          ).map(({ searchText, ...video }) => ({ ...video, creator: "François-Régis Gaudry", label: "FRANÇOIS-RÉGIS GAUDRY" }));
          return { source: channel.name, articles, scanned: videos.length };
        }

        return { source: channel.name, articles: videos.map(({ searchText, ...video }) => video) };
      } catch (error) {
        return { source: channel.name, articles: [], error: error.message };
      }
    })
  );

  const articles = results
    .flatMap(result => result.articles)
    .filter((article, index, all) => all.findIndex(other => other.id === article.id) === index)
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  return res.status(200).json({
    articles,
    count: articles.length,
    sources: results.map(({ source, articles, error, scanned }) => ({ source, count: articles.length, error: error || null, scanned }))
  });
}

