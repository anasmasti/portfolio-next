"use client";
import { useEffect, useState } from "react";
import {
  FiArrowLeft,
  FiArrowRight,
  FiExternalLink,
  FiRadio,
} from "react-icons/fi";
import type { MediumPost } from "../../lib/medium";
export default function WritingStation() {
  const [posts, setPosts] = useState<MediumPost[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/medium", { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error("feed");
        return r.json();
      })
      .then((data) => setPosts(Array.isArray(data.posts) ? data.posts : []))
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [retry]);
  const post = posts[index];
  return (
    <div className="writing-station">
      <div className="broadcast-dish" aria-hidden="true">
        <i />
        <i />
        <i />
        <FiRadio />
      </div>
      <div className="broadcast-console">
        <span className="world-kicker">ANAS / MEDIUM FREQUENCIES</span>
        <div className="frequency-scale" aria-hidden="true">
          {Array.from({ length: 35 }, (_, i) => (
            <i key={i} className={i === index * 7 ? "tuned" : ""} />
          ))}
        </div>
        {loading ? (
          <p role="status">Finding a signal…</p>
        ) : post ? (
          <article key={post.link} className="broadcast-story">
            <span>
              {post.date} · SIGNAL {String(index + 1).padStart(2, "0")}
            </span>
            <h2>{post.title}</h2>
            <a href={post.link} target="_blank" rel="noreferrer">
              Read on Medium <FiExternalLink />
            </a>
          </article>
        ) : (
          <div role="status">
            <p>The feed is quiet right now.</p>
            <a
              href="https://anasmasti.medium.com/"
              target="_blank"
              rel="noreferrer"
            >
              Visit my Medium
            </a>
            <button
              onClick={() => {
                setLoading(true);
                setRetry((v) => v + 1);
              }}
            >
              Retry signal
            </button>
          </div>
        )}
        <div className="tuner-controls">
          <button
            disabled={!posts.length}
            aria-label="Previous article"
            onClick={() =>
              setIndex((v) => (v - 1 + posts.length) % posts.length)
            }
          >
            <FiArrowLeft />
          </button>
          <span>TUNE THE FREQUENCY</span>
          <button
            disabled={!posts.length}
            aria-label="Next article"
            onClick={() => setIndex((v) => (v + 1) % posts.length)}
          >
            <FiArrowRight />
          </button>
        </div>
        <a
          className="medium-profile"
          href="https://anasmasti.medium.com/"
          target="_blank"
          rel="noreferrer"
        >
          All my writing ↗
        </a>
      </div>
    </div>
  );
}
