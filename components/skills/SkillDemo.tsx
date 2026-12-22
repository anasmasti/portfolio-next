"use client";
import SkillInstrument, { demos, type DemoId } from "./SkillInstrument";

/** A skill that can be tried on the spot, folded until somebody wants to. */
export default function SkillDemo({ id }: { id: string }) {
  if (!(id in demos)) return null;
  const { project, description } = demos[id as DemoId];
  return (
    <details className="demo">
      <summary>Try {project}</summary>
      <p>{description}</p>
      <SkillInstrument id={id as DemoId} />
    </details>
  );
}
