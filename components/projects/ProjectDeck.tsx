"use client";
import PortfolioArchive from "./PortfolioArchive";
import Link from "next/link";
import { useState } from "react";
import { FiArrowLeft, FiArrowRight } from "react-icons/fi";
import {
  categories,
  projects,
  type Category,
} from "../../lib/catalog/projects";
import { ProjectCard } from "./ProjectCard";
import MoonTitle from "../shell/MoonTitle";
export default function ProjectDeck() {
  const [category, setCategory] = useState<Category>("All");
  const [index, setIndex] = useState(0);
  const list = projects.filter(
    (p) => category === "All" || p.category === category
  );
  const project = list[index % list.length];
  function step(by: number) {
    setIndex((v) => (v + by + list.length) % list.length);
  }
  return (
    <div className="artifact-world">
      <div className="deck-intro">
        <MoonTitle name="Projects" />
        <div className="deck-filters" role="group" aria-label="Filter projects">
          {categories.map((c) => (
            <button
              key={c}
              aria-pressed={c === category}
              onClick={() => {
                setCategory(c);
                setIndex(0);
              }}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="deck-selection">
          <h2>{project.name}</h2>
          <p>{project.description}</p>
        </div>
        <Link className="deck-catalog" href="/projects?world=anas">
          View all projects <span aria-hidden="true">↗</span>
        </Link>
      </div>
      <div
        className="deck-viewer"
        onKeyDown={(event) => {
          if (
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            !["ArrowLeft", "ArrowRight"].includes(event.key)
          )
            return;
          event.preventDefault();
          step(event.key === "ArrowLeft" ? -1 : 1);
          event.currentTarget.focus({ preventScroll: true });
        }}
        tabIndex={0}
        role="region"
        aria-label="Project cards"
      >
        <div
          className="artifact-stage"
          onPointerMove={(e) => {
            if (e.pointerType !== "mouse") return;
            const r = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty(
              "--tilt-y",
              `${((e.clientX - r.left) / r.width - 0.5) * 18}deg`
            );
            e.currentTarget.style.setProperty(
              "--tilt-x",
              `${-((e.clientY - r.top) / r.height - 0.5) * 12}deg`
            );
            e.currentTarget.style.setProperty(
              "--shine",
              `${((e.clientX - r.left) / r.width) * 100}%`
            );
          }}
          onPointerLeave={(e) => {
            e.currentTarget.style.setProperty("--tilt-y", "0deg");
            e.currentTarget.style.setProperty("--tilt-x", "0deg");
          }}
        >
          <div className="artifact-aura" aria-hidden="true" />
          <div className="ghost-card ghost-left" aria-hidden="true">
            <span>✧</span>
          </div>
          <div className="ghost-card ghost-right" aria-hidden="true">
            <span>✧</span>
          </div>
          <div className="relic-mount" key={project.id}>
            <ProjectCard project={project} index={projects.indexOf(project)} />
          </div>
        </div>
        <div className="deck-controls">
          <button
            disabled={list.length < 2}
            onClick={() => step(-1)}
            aria-label="Previous project"
          >
            <FiArrowLeft />
          </button>
          <div aria-live="polite">
            <strong>{project.name}</strong>
            <span>
              {String(index + 1).padStart(2, "0")} /{" "}
              {String(list.length).padStart(2, "0")}
            </span>
          </div>
          <button
            disabled={list.length < 2}
            onClick={() => step(1)}
            aria-label="Next project"
          >
            <FiArrowRight />
          </button>
        </div>
      </div>
      <PortfolioArchive />
    </div>
  );
}
