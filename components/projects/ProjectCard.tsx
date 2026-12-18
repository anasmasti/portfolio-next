"use client";
import Image from "next/image";
import { useState } from "react";
import { FiArrowUpRight, FiRepeat } from "react-icons/fi";
import type { Project } from "../../lib/catalog/projects";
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
              className={
                project.image.startsWith("/images/project-logos/")
                  ? "project-image project-logo"
                  : "project-image"
              }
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
              <span className="quiet-label">
                {project.category === "Games"
                  ? "Island code coming soon"
                  : "Professional experience"}
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
