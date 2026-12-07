import { expect, it } from "vitest";
import { projects } from "../lib/catalog/projects";
import { videos } from "../lib/catalog/videos";
import { parseWorld } from "../lib/catalog/world";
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
it("uses a safe identity default for absent or unknown values", () => {
  expect(parseWorld(null)).toBe("anas");
  expect(parseWorld("other")).toBe("anas");
  expect(parseWorld("muzvn00")).toBe("muzvn00");
});
