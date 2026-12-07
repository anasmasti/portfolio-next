import { afterEach, expect, it, vi } from "vitest";
import { fetchYouTubeVideos } from "../lib/feeds/youtube";

afterEach(() => vi.unstubAllGlobals());

it("reads the channel feed and builds thumbnails only for valid video IDs", async () => {
  const feed = `
    <feed xmlns:yt="http://www.youtube.com/xml/schemas/2015"
          xmlns:media="http://search.yahoo.com/mrss/">
      <yt:channelId>brGRVe5PGOQMhKoQn81kuA</yt:channelId>
      <entry>
        <yt:videoId>9ZOUHiRt_a8</yt:videoId>
        <yt:channelId>UCbrGRVe5PGOQMhKoQn81kuA</yt:channelId>
        <title>Driving &amp; exploring &#x2014; 4K</title>
        <media:description><![CDATA[Truck simulator & more
#gameplay]]></media:description>
      </entry>
      <entry>
        <yt:videoId>not/a/video</yt:videoId>
        <title>Bad feed entry</title>
      </entry>
    </feed>
  `;
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(feed)));

  expect(await fetchYouTubeVideos()).toEqual([
    {
      id: "9ZOUHiRt_a8",
      title: "Driving & exploring — 4K",
      image: "https://i.ytimg.com/vi/9ZOUHiRt_a8/hqdefault.jpg",
      detail: "Truck simulator & more",
    },
  ]);
});

it("treats a non-feed response as an outage", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response("<html></html>"))
  );
  await expect(fetchYouTubeVideos()).rejects.toThrow(
    "Invalid YouTube channel feed"
  );
});
