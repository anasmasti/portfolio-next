"use client";
import Image from "next/image";
import { useState } from "react";
import { FiPlay } from "react-icons/fi";
import { videos as featuredVideos } from "../../lib/catalog/videos";
import type { GameplayVideo } from "../../lib/feeds/youtube";
import { Out } from "../places/Out";
import { useFeed } from "./useFeed";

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

  const shown: readonly GameplayVideo[] = videos ?? featuredVideos;
  return (
    <>
      {videos === null && (
        <p role="status">
          The latest uploads are unavailable. Showing featured videos.
        </p>
      )}
      <div className="videos">
        {shown.map((video, index) => (
          <article className="video" key={video.id}>
            <div className="video-screen">
              {playing === video.id ? (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${video.id}?rel=0`}
                  title={video.title}
                  allow="encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              ) : (
                <button
                  type="button"
                  className="video-cover"
                  onClick={() => setPlaying(video.id)}
                  aria-label={`Load player for ${video.title}`}
                >
                  <Image
                    src={video.image}
                    alt=""
                    fill
                    sizes={index ? "(max-width: 700px) 100vw, 440px" : "100vw"}
                    unoptimized={video.image.startsWith("https://")}
                  />
                  <span className="video-play">
                    <FiPlay aria-hidden="true" />
                  </span>
                </button>
              )}
            </div>
            <div>
              <h3>{video.title}</h3>
              {video.detail && <p>{video.detail}</p>}
              <Out href={`https://www.youtube.com/watch?v=${video.id}`}>
                Watch on YouTube
              </Out>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
