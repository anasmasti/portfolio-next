import type { Metadata } from "next";
import SkillsExplorer from "../../components/skills/SkillsExplorer";
import { capabilities } from "../../lib/catalog/skills";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Skills",
  alternates: { canonical: "/skills" },
};
export default function SkillsPage() {
  return (
    <div className="skills-page">
      <SkillsExplorer />
      <noscript>
        <section className="content-wrap page-content">
          <h1>Skills</h1>
          {capabilities.map(({ id, title, description, technologies }) => (
            <article key={id}>
              <h2>{title}</h2>
              <p>{description}</p>
              <p>{technologies.join(" · ")}</p>
            </article>
          ))}
        </section>
      </noscript>
    </div>
  );
}
