import type { Metadata } from "next";
import { Suspense } from "react";
import { FiArrowUpRight, FiYoutube } from "react-icons/fi";
import VideoGallery from "../../components/feeds/VideoGallery";
import {
  fetchYouTubeVideos,
  YOUTUBE_CHANNEL_URL,
} from "../../lib/feeds/youtube";

export const metadata: Metadata = {
  title: "Muzvn00 · Gameplay",
  alternates: { canonical: "/youtube" },
};
async function LatestUploads() {
  const videos = await fetchYouTubeVideos().catch(() => null);
  return <VideoGallery initialVideos={videos} />;
}

export default function YouTubePage() {
  return (
    <div className="content-wrap page-content youtube-page">
      <div className="channel-heading">
        <span className="eyebrow">Gameplay by Anas Masti</span>
        <h1 className="wordmark">
          Muzvn<span className="slashed-zero">0</span>
          <span className="slashed-zero">0</span>
          <span className="title-period">.</span>
        </h1>
        <p>Gameplay walkthroughs and cinematic edits.</p>
        <a
          href={YOUTUBE_CHANNEL_URL}
          target="_blank"
          rel="noreferrer"
          className="button button-primary"
        >
          <FiYoutube />
          Visit the channel
          <FiArrowUpRight />
        </a>
      </div>
      <div className="section-heading video-section-heading">
        <h2>Latest uploads</h2>
      </div>
      <Suspense fallback={<p role="status">Loading videos…</p>}>
        <LatestUploads />
      </Suspense>
      <p className="player-note">
        Players connect to YouTube only when you choose to load a video.
      </p>
    </div>
  );
}
