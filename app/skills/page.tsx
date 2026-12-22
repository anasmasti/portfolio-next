import type { Metadata } from "next";
import Link from "next/link";
import Place from "../../components/places/Place";
import SkillDemo from "../../components/skills/SkillDemo";
import { projects } from "../../lib/catalog/projects";
import { capabilities } from "../../lib/catalog/skills";
export const metadata: Metadata = {
  title: "Skills",
  description:
    "Frontend, backend, mobile, developer tools, quality, design and AI workflows, with the projects behind them.",
  alternates: { canonical: "/skills" },
};
export default function SkillsPage() {
  return (
    <Place
      id="skills"
      intro={
        <p className="place-lead">
          Seven kinds of work, most with the projects behind them. Three you can
          try right here.
        </p>
      }
    >
      {capabilities.map(
        ({ id, title, description, technologies, projects: used }) => (
          <section
            key={id}
            id={id}
            className="shelf"
            aria-labelledby={`${id}-title`}
          >
            <h2 id={`${id}-title`}>{title}</h2>
            <div className="skill">
              <p className="skill-say">{description}</p>
              <ul className="skill-parts" aria-label={`${title} technologies`}>
                {technologies.map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
              {used.length > 0 && (
                <p className="quiet">
                  Used in{" "}
                  {used.map((project, index) => (
                    <span key={project}>
                      {index > 0 && ", "}
                      <Link href={`/projects#${project}`}>
                        {projects.find((each) => each.id === project)!.name}
                      </Link>
                    </span>
                  ))}
                </p>
              )}
              <SkillDemo id={id} />
            </div>
          </section>
        )
      )}
    </Place>
  );
}
