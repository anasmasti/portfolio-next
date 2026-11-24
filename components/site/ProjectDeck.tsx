"use client";
import PortfolioArchive from "./PortfolioArchive";
import { useState, type CSSProperties } from "react";
import { FiArrowLeft, FiArrowRight } from "react-icons/fi";
import { categories, projects, type Category } from "../../lib/portfolio";
import { ProjectCard } from "./ProjectGrid";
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
    <>
      <div className="artifact-world">
        <div className="artifact-intro">
          <span className="world-kicker">THE THINGS I MAKE</span>
          <h2>
            Small ideas.
            <br />
            <em>Real artifacts.</em>
          </h2>
        </div>
        <PortfolioArchive />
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
          <div
            className="relic-mount"
            key={project.id}
            style={{ "--artifact-index": index } as CSSProperties}
          >
            <ProjectCard project={project} index={projects.indexOf(project)} />
          </div>
        </div>
        <div className="deck-controls">
          <button onClick={() => step(-1)} aria-label="Previous project">
            <FiArrowLeft />
          </button>
          <div aria-live="polite">
            <strong>{project.name}</strong>
            <span>
              {String(index + 1).padStart(2, "0")} /{" "}
              {String(list.length).padStart(2, "0")}
            </span>
          </div>
          <button onClick={() => step(1)} aria-label="Next project">
            <FiArrowRight />
          </button>
        </div>
        <p className="deck-hint">Move to inspect · Flip to discover</p>
      </div>
    </>
  );
}
