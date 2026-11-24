import type { Metadata } from "next";
import SkillsExplorer from "../../components/site/SkillsExplorer";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Skills",
  alternates: { canonical: "/skills" },
};
export default function SkillsPage() {
  return (
    <div className="skills-page">
      <SkillsExplorer />
    </div>
  );
}
