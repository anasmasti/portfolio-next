import type { Metadata } from "next";
import { Suspense } from "react";
import VideoGallery from "../../components/feeds/VideoGallery";
import { Out } from "../../components/places/Out";
import Place from "../../components/places/Place";
import {
  fetchYouTubeVideos,
  YOUTUBE_CHANNEL_URL,
} from "../../lib/feeds/youtube";

export const metadata: Metadata = {
  title: "Muzvn00 · Gameplay",
  description: "Gameplay walkthroughs and cinematic edits by Muzvn00.",
  alternates: { canonical: "/youtube" },
};
async function LatestUploads() {
  // This page is kept for an hour, so a failure is left for the browser to retry.
  const videos = await fetchYouTubeVideos().catch(() => undefined);
  return <VideoGallery initialVideos={videos} />;
}

export default function YouTubePage() {
  return (
    <Place
      id="gameplay"
      intro={
        <>
          <p className="place-lead">
            Gameplay walkthroughs and cinematic edits. After hours I’m Muzvn00.
          </p>
          <p className="outs">
            <Out href={YOUTUBE_CHANNEL_URL}>Visit the channel</Out>
          </p>
        </>
      }
    >
      <section className="screens" aria-labelledby="uploads">
        <h2 id="uploads">Latest uploads</h2>
        <Suspense fallback={<p role="status">Loading videos…</p>}>
          <LatestUploads />
        </Suspense>
        <p className="quiet">
          Players connect to YouTube only when you choose to load a video.
        </p>
      </section>
    </Place>
  );
}
