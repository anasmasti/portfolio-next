"use client";

import "./skill-lab.css";
import dynamic from "next/dynamic";
import { useEffect, useRef, type CSSProperties } from "react";
import {
  FiBox,
  FiCode,
  FiDatabase,
  FiFeather,
  FiGitBranch,
  FiLayers,
  FiSmartphone,
} from "react-icons/fi";
import { capabilities } from "../../lib/catalog/skills";
import SceneBoundary from "../galaxy/SceneBoundary";
import { useWorld } from "../shell/WorldProvider";

import { signalColors, useExpedition, type Expedition } from "./useExpedition";
const StandaloneRenderer = dynamic(() => import("../galaxy/UniverseScene"), {
  ssr: false,
});

const SkillManifest = dynamic(() => import("./SkillManifest"));
const cargo = {
  frontend: { label: "Frontend", icon: FiCode },
  backend: { label: "Backend & data", icon: FiDatabase },
  mobile: { label: "Mobile", icon: FiSmartphone },
  tools: { label: "Developer tools", icon: FiBox },
  quality: { label: "Quality & delivery", icon: FiGitBranch },
  design: { label: "Design", icon: FiFeather },
  ai: { label: "AI workflows", icon: FiLayers },
} as const;

export default function SkillsExplorer({
  shared,
  renderLocally = !shared,
  noWebGL = false,
}: {
  shared?: Expedition;
  renderLocally?: boolean;
  noWebGL?: boolean;
}) {
  const local = useExpedition(),
    expedition = shared ?? local;
  const { world, effects } = useWorld();
  const fallback = noWebGL || expedition.status === "fallback";
  const selected = capabilities.find((s) => s.id === expedition.selected);
  const stage = useRef<HTMLElement>(null);
  const fail = expedition.fallback;
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    el.addEventListener("webglcontextlost", fail, true);
    return () => el.removeEventListener("webglcontextlost", fail, true);
  }, [fail]);
  const restore = () => {
    if (selected)
      expedition.buttons.current[selected.id]?.focus({ preventScroll: true });
    expedition.select(null);
    expedition.reveal(null);
  };
  const open = selected && (fallback || expedition.revealed === selected.id);
  useEffect(() => {
    if (!selected || open) return;
    const abort = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopImmediatePropagation();
        expedition.select(null);
        expedition.reveal(null);
        expedition.buttons.current[selected.id]?.focus({ preventScroll: true });
      }
    };
    window.addEventListener("keydown", abort, true);
    return () => window.removeEventListener("keydown", abort, true);
  }, [selected, open, expedition]);
  return (
    <section
      ref={stage}
      className="skill-bench expedition"
      data-stage={fallback ? "fallback" : expedition.status}
      data-inspecting={!!selected}
      aria-label="Lunar landing site"
      onPointerMove={(e) => {
        if (!effects || selected) return;
        const b = e.currentTarget.getBoundingClientRect();
        expedition.setView(
          (e.clientX - b.left) / b.width - 0.5,
          0.5 - (e.clientY - b.top) / b.height
        );
      }}
      onPointerLeave={() => {
        expedition.setView(0, 0);
      }}
    >
      {renderLocally && !fallback && (
        <div className="expedition-renderer" aria-hidden="true">
          <SceneBoundary onFailure={fail}>
            <StandaloneRenderer
              expedition={expedition}
              direct
              focus={world}
              onFocus={() => {}}
              onOpen={() => {}}
              onReady={() => {}}
              active
              motion={effects}
              destination="skills"
            />
          </SceneBoundary>
        </div>
      )}
      <header className="expedition-heading">
        <h1>Skills</h1>
        <p>
          {fallback
            ? "Choose an instrument case."
            : "Select a case to inspect its contents."}
        </p>
      </header>
      <nav className="expedition-targets" aria-label="Skill crates">
        {capabilities.map((skill) => {
          const { label, icon: Icon } = cargo[skill.id];
          return (
            <button
              key={skill.id}
              type="button"
              data-crate={skill.id}
              onPointerEnter={() => expedition.highlight(skill.id)}
              onPointerLeave={() => expedition.highlight(null)}
              onFocus={() => expedition.highlight(skill.id)}
              onBlur={() => expedition.highlight(null)}
              aria-label={skill.title}
              aria-haspopup="dialog"
              ref={(b) => expedition.registerButton(skill.id, b)}
              style={{ "--signal": signalColors[skill.id] } as CSSProperties}
              onClick={() => {
                if (!selected) {
                  expedition.reveal(null);
                  expedition.select(skill.id);
                }
              }}
            >
              <span className="expedition-tag">
                <Icon aria-hidden="true" />
                {label}
              </span>
            </button>
          );
        })}
      </nav>
      {open && selected && (
        <SkillManifest key={selected.id} skill={selected} close={restore} />
      )}
    </section>
  );
}
