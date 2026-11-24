"use client";
import Image from "next/image";
import PortfolioArchive from "./PortfolioArchive";
import { useState } from "react";
import {
  FiArrowUpRight,
  FiCode,
  FiRepeat,
} from "react-icons/fi";
import {
  categories,
  projects,
  type Category,
  type Project,
} from "../../lib/portfolio";
export function ProjectCard({
  project,
  index = 0,
}: {
  project: Project;
  index?: number;
}) {
  const [flipped, setFlipped] = useState(false);
  return (
    <article
      className={`project-card collectible tone-${project.tone}`}
      id={project.id}
      data-flipped={flipped}
    >
      <button
        type="button"
        className="collectible-flip"
        onClick={() => setFlipped((value) => !value)}
        aria-label={
          flipped
            ? `Show ${project.name} cover`
            : `Show ${project.name} details`
        }
      >
        <FiRepeat aria-hidden="true" />
        {flipped ? "Back to cover" : "Flip for details"}
      </button>
      <div className="collectible-inner">
        <div
          className="collectible-front"
          inert={flipped}
          aria-hidden={flipped}
        >
          <div className={`project-art art-${project.id}`}>
            <Image
              src={project.image}
              alt={project.imageAlt}
              fill
              sizes="(max-width: 650px) 90vw, (max-width: 1000px) 50vw, 33vw"
              className={project.image.startsWith("/images/project-logos/") ? "project-image project-logo" : "project-image"}
            />
            <span className="art-index">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="category-label">{project.category}</span>
          </div>
          <div className="collectible-title">
            <h3>{project.name}</h3>
            <p>{project.category}</p>
          </div>
        </div>
        <div
          className="project-body collectible-back"
          inert={!flipped}
          aria-hidden={!flipped}
        >
          <div className="project-heading">
            <h3>{project.name}</h3>
            <FiArrowUpRight aria-hidden="true" />
          </div>
          <p>{project.description}</p>
          <ul className="tags" aria-label={`${project.name} technologies`}>
            {project.technologies.map((tech) => (
              <li key={tech}>{tech}</li>
            ))}
          </ul>
          <div className="project-links">
            {project.links.length ? (
              project.links.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  target="_blank"
                  rel="noreferrer"
                >
                  {link.label}
                  <FiArrowUpRight />
                </a>
              ))
            ) : (
              <span className="quiet-label">Professional experience</span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
export default function ProjectGrid() {
  const [category, setCategory] = useState<Category>("All");
  const filtered = projects.filter(
    (project) => category === "All" || project.category === category
  );
  return (
    <>
      <PortfolioArchive />
      <div className="filter-bar">
        <div className="filters" role="group" aria-label="Filter projects">
          {categories.map((item) => (
            <button
              key={item}
              aria-pressed={item === category}
              onClick={() => setCategory(item)}
            >
              {item === "All" && <FiCode />}
              {item}
              <span>
                {item === "All"
                  ? projects.length
                  : projects.filter((p) => p.category === item).length}
              </span>
            </button>
          ))}
        </div>
        <p className="results-count" role="status">
          {filtered.length} projects
        </p>
      </div>
      <div className="project-grid">
        {filtered.map((project, i) => (
          <ProjectCard key={project.id} project={project} index={i} />
        ))}
      </div>
    </>
  );
}
