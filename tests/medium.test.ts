import { afterEach, expect, it, vi } from "vitest";
import { fetchMediumPosts } from "../lib/medium";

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
        `<item><title>Article</title><link>${link}</link><content:encoded><![CDATA[<img src="data:text/plain,test">]]></content:encoded></item>`
    )
    .join("");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(feed)));
  expect(await fetchMediumPosts()).toEqual([
    {
      title: "Article",
      link: "https://publication.example/article",
      image: "",
      date: "",
    },
  ]);
});
