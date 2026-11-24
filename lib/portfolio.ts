export type World = "anas" | "muzvn00";
export const parseWorld = (value: string | null | undefined): World =>
  value === "muzvn00" ? "muzvn00" : "anas";
export const categories = [
  "All",
  "Libraries",
  "Developer Tools",
  "Mobile Apps",
  "Professional Work",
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
    image: "/images/project-logos/searchivo.png",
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
    category: "Professional Work",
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
    category: "Professional Work",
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
    category: "Professional Work",
    description:
      "An Angular web experience with state management and end-to-end testing.",
    technologies: ["Angular", "NgRx", "Cypress"],
    image: "/static/images/projects/mediexperts.webp",
    imageAlt: "Mediexperts Academy archive artwork",
    tone: "green",
    links: [],
  },
];
export const archivedPortfolios = [
  {
    id: "wireframe-portfolio",
    name: "Wireframe portfolio",
    category: "Professional Work",
    description: "My portfolio before the galaxy. A purple wireframe globe introduced my JavaScript work, skills and projects.",
    technologies: ["Next.js", "React", "Vanta.js"],
    image: "/images/wireframe-portfolio.webp",
    imageAlt: "Anas Masti’s earlier homepage with a violet wireframe globe on a black background",
    links: [
      { label: "Visit v1.3.1", href: "https://anas-masti-wireframe-131.netlify.app/" },
      { label: "Source", href: "https://github.com/anasmasti/portfolio-next/tree/a7891fd0d7d9f4017fede9e0f95ee703662bf2c8" },
    ],
    tone: "violet",
  },
  {
    id: "old-portfolio",
    name: "Angular portfolio",
    category: "Professional Work",
    description:
      "An earlier chapter of my personal website, built with Angular and a Node.js backend.",
    technologies: ["Angular", "Node.js", "Express"],
    image: "/static/images/projects/old.webp",
    imageAlt: "The earlier portfolio archive artwork",
    tone: "amber",
    links: [
      {
        label: "Visit archive",
        href: "https://my-old-portfolio-website.netlify.app/",
      },
    ],
  },
];
export const videos = [
  {
    id: "WwVmcxc1zX4",
    game: "STRAY",
    title: "STRAY on Apple M1 Pro | 4K 60 FPS Gameplay",
    detail: "A little curiosity. A whole new world.",
    format: "4K · 60 FPS",
    image: "/images/stray.jpg",
  },
  {
    id: "PfG8N4WXiDs",
    game: "LIMBO",
    title: "LIMBO on Apple M1 Pro | 4K Gameplay",
    detail: "Into the quiet. Into the unknown.",
    format: "4K GAMEPLAY",
    image: "/images/limbo.jpg",
  },
] as const;
export const socials = [
  { label: "GitHub", href: "https://github.com/anasmasti" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/anasmasti/" },
  { label: "Yovi Labs", href: "https://github.com/yovi-labs" },
  { label: "X / Muzvn00", href: "https://x.com/muzvn00" },
];
export const capabilities = [
  {
    id: "frontend",
    number: "01",
    title: "Frontend engineering",
    subtitle: "Interfaces with intent.",
    description:
      "Responsive web experiences, reusable components and state that stays predictable as a product grows.",
    technologies: [
      "JavaScript",
      "TypeScript",
      "Angular · NgRx · NGXS",
      "React · Next.js · Redux",
      "Vue · Nuxt · Pinia",
      "HTML · CSS · Sass · Tailwind",
    ],
    projects: ["searchivo", "trescal"],
  },
  {
    id: "backend",
    number: "02",
    title: "Backend & data",
    subtitle: "The foundations underneath.",
    description:
      "APIs and data-backed applications, connected to clear, useful interfaces.",
    technologies: ["Node.js", "Express", "MongoDB", "PostgreSQL", "MySQL"],
    projects: ["ilm", "bp"],
  },
  {
    id: "mobile",
    number: "03",
    title: "Mobile development",
    subtitle: "Built for the everyday.",
    description:
      "Mobile experiences with local persistence, device capabilities and thoughtful permission fallbacks.",
    technologies: [
      "React Native",
      "Expo",
      "Localization",
      "Offline-first interfaces",
    ],
    projects: ["qeblah", "sunny", "ilm"],
  },
  {
    id: "tools",
    number: "04",
    title: "Libraries & developer tools",
    subtitle: "Make the next build better.",
    description:
      "Focused libraries, editor tooling and repeatable local workflows that help other developers build.",
    technologies: [
      "Angular libraries",
      "Typed APIs",
      "VS Code themes",
      "Codex skills",
      "npm",
    ],
    projects: ["extra-pipe", "just-black", "screenloom"],
  },
  {
    id: "quality",
    number: "05",
    title: "Quality & delivery",
    subtitle: "Confidence before release.",
    description:
      "Automated checks, maintainable workflows and collaboration throughout the development cycle.",
    technologies: [
      "Jest · Jasmine",
      "Cypress",
      "Git · GitHub · GitLab",
      "Docker",
      "Azure DevOps",
      "Agile · Nx · Storybook",
    ],
    projects: ["trescal", "extra-pipe"],
  },
  {
    id: "design",
    number: "06",
    title: "Design & supporting tools",
    subtitle: "Care in the details.",
    description:
      "Design collaboration and the supporting tools that turn an idea into a usable experience.",
    technologies: [
      "Figma",
      "Adobe XD · Photoshop",
      "WordPress · PrestaShop",
      "UML",
      "Microsoft Office",
    ],
    projects: ["screenloom", "sunny"],
  },
    {
      id: "ai",
      number: "07",
      title: "AI workflows",
      subtitle: "Retrieval and orchestration.",
      description: "Retrieval-augmented generation and multi-step workflows with LangGraph.",
      technologies: ["RAG", "LangChain", "LangGraph", "CrewAI", "Langfuse", "LLMOps"],
      projects: [],
    },
] as const;
