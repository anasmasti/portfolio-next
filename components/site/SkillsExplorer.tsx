"use client";
import "../../styles/skill-lab.css";
import { useState } from "react";
import {
  FiMonitor,
  FiDatabase,
  FiCompass,
  FiTerminal,
  FiActivity,
  FiAperture,
  FiGitBranch,
} from "react-icons/fi";
import { capabilities, projects } from "../../lib/portfolio";
import { WorldLink } from "./Shell";
import SkillInstrument from "./SkillInstrument";

const modules = {
  frontend: [FiMonitor, "Interfaces"],
  backend: [FiDatabase, "Data"],
  mobile: [FiCompass, "Mobile"],
  tools: [FiTerminal, "Tooling"],
  quality: [FiActivity, "Testing"],
  design: [FiAperture, "Design"],
  ai: [FiGitBranch, "AI"],
} as const;

const aiTools: Record<string, [string, string]> = {
  RAG: [
    "Retrieve",
    "Retrieve relevant material and supply it as context for an answer. Try the catalog search in the display.",
  ],
  LangChain: [
    "Compose",
    "Connect prompts, retrievers, tools and model calls into an application.",
  ],
  LangGraph: [
    "Route",
    "Choose the next step from workflow state, including loops and human review.",
  ],
  CrewAI: [
    "Delegate",
    "Assign different roles and tasks to agents and coordinate their work.",
  ],
  Langfuse: [
    "Trace",
    "Inspect a request across model calls, prompts, latency and cost.",
  ],
  LLMOps: [
    "Evaluate",
    "Compare evaluations, version changes and monitor a model-powered application after release.",
  ],
};

export default function SkillsExplorer() {
  const [index, setIndex] = useState(0);
  const [tech, setTech] = useState("");
  const skill = capabilities[index];
  const related = skill.projects.flatMap((id) =>
    projects.filter((p) => p.id === id)
  );
  const selectedTools = tech.toLowerCase().split(" · ");
  const evidence = tech
    ? projects.filter((p) =>
        p.technologies.some((t) => selectedTools.includes(t.toLowerCase()))
      )
    : related;
  return (
    <section className="skill-bench" aria-label="Interactive skills workbench">
      <header className="bench-header">
        <h1>Skill lab</h1>
        <div aria-hidden="true" className="bench-grille" />
      </header>
      <div className="bench-body">
        <nav aria-label="Skill modules" className="bench-bank">
          {capabilities.map((s, i) => {
            const [Icon, label] = modules[s.id];
            return (
              <button
                key={s.id}
                type="button"
                aria-label={s.title}
                aria-pressed={i === index}
                onClick={() => {
                  setIndex(i);
                  setTech("");
                }}
              >
                <Icon aria-hidden="true" />
                <span>{label}</span>
                <i aria-hidden="true" />
              </button>
            );
          })}
        </nav>
        <div className="bench-station">
          <h2>{skill.title}</h2>
          <SkillInstrument key={skill.id} id={skill.id} />
        </div>
        <aside
          className="bench-patch"
          id="constellation-reading"
          aria-label="Tools and project evidence"
        >
          <h3>{skill.id === "ai" ? "AI workflow" : "Toolkit"}</h3>
          <div
            className={
              skill.id === "ai" ? "bench-tools ai-patchbay" : "bench-tools"
            }
          >
            {skill.technologies.map((t) => (
              <button
                type="button"
                key={t}
                aria-pressed={t === tech}
                onClick={() => setTech(t === tech ? "" : t)}
              >
                {t}
                {skill.id === "ai" && <small>{aiTools[t][0]}</small>}
              </button>
            ))}
          </div>
          {(related.length > 0 || evidence.length > 0) && (
            <div className="bench-projects" aria-live="polite">
              <h3>
                {tech && !evidence.length
                  ? "Related to this discipline"
                  : "Projects"}
              </h3>
              {(evidence.length ? evidence : related).map((p) => (
                <WorldLink key={p.id} href={`/projects#${p.id}`}>
                  {p.name}
                </WorldLink>
              ))}
            </div>
          )}
          {skill.id === "ai" && (
            <p className="bench-ai-note" role="status">
              {aiTools[tech || "RAG"][1]}
            </p>
          )}
        </aside>
      </div>
    </section>
  );
}
