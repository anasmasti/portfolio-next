import type { Metadata } from "next";
import ProjectGrid from "../../components/projects/ProjectGrid";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Projects",
  alternates: { canonical: "/projects" },
};
export default function ProjectsPage() {
  return (
    <div className="content-wrap page-content collection-page">
      <h1>Projects</h1>
      <ProjectGrid />
      <div className="catalog-note">
        <span className="status-dot" />
        Independent projects live at Yovi Labs. Company projects represent
        professional experience.
      </div>
    </div>
  );
}
