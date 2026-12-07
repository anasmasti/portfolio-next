import { projects } from "../../lib/catalog/projects";

function terms(text: string) {
  return [...new Set(text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])];
}

function oneEdit(query: string, word: string) {
  const left = [...query];
  const right = [...word];
  if (Math.abs(left.length - right.length) > 1) return false;
  let first = 0;
  while (first < left.length && left[first] === right[first]) first++;
  if (left.length === right.length) {
    const rest = left.slice(first + 1).join("");
    return (
      rest === right.slice(first + 1).join("") ||
      (left[first] === right[first + 1] &&
        left[first + 1] === right[first] &&
        left.slice(first + 2).join("") === right.slice(first + 2).join(""))
    );
  }
  const [longer, shorter] =
    left.length > right.length ? [left, right] : [right, left];
  return longer.slice(first + 1).join("") === shorter.slice(first).join("");
}

const catalog = projects.map((project) => ({
  project,
  words: terms(
    [project.name, ...project.technologies, project.description].join(" ")
  ),
}));

export function searchPortfolio(query: string, allowTypos: boolean) {
  const queryTerms = terms(query);
  if (queryTerms.length === 0) return [];
  return catalog
    .flatMap(({ project, words }) => {
      let corrections = 0;
      for (const term of queryTerms) {
        if (words.includes(term)) continue;
        if (
          !allowTypos ||
          term.length < 4 ||
          !words.some((word) => oneEdit(term, word))
        ) {
          return [];
        }
        corrections++;
      }
      return [{ project, corrections }];
    })
    .sort((a, b) => a.corrections - b.corrections);
}

export const demoCities = [
  { name: "Casablanca", latitude: 33.5731, longitude: -7.5898 },
  { name: "Paris", latitude: 48.8566, longitude: 2.3522 },
  { name: "Montréal", latitude: 45.5019, longitude: -73.5674 },
] as const;

function radians(degrees: number) {
  return (degrees * Math.PI) / 180;
}

function normalize(degrees: number) {
  return ((degrees % 360) + 360) % 360;
}

export function qiblaBearing({
  latitude,
  longitude,
}: (typeof demoCities)[number]) {
  const from = radians(latitude);
  const kaaba = radians(21.422487);
  const delta = radians(39.826206 - longitude);
  return normalize(
    (Math.atan2(
      Math.sin(delta) * Math.cos(kaaba),
      Math.cos(from) * Math.sin(kaaba) -
        Math.sin(from) * Math.cos(kaaba) * Math.cos(delta)
    ) *
      180) /
      Math.PI
  );
}

export function headingDifference(heading: number, bearing: number) {
  return normalize(bearing - heading + 180) - 180;
}

export function formatDemoSlug(
  input: string,
  separator: "-" | "_",
  foldAccents: boolean
) {
  let text = input.normalize("NFC").toLowerCase();
  if (foldAccents) {
    text = text
      .normalize("NFD")
      .replace(/\p{Script=Latin}\p{M}*/gu, (letter) =>
        letter.replace(/\p{M}/gu, "")
      )
      .normalize("NFC");
  }
  return text
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, separator)
    .replace(/^[-_]+|[-_]+$/g, "");
}
