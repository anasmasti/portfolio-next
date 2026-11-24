import type { Metadata } from "next";
import ProjectGrid from "../../components/site/ProjectGrid";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Projects",
  alternates: { canonical: "/projects" },
};
export default function ProjectsPage() {
  return (
    <div className="content-wrap page-content collection-page">
      <h1>
        Project <em>collection</em>
      </h1>
      <p>Flip a card to see how the project was built and where to find it.</p>
      <ProjectGrid />
      <div className="catalog-note">
        <span className="status-dot" />
        Independent projects live at Yovi Labs. Company projects represent
        professional experience.
      </div>
    </div>
  );
}
