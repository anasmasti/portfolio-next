"use client";
import Image from "next/image";
import { useState } from "react";
import { FiArrowUpRight, FiPlay, FiX } from "react-icons/fi";
import { videos } from "../../lib/portfolio";
export default function VideoGallery() {
  const [playing, setPlaying] = useState<string | null>(null);
  return (
    <div className="video-grid">
      {videos.map((video) => (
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
                  aria-label={`Close ${video.game} player`}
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
                  alt={`${video.game} gameplay thumbnail`}
                  fill
                  sizes="(max-width: 700px) 100vw, 50vw"
                />
                <span className="play-circle">
                  <FiPlay />
                </span>
                <span className="video-format">{video.format}</span>
                <span className="video-game">{video.game}</span>
              </button>
            )}
          </div>
          <div className="video-description">
            <span className="eyebrow">APPLE M1 PRO / GAMEPLAY</span>
            <h2>{video.title}</h2>
            <p>{video.detail}</p>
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
  );
}
