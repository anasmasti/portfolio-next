import { expect, it } from "vitest";
import { projects } from "../lib/catalog/projects";
import { videos } from "../lib/catalog/videos";
it("has unique projects and real destinations without duplicate ILM/Hijaby entries", () => {
  expect(new Set(projects.map((p) => p.id)).size).toBe(projects.length);
  expect(projects.filter((p) => p.category === "Mobile Apps")).toHaveLength(3);
  for (const project of projects)
    for (const link of project.links)
      expect(new URL(link.href).protocol).toBe("https:");
  expect(projects.find((p) => p.id === "ilm")?.links[0].href).toContain(
    "com.masti.hijaby"
  );
  expect(videos.map((v) => v.id)).toEqual(["WwVmcxc1zX4", "PfG8N4WXiDs"]);
});
