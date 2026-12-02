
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
    name: "LoulouKitchen",
    handle: "louloukitchen"
  },
  {
    name: "France Inter",
    handle: "FranceInter",
    filter: "gaudry"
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
    headers: { "User-Agent": "Mozilla/5.0" }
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

  const channelId = await getChannelId(channel.handle);
  const url = `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`;

  const response = await fetch(url);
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
    CHANNELS.map(async channel => {
      try {
        const videos = await getVideos(channel);

        if (channel.filter) {
          return videos.filter(video =>
            `${video.title} ${video.searchText || ""}`.toLowerCase().includes(channel.filter)
          ).map(({ searchText, ...video }) => video);
        }

        return videos;
      } catch (error) {
        return [];
      }
    })
  );

  const articles = results
    .flat()
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 30);

  return res.status(200).json({
    articles,
    count: articles.length
  });
}

