"use client";
import { useState } from "react";
import {
  FiArrowLeft,
  FiArrowRight,
  FiExternalLink,
  FiRadio,
} from "react-icons/fi";
import { useFeed } from "./useFeed";
import MoonTitle from "../shell/MoonTitle";
import type { MediumPost } from "../../lib/feeds/medium";
const scaleTicks = 35;
export default function WritingStation() {
  const { items, retry } = useFeed<MediumPost>("/api/medium", "posts");
  const posts = items ?? [];
  const loading = items === undefined;
  const [index, setIndex] = useState(0);
  const post = posts[index];
  const tuned =
    posts.length > 1
      ? Math.round((index / (posts.length - 1)) * (scaleTicks - 1))
      : 0;
  return (
    <div className="writing-station">
      <div className="broadcast-dish" aria-hidden="true">
        <i />
        <i />
        <i />
        <FiRadio />
      </div>
      <div className="broadcast-console">
        <MoonTitle name="Writing" />
        <div className="frequency-scale" aria-hidden="true">
          {Array.from({ length: scaleTicks }, (_, i) => (
            <i key={i} className={post && i === tuned ? "tuned" : ""} />
          ))}
        </div>
        {loading ? (
          <p role="status">Loading articles…</p>
        ) : post ? (
          <article key={post.link} className="broadcast-story">
            <span>{post.date}</span>
            <h2>{post.title}</h2>
            <a href={post.link} target="_blank" rel="noreferrer">
              Read on Medium <FiExternalLink />
            </a>
          </article>
        ) : (
          <div role="status">
            <p>
              {items === null
                ? "Medium articles are temporarily unavailable."
                : "No articles yet."}
            </p>
            <a
              href="https://anasmasti.medium.com/"
              target="_blank"
              rel="noreferrer"
            >
              Visit my Medium
            </a>
            {items === null && <button onClick={retry}>Try again</button>}
          </div>
        )}
        <div className="tuner-controls">
          <button
            disabled={posts.length < 2}
            aria-label="Previous article"
            onClick={() =>
              setIndex((v) => (v - 1 + posts.length) % posts.length)
            }
          >
            <FiArrowLeft />
          </button>
          <span aria-live="polite">
            {post ? `Article ${index + 1} of ${posts.length}` : ""}
          </span>
          <button
            disabled={posts.length < 2}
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
