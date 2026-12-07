"use client";
import { useState } from "react";
import { FiCode } from "react-icons/fi";
import {
  categories,
  projects,
  type Category,
} from "../../lib/catalog/projects";
import PortfolioArchive from "./PortfolioArchive";
import { ProjectCard } from "./ProjectCard";
export default function ProjectGrid() {
  const [category, setCategory] = useState<Category>("All");
  const filtered = projects.filter(
    (project) => category === "All" || project.category === category
  );
  return (
    <>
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
      <PortfolioArchive />
    </>
  );
}
