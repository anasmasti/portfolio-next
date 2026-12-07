import { expect, it } from "vitest";
import {
  demoCities,
  formatDemoSlug,
  headingDifference,
  qiblaBearing,
  searchPortfolio,
} from "../components/skills/skill-demos";

it("finds transposed search terms only with typo tolerance enabled", () => {
  expect(
    searchPortfolio("angluar", true).map(({ project }) => project.id)
  ).toContain("searchivo");
  expect(searchPortfolio("angluar", false)).toEqual([]);
  expect(searchPortfolio("Angular", false)[0]?.corrections).toBe(0);
  expect(searchPortfolio("   ", true)).toEqual([]);
});

it("computes a city bearing and takes the shortest turn across north", () => {
  expect(qiblaBearing(demoCities[0])).toBeCloseTo(93.68, 2);
  expect(qiblaBearing(demoCities[1])).not.toBe(qiblaBearing(demoCities[0]));
  expect(headingDifference(359, 1)).toBe(2);
  expect(headingDifference(1, 359)).toBe(-2);
});

it("formats a Unicode slug with the chosen separator and accent handling", () => {
  expect(formatDemoSlug("Café & Code", "-", false)).toBe("café-code");
  expect(formatDemoSlug("Café & Code", "_", true)).toBe("cafe_code");
  expect(formatDemoSlug("  مرحبًا بالعالم  ", "-", true)).toBe(
    "مرحبًا-بالعالم"
  );
});
