import { fetchFeed, readXmlEntries, readXmlText } from "./feed";

export type MediumPost = {
  title: string;
  link: string;
  image: string;
  date: string;
};

export const MEDIUM_URL = "https://anasmasti.medium.com/";
const FEED_URL = `${MEDIUM_URL}feed`;
const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function publicHttpsLink(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.href
      : "";
  } catch {
    return "";
  }
}

function extractImageFromContent(content: string) {
  const pattern = /<img[^>]+src="([^"]+)"/i;
  const match = pattern.exec(content);
  return match ? publicHttpsLink(match[1]) : "";
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return dateFormat.format(date);
}

export async function fetchMediumPosts(): Promise<MediumPost[]> {
  const xml = await fetchFeed(FEED_URL);
  if (!/<rss[\s>]/.test(xml)) throw new Error("Invalid Medium RSS feed");

  return readXmlEntries(xml, "item")
    .map((item) => ({
      title: readXmlText(item, "title"),
      link: publicHttpsLink(readXmlText(item, "link").split("?")[0]),
      image: extractImageFromContent(readXmlText(item, "content:encoded")),
      date: formatDate(readXmlText(item, "pubDate")),
    }))
    .filter((post) => post.title && post.link);
}
