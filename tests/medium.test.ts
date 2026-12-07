import { afterEach, expect, it, vi } from "vitest";
import { fetchMediumPosts } from "../lib/feeds/medium";

afterEach(() => vi.unstubAllGlobals());

it("keeps HTTPS publication links and drops unsafe destinations from the feed", async () => {
  const links = [
    "https://publication.example/article?source=rss",
    "javascript:void(0)",
    "https://reader:password@publication.example/article",
    "https://",
  ];
  const feed = links
    .map(
      (link) =>
        `<item><title><![CDATA[Node.js & PM2]]></title><link>${link}</link><content:encoded><![CDATA[<img src="data:text/plain,test">]]></content:encoded></item>`
    )
    .join("");
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        new Response(`<rss version="2.0"><channel>${feed}</channel></rss>`)
      )
  );
  expect(await fetchMediumPosts()).toEqual([
    {
      title: "Node.js & PM2",
      link: "https://publication.example/article",
      image: "",
      date: "",
    },
  ]);
});
