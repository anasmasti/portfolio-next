import type { Metadata } from "next";
import { FiArrowUpRight, FiYoutube } from "react-icons/fi";
import VideoGallery from "../../components/site/VideoGallery";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Muzvn00 · Gameplay",
  alternates: { canonical: "/youtube" },
};
export default function YouTubePage() {
  return (
    <div className="content-wrap page-content youtube-page">
      <div className="channel-heading">
        <span className="eyebrow">
          <span className="status-dot" /> THE OTHER SIDE OF ANAS MASTI
        </span>
        <h1 className="wordmark">
          Muzvn<span className="slashed-zero">0</span>
          <span className="slashed-zero">0</span>
          <span className="title-period">.</span>
        </h1>
        <p>
          New worlds. Same curiosity.
          <br />
          Cinematic gameplay from the other side of the screen.
        </p>
        <a
          href="https://www.youtube.com/@muzvn00"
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
        <span className="eyebrow">01 / THE LATEST EXPLORATIONS</span>
        <span className="quiet-label">APPLE M1 PRO · 4K</span>
      </div>
      <VideoGallery />
      <p className="player-note">
        Players connect to YouTube only when you choose to load a video.
      </p>
    </div>
  );
}
