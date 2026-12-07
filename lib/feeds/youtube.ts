import { fetchFeed, readXmlEntries, readXmlText } from "./feed";

export const YOUTUBE_CHANNEL_URL = "https://www.youtube.com/@muzvn00";
const CHANNEL_ID = "UCbrGRVe5PGOQMhKoQn81kuA";
const FEED_URL = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`;

export type GameplayVideo = {
  id: string;
  title: string;
  image: string;
  detail: string;
  game?: string;
  format?: string;
};

export async function fetchYouTubeVideos(): Promise<GameplayVideo[]> {
  const xml = await fetchFeed(FEED_URL);
  const channelId = readXmlText(xml, "yt:channelId").replace(/^UC/, "");
  if (!/<feed[\s>]/.test(xml) || channelId !== CHANNEL_ID.slice(2)) {
    throw new Error("Invalid YouTube channel feed");
  }

  const videos = new Map<string, GameplayVideo>();
  for (const entry of readXmlEntries(xml, "entry")) {
    const id = readXmlText(entry, "yt:videoId");
    const title = readXmlText(entry, "title");
    if (!/^[\w-]{11}$/.test(id) || !title || videos.has(id)) continue;

    videos.set(id, {
      id,
      title,
      image: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      detail: readXmlText(entry, "media:description").split(/\r?\n/, 1)[0],
    });
  }

  return [...videos.values()];
}
