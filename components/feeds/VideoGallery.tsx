"use client";
import { useFeed } from "./useFeed";
import Image from "next/image";
import { useState } from "react";
import { FiArrowUpRight, FiPlay, FiX } from "react-icons/fi";
import { videos as featuredVideos } from "../../lib/catalog/videos";
import type { GameplayVideo } from "../../lib/feeds/youtube";

export default function VideoGallery({
  initialVideos,
}: {
  initialVideos?: GameplayVideo[] | null;
}) {
  const { items: videos } = useFeed<GameplayVideo>(
    "/api/youtube",
    "videos",
    initialVideos
  );
  const [playing, setPlaying] = useState<string | null>(null);
  if (videos === undefined) return <p role="status">Loading videos…</p>;
  if (videos?.length === 0) return <p role="status">No public uploads yet.</p>;

  const displayedVideos: readonly GameplayVideo[] = videos ?? featuredVideos;
  return (
    <>
      {videos === null && (
        <p role="status">
          The latest uploads are unavailable. Showing featured videos.
        </p>
      )}
      <div className="video-grid">
        {displayedVideos.map((video) => (
          <article className="video-card" key={video.id}>
            <div className="video-stage">
              {playing === video.id ? (
                <>
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${video.id}?rel=0`}
                    title={video.title}
                    allow="encrypted-media; picture-in-picture; fullscreen"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                  <button
                    className="close-player"
                    aria-label={`Close ${video.game ?? video.title} player`}
                    onClick={() => setPlaying(null)}
                  >
                    <FiX />
                  </button>
                </>
              ) : (
                <button
                  className="video-cover"
                  onClick={() => setPlaying(video.id)}
                  aria-label={`Load player for ${video.title}`}
                >
                  <Image
                    src={video.image}
                    alt=""
                    fill
                    sizes="(max-width: 700px) 100vw, 50vw"
                    unoptimized={video.image.startsWith("https://")}
                  />
                  <span className="play-circle">
                    <FiPlay />
                  </span>
                  {video.format && (
                    <span className="video-format">{video.format}</span>
                  )}
                  {video.game && (
                    <span className="video-game">{video.game}</span>
                  )}
                </button>
              )}
            </div>
            <div className="video-description">
              <h2>{video.title}</h2>
              {video.detail && <p>{video.detail}</p>}
              <a
                href={`https://www.youtube.com/watch?v=${video.id}`}
                target="_blank"
                rel="noreferrer"
                className="text-link"
              >
                Watch on YouTube
                <FiArrowUpRight />
              </a>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
