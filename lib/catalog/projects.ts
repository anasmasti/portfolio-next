export const categories = [
  "All",
  "Libraries",
  "Developer Tools",
  "Mobile Apps",
  "Games",
  "Career",
] as const;
export type Category = (typeof categories)[number];
export type Project = {
  id: string;
  name: string;
  category: Exclude<Category, "All">;
  description: string;
  technologies: string[];
  image: string;
  imageAlt: string;
  links: { label: string; href: string }[];
  tone: string;
  featured?: boolean;
};
export const projects: Project[] = [
  {
    id: "searchivo",
    name: "Searchivo",
    category: "Libraries",
    description:
      "Search that fits your Angular app. Typed indexing, reactive Signals, ranked results and typo tolerance, without a hosted search service.",
    technologies: ["TypeScript", "Angular", "Signals"],
    image: "/images/project-logos/searchivo.svg",
    imageAlt: "Searchivo logo",
    tone: "mint",
    featured: true,
    links: [
      { label: "Explore project", href: "https://searchivo.netlify.app/" },
      { label: "Source", href: "https://github.com/yovi-labs/searchivo" },
    ],
  },
  {
    id: "ilm",
    name: "ILM — علم",
    category: "Mobile Apps",
    description:
      "A calmer space for Islamic learning. Guided lessons, reflection, quizzes and on-device progress, in English and Arabic.",
    technologies: ["React Native", "TypeScript", "Node.js"],
    image: "/images/project-logos/ilm.png",
    imageAlt: "ILM — علم logo",
    tone: "green",
    featured: true,
    links: [
      {
        label: "Google Play",
        href: "https://play.google.com/store/apps/details?id=com.masti.hijaby",
      },
    ],
  },
  {
    id: "extra-pipe",
    name: "Extra Pipe",
    category: "Libraries",
    description:
      "A focused collection of 101 standalone Angular pipes and typed helpers for text, collections, dates and localization.",
    technologies: ["Angular", "TypeScript", "Intl"],
    image: "/images/project-logos/extra-pipe.svg",
    imageAlt: "Extra Pipe logo",
    tone: "violet",
    featured: true,
    links: [
      { label: "Documentation", href: "https://extra-pipe.netlify.app/" },
      { label: "npm", href: "https://www.npmjs.com/package/extra-pipe" },
      { label: "Source", href: "https://github.com/yovi-labs/extra-pipe" },
    ],
  },
  {
    id: "tokyocity-racing",
    name: "TokyoCity Racing",
    category: "Games",
    description:
      "A night racing island for Fortnite. Three laps through neon Tokyo against friends or bots, with slipstream, a ghost of your best lap and ranks from Rookie to Legend.",
    technologies: ["UEFN", "Verse", "Blender"],
    image: "/images/tokyocity-racing.webp",
    imageAlt: "TokyoCity Racing, three cars on a wet neon street at night",
    tone: "violet",
    links: [
      {
        label: "Play in Fortnite",
        href: "https://www.fortnite.com/@muzvn00/6200-6945-7629",
      },
    ],
  },
  {
    id: "sketchbook",
    name: "Sketchbook",
    category: "Libraries",
    description:
      "Page turns that feel like paper, in under 12 kB. An open-source library by lassfar that Anas contributes to: a native Angular component and fixes for React.",
    technologies: ["TypeScript", "Angular", "React"],
    image: "/images/project-logos/sketchbook.svg",
    imageAlt: "Sketchbook logo",
    tone: "amber",
    links: [
      { label: "Documentation", href: "https://sketchbook.lassfar.com/" },
      { label: "Source", href: "https://github.com/lassfar/sketchbook" },
    ],
  },
  {
    id: "qeblah",
    name: "Qeblah",
    category: "Mobile Apps",
    description:
      "Find your direction. A private Qibla compass with local calculations, offline city selection and English, French and Arabic interfaces.",
    technologies: ["React Native", "Expo", "TypeScript"],
    image: "/images/project-logos/qeblah.png",
    imageAlt: "Qeblah logo",
    tone: "green",
    links: [
      {
        label: "Google Play",
        href: "https://play.google.com/store/apps/details?id=com.anasmasti.qeblah",
      },
    ],
  },
  {
    id: "sunny",
    name: "Wait, Is It Sunny?",
    category: "Mobile Apps",
    description:
      "Understand the light before you move in. Model sunlight at your windows across hours and seasons, with optional weather context.",
    technologies: ["React Native", "Expo", "SunCalc"],
    image: "/images/project-logos/sunny.png",
    imageAlt: "Wait, Is It Sunny? logo",
    tone: "amber",
    links: [
      {
        label: "Google Play",
        href: "https://play.google.com/store/apps/details?id=com.yovilabs.waitisitsunny",
      },
    ],
  },
  {
    id: "just-black",
    name: "Just Black 3",
    category: "Developer Tools",
    description:
      "Pure black. Vivid code. A VS Code theme with carefully tuned syntax colors, purple accents and semantic JavaScript highlighting.",
    technologies: ["VS Code", "JSON", "TextMate"],
    image: "/images/project-logos/just-black.png",
    imageAlt: "Just Black 3 logo",
    tone: "violet",
    links: [
      {
        label: "Source & VSIX setup",
        href: "https://github.com/yovi-labs/just-black-3",
      },
    ],
  },
  {
    id: "screenloom",
    name: "Screenloom",
    category: "Developer Tools",
    description:
      "Real screens. Store-ready. A local Codex skill for branded, localized store artwork from real app captures, with traceable exports.",
    technologies: ["Node.js", "Codex skill", "Localization"],
    image: "/images/project-logos/screenloom.png",
    imageAlt: "Screenloom logo",
    tone: "blue",
    links: [
      {
        label: "Source & installation",
        href: "https://github.com/yovi-labs/screenloom",
      },
    ],
  },
  {
    id: "trescal",
    name: "Trescal",
    category: "Career",
    description:
      "Professional frontend work in an Angular ecosystem, with reusable UI, state management and automated testing.",
    technologies: ["Angular", "NGXS", "Storybook", "Cypress"],
    image: "/static/images/projects/trescal.webp",
    imageAlt: "Trescal archive artwork",
    tone: "blue",
    links: [{ label: "Company website", href: "https://www.trescal.com/" }],
  },
  {
    id: "bp",
    name: "Banque Populaire",
    category: "Career",
    description:
      "Professional web development with Angular, Node.js and a tested component-based interface.",
    technologies: ["Angular", "NgRx", "Node.js", "MongoDB"],
    image: "/static/images/projects/bp.webp",
    imageAlt: "Banque Populaire archive artwork",
    tone: "amber",
    links: [],
  },
  {
    id: "mediexperts",
    name: "Mediexperts Academy",
    category: "Career",
    description:
      "An Angular web experience with state management and end-to-end testing.",
    technologies: ["Angular", "NgRx", "Cypress"],
    image: "/static/images/projects/mediexperts.webp",
    imageAlt: "Mediexperts Academy archive artwork",
    tone: "green",
    links: [],
  },
];
