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
    description:
      "Retrieval-augmented generation and multi-step workflows with LangGraph.",
    technologies: [
      "RAG",
      "LangChain",
      "LangGraph",
      "CrewAI",
      "Langfuse",
      "LLMOps",
    ],
    projects: [],
  },
] as const;
export type SkillId = (typeof capabilities)[number]["id"];
