import type { Metadata } from "next";
import Image from "next/image";
import { Out } from "../../components/places/Out";
import Place from "../../components/places/Place";
import { archivedPortfolios } from "../../lib/catalog/archive";
import { categories, projects, type Project } from "../../lib/catalog/projects";
export const metadata: Metadata = {
  title: "Projects",
  description:
    "Angular libraries, developer tools, mobile apps, a Fortnite island and professional work by Anas Masti.",
  alternates: { canonical: "/projects" },
};

/** A lit doorway with the project's own mark in it. Company work has none. */
function Door({ project }: { project: Project }) {
  if (project.category === "Career") return null;
  if (project.category === "Games")
    return (
      <Image
        className="project-poster"
        src={project.image}
        alt={project.imageAlt}
        width={960}
        height={540}
        sizes="(max-width: 800px) 90vw, 560px"
      />
    );
  return (
    <span className="project-door">
      <Image src={project.image} alt="" width={64} height={64} />
    </span>
  );
}

export default function ProjectsPage() {
  return (
    <Place
      id="projects"
      intro={
        <p className="place-lead">
          Independent projects live at Yovi Labs. Company projects are
          professional experience.
        </p>
      }
    >
      {categories.map((category) => (
        <section
          key={category}
          className="shelf"
          data-kind={category}
          aria-label={category}
        >
          <h2>{category}</h2>
          <div className="shelf-items">
            {projects
              .filter((project) => project.category === category)
              .map((project) => (
                <article key={project.id} id={project.id} className="project">
                  <Door project={project} />
                  <div>
                    <h3>{project.name}</h3>
                    <p>{project.description}</p>
                    <p className="quiet">{project.technologies.join(", ")}</p>
                    {project.links.length > 0 && (
                      <p className="outs">
                        {project.links.map(({ label, href }) => (
                          <Out key={href} href={href}>
                            {label}
                          </Out>
                        ))}
                      </p>
                    )}
                  </div>
                </article>
              ))}
          </div>
        </section>
      ))}
      <section className="shelf" data-kind="Earlier" aria-labelledby="earlier">
        <h2 id="earlier">Previous portfolios</h2>
        <div className="shelf-items">
          {archivedPortfolios.map((edition) => (
            <article key={edition.id} id={edition.id} className="project">
              <Image
                className="project-poster"
                src={edition.image}
                alt=""
                width={640}
                height={400}
                sizes="(max-width: 800px) 90vw, 300px"
              />
              <div>
                <h3>{edition.name}</h3>
                <p>{edition.description}</p>
                <p className="outs">
                  {edition.links.map(({ label, href }) => (
                    <Out key={href} href={href}>
                      {label}
                    </Out>
                  ))}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </Place>
  );
}
