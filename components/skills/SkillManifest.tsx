"use client";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import Image from "next/image";
import { FiArrowRight, FiArrowUpRight, FiX } from "react-icons/fi";
import { type capabilities } from "../../lib/catalog/skills";
import { projects } from "../../lib/catalog/projects";
import { WorldLink } from "../shell/Shell";
import SkillInstrument, { demos, type DemoId } from "./SkillInstrument";
import { signalColors, type SkillId } from "./useExpedition";
import { chestKind, chestNames } from "./chest-kinds";
type Skill = (typeof capabilities)[number];

/** Tilt the card a few degrees toward the pointer, like a card held in hand. */
function tilt(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== "mouse") return;
  const card = event.currentTarget,
    box = card.getBoundingClientRect(),
    x = (event.clientX - box.left) / box.width,
    y = (event.clientY - box.top) / box.height;
  card.style.setProperty("--tilt-x", (0.5 - y) * 5 + "deg");
  card.style.setProperty("--tilt-y", (x - 0.5) * 7 + "deg");
  card.style.setProperty("--shine", x * 100 + "%");
}
function settle(event: PointerEvent<HTMLElement>) {
  for (const name of ["--tilt-x", "--tilt-y", "--shine"])
    event.currentTarget.style.removeProperty(name);
}
export default function SkillManifest({
  skill,
  close,
}: {
  skill: Skill;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tech, setTech] = useState("");
  const [running, setRunning] = useState(false);
  const kind = chestKind[skill.id as SkillId];
  const demoId = skill.id in demos ? (skill.id as DemoId) : null;
  const demo = demoId ? demos[demoId] : null;
  const related = projects.filter((p) =>
    skill.projects.some((id) => p.id === id)
  );
  const tools = tech.toLowerCase().split(" · ");
  const exact = tech
    ? projects.filter((p) =>
        p.technologies.some((t) => tools.includes(t.toLowerCase()))
      )
    : related;
  const evidence = exact.length ? exact : related;
  const documentation =
    demoId === "tools"
      ? projects
          .find((p) => p.id === "extra-pipe")
          ?.links.find((l) => l.label === "Documentation")
      : undefined;
  useEffect(() => {
    const dialog = ref.current;
    if (dialog?.isConnected && !dialog.open) dialog.showModal();
  }, []);
  const dismiss = () => {
    ref.current?.close();
    close();
  };
  return (
    <dialog
      ref={ref}
      className="cargo-manifest"
      data-kind={kind}
      style={{ "--signal": signalColors[skill.id] } as CSSProperties}
      aria-labelledby="cargo-title"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div
        className="manifest-content"
        onPointerMove={tilt}
        onPointerLeave={settle}
      >
        <button
          type="button"
          className="manifest-close"
          onClick={dismiss}
          aria-label="Close skill details"
        >
          <FiX />
        </button>
        <header className="card-head">
          <h2 id="cargo-title">{skill.title}</h2>
          <span className="card-number" aria-hidden="true">
            {skill.number}
          </span>
        </header>
        <figure className="card-art">
          <Image
            src={`/images/skill-cards/${skill.id}.webp`}
            alt={`The ${chestNames[kind].toLowerCase()} open, holding the ${skill.title.toLowerCase()} kit`}
            width={760}
            height={480}
            sizes="(max-width: 660px) 92vw, 380px"
            priority
          />
        </figure>
        <p className="card-type">
          <span>{chestNames[kind]}</span>
          {skill.subtitle}
        </p>
        <p className="bench-description card-text">{skill.description}</p>
        <section
          className="bench-patch"
          id="constellation-reading"
          aria-label="Tools and project evidence"
        >
          <h3>Toolkit</h3>
          <div className="bench-tools">
            {skill.technologies.map((tool) => (
              <button
                key={tool}
                type="button"
                aria-pressed={tech === tool}
                onClick={() => setTech(tool === tech ? "" : tool)}
              >
                {tool}
              </button>
            ))}
          </div>
          {!!evidence.length && (
            <div className="bench-projects" aria-live="polite">
              <h3>
                {tech && !exact.length
                  ? "Related to this discipline"
                  : "Projects"}
              </h3>
              {evidence.map((p) => (
                <WorldLink key={p.id} href={`/projects#${p.id}`}>
                  {p.name}
                  <FiArrowUpRight aria-hidden="true" />
                </WorldLink>
              ))}
            </div>
          )}
        </section>
        {demo && demoId && (
          <section className="manifest-demo">
            <button
              type="button"
              className="demo-trigger"
              aria-expanded={running}
              onClick={() => setRunning(!running)}
            >
              {running ? "Close demo" : `Try ${demo.project}`}{" "}
              <FiArrowRight aria-hidden="true" />
            </button>
            {running && (
              <div>
                <h3>{demo.title}</h3>
                <p className="bench-description">{demo.description}</p>
                <SkillInstrument id={demoId} />
                {documentation && (
                  <div className="bench-links">
                    <a
                      href={documentation.href}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Documentation <FiArrowUpRight />
                    </a>
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </dialog>
  );
}
